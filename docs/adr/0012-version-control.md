---
date: 2026-12-06
---

# ADR-0012: Version control: jj first

Use `jj` colocated with `git` for all version control, with SSH-signed commits
and one `jj` workspace per task.

## Rules

- Use `jj` for all repo work; use `git` only when no `.jj` directory exists or
  a tool requires `git`.
- Colocate every `jj` repo with `git` so external tools, editors, and `gh` can
  still read it.
- Sign commits with the SSH key (on push in `jj`, on commit in `git`).
- Keep original clones in `~/Code` and create one `jj` workspace per task in
  `~/Workspaces`.

## Why

- `jj` records every change in an operation log, so mistakes and agent errors
  recover cleanly without stash or reflog workarounds.
- First-class workspaces and conflict-tolerant rebases let parallel agents edit
  the same repo safely.
- Colocation keeps `git`-only tools and editors working with no extra sync step.

## Rejected

- Plain `git`: worktrees, stashes, and interactive rebases are fragile for
  parallel agents and make state easy to lose.
- `jj` without colocation: breaks `git`-aware tools, hooks, and editor
  integrations that expect `.git`.

## Cost

- `jj` workspaces have no attached `git` HEAD or remotes, so `gh` commands need
  `-R <owner>/<repo>` and some `gh` plugins cannot run.
- `jj` tracks untracked files automatically, so agents must delete temporary
  builds before snapshots.
