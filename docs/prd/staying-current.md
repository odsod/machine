---
updated: 2026-12-26
design: [ADR-0004, ADR-0005, ADR-0015]
---

# PRD: Staying current

## Problem

- The owner wants new releases soon, on every host alike, without surprises
  during a sync.
- A release can be malicious, and the first days are the most dangerous.

## Behavior

- Owner runs one bump command → new releases land as one change to review.
  Most wait three days first; a few trusted tools land on day one.
- Owner needs an urgent fix → they can take that one release at once.
- Owner runs the check → config mistakes fail before they reach a host.
- Owner asks what a host is missing → it answers without changing anything.
- Owner syncs a host after a merge → it catches up; an offline host catches
  up later.
- A sync never upgrades OS packages; the owner does that separately.

## Out of scope

- Unattended upgrades.
