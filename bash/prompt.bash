# shellcheck shell=bash disable=SC2016 # PS0 expands later, on purpose
# Two-line prompt, ported from fish/prompt.fish. Only jj or git forks; the
# rest reads files with builtins.

# Prevent Python virtualenv activate scripts from altering the prompt
export VIRTUAL_ENV_DISABLE_PROMPT=1

# Escapes for readline: \001 and \002 mark bytes that take no columns.
__c() { printf -v REPLY '\001\e[38;2;%sm\002' "$1"; }
__prompt_badge() { # rgb text
  local open close
  __c '216;222;233'
  open=$REPLY
  __c "$1"
  close=$REPLY
  __ps1+="$open [$close$2$open]"
}

__prompt_vcs() {
  local dir=$PWD out
  while [[ -n $dir ]]; do
    if [[ -d $dir/.jj ]]; then
      out=$(jj log -r @ --no-graph --ignore-working-copy -T 'separate(" ", change_id.shortest(8), bookmarks.map(|b| b.name()).join(" "), if(conflict, "[×]"), if(description == "", "[∅]"))' 2>/dev/null)
      [[ -n $out ]] && __prompt_badge '129;161;193' " $out"
      return
    fi
    if [[ -e $dir/.git ]]; then
      out=$(git branch --show-current 2>/dev/null)
      [[ -n $out ]] || out=$(git rev-parse --short HEAD 2>/dev/null)
      [[ -n $out ]] && __prompt_badge '129;161;193' " $out"
      return
    fi
    dir=${dir%/*}
  done
}

__prompt_gcloud() {
  local project=${CLOUDSDK_CORE_PROJECT-} cfg line
  if [[ -z $project && -f ~/.config/gcloud/active_config ]]; then
    read -r cfg <~/.config/gcloud/active_config
    if [[ -n $cfg && -f ~/.config/gcloud/configurations/config_$cfg ]]; then
      while IFS= read -r line; do
        if [[ $line == "project = "* ]]; then
          project=${line#project = }
          break
        fi
      done <~/.config/gcloud/configurations/config_"$cfg"
    fi
  fi
  [[ -n $project ]] && __prompt_badge '129;161;193' "󱇶  $project"
}

__prompt_docker() {
  local ctx=${DOCKER_CONTEXT-} json
  if [[ -z $ctx && -f ~/.docker/config.json ]]; then
    IFS= read -r -d '' json <~/.docker/config.json
    [[ $json =~ \"currentContext\"[[:space:]]*:[[:space:]]*\"([^\"]+)\" ]] && ctx=${BASH_REMATCH[1]}
  fi
  [[ -n $ctx && $ctx != default ]] && __prompt_badge '136;192;208' " $ctx"
}

# A prompt at the top of the screen gets no empty line above it: the first
# prompt of a Herdr app pane (herdr-core pads it; plain terminals do not), and
# the prompt after `clear` or Ctrl-L (keys.bash sets the flags).
__prompt_top=${HC_TERMINAL_ID:+1}
__prompt_clear=
PS0='${ __prompt_t0=$EPOCHREALTIME; desktop_env_refresh; }'

__prompt() {
  local last_status=$? duration=
  if [[ -n ${__prompt_t0-} ]]; then
    duration=$(((${EPOCHREALTIME/./} - ${__prompt_t0/./}) / 1000))
    unset __prompt_t0
  fi
  desktop_env_refresh
  history -a

  __ps1=
  if [[ -n $__prompt_clear ]]; then
    __ps1=$'\001\e[H\e[2J\002'
    __prompt_top=1 __prompt_clear=
  fi
  # Line 1: empty line before the prompt, unless it is at the top.
  [[ -n $__prompt_top ]] || __ps1+=$'\n'
  __prompt_top=

  __c '235;203;139'
  __ps1+="$REPLY${PWD/#"$HOME"/\~}"
  __prompt_vcs
  [[ -n ${VIRTUAL_ENV-} ]] && __prompt_badge '163;190;140' " ${VIRTUAL_ENV##*/}"

  local tf_ws=${TF_WORKSPACE-}
  [[ -z $tf_ws && -f .terraform/environment ]] && read -r tf_ws <.terraform/environment
  [[ -n $tf_ws && $tf_ws != default ]] && __prompt_badge '180;142;173' " $tf_ws"

  __prompt_gcloud
  __prompt_docker

  # Execution duration (>= 2 s)
  if [[ -n $duration ]] && ((duration >= 2000)); then
    if ((duration >= 60000)); then
      __prompt_badge '235;203;139' "took $((duration / 60000))m $((duration % 60000 / 1000))s"
    else
      __prompt_badge '235;203;139' "took $((duration / 1000))s"
    fi
  fi
  __ps1+=$'\001\e[0m\002\n'

  # Line 2: readline prints the vi mode string here. Color "$" by status.
  local color='216;222;233'
  ((last_status == 0)) || color='191;97;106'
  bind "set vi-ins-mode-string \"\\1\\e[5 q\\e[38;2;${color}m\\2\$ \\1\\e[0m\\2\""
  bind 'set vi-cmd-mode-string "\1\e[1 q\e[38;2;216;222;233m\2: \1\e[0m\2"'
  return "$last_status"
}

# PS1 expands the variable; its text is never parsed again, so a directory
# name with "$(...)" or "\" shows as typed.
PS1='${__ps1}'
PROMPT_COMMAND=(__prompt "${PROMPT_COMMAND[@]}")
