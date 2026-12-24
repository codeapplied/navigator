#!/usr/bin/env bash
# Pane location strip (#389): the title line on top of every tmux pane, saying which folder kind and
# branch the pane is in. tmux's pane-border-format runs it with the pane's folder, every 5 s.
# With the pane's id it opens with the family chip (#890, family-look.ts): "◆ #890 build" on the
# family's colour, darker for each generation, then "← #848" and the state, for a pane that holds a chat
# or was opened by one. The folder words are plain (#890 reverses #396's blue and amber words: blue and
# amber are family colours now, and the blue fell under 3:1 on the white background); 🏠 and 🌿 still
# tell the folder kind, its branch only when it differs from the worktree's name, "● unsaved" in
# muted red when the folder has uncommitted changes. Outside git: the folder only.
# Usage: pane-where.sh <folder> [<pane id>]
dir="${1:-$PWD}"
chip=""
if [[ "${2:-}" =~ ^%[0-9]+$ ]]; then
  # tmux runs this with a short PATH: ~/.local/bin/bun on the VM, else whichever bun is on PATH (CI).
  bun=${BUN:-$HOME/.local/bin/bun}
  [ -x "$bun" ] || bun=$(command -v bun)
  [ -n "$bun" ] && chip=$("$bun" "$(dirname "$0")/family-look.ts" chip "$2" 2>/dev/null)
  [ -n "$chip" ] && chip=" $chip ·"
  # A job chat (#1270 D7) splits in beside the desk: its border names the Job, from the pane's @job option.
  job=$(tmux show-options -pqv -t "$2" @job 2>/dev/null)
  [ -n "$job" ] && chip=" 💼 ${job//#/##} ·$chip"
fi
short="${dir/#$HOME/\~}"
short="${short//#/##}" # a # would start a tmux format
g() { git --no-optional-locks -c core.fsmonitor=false -C "$dir" "$@"; } # no index.lock, no repo-set command run
top=$(g rev-parse --show-toplevel 2>/dev/null) || { printf '%s 📁 %s ' "$chip" "$short"; exit 0; }
gitdir=$(g rev-parse --absolute-git-dir)
common=$(cd "$dir" && cd "$(git rev-parse --git-common-dir)" && pwd -P)
branch=$(g branch --show-current)
[ -n "$branch" ] || branch="detached at $(g rev-parse --short HEAD 2>/dev/null)"
branch="${branch//#/##}" # a # would start a tmux format
name=$(basename "$top")
name="${name//#/##}"
unsaved=""
[ -n "$(g status --porcelain 2>/dev/null | head -1)" ] && unsaved="#[fg=#a06a5a] · ● unsaved"
if [ "$(cd "$gitdir" && pwd -P)" = "$common" ]; then
  printf '%s 🏠 main folder · %s · %s%s#[default] ' "$chip" "$name" "$branch" "$unsaved"
else
  [ "$branch" = "$name" ] && branch="" || branch=" · $branch"
  printf '%s 🌿 worktree · %s%s%s#[default] ' "$chip" "$name" "$branch" "$unsaved"
fi
