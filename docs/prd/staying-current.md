---
updated: 2026-12-06
design: [ADR-0004, ADR-0005, ADR-0006]
---

# PRD: Staying current

## Problem

- The owner wants new releases on day one, on every host alike, without
  surprises during a sync.

## Behavior

- Owner runs one bump command → all new releases land as one change to
  review.
- Owner runs the check → config mistakes fail before they reach a host.
- Owner asks what a host is missing → it answers without changing anything.
- Owner syncs a host after a merge → it catches up; an offline host catches
  up later.
- A sync never upgrades OS packages; the owner does that separately.

## Out of scope

- Unattended upgrades.
