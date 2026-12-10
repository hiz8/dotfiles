# 日本語表記チェック hook Implementation Plan

> **エージェント実行者へ:** 必須サブスキル: この計画書をタスクごとに実装するには、superpowers:subagent-driven-development（推奨）または superpowers:executing-plans を使ってください。ステップの追跡にはチェックボックス（`- [ ]`）構文を使います。

**Goal:** Claude が実行する `git commit`、`gh pr|issue create|edit|comment`、`bee` の日本語を、prh の辞書で実行前にチェックし、違反があればユーザーに確認を出す。

**Architecture:** 辞書と textlint 一式を新しい Stow パッケージ `textlint`（`~/.config/textlint/`）に置く。Claude Code の PreToolUse（matcher: `Bash`）から `~/.claude/hooks/ja-lint.mjs` を呼び、対象コマンドの文字列と、そこで指定された本文ファイルを textlint の Node API でチェックする。違反があれば `permissionDecision: "ask"` を返す。

**Tech Stack:** Node.js v24（Volta）、textlint 16.x、textlint-rule-prh 6.x、`node:test`

**Spec:** `docs/superpowers/specs/2026-12-10-ja-lint-hook-design.md`

## Global Constraints

- Stow パッケージ内のパスは `$HOME` からの相対パス。`install.sh` は変更しない。
- `node_modules` は追跡しない。`package-lock.json` は追跡する。インストールは `npm ci --prefix ~/.config/textlint`。
- 自動修正（`--fix`）はしない。
- textlint を読み込めないとき、stdin の JSON が壊れているとき、対象外のコマンドのときは、何も出力せず exit 0。
- 日本語（ひらがな・カタカナ・漢字）を 1 文字も含まない文章は、textlint を読み込まずに終える。
- スクリプト側にチェックを飛ばす仕組み（環境変数など）は作らない。
- `~/.claude/settings.json` はこの PC ではリポジトリにつながっていない実ファイル。追跡中の `claude/.claude/settings.json` を変えたうえで、同じ内容を手で反映する。

## Review Focus

1. `--body-file` などで指定されたファイルが存在しない・読めない — 例外で落ちず、そのファイルを飛ばしてコマンド文字列だけをチェックする。
2. 相対パスのファイル指定 — hook 入力のトップレベル `cwd` を基準に解決する。
3. `git commit -F -`（ヒアドキュメントで標準入力から渡す）— `-` はファイルとして読まず、コマンド文字列に含まれる本文をチェックする。
4. 本文中のコードブロックやインラインコード — Markdown として解析し、コード部分は辞書の対象にしない（拡張子 `.md` で lint する）。
5. 対象外のコマンドに辞書の語が含まれる（`grep "既定の" ...` など）— 確認を出さない。

---

## ファイル構成

| ファイル | 役割 |
|----------|------|
| `textlint/.config/textlint/package.json` | textlint と textlint-rule-prh の依存（バージョン固定） |
| `textlint/.config/textlint/package-lock.json` | 依存の固定 |
| `textlint/.config/textlint/.textlintrc.json` | prh ルールだけを有効にし、`prh.yml` を指す |
| `textlint/.config/textlint/prh.yml` | 表記の辞書 |
| `.gitignore` | `node_modules/` を追加 |
| `claude/.claude/hooks/ja-lint.mjs` | hook 本体。純粋関数を export し、直接実行されたときだけ main を走らせる |
| `claude/.claude/hooks/ja-lint.test.mjs` | `node --test` のテスト |
| `claude/.claude/settings.json` | PreToolUse の登録 |
| `README.md` | パッケージ表と textlint のインストール手順 |
| `CLAUDE.md` | `textlint` パッケージの説明（npm ci が要ること） |
| `claude/.claude/skills/create-pr/references/pr-rules.md` | 辞書に移すルールの削除 |

---

### Task 1: textlint パッケージと辞書

**Files:**
- Create: `textlint/.config/textlint/package.json`, `package-lock.json`, `.textlintrc.json`, `prh.yml`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `~/.config/textlint/.textlintrc.json` と `~/.config/textlint/node_modules/textlint`。Task 2 はこのディレクトリを `configDir` として受け取る。

- [ ] **Step 1: パッケージを作る**

`package.json` は `"private": true`、`"type": "module"`、依存は `textlint@^16.1.4` と `textlint-rule-prh@^6.1.1`。`textlint/.config/textlint` で `npm install` して `package-lock.json` を作る。`.gitignore` に `node_modules/` を足す。

`.textlintrc.json`:

```json
{
  "rules": {
    "prh": { "rulePaths": ["./prh.yml"] }
  }
}
```

- [ ] **Step 2: 辞書を書く**

`prh.yml`（`version: 1`）。各ルールに `specs` を付ける。最低限、下記の言い換えと specs を含める。

| expected | 一致させる形（パターンは実装者が決める） | specs の例（from → to） |
|----------|------------------------------------------|-------------------------|
| 下記を確認 | 次を確認 | 次を確認しました → 下記を確認しました |
| 下記のとおり | 次のとおり、次の通り | 次のとおりです → 下記のとおりです |
| 下記の点 | 次の点 | 次の点を確認 → 下記の点を確認 |
| デフォルト | 既定で（直後の空白も含めて「デフォルト 」に） | 設定値が既定で OFF → 設定値がデフォルト OFF |
| デフォルト値 | 既定値 | 既定値を使う → デフォルト値を使う |
| デフォルトの | 既定の | 既定のブランチ → デフォルトのブランチ |
| ローカルにて | ローカルの画面で | ローカルの画面で確認 → ローカルにて確認 |

「次のバージョン」「次に」のような、箇条書きを指さない「次」に一致してはいけない。

- [ ] **Step 3: 辞書の specs と一致を確かめる**

Run（`textlint/.config/textlint` で）:
```bash
printf '次を確認しました。\n設定値が既定で OFF です。\n次のバージョンで直します。\n' > /tmp/ja-lint-sample.md
npx textlint /tmp/ja-lint-sample.md
```
Expected: 1 行目と 2 行目に `prh` のエラーが出て、3 行目には出ない。specs が誤っていれば textlint が起動時にエラーを出すので、それも出ないこと。

- [ ] **Step 4: コミットする**

`git add .gitignore textlint/` でコミットする（`node_modules` が含まれていないことを `git status` で確かめる）。

---

### Task 2: hook スクリプト

**Files:**
- Create: `claude/.claude/hooks/ja-lint.mjs`
- Test: `claude/.claude/hooks/ja-lint.test.mjs`

**Interfaces:**
- Consumes: Task 1 の `configDir`（既定は `path.join(os.homedir(), ".config/textlint")`）
- Produces（`ja-lint.mjs` から export）:
  - `isTargetCommand(command: string): boolean`
  - `extractFilePaths(command: string, cwd: string): string[]` — 絶対パスに解決済み。`-` は除く
  - `hasJapanese(text: string): boolean`
  - `lintSources(sources: {label: string, text: string}[], configDir: string): Promise<{label: string, line: number, message: string}[] | null>` — textlint を読み込めなければ `null`
  - `buildOutput(violations): object` — hook の JSON（違反 0 件なら `null`）
  - `main(stdinText: string, configDir?: string): Promise<string>` — 出力する文字列（なければ空文字）

- [ ] **Step 1: 失敗するテストを書く**

`ja-lint.test.mjs`（`node:test` と `node:assert/strict`）。lint を伴うテストは、リポジトリの `textlint/.config/textlint` を `configDir` に渡す。

- `isTargetCommand`:
  - true: `git commit -F /tmp/m.txt`、`git -C repo commit -m "x"`、`gh pr create --title t --body-file b.md`、`gh pr edit 3 --body x`、`gh issue comment 5 --body x`、`gh issue create -t t -F b.md`、`bee issue create -p P -d "$(cat d.md)"`、`cd repo && git commit -F m.txt`
  - false: `git log`、`gh pr view 3`、`gh api repos/x/y/pulls`、`grep "既定の" file`、`echo beehive`
- `extractFilePaths(cmd, "/work")`:
  - `git commit -F m.txt` → `["/work/m.txt"]`
  - `git commit --file=/tmp/m.txt` → `["/tmp/m.txt"]`
  - `gh pr create --title "$(cat /tmp/d/title.txt)" --body-file /tmp/d/body.md` → 2 件（`/tmp/d/title.txt`, `/tmp/d/body.md`）
  - `bee issue edit P-1 -d "$(cat desc.md)"` → `["/work/desc.md"]`
  - `git commit -F - <<'EOF'` → `[]`
- `hasJapanese`: `"fix typo"` → false、`"修正"` → true、`"カナ"` → true
- `main`:
  - 違反あり（`git commit -m "次を確認しました"`）→ 出力の JSON が `hookSpecificOutput.hookEventName === "PreToolUse"`、`permissionDecision === "ask"`、`permissionDecisionReason` と `additionalContext` の両方に「下記を確認」を含む
  - `--body-file` の一時ファイルにだけ違反がある → ask。理由にそのファイルのパスを含む
  - 存在しない `--body-file` と、違反のない日本語のコマンド → 空文字
  - 対象外コマンド `grep "既定の" x` → 空文字
  - 日本語なし `git commit -m "fix"` → 空文字
  - 壊れた JSON → 空文字（例外を投げない）
  - `configDir` に node_modules のない空の一時ディレクトリ → 空文字
  - 本文のインラインコード `` `既定の` `` だけに語がある `--body-file` → 空文字

- [ ] **Step 2: テストを実行して失敗することを確認する**

Run: `node --test claude/.claude/hooks/ja-lint.test.mjs`
Expected: FAIL（`ja-lint.mjs` がない）

- [ ] **Step 3: `ja-lint.mjs` を実装する**

- textlint は `createRequire(path.join(configDir, "package.json"))` で `textlint` を解決し、動的 `import()` する。v16 の `loadTextlintrc({ configFilePath, node_modulesDir })` と `createLinter({ descriptor })` を使い、各ソースを `linter.lintText(text, "input.md")` でチェックする。読み込みに失敗したら `null`。
- コマンド文字列そのものも 1 つのソース（label: `コマンド`）として lint する。
- 日本語を含むソースが 1 つもなければ textlint を読み込まない。
- `buildOutput` の文言:
  - `permissionDecisionReason`（ユーザー向け）: `日本語の表記が辞書（~/.config/textlint/prh.yml）と異なります。辞書の誤一致なら承認、直す場合は却下してください。` に続けて、`- <label> <line> 行目: <message>` を 1 件 1 行
  - `additionalContext`（Claude 向け）: `日本語の表記チェックで下記の違反が見つかりました。ユーザーが実行を却下した場合は、表記を直してから実行し直してください。` に続けて同じ一覧
- 直接実行されたとき（`import.meta.url` と `process.argv[1]` が一致）だけ、stdin を読み `main` の結果を stdout に書いて exit 0。どの例外でも exit 0。

- [ ] **Step 4: テストを実行して通ることを確認する**

Run: `node --test claude/.claude/hooks/ja-lint.test.mjs`
Expected: すべて PASS

- [ ] **Step 5: 速さを確かめる**

Run: `time (echo '{"tool_input":{"command":"git log"},"cwd":"/tmp"}' | node claude/.claude/hooks/ja-lint.mjs)`
Expected: 出力なし、0.2 秒程度以内（textlint を読み込まない）

- [ ] **Step 6: コミットする**

---

### Task 3: hook の登録とドキュメント

**Files:**
- Modify: `claude/.claude/settings.json`、`README.md`、`CLAUDE.md`

**Interfaces:**
- Consumes: Task 2 の `~/.claude/hooks/ja-lint.mjs`

- [ ] **Step 1: settings.json に登録する**

`hooks` に下記を足す（既存の Notification、Stop はそのまま）。

```json
"PreToolUse": [
  {
    "matcher": "Bash",
    "hooks": [{ "type": "command", "command": "node ~/.claude/hooks/ja-lint.mjs" }]
  }
]
```

Run: `node -e 'JSON.parse(require("fs").readFileSync("claude/.claude/settings.json","utf8"))'`
Expected: エラーなし

- [ ] **Step 2: README と CLAUDE.md に書く**

- README のパッケージ表に `textlint` → `~/.config/textlint/` を足し、インストール手順に `./install.sh textlint` の後に `npm ci --prefix ~/.config/textlint` が要ることを書く。辞書が `prh.yml` で、Claude Code の hook から使うことも 1〜2 行で書く。
- CLAUDE.md の「Commands」か「Architecture」に、`textlint` パッケージは stow のあと `npm ci` が要り、`node_modules` は追跡しないことを書く。

- [ ] **Step 3: コミットする**

---

### Task 4: create-pr スキルから辞書に移したルールを消す

**Files:**
- Modify: `claude/.claude/skills/create-pr/references/pr-rules.md`

- [ ] **Step 1: ルールを消す**

設計ドキュメントの「4. create-pr スキルから移すルール」のとおりにする。

- 消す: 「初期値を指すときは『既定』ではなく『デフォルト』と書きます」の項目
- 消す: 「箇条書きを指すときは『次』ではなく『下記』と書きます。」と「確認した場所は『ローカルの画面』ではなく『ローカル』と書きます。」の 2 項目
- 残す: 前置き文を短くするルール、括弧で条件を書き足さないルール、確認の細かな条件を書かないルール
- 括弧のルールの悪い例を `「ローカル（API は stg、テスト用のアカウント、読み取りのみ）にて下記を確認しました。」` にする。子の項目が 1 つになるなら、親の項目にまとめてよい

Run: `grep -n "既定\|ローカルの画面\|「次」" claude/.claude/skills/create-pr/references/pr-rules.md`
Expected: 出力なし

- [ ] **Step 2: コミットする**

---

### Task 5: この PC への反映と実機確認（ユーザーと一緒に行う）

- [ ] **Step 1: 反映する**

```bash
stow --target="$HOME" --restow --ignore='settings\.json' claude
./install.sh textlint
npm ci --prefix ~/.config/textlint
```

`claude/.claude/settings.json` の `PreToolUse` を `~/.claude/settings.json` の `hooks` に手で足す（ほかのキーは触らない）。

- [ ] **Step 2: 実機で確認する**

一時リポジトリ（`mktemp -d` で `git init`）で、本文が「次を確認しました。」のメッセージファイルを `git commit -F` で渡す。

Expected: ユーザーに確認が出て、理由に「下記を確認」が含まれる。ユーザーが却下したときに Claude 側に違反の一覧が見えるかも記録する。確認が出なければ、作業を止めてユーザーに報告する（設計ドキュメントの指示）。

- [ ] **Step 3: 結果をユーザーに報告する**
