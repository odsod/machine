#!/usr/bin/env bash
# Fail when a task is neither run by `mise run apply` (through the bootstrap
# task) nor listed below as a manual task. Keeps apply all-encompassing.
set -euo pipefail

# Maintenance and diagnostics: they change the repo or only print.
manual=(
  apply
  bootstrap
  bump
  check
  clean
  fmt
  update-skills
  google-chrome:icons
  endpoint-verification:discover
  endpoint-verification:verify
)

tasks="$(mise tasks --json)"
reachable="$(jq -r '
  (map({key: .name, value: .depends}) | from_entries) as $deps
  | def walk($n): [$n] + ([$deps[$n][]? | walk(.)] | add // []);
  walk("bootstrap") | unique[]
' <<<"$tasks")"

missing=()
while IFS= read -r name; do
  if grep -qxF "$name" <<<"$reachable"; then
    continue
  fi
  if [[ " ${manual[*]} " == *" $name "* ]]; then
    continue
  fi
  missing+=("$name")
done < <(jq -r '.[].name' <<<"$tasks")

if ((${#missing[@]})); then
  echo "check-apply: not run by apply; add to [tasks.bootstrap] depends or to manual in tasks/check-apply.sh:" >&2
  printf '  %s\n' "${missing[@]}" >&2
  exit 1
fi
