---
updated: 2026-12-06
design: [ADR-0002, ADR-0003, ADR-0004]
---

# PRD: New machine

## Problem

- A host set up by hand never comes out the same twice.

## Behavior

- Owner runs one command on a fresh Fedora install → the host gets the full
  setup.
- Setup needs a login → it names the command to run.
- Owner adds the host to the machine mesh in this repo → after a sync, the
  other hosts and their agents can reach it.
- Owner reruns setup → nothing changes.

## Out of scope

- Installing the operating system.
- Copying keys or logins between hosts.
