---
date: 2026-12-06
---

# ADR-0008: Multiplexer: Herdr, patched lightly

Use Herdr as the terminal multiplexer on every host, pinned in `mise` and
changed only with small patches.

## Rules

- Use Herdr on every host so agents run in visible panes and talk through `hc`.
- Pin Herdr in `mise` and keep its built-in updater off.
- Change shipped mods only with small patches, sidecars, and a safe fallback;
  never fork Herdr.

## Why

- The owner runs many visible terminal agents across hosts that message each
  other.
- Herdr's built-in updater and shipped mods overwrite local edits on update.

## Rejected

- `tmux` or `zellij`: lack an agent model, shared GUI, and cross-host messaging.
- Edit shipped mods directly or fork Herdr: updates overwrite edits, and forks
  drift.

## Cost

- Upstream Herdr releases can break local mod patches and need upkeep.
