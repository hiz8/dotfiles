-- プラグイン管理（lazy.nvim）の準備
local lazypath = vim.fn.stdpath("data") .. "/lazy/lazy.nvim"
if not (vim.uv or vim.loop).fs_stat(lazypath) then
  local out = vim.fn.system({
    "git", "clone", "--filter=blob:none", "--branch=stable",
    "https://github.com/folke/lazy.nvim.git", lazypath,
  })
  if vim.v.shell_error ~= 0 then
    vim.api.nvim_echo({ { "lazy.nvim の取得に失敗しました:\n", "ErrorMsg" }, { out } }, true, {})
    return
  end
end
vim.opt.rtp:prepend(lazypath)

-- lua/plugins/ の下のファイルをすべて読み込む
require("lazy").setup({
  spec = { { import = "plugins" } },
  install = { colorscheme = { "default" } },
  checker = { enabled = false },        -- 更新の自動確認はしない（:Lazy で手動で更新する）
  change_detection = { notify = false },
  ui = { border = "rounded", icons = {
    cmd = "cmd", config = "cfg", event = "evt", ft = "ft", init = "init",
    keys = "key", plugin = "plug", runtime = "rt", require = "req",
    source = "src", start = "start", task = "task", lazy = "lazy ",
  } },
})
