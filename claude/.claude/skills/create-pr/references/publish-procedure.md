# PR の公開手順

ユーザーがプレビューを承認した後にだけ実行します。`<dir>` は下書きの一時ディレクトリです。

## 1. push する

```bash
git push -u origin <branch>
```

push が拒否されたら、止めてユーザーに報告します。force push は、ユーザーが明示的に
求めたときだけ行います。

## 2. PR を作成または更新する

既存の PR がなければ作成します（下書き PR なら `--draft` を付けます）。

```bash
gh pr create --base <base> --title "$(cat <dir>/title.txt)" --body-file <dir>/body.md
```

既存の PR があれば、タイトルと本文を更新します。

```bash
gh pr edit <n> --title "$(cat <dir>/title.txt)" --body-file <dir>/body.md
```

ラベルやレビュアーは付けません。

## 3. インラインコメントを投稿する

`<dir>/review.json` があるときだけ実行します。PR の番号は手順 2 の出力の URL から取ります。

```bash
gh api repos/{owner}/{repo}/pulls/<n>/reviews --method POST --input <dir>/review.json
```

`{owner}` と `{repo}` は `gh` がカレントのリポジトリから埋めます。失敗したら（行が差分の
外にあるなど）、PR は作成済みであることと、エラーの内容、投稿できなかったコメントの
ファイルと行を報告します。PR を作り直してはいけません。

## 4. 報告する

次を報告します。

- PR の URL（作成か更新か）
- 投稿したインラインコメントの件数
- 本文に残った要記入（あれば。ユーザーが GitHub 上で書き足すため）
