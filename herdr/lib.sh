# shellcheck shell=bash
# Shared helpers for the Herdr launcher scripts. Sourced, never executed.

# jq filters in _tsv_json use $keys and friends as jq variables, not shell
# ones.
# shellcheck disable=SC2016

_fail() {
  local msg="$1"
  echo "$msg" >&2
  if declare -F _trace >/dev/null; then
    _trace "FAIL: $msg"
  fi
  exit 1
}

_last_non_empty_line() {
  local value="" line
  for line in "$@"; do
    line="${line#"${line%%[![:space:]]*}"}"
    line="${line%"${line##*[![:space:]]}"}"
    if [ -n "$line" ]; then
      value="$line"
    fi
  done
  [ -n "$value" ] || return 1
  printf '%s\n' "$value"
}

_relative_time() {
  local epoch="$1" now="${2:-}" diff
  [ -n "$now" ] || now=$(date +%s)
  diff=$((now - epoch))
  if [ "$diff" -lt 60 ]; then
    printf '%ds ago' "$diff"
  elif [ "$diff" -lt 3600 ]; then
    printf '%dm ago' "$((diff / 60))"
  elif [ "$diff" -lt 86400 ]; then
    printf '%dh ago' "$((diff / 3600))"
  elif [ "$diff" -lt 604800 ]; then
    printf '%dd ago' "$((diff / 86400))"
  else
    printf '%dw ago' "$((diff / 604800))"
  fi
}

# Pick from a ranked list. The caller feeds the preferred item first. fzf keeps
# input order while the query is empty, so the cursor starts on that item.
# height and scheme are bare fzf values, for example 100% and path.
_fzf_pick() {
  local prompt="$1" height="$2" scheme="$3"
  shift 3
  fzf --prompt="$prompt> " --height="$height" --reverse --scheme="$scheme" \
    --bind='j:down,k:up' "$@"
}

_handle_fzf_status() {
  local status_code="$1" prompt="$2"
  case "$status_code" in
  0)
    return 0
    ;;
  1 | 130)
    return 1
    ;;
  *)
    echo "$prompt picker failed (fzf exit $status_code)" >&2
    exit 1
    ;;
  esac
}
