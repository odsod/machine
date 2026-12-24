#!/usr/bin/env bash
set -euo pipefail

# Laptops reach the NAS away from home through the media server's tailnet
# subnet route (192.168.1.158/32, see the house repo). The desktop stays on
# the LAN.
if [ "$(uname -n)" = "odsod-desktop" ]; then
  exit 0
fi
if [ "$(tailscale debug prefs 2>/dev/null | jq -r '.RouteAll')" != "true" ]; then
  echo "[nfs] Accepting tailnet routes"
  tailscale set --accept-routes
fi
