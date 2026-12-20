-- プラグインに依存しないキー割り当て
-- herdr-nvim が使うキー（<leader>e、<leader>E、<leader>fe、<leader>fE、<leader>a…）は使わない。
local map = vim.keymap.set

-- 検索の強調を消す
map("n", "<Esc>", "<cmd>nohlsearch<cr>", { desc = "検索の強調を消す" })

-- 保存（VS Code の Ctrl+S に相当）
map({ "n", "i", "x" }, "<C-s>", "<cmd>write<cr><esc>", { desc = "保存" })

-- エラー・警告
map("n", "<leader>xe", vim.diagnostic.open_float, { desc = "この行のエラーの詳細" })

-- 言語サーバーにつながったバッファだけで使うキー
-- （K：型情報、grn：名前の変更、gra：修正候補、grr：参照、gri：実装 は nvim の標準）
vim.api.nvim_create_autocmd("LspAttach", {
  callback = function(ev)
    map("n", "gd", vim.lsp.buf.definition, { buffer = ev.buf, desc = "定義へ移動" })
  end,
})
