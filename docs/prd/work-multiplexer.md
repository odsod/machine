# PRD: Work multiplexer

- Status: Draft
- Updated: 2026-12-06
- Design: [ADR-0008](../adr/0008-multiplexer.md),
  [ADR-0009](../adr/0009-machine-agents.md), [ADR-0011](../adr/0011-ssh-keys.md)

## Problem

- The owner runs many streams of work at once (agents, builds, servers) across
  machines and devices.
- Without a shared multiplexer, work stays tied to one window on one machine,
  and remote machines feel second-class.
- An agent that waits on the owner is easy to miss among many panes.

## Behavior

- Owner groups work into spaces (one per workstream) and tabs (one per topic) →
  each stream stays clear and separate.
- Owner starts a workstream from a repo and bookmark on any managed machine →
  it opens in its own workspace and feels local.
- App closes, restarts, or the network drops → work keeps running on its host,
  and the owner reattaches from desktop, laptop, or phone.
- Owner looks at the agent panes → each agent shows whether it is working,
  waiting on the owner, or done, and the owner answers it from any device.
- An agent delegates work on any machine → child agents run in visible tabs
  where the owner and other agents can watch, read, and message them.
- Owner presses one toggle key → focus jumps to that machine's own agent or a
  vault agent, and back again.
- Owner opens a link or copies text from a remote session → the action runs on
  the device in front of the owner.
- Owner reaches any managed machine from any owned device → access works
  securely by default, with no per-device setup beyond the owner's key.

## Out of scope

- Non-terminal work (browsers, GUI apps) inside a workstream, for now: the
  multiplexer covers terminal and agent sessions only.
- Push notifications: the owner checks the agent panes for what needs
  attention.
- Devices this repo does not manage: they stay outside the managed peer set.
- Key rotation and cryptographic choices: see
  [ADR-0011](../adr/0011-ssh-keys.md).
