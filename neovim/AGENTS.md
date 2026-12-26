# Neovim

## Conventions

- Target native Neovim 0.13+ built-ins before adding plugins.
- Keep `init.lua` thin; place modules under `lua/odsod/` (`odsod.core.*`,
  `odsod.ui.*`, `odsod.lsp.*`) and server configs in `lsp/<server>.lua`.
- Own every LSP server config in `lsp/<server>.lua` (`cmd`, `filetypes`,
  `root_markers`, settings); no nvim-lspconfig. Activate servers with
  `vim.lsp.enable({ ... })`. End root markers with `{ ".jj", ".git" }`.
- Keep save-time formatting and import actions deterministic by filetype/client
  in `lua/odsod/lsp/save_actions.lua`.

## Plugins and Verification

- Update plugins: `mise run bump neovim` moves the pins in
  `nvim-pack-lock.json` (with the ADR-0015 cooldown), then
  `mise run neovim:setup` checks them out. `apply` runs the second step.
- Never run `:packupdate` without `++lockfile`: it skips the cooldown.
- Validate startup: `nvim --headless '+qa'`
