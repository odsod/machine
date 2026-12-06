---
date: 2026-12-06
---

# ADR-0007: Privacy: public repo, private config

Keep this repo public and generic, and store all private config in private
repos.

## Rules

- Keep only public, generic config here: no employer names, account IDs, or
  names of devices this repo does not manage.
- Store and install private config from private repos.
- Load private config first where it must override this repo's defaults.
- Never commit plain-text secrets to any repo; public keys are allowed.

## Why

- A public repo lets others read and reuse the setup and keeps config generic.
- Agents write most commits, so the privacy boundary must be simple and strict.

## Rejected

- Make this repo private: stops sharing and lets config stop being generic.
- Commit encrypted secrets here: adds key upkeep and still leaks file names.

## Cost

- Every change needs a privacy check, and some features span two repos.
