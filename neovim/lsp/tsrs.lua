-- tsrs: Rust port of the TypeScript 7 language server (oxc-project/tsrs).
return {
  cmd = { "tsrs", "--lsp", "--stdio" },
  filetypes = { "javascript", "javascriptreact", "typescript", "typescriptreact" },
  root_markers = { { "tsconfig.json", "jsconfig.json", "package.json" }, { ".jj", ".git" } },
}
