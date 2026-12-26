---
date: 2026-12-26
---

# ADR-0016: Panels: readers decide, Herdr draws

One file lists the top bar panels, a reader for each decides what matters, and
one shared mod draws them all.

## Rules

- List every panel, its order and its settings in one file. Build the tab bar and
  the layout from it.
- Keep each decision (what is loud, what is late, what comes first) in the
  reader. The mod that draws knows no topic.
- Give readers their settings only as environment variables. Add a setting only
  when the owner tunes it or readers share it.
- Give a panel its own mod only when the owner acts in it, as in a review.

## Why

- A new panel took edits in seven places, and rules were copied between readers
  and the tab bar.
- A reader is a script that runs and tests without the app.
- Herdr updates break patches, so less code in them costs less upkeep.

## Rejected

- Herdr's layout options: they hold only switches and short choices.
- A config file for each panel: shared rules drift apart.

## Cost

- All panels look alike, and a new kind of row needs a change in the shared mod.
- Readers write ages as text, so ages stand still between two reads.
