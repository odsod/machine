# shellcheck shell=bash disable=SC2016 # bindings expand later, on purpose
# Key bindings beyond ~/.inputrc: abbreviations, fzf search, vi normal-mode
# jumps. Loads after `fzf --bash`.

# Abbreviations, as in fish: Space or Enter after a command word expands it,
# so history keeps the real command. Pasted text never expands.
declare -A __abbr=(
  [vim]=nvim
  [vi]=nvim
  [cat]=bat
  [find]=fd
  [ls]=eza
  [claude]='claude --dangerously-skip-permissions'
  [agy]='agy --dangerously-skip-permissions'
)
__abbr_expand() {
  local head=${READLINE_LINE:0:READLINE_POINT} tail=${READLINE_LINE:READLINE_POINT}
  [[ $head =~ (^|[\;\&\|\(])[[:space:]]*([^[:space:]\;\&\|\(]+)$ ]] || return 0
  local word=${BASH_REMATCH[2]}
  [[ -v __abbr[$word] ]] || return 0
  head=${head%"$word"}${__abbr[$word]}
  READLINE_LINE=$head$tail
  READLINE_POINT=${#head}
}
__abbr_space() {
  __abbr_expand
  READLINE_LINE=${READLINE_LINE:0:READLINE_POINT}' '${READLINE_LINE:READLINE_POINT}
  ((READLINE_POINT++))
}
bind -m vi-insert -x '" ": __abbr_space'
# Enter: expand, then accept with C-j (Enter itself would loop).
bind -m vi-insert -x '"\C-x9a": __abbr_expand'
bind -m vi-command -x '"\C-x9a": __abbr_expand'
bind -m vi-insert '"\C-m": "\C-x9a\C-j"'
bind -m vi-command '"\C-m": "\C-x9a\C-j"'

# fzf file search from the repo root: Ctrl-T skips hidden and ignored files,
# Alt-T includes them. Paths stay relative to the current directory.
__fzf_files() { # clean|all
  local root
  root=$(git rev-parse --show-cdup 2>/dev/null)
  local cmd="fd --type f --exclude .git"
  [[ $1 == all ]] && cmd+=" --hidden --no-ignore"
  if [[ -n $root ]]; then
    cmd+=" . ${root@Q}"
  else
    cmd+=" --strip-cwd-prefix"
  fi
  FZF_CTRL_T_COMMAND=$cmd fzf-file-widget
}
for __m in vi-insert vi-command; do
  bind -m "$__m" -x '"\C-t": __fzf_files clean'
  bind -m "$__m" -x '"\et": __fzf_files all'
done
unset __m

# Vi normal mode: go up (gu), to the repo root (gg), to a project dir
# (gp, gP), or to a dir under ~/Code (gc, gC). A key binding cannot redraw the
# prompt, so each jump saves the line, runs a hidden " builtin cd" (kept out of
# history by ignorespace), and restores the line in insert mode, as in fish.
__gj_save() {
  __gj_line=$READLINE_LINE __gj_point=$READLINE_POINT
  READLINE_LINE=
}
__gj_restore() {
  READLINE_LINE=$__gj_line READLINE_POINT=$__gj_point
}
__gj_cd() { READLINE_LINE=" builtin cd -- ${1@Q}"; }
__gj_root() { git rev-parse --show-toplevel 2>/dev/null || echo .; }
__gj_pick() { # root prompt clean|all
  local opts=(--type d --base-directory "$1" --strip-cwd-prefix --exclude .git) target
  [[ $3 == all ]] && opts+=(--hidden --no-ignore)
  target=$(fd "${opts[@]}" | fzf --prompt="$2> " --height=100% --reverse --scheme=path) || return 0
  __gj_cd "$1/$target"
}
__gj_bind() { # key command
  bind -m vi-command -x "\"\C-x9$1\": __gj_save; $2"
  bind -m vi-command "\"g$1\": \"\C-x9$1\C-j\C-x9r\""
}
bind -m vi-insert -x '"\C-x9r": __gj_restore'
__gj_bind u '__gj_cd ..'
__gj_bind g '__gj_cd "$(__gj_root)"'
__gj_bind p '__gj_pick "$(__gj_root)" Project clean'
__gj_bind P '__gj_pick "$(__gj_root)" Project all'
__gj_bind c '__gj_pick ~/Code Code clean'
__gj_bind C '__gj_pick ~/Code Code all'

# Ctrl-L and `clear`: the next prompt draws at the top with no empty line.
# Ctrl-L uses the jump trick: the prompt clears the screen on redraw.
clear() {
  command clear "$@"
  __prompt_top=1
}
__clear_key() {
  __gj_save
  __prompt_clear=1
}
for __m in vi-insert vi-command; do
  bind -m "$__m" -x '"\C-x9l": __clear_key'
  bind -m "$__m" '"\C-l": "\C-x9l\C-j\C-x9r"'
done
unset __m
