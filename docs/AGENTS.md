# Docs

- `adr/`: architecture principles. How the repo works, and why.
- `prd/`: user features. What the owner gets from the machine, and why.
- The test: can the owner observe it without reading the repo? Yes: PRD. No:
  ADR.
- Keep both short: essentials only, about half a page. No current-state
  detail (versions, paths, flags) unless it is the decision itself; the repo
  is the record of that.
- Write in ASD-STE100 Simplified Technical English: short sentences, active
  voice, plain verbs, bullets. No em dashes.
- Public repo: no employer names, private repo names, names of devices
  this repo does not manage, or account identifiers.

## ADRs

- File: `adr/NNNN-<topic>.md`, four-digit sequence, lowercase topic slug.
- Title: `ADR-NNNN: <Topic>: <stance>` (topic first, stance in 2 to 4 words),
  followed by a one-sentence principle under the status line.
- One topic per ADR. Write one for a choice that is expensive to reverse, or
  that agents would otherwise argue again.
- Status line: `Proposed | Accepted | Superseded by ADR-NNNN · YYYY-MM-DD`. Add
  `· Supersedes ADR-NNNN` only when it applies.
- Lifecycle: `Proposed` → `Accepted` → `Superseded by ADR-NNNN`. Edit a
  Proposed ADR freely. After Accepted, change only the status line; a new ADR
  replaces it. Never delete an ADR.
- A change that contradicts an Accepted ADR needs a new ADR first. Propose it
  and stop for the owner's approval.
- `Cost` holds only downsides; put upsides in `Why`.

```markdown
# ADR-NNNN: <Topic>: <stance>

Proposed · YYYY-MM-DD · Supersedes ADR-NNNN

<One sentence: the principle.>

## Rules

- What an agent must do or never do. 2 to 4 bullets.

## Why

- The forces behind it. 2 to 3 bullets.

## Rejected

- <Alternative>: why not. 1 to 2 bullets.

## Cost

- What gets harder. 1 to 2 bullets.
```

Example:

```markdown
# ADR-0004: Apply: one idempotent command

Proposed · 2026-12-06

`mise run apply` brings a host to the state of the repo, and a rerun changes
nothing.

## Rules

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
```

## PRDs

- File: `prd/<feature>.md`, lowercase kebab case, no number. A PRD is a
  living description: edit it in place when the feature changes, in the same
  commit as the change.
- A PRD describes the experience the owner gets, not the tools behind it. Name
  tools only in the Design links (and only where a behavior cannot be stated
  otherwise). Ask: would this PRD still hold if we swapped the tool?
- Lifecycle: `Draft` → `Accepted`.

```markdown
# PRD: <Feature>

- Status: Draft | Accepted
- Updated: YYYY-MM-DD
- Design: [ADR-NNNN](../adr/NNNN-<slug>.md), …

## Problem

- 2 to 4 bullets: what the owner needs, and why.

## Behavior

- <Owner does or sees X> → <what happens>.

## Out of scope

- <What this feature will not do>, and why.
```
