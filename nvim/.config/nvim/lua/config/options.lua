-- 基本の設定
local opt = vim.opt

opt.number = true          -- 行番号
opt.relativenumber = false
opt.signcolumn = "yes"     -- 行の横の印の列を常に出す（出たり消えたりして画面がずれないように）
opt.cursorline = true      -- カーソル行を強調
opt.termguicolors = true   -- 24bit カラー
opt.background = "dark"
opt.mouse = "a"            -- マウスを使えるようにする
opt.undofile = true        -- 閉じても元に戻せるようにする
opt.ignorecase = true      -- 検索で大文字・小文字を区別しない
opt.smartcase = true       -- ただし大文字を含むときは区別する
opt.expandtab = true       -- タブを空白にする
opt.shiftwidth = 2
opt.tabstop = 2
opt.wrap = false
opt.scrolloff = 5
opt.splitright = true
opt.splitbelow = true
opt.updatetime = 250       -- 変更の印やカーソル位置の情報を早めに更新する
opt.timeoutlen = 400       -- which-key の一覧が出るまでの時間
opt.confirm = true         -- 保存せずに閉じようとしたら確認する
