# The sidebar has no top row, so the spaces list starts at the top. Its buttons
# sit in the footer. The tab bar stays the window's drag area. Its toggle hides
# the sidebar instead of folding it to the rail.
walk(
  if type == "object" and has("children") then
    .children |= map(select(.id != "sidebar-top"))
  else . end
)
| .options.sidebar_button.default = "hide"
