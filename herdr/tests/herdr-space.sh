#!/usr/bin/env bash
set -euo pipefail

test_dir=$(cd -- "$(dirname -- "$(readlink -f -- "${BASH_SOURCE[0]}")")" && pwd -P)
helper=$(realpath -- "$test_dir/../herdr-space")
test_root=$(mktemp -d)

cleanup() {
  rm -rf -- "$test_root"
}
trap cleanup EXIT

fail() {
  echo "FAIL: $1" >&2
  exit 1
}

# Real tool folders: under the test HOME, mise finds no global tools.
mise_paths=$(mise bin-paths 2>/dev/null) || true
path_list=()
if [ -n "$mise_paths" ]; then
  while IFS= read -r entry; do
    path_list+=("$entry")
  done <<<"$mise_paths"
fi
IFS=: read -r -a path_entries <<<"$PATH"
for entry in "${path_entries[@]}"; do
  case "$entry" in
  */mise/shims) continue ;;
  esac
  path_list+=("$entry")
done
path_joined=$(printf '%s:' "${path_list[@]}")
PATH=${path_joined%:}
export HOME="$test_root/home"
stub_bin="$test_root/bin"
mkdir -p -- "$HOME" "$stub_bin" "$test_root/trash"
PATH="$stub_bin:$PATH"
export PATH
cat >"$stub_bin/gio" <<EOF
#!/usr/bin/env bash
mv -- "\$2" "$test_root/trash/"
EOF
chmod +x "$stub_bin/gio"
export JJ_CONFIG="$test_root/jj.toml"
printf '%s\n' '[user]' 'name = "Test"' 'email = "test@example.com"' >"$JJ_CONFIG"

repo_rel=example.com/org/repo
repo="$HOME/Code/$repo_rel"
mkdir -p -- "$(dirname -- "$repo")"
jj git init --colocate "$repo" >/dev/null 2>&1 || fail "could not create repo"
echo a >"$repo/a"
jj -R "$repo" commit -m base >/dev/null 2>&1 || true
jj -R "$repo" bookmark set main -r @- >/dev/null 2>&1 || fail "could not set main"

run_helper() {
  "$helper" "$@"
}

# repos
run_helper repos | jq -e --arg r "$repo_rel" 'map(.repo) == [$r]' >/dev/null ||
  fail "repos does not list $repo_rel"

# prepare workspace with a new bookmark
out=$(run_helper prepare workspace "$repo_rel" feat-x) || fail "prepare workspace failed"
ws="$HOME/Workspaces/$repo_rel/feat-x"
printf '%s' "$out" | jq -e --arg p "$ws" '.path == $p and .label == "repo/feat-x"' >/dev/null ||
  fail "prepare workspace printed $out"
[ -d "$ws/.jj" ] || fail "workspace folder missing"
run_helper bookmarks "$repo_rel" | jq -e 'map(.name) | index("feat-x")' >/dev/null ||
  fail "bookmarks does not list feat-x"

# prepare again reuses the workspace
out=$(run_helper prepare workspace "$repo_rel" feat-x) || fail "second prepare failed"
printf '%s' "$out" | jq -e --arg p "$ws" '.path == $p' >/dev/null || fail "second prepare printed $out"

# workspaces lists it, with its changes
echo b >"$ws/b"
jj -R "$ws" status >/dev/null 2>&1 || true
run_helper workspaces | jq -e --arg p "$ws" '.[0].path == $p and .[0].name == "feat-x" and (.[0].changes | length) == 1' >/dev/null ||
  fail "workspaces does not list feat-x with one change"

# remove refuses the default checkout and paths outside ~/Workspaces
if run_helper remove "$repo" >/dev/null 2>&1; then
  fail "remove accepted the default checkout"
fi
[ -d "$repo/.jj" ] || fail "default checkout was touched"

# remove forgets the workspace, trashes the folder, keeps the changes
out=$(run_helper remove "$ws") || fail "remove failed"
if [ -e "$ws" ]; then
  fail "workspace folder still exists"
fi
[ -d "$test_root/trash/feat-x" ] || fail "workspace folder not in trash"
names=$(jj -R "$repo" workspace list -T 'name ++ "\n"' || true)
if grep -qx 'feat-x' <<<"$names"; then
  fail "workspace not forgotten"
fi
kept=$(printf '%s' "$out" | jq -r .kept)
[ -n "$kept" ] || fail "remove kept no commit: $out"
kept_empty=$(jj -R "$repo" log -r "$kept" --no-graph -T 'empty' || true)
grep -qx 'false' <<<"$kept_empty" || fail "kept commit $kept is not visible"

# start: prepare, then a new unfocused space with the agent and its task
cat >"$stub_bin/herdr-app" <<EOF
#!/usr/bin/env bash
if [ "\${1:-}" = ls ]; then
  cat "$test_root/spaces.json"
  exit 0
fi
printf '%s\n' "\$@" >"$test_root/app-args"
EOF
chmod +x "$stub_bin/herdr-app"
echo '{"spaces":[]}' >"$test_root/spaces.json"
out=$(run_helper start workspace "$repo_rel" feat-y --agent codex --prompt "Fix it") || fail "start failed"
ws_y="$HOME/Workspaces/$repo_rel/feat-y"
printf '%s' "$out" | jq -e --arg p "$ws_y" '.path == $p' >/dev/null || fail "start printed $out"
mapfile -t app_args <"$test_root/app-args"
[ "${app_args[*]}" = "do space.new --name repo/feat-y --folder $ws_y --machine  --argv [\"codex\",\"--dangerously-bypass-hook-trust\"] --focus false --task Fix it" ] ||
  fail "start ran herdr-app ${app_args[*]}"

# start refuses a folder that already has a space, and an unknown agent
jq -n -c --arg f "$ws_y" '{spaces: [{id: "sp1", folder: $f}]}' >"$test_root/spaces.json"
if run_helper start workspace "$repo_rel" feat-y >/dev/null 2>&1; then
  fail "start made a second space"
fi
if run_helper start workspace "$repo_rel" feat-z --agent nope >/dev/null 2>&1; then
  fail "start accepted an unknown agent"
fi

# start --focus shows the existing space instead
run_helper start workspace "$repo_rel" feat-y --focus >/dev/null || fail "start --focus failed on an existing space"
mapfile -t app_args <"$test_root/app-args"
[ "${app_args[*]}" = "do space.select --id sp1" ] || fail "start --focus did not show sp1"

# start writes the Linear context and focuses a new space
echo '{"spaces":[]}' >"$test_root/spaces.json"
run_helper start code "$repo_rel" --focus --linear-project proj --linear-issue ENG-1 --linear-issue ENG-2 >/dev/null ||
  fail "start code failed"
mapfile -t app_args <"$test_root/app-args"
case "${app_args[*]}" in
*"--focus true"*) ;;
*) fail "start --focus made an unfocused space" ;;
esac
grep -q 'issues: \[ENG-1, ENG-2\]' "$repo/.linear-context.md" || fail "start wrote no Linear issues"
grep -q 'project: proj' "$repo/.linear-context.md" || fail "start wrote no Linear project"

echo "ok"
