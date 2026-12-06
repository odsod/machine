#!/usr/bin/env bash
# Check ADR and PRD frontmatter against docs/*.schema.json, and check that
# every ADR reference points to an existing ADR.
set -euo pipefail

cd "$(dirname "$0")/.."
failed=0
fail() {
  echo "check-docs: $*" >&2
  failed=1
}

frontmatter() { yq --front-matter=extract -o json . "$1"; }

for f in docs/adr/*.md docs/prd/*.md; do
  schema="docs/$(basename "$(dirname "$f")").schema.json"
  if ! frontmatter "$f" | check-jsonschema --schemafile "$schema" - >/dev/null; then
    frontmatter "$f" | check-jsonschema --schemafile "$schema" - >&2 || true
    fail "$f: frontmatter does not match $schema"
  fi
done

for f in docs/adr/*.md; do
  number="$(basename "$f" | cut -c1-4)"
  grep -q "^# ADR-$number: " "$f" || fail "$f: title must start with '# ADR-$number: '"
done

for f in docs/adr/*.md docs/prd/*.md; do
  for id in $(frontmatter "$f" | yq -p json '[.supersedes[], .superseded_by, .design[]] | .[] | select(. != null)'); do
    compgen -G "docs/adr/${id#ADR-}-*.md" >/dev/null || fail "$f: $id has no file in docs/adr/"
  done
done

exit "$failed"
