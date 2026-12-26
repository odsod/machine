---
date: 2026-12-26
supersedes: [ADR-0006]
---

# ADR-0015: Versions: pinned, with a cooldown

Pin managed tools and files, change pins only through explicit bump commits,
and let new releases age before a bump takes them.

## Rules

- Pin every managed tool and file in `mise.lock` where supported, or in topic
  config. Change pins only with `mise run bump` commits, never during `apply`.
- Hold new mise tool releases back for three days. Exempt only tools whose
  publisher we trust and whose fixes we want at once.
- For an urgent fix, override the cooldown by hand for that one tool.
- Leave Fedora OS packages unpinned and upgrade them outside `apply`.

## Why

- Unpinned tools make hosts drift and break work during a routine sync.
- A lockfile does not help when it locks a malicious release. Hosts hold
  credentials and run agents without prompts, so one bad package costs a lot.
- Bad releases are often found within days, before a bump takes them.

## Rejected

- Track `latest` on `apply`: hosts drift and bad updates have no revert commit.
- No cooldown (ADR-0006): fast fixes, but no time for others to find an attack.

## Cost

- Most tools run a few days behind, and the exempt list needs care.
- The cooldown misses sources with no release date in mise: some direct
  downloads, Neovim plugins, and the desktop app pins.
