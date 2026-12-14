# shellcheck shell=bash
# Fedora defaults: profile.d scripts and bash-completion.
# shellcheck source=/dev/null
[[ -f /etc/bashrc ]] && . /etc/bashrc

# Read env.sh again even when the parent already did, as fish does: herdr-core
# terminals inherit the env of a core that may predate the last change.
unset ODSOD_MACHINE
# shellcheck source=env.sh
. ~/.profile
# Drop the duplicate PATH entries that the second read adds. Also drop the
# parent's mise tool paths and session: with them, `mise activate` keeps the
# shims first, and each tool call pays ~85 ms for the shim.
unset __MISE_DIFF __MISE_SESSION __MISE_ORIG_PATH
__path='' __dir=''
while IFS= read -r -d : __dir; do
  [[ $__dir == "$HOME"/.local/share/mise/installs/* ]] && continue
  [[ :$__path: == *:"$__dir":* ]] || __path+=${__path:+:}$__dir
done <<<"$PATH:"
PATH=$__path
unset __path __dir

if [[ $- != *i* ]]; then return; fi
[[ -n ${CURSOR_AGENT-} ]] && return

# Per-host history, as fish does. Write each command at once.
mkdir -p ~/.local/state/bash
HISTFILE=~/.local/state/bash/history-${HOSTNAME%%.*}
HISTSIZE=100000
HISTFILESIZE=200000
HISTCONTROL=ignoreboth
HISTTIMEFORMAT='%F %T '
shopt -s histappend cmdhist lithist autocd globstar

# shellcheck source=bash/desktop-env.bash
. ~/.config/bash/desktop-env.bash
# shellcheck source=bash/prompt.bash
. ~/.config/bash/prompt.bash

eval "$(mise activate bash)"
eval "$(fzf --bash)"

# shellcheck source=bash/keys.bash
. ~/.config/bash/keys.bash
