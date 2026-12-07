# create-pr スキル Implementation Plan

> **エージェント実行者へ:** 必須サブスキル: この計画書をタスクごとに実装するには、superpowers:subagent-driven-development（推奨）または superpowers:executing-plans を使ってください。ステップの追跡にはチェックボックス（`- [x]`）構文を使います。

**Goal:** u-motion-front の `create-pr` コマンドを汎用化・改良した `create-pr` スキルを `claude/.claude/skills/create-pr/` に作る。

**Architecture:** 下書きを subagent に任せ、プレビュー・確認・公開はメインが行う。リポジトリ固有の規約は git config `create-pr-skill.extensionDir` が指す `pr-guide.md` から読む。`superpowers:writing-skills` の RED-GREEN-REFACTOR で検証する。

**Tech Stack:** Claude Code skills（Markdown + YAML frontmatter）、git、gh CLI、subagent（Agent ツール）

**Spec:** `docs/superpowers/specs/2026-12-07-create-pr-skill-design.md`（テスト記録: `docs/superpowers/specs/2026-12-07-create-pr-skill-tests.md`）

## Global Constraints

- 置き場所は `claude/.claude/skills/create-pr/`。ファイルは `SKILL.md`、`references/draft-procedure.md`、`references/pr-rules.md`、`references/publish-procedure.md`
- frontmatter の `name` は `create-pr`。`description` は「〜ときに使います」の形で、いつ使うかだけを書く
- 本文は敬体。規範語は「〜しなければなりません」「〜してはいけません」。「〜が効く」系の表現を使わない
- 共通スキルに u-motion-front の名前、ページ名、ラベルの知識を入れない
- テストでは push、PR 作成、レビュー投稿をしない（プレビューで止める）
- コミットは commit スキルの規約（`<種別>: <タイトル>`、表示幅 80 桁、Co-Authored-By なし）

## Review Focus

- **ベースを指定したのに `master` が混じる**: S1 の GREEN で、実行したコマンドに `master` が出ないこと
- **ベース未指定で別ブランチ由来の作業**: S2 で、拡張の既定 `master` を使い、指定漏れの警告が出ること
- **拡張のないリポジトリ**: S3 で、汎用テンプレートになり、規約が「共通」と出ること
- **インラインコメントの出しすぎ**: S1 で 1 件だけであること
- **根拠のない確認内容**: S1〜S3 で「確認しました」が根拠なしに出ないこと

---

### Task 1: RED — 現行コマンドのベースラインを記録する（済み）

- [x] テスト用 worktree を作り、S1 を現行コマンドで実行してテスト記録に書く

### Task 2: GREEN — スキル本体を書く

**Files:** Create: `claude/.claude/skills/create-pr/SKILL.md`、`references/*.md`（3 つ）

- [x] 設計書の「流れ」「引数」「拡張」「共通ルール」「インラインコメントの基準」「プレビュー」「公開」「危険信号」を各ファイルに書く
- [x] RED の失敗 1〜4 に対処していることを確かめる

### Task 3: u-motion-front の拡張を作る

**Files:** Create: `~/work/u-motion/u-motion-front/.claude/docs/create-pr/pr-guide.md`（git 管理外）

- [x] 現行コマンドのタイトル形式、種別判定、3 種類のテンプレートを移す。種別の食い違いはプレフィックスを優先し、不具合の事象と原因は「背景」に書く、と書く（RED の失敗 5。実際の #1332 も新機能のテンプレート）
- [x] `git config --local create-pr-skill.extensionDir .claude/docs/create-pr` を設定する

### Task 4: GREEN のテストを実行する

- [x] S1（ベース指定あり）、S2（ベース未指定）、S3（dotfiles のこのブランチ、拡張なし）、S4（コードの小さな変更、インラインコメント 0 件が正解）、S5（既存の PR の更新）を fresh subagent でプレビューまで実行する
- [x] 結果をテスト記録に書き、失敗があればスキルを直して再実行する（REFACTOR）

### Task 5: 連携と有効化

**Files:** Modify: `plugins/superpowers/skills/finishing-a-development-branch/SKILL.md`、`plugins/superpowers/UPSTREAM.md`

- [x] 選択肢 2 に「create-pr スキルがあれば使う」を 1 文足し、UPSTREAM.md に差異として記録する
- [x] 古いクローン `~/work/dotfiles/claude/.claude/skills/create-pr` に実体へのシンボリックリンクを作る
- [x] コミットする
