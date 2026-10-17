#!/usr/bin/env bash
# Pane location strip (#389): the title line on top of every tmux pane, saying which folder kind and
# branch the pane is in. tmux's pane-border-format runs it with the pane's folder, every 5 s.
# Main folder: blue strip. Worktree: amber strip. Outside git: the folder only. "✱ unsaved" when
# the folder has uncommitted changes.
# Usage: pane-where.sh <folder>
dir="${1:-$PWD}"
short="${dir/#$HOME/\~}"
short="${short//#/##}" # a # would start a tmux format
g() { git --no-optional-locks -c core.fsmonitor=false -C "$dir" "$@"; } # no index.lock, no repo-set command run
top=$(g rev-parse --show-toplevel 2>/dev/null) || { printf ' 📁 %s ' "$short"; exit 0; }
gitdir=$(g rev-parse --absolute-git-dir)
common=$(cd "$dir" && cd "$(git rev-parse --git-common-dir)" && pwd -P)
branch=$(g branch --show-current)
[ -n "$branch" ] || branch="detached at $(g rev-parse --short HEAD 2>/dev/null)"
branch="${branch//#/##}" # a # would start a tmux format
name=$(basename "$top")
name="${name//#/##}"
unsaved=""
[ -n "$(g status --porcelain 2>/dev/null | head -1)" ] && unsaved=" · ✱ unsaved"
if [ "$(cd "$gitdir" && pwd -P)" = "$common" ]; then
  printf '#[fg=colour231,bg=colour25,bold] 🏠 MAIN FOLDER %s · branch %s%s #[default]' "$name" "$branch" "$unsaved"
else
  printf '#[fg=colour16,bg=colour214,bold] 🌿 WORKTREE %s · branch %s%s #[default]' "$name" "$branch" "$unsaved"
fi
