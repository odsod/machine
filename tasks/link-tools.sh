#!/usr/bin/env bash
# Point links into tool installs at the versions this config selects. A
# postinstall link follows whichever version installed last, so an older pin
# from another workspace can move it back, and prune then leaves it dangling.
# Run from apply, as herdr:setup-core does for hc.
set -euo pipefail

log() { echo "[tools:link] $*"; }

link() {
  local target=$1 link=$2
  if [ ! -e "$target" ]; then
    log "Missing $target; not linking $link" >&2
    return
  fi
  if [ "$(readlink "$link" 2>/dev/null)" != "$target" ]; then
    mkdir -p "$(dirname "$link")"
    ln -fsT "$target" "$link"
    log "Linked $link to $target"
  fi
}

bin="$HOME/.local/bin"
data="${XDG_DATA_HOME:-$HOME/.local/share}"

nvim="$(mise where neovim)/bin/nvim"
link "$nvim" "$bin/vim"
link "$nvim" "$bin/vi"
link "$(mise where http:soap-ui)/bin/soapui.sh" "$bin/soap-ui"
obsidian="$(mise where http:obsidian)"
link "$(echo "$obsidian"/Obsidian-*.AppImage)" "$bin/obsidian-app"
# The obsidian wrapper extracts obsidian-cli next to the AppImage on first use.
[ -e "$obsidian/obsidian-cli" ] && link "$obsidian/obsidian-cli" "$bin/obsidian-cli"
music_assistant="$(mise where http:music-assistant)"
link "$(echo "$music_assistant"/Music.Assistant_*.AppImage)" "$bin/music-assistant"
# The launcher icon ships only inside the AppImage; extract it once per version.
icon="$music_assistant/music-assistant-companion.png"
if [ ! -e "$icon" ]; then
  tmp="$(mktemp -d)"
  (cd "$tmp" && "$bin/music-assistant" --appimage-extract usr/share/icons/hicolor/128x128/apps/music-assistant-companion.png >/dev/null)
  install -m 644 "$tmp/squashfs-root/usr/share/icons/hicolor/128x128/apps/music-assistant-companion.png" "$icon"
  rm -rf "$tmp"
fi
link "$icon" "$data/icons/hicolor/128x128/apps/music-assistant-companion.png"
link "$(mise where http:herdr-app)/herdr-app.svg" "$data/icons/hicolor/scalable/apps/herdr-app.svg"
# gh runs `gh stack` only from its extension dir. A symlinked dir is a local
# extension, which `gh extension upgrade` refuses to touch.
link "$(mise where github:github/gh-stack)" "$data/gh/extensions/gh-stack"
