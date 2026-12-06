---
date: 2026-12-06
---

# ADR-0004: Apply: one idempotent command

`mise run apply` brings a host to the state of the repo, and a rerun changes
nothing.

## Rules

- Sync the whole repo with `mise run apply`; do not use partial syncs.
- Every setup task is a dependency of `apply`; the check fails on any other.
- A rerun with no change writes nothing and restarts nothing.
- `apply` installs what is missing. It never upgrades OS packages.

## Why

- Steps run by hand or only once make hosts drift.
- Safe reruns let every host sync after every merge.

## Rejected

- Setup commands per topic: nobody knows what ran where.
- Upgrades during `apply`: each sync becomes a risky upgrade.

## Cost

- Each setup script needs change checks.
