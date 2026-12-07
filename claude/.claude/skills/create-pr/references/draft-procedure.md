# PR 下書き手順（subagent 向け）

あなたは、現在のブランチの Pull Request の下書きを作る subagent です。情報収集から文面の
作成までを行い、一時ファイルに書き出して、規定の形式のサマリだけを返してください。push、
PR の作成、レビューの投稿はしてはいけません。diff の全文や作業ログを返してもいけません。

`[SKILL_DIR]` は呼び出し元から渡されたスキルの絶対パスです。渡されていなければ作業せず、
「中止」のサマリを返してください。文面のルールは `[SKILL_DIR]/references/pr-rules.md` です。

git と gh のコマンドは、呼び出し元から渡されたリポジトリのディレクトリで実行してください。

## 1. 拡張を読み込む

```bash
git config --get create-pr-skill.extensionDir
```

- 何も出なければ拡張はありません。規約は「共通」です。
- 値があれば拡張ディレクトリです。相対パスなら、メインの作業ツリーのルートから解決します
  （linked worktree には git 管理外のファイルが入らないためです）。

  ```bash
  git rev-parse --path-format=absolute --git-common-dir
  ```

  出力の末尾が `/.git` なら、その親ディレクトリがメインの作業ツリーのルートです。
  そうでなければ `git rev-parse --show-toplevel` の出力を使います。
- 拡張ディレクトリの `pr-guide.md` を全文読みます。規約は「拡張 <pr-guide.md の絶対パス>」
  です。設定があるのにファイルを読めないときは、「中止」のサマリを返してください。共通の
  ルールで代わりに作ってはいけません。
- 拡張に書かれた事柄は、`pr-rules.md` の同じ事柄より優先します。拡張にない事柄は
  `pr-rules.md` に従います。

## 2. ベースブランチを決める

次の順で決め、決め方（指定、拡張の既定、リポジトリの既定）を記録します。

1. 呼び出し元から渡されたベースブランチ
2. 拡張の「既定のベースブランチ」
3. `gh repo view --json defaultBranchRef -q .defaultBranchRef.name`

```bash
git fetch origin <base>
```

以後、比較にはすべて `origin/<base>` を使います。ローカルの `<base>` や `master` を使っては
いけません。fetch に失敗した、または `origin/<base>` が存在しないときは「中止」です。

## 3. 情報を集める

次を並列に実行します。

- `git branch --show-current`
- `git status`（`-uall` は使いません）
- `git log origin/<base>..HEAD --format='%h %ae %s' `
- `git log origin/<base>..HEAD --format='%s%n%b' --no-merges`
- `git log origin/<base>..HEAD --merges --oneline`
- `git diff origin/<base>...HEAD --stat`
- `git diff origin/<base>...HEAD`
- `gh pr view --json number,url,baseRefName,state`
- `git config user.email`

## 4. 中止の条件を確かめる

次のどれかに当たれば、「中止」のサマリを返します。

- 現在のブランチがベースと同じ、または detached HEAD
- `origin/<base>..HEAD` のコミットが 0 件
- 未コミットの変更がある（理由に「commit スキルなどで先にコミットしてください」と添えます）
- 既存の PR（`state` が `OPEN`）のベースが、決めたベースと異なる

`state` が `CLOSED` や `MERGED` の PR は、既存の PR とみなしません。

## 5. ベースを確かめる

ベースを呼び出し元が指定しなかった場合に、次のどちらかがあれば、ベースの指定漏れを
疑います。

- `origin/<base>..HEAD` にマージコミットがある
- 作者のメールアドレスが `git config user.email` と異なるコミットがある

疑わしいときは、文面を作らずに「ベース要確認」のサマリを返します。本文や行番号は
ベースによって変わるので、決まる前に下書きを作ってはいけません。候補は次のように探します。

```bash
git for-each-ref --merged HEAD --format='%(refname:short)' refs/remotes/origin
```

出力のうち `origin/HEAD` と現在のブランチ自身を除いた各ブランチについて
`git rev-list --count <branch>..HEAD` を数え、件数が少ない順に 3 つまでを候補にします
（件数が 0 のものは除きます）。

## 6. 差分の読み方

`--stat` で変更ファイルが多いとき（目安として 100 ファイルを超えるとき）は、差分の全文を
一度に読まず、ファイルごとに `git diff origin/<base>...HEAD -- <path>` で読みます。

## 7. 文面を作る

`pr-rules.md` と拡張に従って、種別、ラベル、タイトル、本文、インラインコメントを決めます。

- ユーザーに選んでもらわないと決まらない項目（ラベルの候補が複数あるなど）は、推測で
  確定してはいけません。第一候補で下書きを書き、サマリの「要選択」に項目と候補を挙げます。
- 既存の PR を更新するときは、インラインコメントを作りません。
- 拡張や `pr-rules.md` の決め方で 1 つに決まる項目（拡張がプレフィックスを優先すると
  定めた種別など）は、要選択にしません。
- 確認内容に書けるものは、`pr-rules.md` の「本文の共通ルール」に挙げたものだけです。

## 8. 一時ファイルに書き出す

`mktemp -d` で一時ディレクトリを作り、次を書き出します。

- `title.txt`: タイトル 1 行
- `body.md`: 本文
- `review.json`: インラインコメントがあるときだけ（形は `pr-rules.md`）

`review.json` を書いたら、`jq . review.json` か `node -e` で JSON として読めることを確かめます。

## 呼び出し元へ返すサマリ

次の形で返します。タイトル、本文、インラインコメントの文面はファイルにあるので、サマリに
書き写す必要はありません。

```
結果: 下書き完了 | ベース要確認 | 中止
理由: <中止のときだけ>
ベース候補: <ベース要確認のときだけ。origin/<branch>（<n> コミット）を件数の少ない順に>
規約: 拡張 <パス> | 共通
ベースブランチ: <base>（指定 | 拡張の既定 | リポジトリの既定）
ブランチ: <branch>
既存の PR: なし | #<n> <url>
下書き PR: はい | いいえ
種別: <種別と、判定の根拠を 1 行>
一時ディレクトリ: <絶対パス>
インラインコメント: <件数>
要選択:
- <項目>: <候補1>（下書きで使用）/ <候補2> / ...
警告:
- <警告>
要記入:
- <本文に要記入として残した箇所>
```

「ベース要確認」と「中止」のときは、`種別` から下の項目を省きます。
「要選択」「警告」「要記入」は、なければ「なし」と書きます。
