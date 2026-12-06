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
  followed by a one-sentence principle.
- One topic per ADR. Write one for a choice that is expensive to reverse, or
  that agents would otherwise argue again.
- Attributes live in YAML frontmatter, checked by `tasks/check-docs.sh`
  against `adr.schema.json`.
- A merged ADR is in force; the pull request is the proposal. Never delete an
  ADR. To replace one, merge a new ADR with `supersedes`, and set
  `superseded_by` in the old one. Change nothing else in a merged ADR.
- A change that contradicts a merged ADR needs a new ADR first. Propose it
  and stop for the owner's approval.
- `Cost` holds only downsides; put upsides in `Why`.

```markdown
---
date: YYYY-MM-DD
supersedes: [ADR-NNNN] # only when it applies
superseded_by: ADR-NNNN # only when it applies
---

# ADR-NNNN: <Topic>: <stance>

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
---
date: 2026-12-06
---

# ADR-0004: Apply: one idempotent command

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
  tools only in `design` (and only where a behavior cannot be stated
  otherwise). Ask: would this PRD still hold if we swapped the tool?
- Attributes live in YAML frontmatter, checked against `prd.schema.json`.
  `design` lists the ADRs behind the feature.
- A merged PRD describes the feature as it is. Only describe behavior that
  exists.

```markdown
---
updated: YYYY-MM-DD
design: [ADR-NNNN, ADR-NNNN]
---

# PRD: <Feature>

## Problem

- 2 to 4 bullets: what the owner needs, and why.

## Behavior

- <Owner does or sees X> → <what happens>.

## Out of scope

- <What this feature will not do>, and why.
```
