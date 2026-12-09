---
date: 2026-12-10
supersedes: [ADR-0013]
---

# ADR-0014: Shell: bash everywhere

Use `bash` as the interactive shell and as the script language, with a small
config of our own and no framework.

## Rules

- `bash` is the login shell on every host. Its interactive config lives in
  `bash/`: prompt, keys, abbreviations, completions.
- Write executable scripts in `bash`: commands in `~/.local/bin`, task
  scripts, hooks and setup. Check them with `shellcheck` and `shfmt`.
- Keep `env.sh` in POSIX `sh`, because `mise`, KDE and login shells source it.
- Never add a shell framework or a line editor that replaces readline.

## Why

- One language for typing and scripts: a command line moves into a script
  unchanged, and interactive helpers can share code with scripts.
- Agents run and write `bash`, and `shellcheck` checks the interactive config
  too.
- `bash` 5.3, readline, `bash-completion` and `fzf` now cover what `fish` gave
  us; most tools ship `bash` completions.
- `bash` comes with the OS, so `mise` no longer installs a shell.

## Rejected

- Keep `fish` to type: two shell languages, and its config cannot be checked.
- `zsh`, or `bash` with a framework or `ble.sh`: more to learn and maintain for
  little gain.

## Cost

- Autosuggestions and syntax colors on the command line are gone.
- Abbreviations and some key bindings need `bind -x` tricks.
