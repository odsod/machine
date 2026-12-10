-- TypeScript 7 (native Go port) serves LSP from tsc itself.
return {
  cmd = { "tsc", "--lsp", "--stdio" },
  filetypes = { "javascript", "javascriptreact", "typescript", "typescriptreact" },
  root_markers = { { "tsconfig.json", "jsconfig.json", "package.json" }, { ".jj", ".git" } },
}
