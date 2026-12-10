local M = {}

function M.setup()
  -- PackChanged hook must be registered BEFORE vim.pack.add()
  vim.api.nvim_create_autocmd("PackChanged", {
    callback = function(ev)
      if ev.data.spec.name == "nvim-treesitter" then
        pcall(vim.cmd, "TSUpdate")
      end
    end,
  })

  -- Install all plugins (parallel download on first run)
  vim.pack.add({
    "https://github.com/shaunsingh/nord.nvim",
    "https://github.com/nvim-tree/nvim-tree.lua",
    "https://github.com/ibhagwan/fzf-lua",
    "https://github.com/nvim-treesitter/nvim-treesitter",
  })

  -- Theme: Nord
  vim.g.nord_italic = false
  vim.g.nord_bold = false
  require("nord").set()
  vim.api.nvim_set_hl(0, "LspInlayHint", { link = "Comment" })

  -- File tree
  require("nvim-tree").setup({
    filters = { git_ignored = false },
    filesystem_watchers = { ignore_dirs = { "node_modules", ".git", ".jj" } },
    view = { width = 30 },
    renderer = {
      group_empty = true,
      -- Plain Unicode arrows: the terminal font has no Nerd Font icons.
      icons = {
        show = { file = false, folder = false, folder_arrow = true, git = false },
        glyphs = { folder = { arrow_closed = "▸", arrow_open = "▾" } },
      },
    },
  })

  -- Fuzzy finder
  require("odsod.ui.fzf").setup()

  -- Treesitter
  local ts = require("nvim-treesitter")
  ts.setup()
  ts.install({
    "bash",
    "go",
    "json",
    "lua",
    "markdown",
    "proto",
    "python",
    "yaml",
  })
  -- nvim-treesitter (main) installs parsers but does not start highlighting.
  vim.api.nvim_create_autocmd("FileType", {
    callback = function(ev)
      pcall(vim.treesitter.start, ev.buf)
    end,
  })
end

return M
