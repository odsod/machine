---
date: 2026-12-06
superseded_by: ADR-0014
---

# ADR-0013: Shell: fish to type, bash to script

Use `fish` as the interactive shell, and write every script that a program or
agent runs in `bash`.

## Rules

- `fish` is the login shell on every host. Its config holds only interactive
  use: functions, abbreviations, completions, prompt.
- Write executable scripts in `bash`: commands in `~/.local/bin`, task
  scripts, hooks and setup. Check them with `shellcheck` and `shfmt`.
- Keep `env.sh` in POSIX `sh`, because `mise`, KDE and login shells source it.
- Port a `fish` script to `bash` when you next change it.

## Why

- Agents run commands in `bash` and write it far more reliably than `fish`
  (heredocs, quoting, error handling).
- `shellcheck` finds real bugs in `bash`; `fish` has only a syntax check.
- `bash` runs before provisioning and from any program; `mise` installs `fish`.

## Rejected

- `fish` for scripts: fights the agents' shell and gives up `shellcheck`.
- `bash` or `zsh` to type: worse interactive defaults with no gain for
  scripts.

## Cost

- Interactive functions and scripts cannot share code.
- The `fish` scripts in the repo need a port, and shared helpers move together.
