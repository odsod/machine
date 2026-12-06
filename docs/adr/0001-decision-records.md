---
date: 2026-12-06
---

# ADR-0001: Decision records: short ADRs and PRDs

Record architecture principles in short ADRs and user features in short PRDs so
agents keep settled choices.

## Rules

- Record each architecture topic as a short ADR in `docs/adr/`.
- Record each user feature as a short PRD in `docs/prd/`.
- Put how-to rules in `AGENTS.md` and reasons in ADRs; never repeat a rule.

## Why

- Agents make most changes here and undo settled choices without the why.
- Short docs stay read and current, while long docs rot.

## Rejected

- Code and `AGENTS.md` only: leaves no record of why or what we rejected.
- Full design docs: too heavy for a provisioning repo.

## Cost

- Changing a settled principle adds an ADR step.
- Authors must keep ADRs and `AGENTS.md` free of overlap.
