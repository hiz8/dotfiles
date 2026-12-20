-- エラー・警告（診断）の表示方法
-- アイコン用のフォントは使わないので、印は文字にする。
local s = vim.diagnostic.severity

vim.diagnostic.config({
  severity_sort = true, -- 同じ行に複数あるときは、重いものを優先して表示
  underline = true,     -- 該当箇所に下線（色はテーマで決まる）
  signs = {
    text = { [s.ERROR] = "E", [s.WARN] = "W", [s.INFO] = "I", [s.HINT] = "H" },
  },
  virtual_text = {      -- 行末に短いメッセージ
    spacing = 2,
    prefix = "●",
    source = "if_many", -- 複数の言語サーバーが出しているときは出どころ（eslint など）も出す
  },
  float = {             -- <leader>xe や <C-w>d で開く詳細
    border = "rounded",
    source = true,
  },
})
