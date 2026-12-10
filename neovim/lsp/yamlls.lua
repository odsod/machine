return {
  cmd = { "yaml-language-server", "--stdio" },
  filetypes = { "yaml" },
  root_markers = { ".jj", ".git" },
  settings = {
    redhat = { telemetry = { enabled = false } },
  },
}
