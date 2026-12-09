# shellcheck shell=bash
# herdr-core terminals outlive the desktop session that started them, so they
# can hold a stale display and D-Bus address. Refresh them from the user
# manager, as the xdg-open shim does for programs. The prompt runs this before
# each prompt and each command.
desktop_env_refresh() {
  # herdr-core sets HC_TERMINAL_ID in every terminal it runs.
  [[ -n ${HC_TERMINAL_ID-} ]] || return 0
  local runtime_dir=${XDG_RUNTIME_DIR:-/run/user/$UID}

  # Short-circuit if the current session socket is still valid.
  [[ -n ${WAYLAND_DISPLAY-} && -S $runtime_dir/$WAYLAND_DISPLAY ]] && return 0
  [[ ${DISPLAY-} =~ ^:?([0-9]+) && -S /tmp/.X11-unix/X${BASH_REMATCH[1]} ]] && return 0

  # If neither is set, and no graphical socket exists on the host, do nothing.
  if [[ -z ${WAYLAND_DISPLAY-} && -z ${DISPLAY-} ]]; then
    local s found=
    for s in "$runtime_dir"/wayland-* /tmp/.X11-unix/X*; do
      [[ -S $s ]] && found=1 && break
    done
    [[ -n $found ]] || return 0
  fi

  command -v systemctl >/dev/null || return 0
  local manager_env line name
  manager_env=$(systemctl --user show-environment 2>/dev/null) || return 0
  local -A env=()
  while IFS= read -r line; do
    env[${line%%=*}]=${line#*=}
  done <<<"$manager_env"

  for name in \
    DISPLAY WAYLAND_DISPLAY XAUTHORITY \
    XDG_RUNTIME_DIR XDG_CURRENT_DESKTOP XDG_SESSION_DESKTOP XDG_SESSION_TYPE \
    DESKTOP_SESSION DBUS_SESSION_BUS_ADDRESS \
    KDE_FULL_SESSION KDE_SESSION_VERSION QT_WAYLAND_RECONNECT; do
    if [[ -v env[$name] ]]; then
      export "$name=${env[$name]}"
    else
      unset "$name"
    fi
  done
}
desktop_env_refresh

# Stabilize SSH agent socket for session persistence.
# Remote SSH sessions should keep their forwarded agent; local desktop shells
# use the user ssh-agent socket, even before it listens (as env.sh does):
# herdr-core terminals can start seconds ahead of socket activation.
refresh_ssh_auth_sock() {
  local stable_sock=$HOME/.ssh/auth_sock
  local runtime_sock=/run/user/$UID/ssh-agent.socket
  local chosen_sock=

  if [[ -n ${SSH_AUTH_SOCK-} && $SSH_AUTH_SOCK != "$stable_sock" && -S $SSH_AUTH_SOCK ]]; then
    chosen_sock=$SSH_AUTH_SOCK
  elif [[ -z ${SSH_CONNECTION-} ]]; then
    chosen_sock=$runtime_sock
  elif [[ -S $stable_sock ]]; then
    chosen_sock=$stable_sock
  elif [[ -S $runtime_sock ]]; then
    chosen_sock=$runtime_sock
  fi

  if [[ -n $chosen_sock ]]; then
    [[ $chosen_sock == "$stable_sock" ]] || ln -sf "$chosen_sock" "$stable_sock"
    export SSH_AUTH_SOCK=$stable_sock
  else
    unset SSH_AUTH_SOCK
  fi
}
# Only interactive shells move the link (this file loads only there). A
# command run over SSH, such as another machine's herdr-core reaching this
# one, would point it at that machine's forwarded agent.
refresh_ssh_auth_sock

_ssh_auth_sock_source() {
  local stable_sock=$HOME/.ssh/auth_sock
  local runtime_sock=/run/user/$UID/ssh-agent.socket
  local target

  if [[ ${SSH_AUTH_SOCK-} == "$stable_sock" ]]; then
    target=$(readlink "$stable_sock" 2>/dev/null)
  else
    target=${SSH_AUTH_SOCK-}
  fi

  if [[ $target == "$runtime_sock" ]]; then
    echo local
  elif [[ -n $target ]]; then
    echo forwarded
  else
    echo none
  fi
}

ssh-refresh() {
  desktop_env_refresh
  refresh_ssh_auth_sock
  if [[ -z ${SSH_AUTH_SOCK-} ]]; then
    echo "no live ssh agent found" >&2
    return 1
  fi

  case $(_ssh_auth_sock_source) in
  local)
    echo "using local agent"
    if ssh-add -l >/dev/null 2>&1; then
      ssh-add -l
      return
    fi
    if [[ -f $HOME/.ssh/id_rsa ]]; then
      ssh-add "$HOME/.ssh/id_rsa"
      return
    fi
    echo "missing key: $HOME/.ssh/id_rsa" >&2
    return 1
    ;;
  forwarded)
    echo "using forwarded agent"
    ssh-add -l
    ;;
  *)
    echo "no live ssh agent found" >&2
    return 1
    ;;
  esac
}
