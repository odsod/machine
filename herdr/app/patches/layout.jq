# The sidebar has no top row, so the spaces list starts at the top. Its buttons
# sit in the footer. The tab bar stays the window's drag area. settings.json
# sets its toggle to hide the sidebar (layouts.odsod-main.sidebar_button).
walk(
  if type == "object" and has("children") then
    .children |= map(select(.id != "sidebar-top"))
  else . end
)
