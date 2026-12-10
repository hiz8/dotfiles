# dotfiles

Personal dotfiles for WSL2 / Linux.

## インストール

もし GNU Stow が未インストールであれば先にインストールする。

```sh
sudo apt install stow
```

GNU Stow がインストール済みであれば `install.sh` で dotfiles パッケージをインストールする。

```sh
cd /path/to/dotfiles
./install.sh            # すべてのパッケージを stow する
./install.sh bash git   # 特定のパッケージを指定することも可能
```

このリポジトリは `$HOME` 直下に置く必要はないため、`install.sh` は常に
`--target="$HOME"` を Stow に渡す。

## パッケージ

| パッケージ | リンク先                                           |
| ---------- | -------------------------------------------------- |
| `bash`     | `~/.bashrc`, `~/.profile`                          |
| `git`      | `~/.gitconfig`, `~/.config/git/{ignore,fsmonitor}` |
| `vim`      | `~/.vimrc`                                         |
| `claude`   | `~/.claude/` 配下の Claude Code 設定               |
| `textlint` | `~/.config/textlint/`                              |

`claude` パッケージが追跡するのは編集可能な設定 (`CLAUDE.md`、`settings.json`、
`commands/`、`hooks/`、`skills/`) のみであり、ランタイム状態や秘密情報（`history.jsonl`、
`projects/`、`sessions/`、`.credentials.json` など）は管理の対象外とし、
`~/.claude/` 内に残す。

### `git` パッケージのマシン固有設定

`git/.gitconfig` には `user.name` / `user.email` を含めない。`user.useConfigOnly = true`
にしているので、未設定のままではコミットできない。マシンごとに `~/.gitconfig.local`
（管理対象外）を作成し、末尾の `[include]` から読み込ませる。

```ini
# ~/.gitconfig.local
[user]
	name = your-name
	email = you@example.com
[url "git@github.com:"]
	insteadOf = https://github.com/
```

ディレクトリによってアカウントを切り替えたい場合は、`~/.gitconfig.local` の中で
`[includeIf "gitdir:~/path/"]` を使う。

グローバルな ignore ファイル（`~/.config/git/ignore`）は 1 つしか読まれないため、
汎用的なパターンだけをここに置く。特定のリポジトリだけで使うパターンは、そのリポジトリの
`.git/info/exclude` に書く。

`git/.gitconfig` は Git 2.56 以降を前提とする（`includeIf "worktree:"`、
`blame.ignoreRevsFile` の `:(optional)` などを使っている）。古い git では
`git blame` がエラーになるなど、一部の設定が期待どおりに動かない。

作業ツリーが `~/work/` 配下にあるリポジトリでは、`includeIf "worktree:"` で
`~/.config/git/fsmonitor` を読み込み、組み込みの fsmonitor（`core.fsmonitor`）と
`core.untrackedCache` を有効にする。デーモンがリポジトリごとに常駐するため、
グローバルには有効にしない。`/mnt/c` など Windows 側のドライブにあるリポジトリは
`~/work/` の外に置く。デーモンの状態は `git fsmonitor--daemon status` で確認できる。

整形だけのコミットなどを `git blame` で無視したい場合は、リポジトリのルートに
`.git-blame-ignore-revs` を置き、無視したいコミットの完全なハッシュを 1 行に 1 つずつ書く。
ファイルがないリポジトリでは何も起きない。

> **既存の `~/.claude` を移行する場合:** Claude Code は既にそこに実ファイルを
> 保持しているため、単純な `./install.sh claude` は競合する。そのため代わりに既存の
> ファイルをパッケージへ取り込む（内容は同一なので diff はクリーンなままとなる）。
>
> ```sh
> stow --target="$HOME" --adopt claude
> git diff   # 何も変わっていないことを確認する
> ```

### `textlint` パッケージ

Claude Code の hook（`~/.claude/hooks/ja-lint.mjs`）が使う、日本語表記の辞書
（`prh.yml`）と textlint 一式を置く。Claude が実行する `git commit`、`gh pr` / `gh issue` の
create・edit・comment、`bee` に辞書と異なる表記があると、hook が実行を止め、違反の一覧を
Claude に返す。Claude は表記を直して実行し直す。ユーザーの操作は要らない。

辞書の誤一致と Claude が判断したときは、同じ内容を 10 分以内に出し直せば 1 回だけ通る。
その場合、Claude はどの表記をなぜ誤一致と判断したかを返答で伝える。

`node_modules` は管理の対象外なので、stow した後に依存をインストールする。

```sh
./install.sh textlint
(cd ~/.config/textlint && npm ci)
```

インストールしていない環境では、hook は何もしない。表記を足すときは `prh.yml` に
ルールと `specs` を追加する。辞書や設定を読み込めないときは、チェックせずにその旨を表示する。

### `$HOME` にある既存ファイル

Stow は `$HOME` に既に存在する実ファイルを上書きしない。例えば実ファイルの `~/.bashrc`
が既にある場合は、下記のように先にバックアップを取る。

```sh
mv ~/.bashrc ~/.bashrc.bak
```

もしくは Stow に **adopt** させる。これは既存ファイルをパッケージへ移動し、
シンボリックリンクに置き換えるので、実行後に diff を確認する。

```sh
stow --target="$HOME" --adopt bash
git diff   # 取り込んだ内容が期待どおりか確認する
```

## プラグイン

Stow の対象外である `plugins/` 配下に、Claude Code プラグインを置いている。
リポジトリ直下の `.claude-plugin/marketplace.json` が marketplace `hiz-dotfiles` を定義する。

| プラグイン    | 内容                                 |
| ------------- | ------------------------------------ |
| `superpowers` | superpowers v7.0.2 の日本語訳版      |

導入手順と更新手順は [plugins/superpowers/README.md](plugins/superpowers/README.md)
を参照する。

## アンインストール

```sh
stow --target="$HOME" -D bash git vim
```

## 新しい dotfile の追加

各トップレベルディレクトリは `$HOME` のレイアウトを反映した Stow の _パッケージ_
であり、stow するとそれらのファイルが所定の場所にシンボリックリンクされる。  
（例: `bash/.bashrc` → `~/.bashrc`）

新しく追加する場合は下記を実行する。

1. `$HOME` 配下の配置場所を反映したパッケージディレクトリを作成する
   例: `tmux/.tmux.conf`。
2. 設定ファイルをそこへ移動する
3. `./install.sh tmux` を実行する
