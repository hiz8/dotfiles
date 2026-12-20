# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

Personal dotfiles for WSL2 / Linux, managed with **GNU Stow**. There is no build
step and no test suite — the "code" is config files plus a thin install wrapper.

## Commands

```sh
./install.sh            # stow every top-level package
./install.sh bash git   # stow only the named packages
stow --target="$HOME" -D bash git vim   # uninstall (remove symlinks)
```

`install.sh` always passes `--target="$HOME"` (the repo need not live in `$HOME`)
and uses `--restow`, so re-running it is idempotent and safe after editing files.

## Architecture: the Stow package convention

Each top-level directory is a Stow **package** whose internal layout mirrors
`$HOME`. Stowing a package symlinks its files into place:

- `bash/.bashrc` → `~/.bashrc`
- `git/.gitconfig` → `~/.gitconfig`
- `claude/.claude/settings.json` → `~/.claude/settings.json`

To add a new dotfile, create a package dir mirroring its `$HOME` location
(e.g. `tmux/.tmux.conf`), then run `./install.sh tmux`. This is the single most
important thing to get right: **file paths inside a package are relative to
`$HOME`, not to the repo root.**

`plugins/` (Claude Code plugins) and `docs/` (design and plan documents) are
**not** Stow packages. `install.sh` skips them when run without arguments and
rejects them when named explicitly.

## The `claude` package is selective

Claude Code keeps real runtime state and secrets in `~/.claude/`. This package
deliberately tracks **only editable configuration** — `CLAUDE.md`,
`settings.json`, `statusline.sh`, `commands/`, `hooks/`, and `skills/` — and must leave
runtime/secret files (`history.jsonl`, `projects/`, `sessions/`,
`.credentials.json`, …) untouched. When adding files here, never pull in runtime
state or credentials.

Because `~/.claude/` already contains real files, a plain `./install.sh claude`
conflicts. Adopt instead (contents are identical, so the diff stays clean):

```sh
stow --target="$HOME" --adopt claude
git diff   # confirm nothing changed
```

The same `--adopt` trick resolves any "existing real file in `$HOME`" conflict
for other packages too — it moves the existing file into the package and
replaces it with a symlink, so always review `git diff` afterward.

`claude/.claude/settings.json` registers this repo as the `hiz-dotfiles` plugin
marketplace via an **absolute path** (`/home/hiz/work/dotfiles`), because
Claude Code reads no user-level `settings.local.json` to hold a host-specific
value. Stow itself works from any location, but if the repo is cloned anywhere
else, the marketplace is not found and `superpowers@hiz-dotfiles` does not
load — update `extraKnownMarketplaces.hiz-dotfiles.source.path` to match.

## The `nvim` package

`nvim/.config/nvim/` is a Neovim config (lazy.nvim + mason.nvim) that was
verified as a set, so `~/.config/nvim` is a single symlink into the repo.
`lazy-lock.json` is tracked on purpose: `:Lazy update` rewrites it, and that
diff should be committed. Plugins and language servers themselves live in
`~/.local/share/nvim` and are not tracked. Host-specific values such as
`~/.config/herdr-nvim/config.toml` stay out of the repo.

## Conventions

- Machine-local overrides go in `*.local` files (gitignored) — keep them out of
  version control rather than editing tracked files with host-specific values.
- Skills/commands scoped under `claude/.claude/` are authored as agent-facing
  instructions; treat their wording precisely when editing.
