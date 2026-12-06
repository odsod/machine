# PRD: Staying current

- Status: Draft
- Updated: 2026-12-06
- Design: [ADR-0004](../adr/0004-apply.md),
  [ADR-0005](../adr/0005-repo-layout.md), [ADR-0006](../adr/0006-versions.md)

## Problem

- The owner wants new releases on day one, not weeks later.
- Every host must run the same versions so work behaves the same everywhere.
- Surprise upgrades during routine syncs break active work and are hard to undo.

## Behavior

- Owner runs one update command → all new managed releases land in one change
  to review, with no host modified yet.
- Owner runs the check before a merge → config mistakes, formatting errors, or
  unwired setup steps fail before they reach any host.
- Owner inspects a host before syncing → the host lists what is missing or
  would change, without touching anything.
- Owner runs one sync command after a merge → the host catches up safely;
  offline hosts catch up the same way when they come back.
- Routine sync runs on any host → OS packages stay untouched; OS upgrades run
  only on the owner's schedule.

## Out of scope

- Unattended background upgrades: the owner chooses when to review updates and
  when to sync.
- Release cooldowns: the owner prefers day-one releases with clean reverts over
  waiting.
