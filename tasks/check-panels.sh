#!/usr/bin/env bash
# Fail when a panel in herdr/app/panels/panels.json lacks its reader or icon.
set -euo pipefail

cd "$(dirname "$0")/../herdr/app/panels"
failed=0
while read -r id reader; do
  [ -x "$reader" ] || {
    echo "panel $id: no executable reader herdr/app/panels/$reader" >&2
    failed=1
  }
  [ -f "$id.svg" ] || {
    echo "panel $id: no icon herdr/app/panels/$id.svg" >&2
    failed=1
  }
done < <(jq -r '.panels[] | "\(.id) \(.reader // .id)"' panels.json)
exit "$failed"
