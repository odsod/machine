---
date: 2026-12-06
superseded_by: ADR-0015
---

# ADR-0006: Versions: pinned, bumped on purpose

Pin managed tools and files, and change pins only through explicit bump
commits.

## Rules

- Pin every managed tool and file in `mise.lock` where supported, or in topic
  config.
- Change pins only with `mise run bump` commits, never during `apply`.
- Take new releases on day one, with no cooldown.
- Leave Fedora OS packages unpinned and upgrade them outside `apply`.

## Why

- Unpinned tools make hosts drift and break work during a routine sync.
- Explicit bump commits give fast updates that revert cleanly.

## Rejected

- Track `latest` on `apply`: hosts drift and bad updates have no revert commit.
- Release cooldown: cuts day-one bugs, but delays fixes the owner wants.

## Cost

- Day-one bumps bring frequent small commits and occasional upstream breaks.
