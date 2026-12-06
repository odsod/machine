---
date: 2026-12-06
---

# ADR-0002: Platform: Fedora KDE only

Target only Fedora with KDE Plasma on Wayland, on `linux-x64`.

## Rules

- Write config and scripts for Fedora with KDE Plasma on Wayland only.
- Do not add portability layers for other operating systems, desktops, or CPUs.
- Lock tool binaries for `linux-x64` only.

## Why

- Each extra OS, desktop, or CPU adds untested paths for personal hosts.
- Host features need recent kernels, graphics, KDE, and OpenSSH from Fedora.

## Rejected

- Support macOS or other distros: adds upkeep for hosts the owner lacks.
- Immutable Fedora (Silverblue, Kinoite): read-only `/usr` fights host setup.

## Cost

- Non-Fedora hosts stay out of scope.
