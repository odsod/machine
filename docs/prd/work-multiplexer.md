---
updated: 2026-12-26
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
- Owner looks at the status bar → each coding agent's plan limits show what is
  left, and a limit that runs out before it resets lights up.
- Owner looks at the tab bar → it counts the lines changed, the owner's open
  pull requests and the reviews that wait for the owner. Red is
  broken and yellow waits for the owner, and a click lists the pull requests.
- Owner opens a review → they read the diff, comment on lines, and approve,
  comment or request changes. Nothing is sent before they submit.
- Owner opens their own pull request → they read the messages and the diff,
  comment on lines to steer the agent that wrote it, and merge it or turn on
  auto-merge. The repo's rules always apply. In a stack, only the lowest open one
  can merge.
- Owner opens the Linear panel → they see all active initiatives, and their own
  projects and issues. A late date is yellow, and what is off track is red.
- Owner opens Delivery → they see which workflows fail on the main branch now, and
  how often each one failed lately.
- Owner opens Alerts → they see the Google Cloud alerts that are open now, and what
  to do about each. Dev alerts never color the tab bar.
- Owner opens Errors → they see the errors that no Linear ticket tracks, the ones
  that came back after their ticket closed, then the ones whose ticket is theirs
  or needs a person. The other tracked ones are gray.
- Owner opens PostHog → they see the support tickets where the customer wrote last,
  with the conversation, and the errors that customers met.
- Owner sees how much the Google Cloud cost changed over a day and a week, and
  opens Cost for the services and projects behind it.
- A login expires → its counter shows a `?`, never a calm number.
- Owner opens Needs human → they see the issues that agents handed back, new ones
  first.
- Agents start child agents in visible tabs, on any machine.
- One key jumps to a machine's own agent or a vault agent, and back.
- Owner opens a link from a remote terminal → it opens on the device in front
  of the owner.

## Out of scope

- Non-terminal work (browser, GUI apps), for now.
- Push notifications.
- Devices this repo does not manage.
