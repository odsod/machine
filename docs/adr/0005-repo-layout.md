---
date: 2026-12-06
---

# ADR-0005: Repo layout: one fragment per topic

Split config into topic fragments under `mise/conf.d/` with one-way data flow
into `<topic>/`.

## Rules

- Give each topic `mise/conf.d/<topic>.toml` and `<topic>/`, never
  `<topic>/mise.toml`.
- Pass values one-way via env vars; topic scripts never read `mise` config.
- Keep `[tools]`, shared state, and root tasks in `mise.toml` so `mise.lock`
  stays at the root.

## Why

- One large config file creates noisy diffs and merge conflicts.
- `mise` loads `mise/conf.d/*.toml` first and anchors `mise.lock` to `[tools]`.
- Small topic units stay easy to review, add, or remove.

## Rejected

- One `mise.toml` for everything: creates large diffs and merge conflicts.
- A `mise.toml` per topic: moves `mise.lock` and splits topics into projects.

## Cost

- Fragments must pass every needed value to scripts as env vars.
