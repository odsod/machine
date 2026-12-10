return {
  cmd = { "buf", "lsp", "serve", "--log-format=text" },
  filetypes = { "proto" },
  root_markers = { { "buf.yaml" }, { ".jj", ".git" } },
}
