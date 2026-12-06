#!/usr/bin/env bash
set -euo pipefail

fail() {
  echo "$1" >&2
  exit 1
}

fetch_origin() {
  jj git fetch --remote origin >/dev/null 2>&1 || fail "Failed to fetch from origin."
}

try_update_stale_workspace() {
  jj workspace update-stale >/dev/null 2>&1 || true
}

has_origin_main() {
  local hit
  hit=$(jj log -r 'present(main@origin)' --no-graph -T 'commit_id.short()' || true)
  [[ -n $hit ]]
}

require_origin_main() {
  local action=$1
  if has_origin_main; then
    return 0
  fi

  echo "origin/main doesn't exist yet." >&2
  echo "Bootstrap the repo first, then retry: $action" >&2
  echo "Suggested bootstrap:" >&2
  echo "  jj bookmark set main -r @-" >&2
  echo "  jj git push --remote origin --bookmark main" >&2
  exit 1
}

ensure_pr_preflight() {
  fetch_origin
  require_origin_main "jj pr"

  local at_empty
  at_empty=$(jj log -r '@' --no-graph -T 'if(empty, "1", "0")' || true)
  if [[ $at_empty != "1" ]]; then
    local has_description
    has_description=$(jj log -r '@' --no-graph -T 'if(description != "", "1", "0")' || true)
    if [[ $has_description != "1" ]]; then
      echo "FAIL: current non-empty commit has no description."
      echo "Run: jj describe -m \"<summary>\""
      exit 1
    fi
  fi

  local divergent
  divergent=$(jj log -r 'mutable() & divergent() & ::@' --no-graph || true)
  if [[ -n $divergent ]]; then
    echo "FAIL: mutable divergent change IDs detected."
    echo "$divergent"
    exit 1
  fi

  local rebased
  rebased=$(jj log -r '@ & descendants(main@origin)' --no-graph || true)
  if [[ -z $rebased ]]; then
    echo "Rebasing onto latest main@origin..."
    jj rebase -d main@origin >/dev/null || fail "Failed to rebase onto main@origin."
  fi
}

github_repo_from_origin() {
  local remote_url
  remote_url=$(jj git remote list | awk '$1=="origin"{print $2; exit}' || true)
  [[ -n $remote_url ]] || return 1

  local repo
  repo=$(echo "$remote_url" | sed -E 's#^git@github.com:##; s#^https://github.com/##; s#\.git$##')
  if [[ $repo =~ ^[^/]+/[^/]+$ ]]; then
    echo "$repo"
    return 0
  fi
  return 1
}

current_head_bookmark() {
  local ws
  ws=$(jj workspace list -T 'if(self.target().current_working_copy(), self.name(), "") ++ "\n"' | sed '/^$/d' | head -n1 || true)
  if [[ -n $ws && $ws != "default" ]]; then
    local at_ws
    at_ws=$(jj log -r "bookmarks(\"$ws\") & @" --no-graph || true)
    if [[ -n $at_ws ]]; then
      echo "$ws"
      return 0
    fi
  fi

  echo "odsod/push-$(jj log --no-graph -r @ -T 'change_id.short()')"
}

commit_is_empty() {
  local rev=$1
  local empty_flag
  empty_flag=$(jj log -r "$rev" --no-graph -T 'if(empty, "1", "0")' || true)
  [[ $empty_flag == "1" ]]
}

# Sets publish_rev. The value goes through a variable, not stdout, so that a
# failing fail call exits this script instead of a command substitution
# subshell.
effective_publish_rev() {
  require_origin_main "jj pr"

  local rev="@"
  local in_main_lineage at_main
  while true; do
    in_main_lineage=$(jj log -r "$rev & descendants(main@origin)" --no-graph || true)
    if [[ -z $in_main_lineage ]]; then
      fail "Could not determine publish target from current lineage."
    fi

    if ! commit_is_empty "$rev"; then
      publish_rev=$rev
      return 0
    fi

    at_main=$(jj log -r "$rev & main@origin" --no-graph || true)
    if [[ -n $at_main ]]; then
      fail "No non-empty commits to publish between @ and main@origin. Add changes first or run: jj start"
    fi

    rev="$rev-"
  done
}

current_head_bookmark_for_rev() {
  local rev=$1
  local ws
  ws=$(jj workspace list -T 'if(self.target().current_working_copy(), self.name(), "") ++ "\n"' | sed '/^$/d' | head -n1 || true)
  if [[ -n $ws && $ws != "default" ]]; then
    local at_ws
    at_ws=$(jj log -r "bookmarks(\"$ws\") & $rev" --no-graph || true)
    if [[ -n $at_ws ]]; then
      echo "$ws"
      return 0
    fi
  fi

  local target_change
  target_change=$(jj log --no-graph -r "$rev" -T 'change_id.short()' || true)
  echo "odsod/push-$target_change"
}

pr_title_for_rev() {
  local rev=$1 default_title=$2
  local description
  description=$(jj log -r "$rev" --no-graph -T 'description' || true)
  local title
  title=${description%%$'\n'*}
  title=${title#"${title%%[![:space:]]*}"}
  title=${title%"${title##*[![:space:]]}"}
  if [[ -n $title ]]; then
    echo "$title"
  else
    echo "$default_title"
  fi
}

pr_body_for_rev() {
  local rev=$1
  local description
  description=$(jj log -r "$rev" --no-graph -T 'description' || true)
  [[ $description == *$'\n'* ]] || return 0

  local rest=${description#*$'\n'}
  local line
  while IFS= read -r line; do
    line=${line#"${line%%[![:space:]]*}"}
    line=${line%"${line##*[![:space:]]}"}
    printf '%s\n' "$line"
  done <<<"$rest"
}

post_publish_new_working_commit() {
  if commit_is_empty "@"; then
    echo "Already on an empty working commit."
    return 0
  fi

  jj new @ >/dev/null || fail "Failed to create follow-up working commit after publish."
  echo "Started new working commit on top of published change."
}

ensure_head_at_target() {
  local head=$1 target=$2
  local head_at_target
  head_at_target=$(jj log -r "bookmarks(\"$head\") & $target" --no-graph || true)
  if [[ -n $head_at_target ]]; then
    return 0
  fi

  local target_in_head_lineage
  target_in_head_lineage=$(jj log -r "$target & descendants(bookmarks(\"$head\"))" --no-graph || true)
  if [[ -z $target_in_head_lineage ]]; then
    fail "Publish target is not in lineage of $head. Run: jj new $head or pass correct head."
  fi

  jj bookmark set "$head" -r "$target" || fail "Failed to move $head to publish target."
}

sub_sync() {
  try_update_stale_workspace
  fetch_origin
  echo "Synced refs from origin."
}

sub_clean() {
  fetch_origin

  if ! has_origin_main; then
    echo "No origin/main yet; nothing to prune."
    return 0
  fi

  local to_delete=()
  local b
  while IFS= read -r b; do
    local merged_hit
    merged_hit=$(jj log -r "bookmarks(\"$b\") & ::main@origin" --no-graph || true)
    if [[ -n $merged_hit ]]; then
      to_delete+=("$b")
    fi
  done < <(jj bookmark list | awk '/^odsod\/push-/{gsub(":", "", $1); print $1}')

  if ((${#to_delete[@]} == 0)); then
    echo "No merged odsod/push-* bookmarks to prune."
    return 0
  fi

  echo "Pruning bookmarks:"
  for b in "${to_delete[@]}"; do
    echo "  $b"
  done

  jj bookmark delete "${to_delete[@]}" || fail "Failed deleting local bookmarks."
  jj git push --remote origin --deleted || fail "Failed deleting remote bookmarks."
  echo "Done."
}

sub_start() {
  fetch_origin
  require_origin_main "jj start"
  jj new main@origin >/dev/null || fail "Failed to create new commit from main@origin."
  echo "Now working on a new commit on top of latest main@origin."
}

sub_pr() {
  ensure_pr_preflight

  if (($# > 1)); then
    fail "Usage: jj pr [head-bookmark]"
  fi

  local repo
  repo=$(github_repo_from_origin || true)
  [[ -n $repo ]] || fail "Could not infer GitHub repo from origin remote."

  local target
  publish_rev=""
  effective_publish_rev
  target=$publish_rev
  [[ -n $target ]] || fail "Could not determine publish target revision."

  # Resolve head bookmark
  local head=""
  if (($# == 1)); then
    head=$1
  else
    local candidates=()
    local b
    while IFS= read -r b; do
      if [[ $b == "main" ]]; then
        continue
      fi
      local lineage_hit
      lineage_hit=$(jj log -r "bookmarks(\"$b\") & ancestors($target)" --no-graph || true)
      if [[ -n $lineage_hit ]]; then
        local duplicate=0 c
        for c in "${candidates[@]}"; do
          if [[ $c == "$b" ]]; then
            duplicate=1
          fi
        done
        if ((duplicate == 0)); then
          candidates+=("$b")
        fi
      fi
    done < <(jj bookmark list -T 'self.name() ++ "\n"' | sed '/^$/d' | sort -u)

    local matched_heads=()
    for c in "${candidates[@]}"; do
      local existing_pr
      existing_pr=$(gh pr list --repo "$repo" --state open --head "$c" --json url --jq '.[0].url' || true)
      if [[ -n $existing_pr && $existing_pr != "null" ]]; then
        matched_heads+=("$c")
      fi
    done

    if ((${#matched_heads[@]} == 1)); then
      head=${matched_heads[0]}
    elif ((${#matched_heads[@]} > 1)); then
      echo "Multiple open PR heads match current lineage:"
      local h
      for h in "${matched_heads[@]}"; do
        echo "  $h"
      done
      fail "Use: jj pr <head-bookmark>"
    else
      head=$(current_head_bookmark_for_rev "$target" || true)
    fi
  fi

  [[ -n $head ]] || fail "Could not determine PR head bookmark."

  # Push
  if [[ $head =~ ^odsod/push- ]]; then
    local pr_exists
    pr_exists=$(gh pr list --repo "$repo" --state open --head "$head" --json number --jq '.[0].number' || true)
    if [[ -n $pr_exists && $pr_exists != "null" ]]; then
      jj bookmark track "$head" --remote=origin >/dev/null 2>&1 || true
      ensure_head_at_target "$head" "$target"
      jj git push --remote origin --bookmark "$head" || fail "Failed to push bookmark $head."
    else
      jj git push -c "$target" || fail "Failed to push publish target."
    fi
  else
    jj bookmark track "$head" --remote=origin >/dev/null 2>&1 || true
    ensure_head_at_target "$head" "$target"
    jj git push --remote origin --bookmark "$head" || fail "Failed to push bookmark $head."
  fi

  # Create or find existing PR
  local pr_url
  pr_url=$(gh pr list --repo "$repo" --state open --head "$head" --json url --jq '.[0].url' || true)
  if [[ -z $pr_url || $pr_url == "null" ]]; then
    local pr_title pr_body_file
    pr_title=$(pr_title_for_rev "$target" "chore: update $head")
    pr_body_file=$(mktemp)
    pr_body_for_rev "$target" >"$pr_body_file"
    pr_url=$(gh pr create --repo "$repo" --head "$head" --title "$pr_title" --body-file "$pr_body_file" || true)
    rm -f "$pr_body_file"
    [[ -n $pr_url ]] || fail "Failed to create PR for $head."
  fi

  xdg-open "$pr_url" >/dev/null 2>&1 || true
  echo "$pr_url"
  post_publish_new_working_commit
}

usage() {
  echo "Usage: jj-workflow <subcommand>"
  echo "Subcommands: sync clean start pr"
}

if ! command -v jj >/dev/null 2>&1; then
  fail "jj is required but not found in PATH."
fi

if (($# < 1)); then
  usage
  exit 1
fi

subcmd=$1
subargs=("${@:2}")

case "$subcmd" in
sync)
  ((${#subargs[@]} == 0)) || fail "Usage: jj sync"
  sub_sync
  ;;
clean)
  ((${#subargs[@]} == 0)) || fail "Usage: jj clean"
  sub_clean
  ;;
start)
  ((${#subargs[@]} == 0)) || fail "Usage: jj start"
  sub_start
  ;;
pr)
  sub_pr "${subargs[@]}"
  ;;
*)
  usage
  exit 1
  ;;
esac
