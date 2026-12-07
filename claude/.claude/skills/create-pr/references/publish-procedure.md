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
レビュー全体のコメントを付けずに、コメントを 1 つのレビューにまとめるため、保留中の
レビューを作ってから、本文なしで提出します。

```bash
# 保留中のレビューを作る（event を送らないと PENDING になる）
review_id=$(gh api repos/{owner}/{repo}/pulls/<n>/reviews --method POST \
  --input <dir>/review.json -q .id)
# 本文なしで提出する
gh api repos/{owner}/{repo}/pulls/<n>/reviews/$review_id/events --method POST \
  -f event=COMMENT
```

`{owner}` と `{repo}` は `gh` がカレントのリポジトリから埋めます。PR を作り直しては
いけません。失敗したときは次のようにします。

- 作成で失敗した（行が差分の外にある、すでに自分の保留中のレビューがある、など）:
  保留中のレビューは作られていません。PR は作成済みであることと、エラーの内容、投稿
  できなかったコメントのファイルと行を報告します。
- 提出で失敗した: 作った保留中のレビューを
  `gh api repos/{owner}/{repo}/pulls/<n>/reviews/$review_id --method DELETE` で削除してから、
  同じように報告します。

## 4. 報告する

次を報告します。

- PR の URL（作成か更新か）
- 投稿したインラインコメントの件数
- 本文に残った要記入（あれば。ユーザーが GitHub 上で書き足すため）
