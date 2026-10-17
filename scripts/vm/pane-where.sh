#!/usr/bin/env bash
# Pane location strip (#389): the title line on top of every tmux pane, saying which folder kind and
# branch the pane is in. tmux's pane-border-format runs it with the pane's folder, every 5 s.
# Coloured words, no fill (#396): main folder blue, worktree amber (its branch only when it differs
# from the worktree's name), "● unsaved" muted red when the folder has uncommitted changes. Outside
# git: the folder only.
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
[ -n "$(g status --porcelain 2>/dev/null | head -1)" ] && unsaved="#[fg=#a06a5a] · ● unsaved"
if [ "$(cd "$gitdir" && pwd -P)" = "$common" ]; then
  printf ' #[fg=#6cb6ff]🏠 main folder · %s · %s%s#[default] ' "$name" "$branch" "$unsaved"
else
  [ "$branch" = "$name" ] && branch="" || branch=" · $branch"
  printf ' #[fg=#a08850]🌿 worktree · %s%s%s#[default] ' "$name" "$branch" "$unsaved"
fi
