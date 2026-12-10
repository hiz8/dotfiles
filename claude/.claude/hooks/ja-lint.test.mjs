import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  isTargetCommand,
  extractFilePaths,
  hasJapanese,
  main,
} from './ja-lint.mjs';

// stow 後の ~/.claude/hooks から実行されても、リポジトリの辞書を使う。
const HERE = path.dirname(fs.realpathSync(fileURLToPath(import.meta.url)));
const CONFIG_DIR = path.resolve(HERE, '../../../textlint/.config/textlint');

const hookInput = (command, cwd = os.tmpdir()) =>
  JSON.stringify({
    hook_event_name: 'PreToolUse',
    tool_name: 'Bash',
    tool_input: { command },
    cwd,
  });

const tmpFile = (name, content) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-lint-test-'));
  const file = path.join(dir, name);
  fs.writeFileSync(file, content);
  return file;
};

test('isTargetCommand: 対象のコマンドを判定する', () => {
  for (const cmd of [
    'git commit -F /tmp/m.txt',
    'git -C repo commit -m "x"',
    'gh pr create --title t --body-file b.md',
    'gh pr edit 3 --body x',
    'gh issue comment 5 --body x',
    'gh issue create -t t -F b.md',
    'bee issue create -p P -d "$(cat d.md)"',
    'cd repo && git commit -F m.txt',
  ]) {
    assert.equal(isTargetCommand(cmd), true, cmd);
  }
});

test('isTargetCommand: 対象外のコマンドを判定する', () => {
  for (const cmd of [
    'git log',
    'gh pr view 3',
    'gh api repos/x/y/pulls',
    'grep "既定の" file',
    'echo beehive',
  ]) {
    assert.equal(isTargetCommand(cmd), false, cmd);
  }
});

test('extractFilePaths: -F の相対パスを cwd で解決する', () => {
  assert.deepEqual(extractFilePaths('git commit -F m.txt', '/work'), ['/work/m.txt']);
});

test('extractFilePaths: 先頭の cd を反映して相対パスを解決する', () => {
  assert.deepEqual(
    extractFilePaths('cd /repo && git commit -F msg.txt', '/work'),
    ['/repo/msg.txt'],
  );
  assert.deepEqual(
    extractFilePaths('cd sub && git commit -F msg.txt', '/work'),
    ['/work/sub/msg.txt'],
  );
});

test('extractFilePaths: --file= の形を取り出す', () => {
  assert.deepEqual(extractFilePaths('git commit --file=/tmp/m.txt', '/work'), ['/tmp/m.txt']);
});

test('extractFilePaths: $(cat) と --body-file を取り出す', () => {
  assert.deepEqual(
    extractFilePaths(
      'gh pr create --title "$(cat /tmp/d/title.txt)" --body-file /tmp/d/body.md',
      '/work',
    ).sort(),
    ['/tmp/d/body.md', '/tmp/d/title.txt'],
  );
});

test('extractFilePaths: bee の -d "$(cat ...)" を取り出す', () => {
  assert.deepEqual(
    extractFilePaths('bee issue edit P-1 -d "$(cat desc.md)"', '/work'),
    ['/work/desc.md'],
  );
});

test('extractFilePaths: -F - は標準入力なので除く', () => {
  assert.deepEqual(extractFilePaths("git commit -F - <<'EOF'", '/work'), []);
});

test('hasJapanese: 日本語の有無を判定する', () => {
  assert.equal(hasJapanese('fix typo'), false);
  assert.equal(hasJapanese('修正'), true);
  assert.equal(hasJapanese('カナ'), true);
});

test('main: コマンドの違反で ask を返す', async () => {
  const out = JSON.parse(await main(hookInput('git commit -m "次を確認しました"'), CONFIG_DIR));
  const h = out.hookSpecificOutput;
  assert.equal(h.hookEventName, 'PreToolUse');
  assert.equal(h.permissionDecision, 'ask');
  assert.match(h.permissionDecisionReason, /下記を確認/);
  assert.match(h.additionalContext, /下記を確認/);
});

test('main: --body-file の違反で ask を返し、ファイルのパスを示す', async () => {
  const body = tmpFile('body.md', '設定値が既定で OFF になっていること\n');
  const out = JSON.parse(
    await main(hookInput(`gh pr create --title "修正" --body-file ${body}`), CONFIG_DIR),
  );
  assert.equal(out.hookSpecificOutput.permissionDecision, 'ask');
  assert.ok(out.hookSpecificOutput.permissionDecisionReason.includes(body));
});

test('main: 存在しないファイルは飛ばし、違反がなければ何も返さない', async () => {
  const out = await main(
    hookInput('gh pr create --title "修正します" --body-file /nonexistent/body.md'),
    CONFIG_DIR,
  );
  assert.equal(out, '');
});

test('main: 対象外のコマンドでは何も返さない', async () => {
  assert.equal(await main(hookInput('grep "既定の" x'), CONFIG_DIR), '');
});

test('main: 日本語がなければ何も返さない', async () => {
  assert.equal(await main(hookInput('git commit -m "fix"'), CONFIG_DIR), '');
});

test('main: 壊れた JSON では何も返さない', async () => {
  assert.equal(await main('{not json', CONFIG_DIR), '');
});

test('main: textlint を読み込めなければ何も返さない', async () => {
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-lint-empty-'));
  assert.equal(await main(hookInput('git commit -m "次を確認しました"'), empty), '');
});

test('main: インラインコードの中は対象にしない', async () => {
  const body = tmpFile('body.md', '`既定の` という語を辞書に入れます。\n');
  const out = await main(hookInput(`gh pr create --title "辞書" --body-file ${body}`), CONFIG_DIR);
  assert.equal(out, '');
});

// --- 最終レビューの指摘への対応 ---

test('isTargetCommand: 環境変数の前置き、グローバルオプション、then の後も対象にする', () => {
  for (const cmd of [
    'HUSKY=0 git commit -m "x"',
    'GH_TOKEN=x gh pr create --title t',
    'git --no-pager commit -m "x"',
    'git -C "my repo" commit -m "x"',
    'if true; then git commit -m "x"; fi',
  ]) {
    assert.equal(isTargetCommand(cmd), true, cmd);
  }
});

test('isTargetCommand: 引用符やヒアドキュメントの中の文字列では対象にしない', () => {
  for (const cmd of [
    'echo "メモ; git commit 既定の"',
    "cat > run.sh <<'EOF'\ncd sub; git commit -F m.txt\nEOF",
  ]) {
    assert.equal(isTargetCommand(cmd), false, cmd);
  }
});

test('extractFilePaths: git -C と cd ...; を反映して相対パスを解決する', () => {
  assert.deepEqual(extractFilePaths('git -C sub commit -F msg.txt', '/work'), ['/work/sub/msg.txt']);
  assert.deepEqual(extractFilePaths('cd sub; git commit -F msg.txt', '/work'), ['/work/sub/msg.txt']);
});

test('main: 辞書の読み込みに失敗したら systemMessage で知らせる', async () => {
  const broken = fs.mkdtempSync(path.join(os.tmpdir(), 'ja-lint-broken-'));
  fs.symlinkSync(path.join(CONFIG_DIR, 'node_modules'), path.join(broken, 'node_modules'));
  fs.writeFileSync(path.join(broken, 'package.json'), '{}');
  fs.copyFileSync(path.join(CONFIG_DIR, '.textlintrc.json'), path.join(broken, '.textlintrc.json'));
  fs.writeFileSync(
    path.join(broken, 'prh.yml'),
    'version: 1\nrules:\n  - expected: 下記\n    pattern: 次\n    specs:\n      - from: 次\n        to: 違う\n',
  );
  const out = JSON.parse(await main(hookInput('git commit -m "次を確認しました"'), broken));
  assert.match(out.systemMessage, /ja-lint/);
  assert.equal(out.hookSpecificOutput, undefined);
});

test('buildOutput: 承認後に届く additionalContext は承認されたことを前提にする', async () => {
  const out = JSON.parse(await main(hookInput('git commit -m "次を確認しました"'), CONFIG_DIR));
  const h = out.hookSpecificOutput;
  assert.match(h.additionalContext, /承認/);
  assert.match(h.permissionDecisionReason, /却下/);
});
