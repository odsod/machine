---
date: 2026-12-06
---

# ADR-0011: SSH keys: post-quantum first

Require post-quantum hybrid SSH key exchange now, keep RSA keys until one ML-DSA
rotation, and manage authorized keys here.

## Rules

- Require post-quantum hybrid key exchange (ML-KEM or `sntrup`) on client and
  server; remove classical algorithms.
- Use RSA host keys and RSA-4096 user keys now; rotate once to `mldsa87-p384`
  when all clients support it, then drop Ed25519.
- Manage authorized keys in this repo, and forward the SSH agent only to own
  hosts.
- Put exceptions for lagging devices in private config (ADR-0007).

## Why

- The 2026-12-01 NSA PQC advisory flags 256-bit curves as weak; recorded
  classical key exchange faces later decryption, while weak auth keys allow only
  live attacks.
- Some clients and appliances still lag on ML-DSA or post-quantum key exchange.

## Rejected

- Rotate to `mldsa44-ed25519` now: its Ed25519 half forces a second rotation.
- Switch to P-384 user keys now: gives no gain over existing RSA-4096 keys.

## Cost

- Hosts must still accept Ed25519 keys until Herdr Mobile supports ML-DSA.
- Lagging devices need per-host exceptions in private config.
