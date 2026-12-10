return {
  cmd = { "oxlint", "--lsp" },
  filetypes = { "javascript", "javascriptreact", "typescript", "typescriptreact", "vue" },
  root_markers = { { ".oxlintrc.json", ".oxlintrc.jsonc", "package.json" }, { ".jj", ".git" } },
}
