-- 使えるキーの一覧（which-key）とテーマ
return {
  {
    "folke/which-key.nvim",
    event = "VeryLazy",
    opts = {
      icons = { mappings = false }, -- アイコン用のフォントがないため
      spec = {
        { "<leader>g", group = "git" },
        { "<leader>s", group = "検索" },
        { "<leader>x", group = "エラー・警告" },
      },
    },
    keys = {
      { "<leader>?", function() require("which-key").show({ global = false }) end, desc = "このファイルで使えるキー" },
    },
  },

  -- テーマ：RubyBlue の移植が終わるまでは、nvim 標準のテーマ（default）を使う。
  -- 移植後は、ここを RubyBlue に差し替える（手順表の最後の段階を参照）。
}
