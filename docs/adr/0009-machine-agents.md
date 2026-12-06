---
date: 2026-12-06
---

# ADR-0009: Machine agents: peers, no leader

Run one peer `machine` agent per host with no leader, using this repo and Herdr
cores as the only state.

## Rules

- Run one `machine` agent per host in its original checkout; run vault agents
  the same way.
- Never elect a leader or store separate agent memory; this repo and Herdr
  cores hold all state.
- Read live host state from Herdr and `jj` instead of assuming it.

## Why

- Any host can stay offline without blocking work on other hosts.
- Peer agents delegate visible work across hosts with no single point of
  failure.

## Rejected

- Central leader agent: creates a single point of failure when that host sleeps.
- Separate agent memory files: drift from the repo and live host state.

## Cost

- Agents must query live state and sync remote hosts after a merge.
