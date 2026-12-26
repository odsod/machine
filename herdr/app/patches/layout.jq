# The sidebar has no top row, so the spaces list starts at the top. Its buttons
# sit in the footer. The tab bar stays the window's drag area. settings.json
# sets its toggle to hide the sidebar (layouts.odsod-main.sidebar_button).
# The margin under the panes is the usage status bar, as high as the footer.
# The panes sit flush on it, so their bottom corners are square.
([.. | objects | select(.id == "sidebar-footer") | .size][0]
  // error("no sidebar-footer")) as $footer
| if any(.. | objects; .id == "work-bottom") then . else error("no work-bottom") end
| if any(.. | objects; .id == "sheet" and .corners.radii) then . else error("no sheet corners") end
| walk(
  if type == "object" and has("children") then
    .children |= map(
      select(.id != "sidebar-top")
      | if .id == "work-bottom" then
          { id: "usage", type: "block", size: $footer, content: { mod: "usage" } }
        elif .id == "sheet" then .corners.radii[2:4] = [0, 0]
        else . end
    )
  else . end
)
