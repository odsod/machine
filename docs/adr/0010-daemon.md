---
date: 2026-12-06
---

# ADR-0010: Daemon: owned by odsod/daemon

`odsod/daemon` owns the daemon, desktop shortcuts, and inference servers; this
repo only installs it.

## Rules

- Keep daemon code, units, desktop integration, and inference servers (with
  models and pins) in `odsod/daemon`.
- Use this repo only to install build deps, install the daemon from `main`, and
  run its install command in `apply`.
- Treat the unpinned `main` install as an intended exception to ADR-0006;
  `odsod/daemon` owns its own releases.
- Keep daemon config out of this repo; each host owns its own config.

## Why

- Both repos touch the same hosts, so each part needs one clear owner.
- One owner lets daemon changes ship in a single PR inside `odsod/daemon`.

## Rejected

- Put units or server builds here: splits ownership across two repos.
- Pin daemon commits here: adds a second bump PR for every daemon release.

## Cost

- `apply` relies on the daemon's install command staying idempotent.
- Reverting a commit in this repo does not revert a daemon update.
