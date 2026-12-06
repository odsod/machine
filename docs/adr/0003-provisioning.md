---
date: 2026-12-06
---

# ADR-0003: Provisioning: mise for everything

Manage all host tools, packages, files, dotfiles, services, and tasks through
`mise`.

## Rules

- Use `mise` for tools, OS packages, system files, dotfiles, services, and
  tasks.
- Install all dev tools through `mise`, never through standalone installers.
- Put logic that `mise` cannot express into a script run by a `mise` task.

## Why

- Separate managers split state and syntax across tools.
- One language, one lockfile, and one entry point manage the whole host.

## Rejected

- Ansible: adds a second language and push model personal hosts do not need.
- Nix or Home Manager: fights Fedora packages and needs its own ecosystem.

## Cost

- Relying on `mise` and its experimental features adds upgrade risk.
