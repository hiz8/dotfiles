-- ファイル名での検索、全文検索、エラー一覧（fzf-lua）
-- herdr-nvim の alt-o は、エージェントの出力に出てきたファイルを開く機能で、
-- ファイル名での検索ではないので、ここで用意する。
return {
  {
    "ibhagwan/fzf-lua",
    cmd = "FzfLua",
    keys = {
      { "<leader>sf", "<cmd>FzfLua files<cr>", desc = "ファイル名で検索して開く" },
      { "<leader>sg", "<cmd>FzfLua live_grep<cr>", desc = "リポジトリ内を文字列で検索" },
      { "<leader>sw", "<cmd>FzfLua grep_cword<cr>", desc = "カーソル下の単語で検索" },
      { "<leader>sw", "<cmd>FzfLua grep_visual<cr>", mode = "x", desc = "選択した文字列で検索" },
      { "<leader>sr", "<cmd>FzfLua resume<cr>", desc = "前回の検索を再開" },
      { "<leader>sb", "<cmd>FzfLua buffers<cr>", desc = "開いているファイルの一覧" },
      { "<leader>xx", "<cmd>FzfLua diagnostics_workspace<cr>", desc = "エラー一覧（開いているファイル全体）" },
      { "<leader>xb", "<cmd>FzfLua diagnostics_document<cr>", desc = "エラー一覧（このファイル）" },
    },
    opts = {
      defaults = { file_icons = false, git_icons = false },
    },
  },
}
