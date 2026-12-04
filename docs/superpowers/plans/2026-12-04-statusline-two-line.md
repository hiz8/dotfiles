# statusline 二行表示と effort 表示 Implementation Plan

> **エージェント実行者へ:** 必須サブスキル: この計画書をタスクごとに実装するには、superpowers:subagent-driven-development（推奨）または superpowers:executing-plans を使ってください。ステップの追跡にはチェックボックス（`- [ ]`）構文を使います。

**Goal:** ステータスラインのモデル名を `Opus 5.5 (medium)` 形式にし、一行に収まらないときだけ二行で表示する。

**Architecture:** `claude/.claude/statusline.sh` だけを変更する。jq で `effort.level` を追加で取り出し、モデル表示を組み替える。最後の出力部で、色付けのコードを除いた一行版の表示幅を `wc -L` で測り、`COLUMNS - 4` を超えるなら `info` と `usage` を改行で分ける。

**Tech Stack:** POSIX sh, jq, sed, GNU coreutils `wc -L`

**Spec:** `docs/superpowers/specs/2026-12-04-statusline-two-line-design.md`

## Global Constraints

- `/bin/sh`（POSIX sh）で書く。bash 固有の構文は使わない。
- jq の呼び出しは 1 回のまま。
- 横幅は環境変数 `COLUMNS` から読む。一行で出せる条件は「表示幅 <= COLUMNS - 4」。
- ESC 文字は `esc=$(printf '\033')` で作る。`sed` で `\x1b` は使わない。
- effort は `effort.level` の値をそのまま小文字で表示する。括弧の部分もモデル名と同じシアン（`\033[36m`）にする。
- 色分けルール（50% / 80%）と項目の並び順は変えない。
- このリポジトリには自動テストがない。検証は下記の手動コマンドで行う。

## Review Focus

1. `COLUMNS` が未設定または空 — 今と同じ一行で出力する。
2. `COLUMNS` が数字以外（`abc`、`80x`）— 一行で出力し、エラー出力を出さない。
3. `effort` がない、または `null` — `Opus 5.5` だけを表示し、空の `()` を出さない。
4. 利用量が何もない（`usage` が空）状態で横幅が狭い — 区切りも改行も出さず一行で出力する。
5. 極端に狭い横幅（`COLUMNS=10`、`COLUMNS - 4` が負）— エラーにならず二行で出力する。

---

## 共通の検証用コマンド

各タスクで使う。作業ディレクトリはリポジトリのルート。
git 管理外のフォルダ名 `proj` を使い、ブランチの表示を出さないことで出力を固定する。

```sh
S=/tmp/claude-1000/s/265077469481/scratchpad
mkdir -p "$S/proj"
esc=$(printf '\033')
# $1: JSON。標準出力は色付けを除いたもの。
run() { printf '%s' "$1" | sh claude/.claude/statusline.sh | sed "s/${esc}\[[0-9;]*m//g"; echo; echo ---; }
FULL='{"model":{"display_name":"Opus 5.5"},"effort":{"level":"medium"},"workspace":{"current_dir":"'"$S/proj"'"},"context_window":{"used_percentage":12.3},"rate_limits":{"five_hour":{"used_percentage":45,"resets_at":1800000000},"seven_day":{"used_percentage":60}}}'
```

`FULL` の一行版は `Opus 5.5 (medium) 📂 proj | ctx: 12% 現在: 45% (HH:MM) 今週: 60%` で、表示幅は 64。
（HH:MM の値はタイムゾーンで変わるが、幅は常に 5。）

### Task 1: モデル名を `名前 (effort)` 形式にする

**Files:**
- Modify: `claude/.claude/statusline.sh`（jq の呼び出し部と、`info` の組み立て部）

**Interfaces:**
- Produces: シェル変数 `effort`（`effort.level` の文字列、なければ空）

- [ ] **Step 1: 現状を確認する（失敗の確認）**

Run: `run "$FULL"`（共通の検証用コマンドを読み込んだシェルで。以下同じ）
Expected: 先頭が `[Opus 5.5]` で、`(medium)` がない。

- [ ] **Step 2: 実装する**

- 変数の初期化行に `effort=""` を加え、jq に `@sh "effort=\(v(.effort.level))",` を加える。
- モデル部分を、`effort` があれば `printf '\033[36m%s (%s)\033[00m' "$model" "$effort"`、なければ `printf '\033[36m%s\033[00m' "$model"` にする（角括弧を除く）。

- [ ] **Step 3: 検証する**

Run:
```sh
run "$FULL"
run "$(printf '%s' "$FULL" | jq -c 'del(.effort)')"
run "$(printf '%s' "$FULL" | jq -c '.effort=null')"
```
Expected（COLUMNS 未設定なので常に一行）:
1. `Opus 5.5 (medium) 📂 proj | ctx: 12% 現在: 45% (HH:MM) 今週: 60%`
2. `Opus 5.5 📂 proj | ctx: …`（`()` なし）
3. 2 と同じ

- [ ] **Step 4: コミットする**（commit スキルを使う）

### Task 2: 収まらないときだけ二行で出力する

**Files:**
- Modify: `claude/.claude/statusline.sh`（末尾の出力部と、冒頭のコメント）

**Interfaces:**
- Consumes: 既存の変数 `info`、`usage`

- [ ] **Step 1: 現状を確認する（失敗の確認）**

Run: `COLUMNS=67 run "$FULL"`
Expected: 一行のまま（二行にならない）。

- [ ] **Step 2: 実装する**

出力部を次のロジックに置き換える。

- `info` と `usage` の両方が空でないときだけ判定する。片方が空なら、今と同じく連結して一行で出す。
- `COLUMNS` が空、または数字以外を含む（`case "$COLUMNS" in ''|*[!0-9]*)`）なら一行で出す。
- 一行版 `line=$(printf '%s | %s' "$info" "$usage")` から色付けのコードを除き、`wc -L` で幅を測る。`wc -L` が失敗する、または結果が数字でないなら一行で出す（`2>/dev/null` でエラー出力を抑える。`wc` の出力の前後の空白は除く）。
- 幅 `<=` `COLUMNS - 4` なら `printf '%s' "$line"`、超えるなら `printf '%s\n%s' "$info" "$usage"`。

冒頭のコメントの出力形式の説明を、新しいモデル表示（`{モデル名} ({effort})`、effort がなければ括弧ごと省略）と、二行に分ける条件（`COLUMNS - 4` を超えたら `|` の位置で分ける。`COLUMNS` や `wc -L` が使えなければ一行）に合わせて書き直す。

- [ ] **Step 3: 検証する**

Run:
```sh
COLUMNS=68 run "$FULL"
COLUMNS=67 run "$FULL"
run "$FULL"
COLUMNS=abc run "$FULL"
COLUMNS=10 run "$FULL"
COLUMNS=10 run '{"model":{"display_name":"Opus 5.5"},"workspace":{"current_dir":"'"$S/proj"'"}}'
COLUMNS=10 run '{"context_window":{"used_percentage":90}}'
```
Expected:
1. 一行（境界: 64 <= 64）
2. 二行。1 行目 `Opus 5.5 (medium) 📂 proj`、2 行目 `ctx: 12% 現在: 45% (HH:MM) 今週: 60%`
3. 一行（COLUMNS 未設定）
4. 一行で、エラー出力なし
5. 二行で、エラー出力なし
6. 一行 `Opus 5.5 📂 proj`（usage が空）
7. 一行 `ctx: 90%`（info が空）

- [ ] **Step 4: 実際の Claude Code で確認する**

`./install.sh` は不要（`~/.claude/statusline.sh` はこのファイルへのシンボリックリンク）。
ユーザーに、ターミナルの横幅を広げた状態と狭めた状態でステータスラインが一行／二行に切り替わるか、`Opus 5.5 (medium)` の形で表示されるかを確認してもらう。

- [ ] **Step 5: コミットする**（commit スキルを使う）
