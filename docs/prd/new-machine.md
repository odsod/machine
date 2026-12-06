# PRD: New machine

- Status: Draft
- Updated: 2026-12-06
- Design: [ADR-0002](../adr/0002-platform.md),
  [ADR-0003](../adr/0003-provisioning.md), [ADR-0004](../adr/0004-apply.md)

## Problem

- Setting up a new laptop or desktop by hand takes days.
- Hand-built hosts never come out the same twice.
- Forgotten setup steps surface later and interrupt real work.

## Behavior

- Owner runs one setup command on a fresh Fedora install → the host gets all
  managed tools, desktop settings, keyboard layout, shell, agents, and remote
  access.
- Setup ends with missing logins or keys → the output names each step the owner
  must run, instead of letting it fail later.
- Owner adds the new host to the machine mesh (one entry in this repo) → after
  a sync, every host and its agents can reach it, and it can reach them.
- A host that is not in the mesh (a server, a phone) → stays out of the
  multiplexer, with no warnings.
- Owner reruns setup on a ready host → nothing changes and no service restarts.

## Out of scope

- Installing the operating system or partitioning disks: setup starts from a
  fresh Fedora install.
- Copying private keys or account logins automatically: the owner supplies
  credentials on each new host.
