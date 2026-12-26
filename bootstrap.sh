#!/usr/bin/env bash
set -euo pipefail

# Bootstrap a fresh machine from this repo.
#
# Prerequisites:
#   sudo curl -fsSLo /etc/yum.repos.d/mise.repo https://mise.jdx.dev/rpm/mise.repo
#   sudo dnf install -y mise
#
# Then run:
#   ./bootstrap.sh

if ! command -v mise &>/dev/null; then
  echo "mise not found. Install via:"
  echo "  sudo curl -fsSLo /etc/yum.repos.d/mise.repo https://mise.jdx.dev/rpm/mise.repo"
  echo "  sudo dnf install -y mise"
  exit 1
fi

mise trust
mise bootstrap --yes
