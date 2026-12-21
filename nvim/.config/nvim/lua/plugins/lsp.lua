-- 言語機能：エラー表示、型情報、定義へのジャンプ、補完
return {
  -- 言語サーバーのインストーラー（:Mason で一覧を開ける）
  {
    "mason-org/mason.nvim",
    cmd = "Mason",
    opts = { ui = { border = "rounded" } },
  },

  -- 言語サーバーの設定（nvim-lspconfig は lsp/*.lua の雛形として使う）
  {
    "neovim/nvim-lspconfig",
    event = { "BufReadPre", "BufNewFile" },
    dependencies = {
      "mason-org/mason.nvim",
      "mason-org/mason-lspconfig.nvim",
      "saghen/blink.cmp",
    },
    config = function()
      require("mason").setup({ ui = { border = "rounded" } })

      -- すべての言語サーバーに、補完プラグインが対応している機能を伝える
      vim.lsp.config("*", {
        capabilities = require("blink.cmp").get_lsp_capabilities(),
      })

      -- TypeScript：VS Code に近いエラーが出るように、プロジェクトの TypeScript を優先する
      vim.lsp.config("vtsls", {
        settings = {
          vtsls = { autoUseWorkspaceTsdk = true },
        },
      })

      -- mason で入れて、入っているものを自動で有効にする
      -- ESLint は eslint.config.* などがあるプロジェクトでだけ動く（nvim-lspconfig の既定）
      require("mason-lspconfig").setup({
        ensure_installed = { "vtsls", "eslint", "cssls", "html", "jsonls" },
        automatic_enable = true,
      })

      -- oxlint はプロジェクトの node_modules/.bin/oxlint を使うので、mason では入れない。
      -- .oxlintrc.json などがあるプロジェクトでだけ動かす。
      -- nvim-lspconfig の既定だけでは、設定ファイルがないプロジェクトでも起動しようとして
      -- エラーが出るため、プロジェクトの起点が見つからないときは起動しないようにする。
      -- モノレポでは oxlint がリポジトリの最上位の node_modules に入り、設定ファイルのある
      -- パッケージの node_modules にはないことがあるので、親のディレクトリも順に探す。
      vim.lsp.config("oxlint", {
        workspace_required = true,
        cmd = function(dispatchers, config)
          local dirs = { config.root_dir }
          vim.list_extend(dirs, vim.iter(vim.fs.parents(config.root_dir)):totable())
          for _, dir in ipairs(dirs) do
            local bin = vim.fs.joinpath(dir, "node_modules/.bin/oxlint")
            if vim.fn.executable(bin) == 1 then
              return vim.lsp.rpc.start({ bin, "--lsp" }, dispatchers)
            end
          end
          return vim.lsp.rpc.start({ "oxlint", "--lsp" }, dispatchers)
        end,
      })
      vim.lsp.enable("oxlint")
    end,
  },

  -- 補完
  {
    "saghen/blink.cmp",
    version = "1.*", -- タグ付きの版を使うと、ビルド済みの部品が入る
    event = "InsertEnter",
    opts = {
      -- Enter で確定、上下キーか Ctrl+n / Ctrl+p で選択、Ctrl+Space で候補を出す
      keymap = { preset = "enter" },
      completion = {
        documentation = { auto_show = true, auto_show_delay_ms = 300 },
        -- アイコン用のフォントがないので、種類は文字で出す
        menu = { draw = { columns = { { "label", "label_description", gap = 1 }, { "kind" } } } },
      },
      sources = { default = { "lsp", "path", "buffer" } },
      signature = { enabled = true },
    },
  },
}
