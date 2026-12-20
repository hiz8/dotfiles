-- git：変更行の印（gitsigns）と、変更ファイルの一覧・diff・履歴（diffview）
return {
  {
    "lewis6991/gitsigns.nvim",
    event = { "BufReadPre", "BufNewFile" },
    opts = {
      on_attach = function(buf)
        local gs = require("gitsigns")
        local function map(mode, lhs, rhs, desc)
          vim.keymap.set(mode, lhs, rhs, { buffer = buf, desc = desc })
        end
        map("n", "]h", function() gs.nav_hunk("next") end, "次の変更箇所")
        map("n", "[h", function() gs.nav_hunk("prev") end, "前の変更箇所")
        map("n", "<leader>gp", gs.preview_hunk, "変更箇所の差分を表示")
        map("n", "<leader>gr", gs.reset_hunk, "変更箇所を元に戻す")
        map("x", "<leader>gr", function()
          gs.reset_hunk({ vim.fn.line("."), vim.fn.line("v") })
        end, "選択範囲の変更を元に戻す")
        map("n", "<leader>gs", gs.stage_hunk, "変更箇所をステージ（もう一度で取り消し）")
        map("n", "<leader>gb", function() gs.blame_line({ full = true }) end, "この行を変えたコミット")
        map("n", "<leader>gB", gs.toggle_current_line_blame, "行末のコミット表示を切り替え")
      end,
    },
  },
  {
    -- sindrets/diffview.nvim は 2024 年から更新が止まっているため、更新が続いているフォークを使う
    "dlyongemallo/diffview-plus.nvim",
    version = "*",
    cmd = { "DiffviewOpen", "DiffviewClose", "DiffviewToggle", "DiffviewFileHistory" },
    keys = {
      { "<leader>gd", "<cmd>DiffviewOpen<cr>", desc = "変更ファイルの一覧と diff" },
      { "<leader>gq", "<cmd>DiffviewClose<cr>", desc = "diff の画面を閉じる" },
      { "<leader>gh", "<cmd>DiffviewFileHistory %<cr>", desc = "このファイルの履歴" },
      { "<leader>gH", "<cmd>DiffviewFileHistory<cr>", desc = "リポジトリ全体の履歴" },
    },
    opts = {
      use_icons = false, -- アイコン用のフォントがないため
    },
  },
}
