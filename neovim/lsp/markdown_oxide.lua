return {
  cmd = { "markdown-oxide" },
  filetypes = { "markdown" },
  root_markers = { { ".moxide.toml", ".obsidian" }, { ".jj", ".git" } },
  capabilities = {
    workspace = {
      didChangeWatchedFiles = {
        dynamicRegistration = true,
      },
    },
  },
}
