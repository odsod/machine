# Shared by the readers: jq -L "$PANEL_LIB" 'include "panel"; ...'

def time: sub("\\.[0-9]+"; "") | fromdate;
def age: ((now - time) / 3600) as $h
  | if $h < 1 then "<1h" elif $h < 48 then "\($h | floor)h" else "\($h / 24 | floor)d" end;
def plural($one; $many): "\(.) \(if . == 1 then $one else $many end)";

# Projects whose trouble can wait.
def can_wait: test(env.QUIET);

# The bar: how many need someone, out of all.
def of_total($loud; $total): if $total == 0 then []
  else [{text: "\($loud)", tone: (if $loud > 0 then "working" else null end)}, {text: "/ \($total)"}] end;

# A description as the body of a row.
def description: if (. // "") == "" then [{text: "No description", tone: "dim"}] else [{md: .}] end;

# Linear: rows of projects and issues.
def mark: {
    started: ["●", "working"], unstarted: ["○", "muted"], planned: ["○", "muted"],
    paused: ["‖", "muted"], triage: ["?", "muted"], backlog: ["·", "dim"]
  }[. // ""] // ["◆", "muted"];
def rank($order): . as $x | $order | index($x) // length;
def due: if . == null then null
  elif (now | strflocaltime("%Y-%m-%d")) > . then {text: "was due \(.)", tone: "blocked"}
  else "due \(.)" end;
def issues: map(select(.) | . + {rank: (if .priority == 0 then 9 else .priority end)});
def issue($facts): {
  id, name: .title, url, mark: (.state.type | mark), quiet: (.state.type == "backlog"),
  facts: ([.identifier, .state.name, (if .priority > 0 then .priorityLabel else null end)]
    + $facts + [.dueDate | due]),
  body: (.description | description)
};
