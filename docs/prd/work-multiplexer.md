---
updated: 2026-12-06
design: [ADR-0008, ADR-0009, ADR-0011]
---

# PRD: Work multiplexer

## Problem

- The owner runs many streams of work at once, across machines and devices.
- Without a multiplexer, work is tied to one window on one machine.

## Behavior

- A workstream is a space, and a topic is a tab in it.
- Owner starts a workstream from a repo and bookmark → it opens on the chosen
  machine.
- The app closes or the network drops → work keeps running, and the owner
  reattaches from desktop, laptop or phone.
- Owner looks at the agent panes → each shows if it is working or waits on the
  owner.
- Agents start child agents in visible tabs, on any machine.
- One key jumps to a machine's own agent or a vault agent, and back.
- Owner opens a link from a remote terminal → it opens on the device in front
  of the owner.

## Out of scope

- Non-terminal work (browser, GUI apps), for now.
- Push notifications.
- Devices this repo does not manage.
