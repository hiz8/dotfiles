-- 構文の色分け（tree-sitter）
-- main ブランチは nvim 0.12 以降と tree-sitter CLI、C コンパイラーが必要。
local parsers = {
  "typescript", "tsx", "javascript", "jsdoc",
  "css", "scss", "html", "json",
  "markdown", "markdown_inline",
  "lua", "vim", "vimdoc", "query", "regex", "diff",
  "gitcommit", "git_rebase",
}

return {
  {
    "nvim-treesitter/nvim-treesitter",
    branch = "main",
    lazy = false, -- 遅延読み込みには対応していない
    build = ":TSUpdate",
    config = function()
      require("nvim-treesitter").install(parsers)

      -- パーサーがある言語のファイルを開いたら、色分けを始める
      vim.api.nvim_create_autocmd("FileType", {
        callback = function(ev)
          if pcall(vim.treesitter.start, ev.buf) then
            vim.bo[ev.buf].indentexpr = "v:lua.require'nvim-treesitter'.indentexpr()"
          end
        end,
      })
    end,
  },
}
