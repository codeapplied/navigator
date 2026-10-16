#!/bin/bash
# An issue's own chat: its worktree made with plain git, and Claude started inside it in a window of
# its own, on screen (#340). A chat started inside a worktree gets none of Claude Code's worktree
# refusals; one moved in with EnterWorktree does (#334, #330).
#
#   issue-window.sh open <n> <slug>   make .claude/worktrees/issue-<n>-<slug> on branch issue-<n>-<slug>
#                                     from origin/main (refresh origin first: yaarjoy-git, Repo access),
#                                     or reuse it; open tmux window issue-<n> running 'run' and bring
#                                     it on screen
#   issue-window.sh run <n> <slug>    the window's command: Claude in the worktree, told "issue <n>";
#                                     when it ends, remove the worktree if nothing is left unsaved
#                                     (the branch stays in git) and close the window, else keep both
#                                     and say why
#
# Claude runs 'open' with the sandbox off: the sandbox masks .git/worktrees and blocks tmux.
# Tests: bun test scripts/vm/issue-window.test.ts
set -euo pipefail

ROOT=${ISSUE_WINDOW_ROOT:-/home/joy/navigator}
SELF=$(readlink -f "$0")

refuse() { echo "issue-window: $*" >&2; exit 2; }

cmd=${1:-}
[ $# -eq 3 ] || refuse "usage: issue-window.sh open|run <issue number> <slug>"
n=$2 slug=$3
[[ "$n" =~ ^[1-9][0-9]*$ ]] || refuse "'$n' is not an issue number"
[[ "$slug" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || refuse "'$slug': slug is lowercase words joined by '-'"
name="issue-$n-$slug"
wt="$ROOT/.claude/worktrees/$name"

# The user's attached session: the client with the latest activity (yaarjoy-claude-pane).
session_of_user() {
  tmux list-clients -F '#{client_activity} #{session_name}' | sort -rn | head -1 | cut -d' ' -f2-
}

case "$cmd" in
  open)
    if [ -d "$wt" ]; then
      echo "worktree $name exists: reusing it"
    else
      # --no-track: the branch gets its own upstream at its first push, never main's.
      git -C "$ROOT" worktree add --quiet --no-track -b "$name" "$wt" origin/main
      echo "worktree $name made from origin/main"
    fi
    s=$(session_of_user)
    [ -n "$s" ] || refuse "no tmux client attached: nowhere to show the window"
    if tmux list-windows -t "$s:" -F '#{window_name}' | grep -qx "issue-$n"; then
      echo "window issue-$n is already open in session $s"
    else
      tmux new-window -d -t "$s:" -n "issue-$n" -c "$wt" "CLAUDE_PANE=1 bash -lc '$SELF run $n $slug'"
      echo "window issue-$n opened in session $s"
    fi
    tmux select-window -t "$s:issue-$n"
    ;;
  run)
    [ -d "$wt" ] || refuse "no worktree $wt: run 'open' first"
    cd "$wt"
    claude "issue $n" || true
    cd "$ROOT"
    left=$(git -C "$wt" status --porcelain)
    if [ -z "$left" ]; then
      git -C "$ROOT" worktree remove "$wt"
      echo "issue-window: worktree $name removed; branch $name stays in git"
      exit 0
    fi
    echo "issue-window: worktree $name kept, not saved into git yet:"
    echo "$left"
    echo "Ask Claude in any chat to finish it, or reopen: $SELF open $n $slug"
    exec bash -l
    ;;
  *) refuse "usage: issue-window.sh open|run <issue number> <slug>" ;;
esac
