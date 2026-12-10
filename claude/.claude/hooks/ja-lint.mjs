#!/usr/bin/env node
// Claude Code の PreToolUse hook（matcher: Bash）。
// Claude が実行するコミット、PR / Issue、Backlog（bee）のコマンドに含まれる日本語を、
// ~/.config/textlint の prh 辞書でチェックし、違反があれば実行を止めて（deny）Claude に直させる。
// 同じ内容を 10 分以内に出し直したら、辞書の誤一致とみなして 1 回だけ通す。
// 書き換えはしない。textlint を読み込めないときや入力が壊れているときは何もしない。

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DEFAULT_CONFIG_DIR = path.join(os.homedir(), '.config/textlint');
const DEFAULT_STATE_DIR = path.join(os.tmpdir(), 'ja-lint');
const RETRY_WINDOW_MS = 10 * 60 * 1000;

// コマンドの区切り（行頭、;、&、|、(、{、then、do、else）と、環境変数の前置きの後に来るものだけを見る。
const SEP = String.raw`(?:^|[;&|({\n]|\b(?:then|do|else)\b)\s*(?:\w+=\S*\s+)*`;
const GIT_GLOBAL_OPTS = String.raw`(?:\s+(?:-[cC]\s+\S+|--?[\w-]+(?:=\S+)?))*`;
const TARGET_PATTERNS = [
  new RegExp(String.raw`${SEP}git${GIT_GLOBAL_OPTS}\s+commit\b`),
  new RegExp(String.raw`${SEP}gh\s+(?:pr|issue)\s+(?:create|edit|comment)\b`),
  new RegExp(String.raw`${SEP}bee\s`),
];

// 判定の前に、ヒアドキュメントの本文と引用符の中身を取り除く（中の文字列に一致させないため）。
function stripForDetection(command) {
  return command
    .replace(/<<-?\s*(['"]?)(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2[ \t]*(?=\n|$)/g, '')
    .replace(/"(?:\\.|[^"\\])*"/g, '""')
    .replace(/'[^']*'/g, "''");
}

export function isTargetCommand(command) {
  const stripped = stripForDetection(command);
  return TARGET_PATTERNS.some((re) => re.test(stripped));
}

const unquote = (s) => s.replace(/^(['"])(.*)\1$/, '$2');

export function extractFilePaths(command, cwd) {
  // 先頭の `cd <dir> &&`（または `;`）と、`git -C <dir> commit` は、相対パスの基準を変える。
  const expand = (p) => unquote(p).replace(/^~(?=\/|$)/, os.homedir());
  const cdMatch = command.match(/^\s*cd\s+("[^"]*"|'[^']*'|[^\s;&|]+)\s*(?:&&|;)/);
  if (cdMatch) cwd = path.resolve(cwd, expand(cdMatch[1]));
  const gitC = command.match(/\bgit\s+(?:[^\n;&|]*?\s)?-C\s+("[^"]*"|'[^']*'|[^\s;&|]+)[^\n;&|]*?\scommit\b/);
  if (gitC) cwd = path.resolve(cwd, expand(gitC[1]));
  const found = [];
  // -F <path>、--file <path>、--file=<path>、--body-file <path>、--body-file=<path>
  const optRe = /(?:^|\s)(?:-F|--file|--body-file)(?:=|\s+)("[^"]*"|'[^']*'|[^\s;&|<>]+)/g;
  for (const m of command.matchAll(optRe)) found.push(unquote(m[1]));
  // $(cat <path>)
  const catRe = /\$\(\s*cat\s+("[^"]*"|'[^']*'|[^\s)]+)\s*\)/g;
  for (const m of command.matchAll(catRe)) found.push(unquote(m[1]));
  return [...new Set(found)]
    .filter((p) => p !== '-' && !p.startsWith('$('))
    .map((p) => path.resolve(cwd, expand(p)));
}

class ConfigError extends Error {
  constructor(cause) {
    super(String(cause?.message ?? cause).split('\n')[0]);
    this.name = 'ConfigError';
  }
}

export function hasJapanese(text) {
  return /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(text);
}

export async function lintSources(sources, configDir) {
  let textlint;
  try {
    const require = createRequire(path.join(configDir, 'package.json'));
    textlint = await import(pathToFileURL(require.resolve('textlint')).href);
  } catch {
    return null;
  }
  try {
    const descriptor = await textlint.loadTextlintrc({
      configFilePath: path.join(configDir, '.textlintrc.json'),
      node_modulesDir: path.join(configDir, 'node_modules'),
    });
    const linter = textlint.createLinter({ descriptor });
    const violations = [];
    for (const { label, text } of sources) {
      const result = await linter.lintText(text, path.join(configDir, 'input.md'));
      for (const msg of result.messages) {
        violations.push({ label, line: msg.line, message: msg.message });
      }
    }
    return violations;
  } catch (err) {
    // 辞書や設定の誤りは、黙って通さずに知らせる。
    throw new ConfigError(err);
  }
}

export function buildOutput(violations) {
  if (!violations || violations.length === 0) return null;
  const list = violations.map((v) => `- ${v.label} ${v.line} 行目: ${v.message}`).join('\n');
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason:
        `日本語の表記が辞書（~/.config/textlint/prh.yml）と異なるため、実行を止めました。\n${list}\n` +
        '表記を直して実行し直してください。' +
        'ファイルを直すときは、このチェックが実行前にファイルを読むため、直す操作はコミットや PR の作成とは別のコマンドで行ってください。' +
        '辞書の誤一致と判断した場合は、同じコマンドを変えずに実行し直せば 1 回だけ通ります。' +
        'その場合は、どの表記をなぜ誤一致と判断したかを、ユーザーへの返答で伝えてください。',
    },
  };
}

// --- 出し直しの記録（セッションごと、1 回だけ有効） ---

const stateFile = (stateDir, sessionId) =>
  path.join(stateDir, `${String(sessionId).replace(/[^\w.-]/g, '_')}.json`);

function readState(file, now) {
  try {
    const entries = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Object.fromEntries(
      Object.entries(entries).filter(([, t]) => typeof t === 'number' && now - t <= RETRY_WINDOW_MS),
    );
  } catch {
    return {};
  }
}

function writeState(file, entries) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(entries));
  } catch {
    // 記録できなくてもチェックは続ける（出し直しで通せなくなるだけ）
  }
}

const hashSources = (sources) =>
  crypto.createHash('sha256').update(JSON.stringify(sources)).digest('hex');

export async function main(
  stdinText,
  configDir = DEFAULT_CONFIG_DIR,
  { stateDir = DEFAULT_STATE_DIR, now = Date.now } = {},
) {
  try {
    const input = JSON.parse(stdinText);
    const command = input?.tool_input?.command;
    if (typeof command !== 'string' || !isTargetCommand(command)) return '';
    const cwd = typeof input.cwd === 'string' ? input.cwd : process.cwd();

    const sources = [{ label: 'コマンド', text: command }];
    for (const file of extractFilePaths(command, cwd)) {
      try {
        sources.push({ label: file, text: fs.readFileSync(file, 'utf8') });
      } catch {
        // 読めないファイルは飛ばす
      }
    }
    const japanese = sources.filter((s) => hasJapanese(s.text));
    if (japanese.length === 0) return '';

    const file = stateFile(stateDir, input.session_id ?? 'unknown');
    const hash = hashSources(sources);
    const state = readState(file, now());
    if (hash in state) {
      // 止めた内容をそのまま出し直した: 誤一致とみなして 1 回だけ通す
      delete state[hash];
      writeState(file, state);
      return '';
    }

    const output = buildOutput(await lintSources(japanese, configDir));
    if (!output) return '';
    state[hash] = now();
    writeState(file, state);
    return JSON.stringify(output);
  } catch (err) {
    if (err instanceof ConfigError) {
      return JSON.stringify({
        systemMessage:
          `ja-lint: 表記の辞書か textlint の設定を読み込めなかったため、チェックしていません（${err.message}）。` +
          '~/.config/textlint/prh.yml を確認してください。',
      });
    }
    return '';
  }
}

const isDirectRun =
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));

if (isDirectRun) {
  let stdin = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => (stdin += chunk));
  process.stdin.on('end', async () => {
    const out = await main(stdin);
    if (out) process.stdout.write(out);
    process.exit(0);
  });
}
