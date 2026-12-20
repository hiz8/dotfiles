-- nvim の設定の入口。各ファイルを順に読み込む。
-- leader キーは、プラグインを読み込む前に決めておく必要がある。
vim.g.mapleader = " "
vim.g.maplocalleader = " "

require("config.options")
require("config.keymaps")
require("config.diagnostics")
require("config.lazy")
