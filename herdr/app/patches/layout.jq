# The sidebar has no top row, so the spaces list starts at the top. Its buttons
# sit in the footer. The tab bar stays the window's drag area. settings.json
# sets its toggle to hide the sidebar (layouts.odsod-main.sidebar_button).
# The margin under the panes is the usage status bar, as high as the footer.
# The panes sit flush on it, so their corners are square. A line as over the
# usage bar parts the sidebar from the rest, over the full height.
# The side panel has no Files, but the owner's lists, which need more room.
([.. | objects | select(.id == "sidebar-footer") | .size][0]
  // error("no sidebar-footer")) as $footer
| if any(.. | objects; .id == "work-bottom") then . else error("no work-bottom") end
| if .id == "root" and .children[0].id == "sidebar" then .divider = { width: 1, color: "border" } else error("no root") end
| if any(.. | objects; .id == "sheet" and .corners) then . else error("no sheet corners") end
| if any(.. | objects; .id == "panel-body" and .active == "files") then . else error("no Files panel") end
| walk(
  if type == "object" and has("children") then
    .children |= map(
      select(.id != "sidebar-top" and .id != "files")
      | if .id == "work-bottom" then
          { id: "usage", type: "block", size: $footer, content: { mod: "usage" } }
        elif .id == "sheet" then del(.corners)
        elif .id == "panel" then .max = 1400
        elif .id == "panel-body" then
          .active = "changes"
          | .children += (["mine", "reviews"] | map({ id: ., type: "block", content: { mod: "prs", props: { list: . } } }))
            + (["delivery", "alerts", "errors", "posthog", "cost", "linear", "needs"] | map({ id: ., type: "block", content: { mod: "lists", props: { list: . } } }))
        else . end
    )
  else . end
)
