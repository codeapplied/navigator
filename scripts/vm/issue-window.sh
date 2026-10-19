#!/bin/bash
# An issue's own chat: its worktree made with plain git, and Claude started inside it in a split pane
# beside the pane the job seeker is looking at (#340, #335). A chat started inside a worktree gets
# none of Claude Code's worktree refusals; one moved in with EnterWorktree does (#334, #330).
#
#   issue-window.sh open <n> <slug>   make .claude/worktrees/issue-<n>-<slug> on branch issue-<n>-<slug>
#                                     from origin/main (refresh origin first: yaarjoy-git, Repo access),
#                                     or reuse it; split the job seeker's pane and run 'run' in the new
#                                     pane, their cursor staying put (claude-pane-place.sh names it in
#                                     the bar and spreads 3+ Claude panes evenly)
#   issue-window.sh run <n> <slug>    the pane's command: Claude in the worktree, told "issue <n>";
#                                     when it ends with /exit, remove the worktree if nothing is left
#                                     unsaved (the branch stays in git) and close the pane, else keep
#                                     both and say why; any other end keeps both, r resumes (#453)
#
# Tests: bun test scripts/vm/issue-window.test.ts
set -euo pipefail

ROOT=${ISSUE_WINDOW_ROOT:-/home/joy/navigator}
SELF=$(readlink -f "$0")
PLACE=$(dirname "$SELF")/claude-pane-place.sh

refuse() { echo "issue-window: $*" >&2; exit 2; }

cmd=${1:-}
[ $# -eq 3 ] || refuse "usage: issue-window.sh open|run <issue number> <slug>"
n=$2 slug=$3
[[ "$n" =~ ^[1-9][0-9]*$ ]] || refuse "'$n' is not an issue number"
[[ "$slug" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || refuse "'$slug': slug is lowercase words joined by '-'"
name="issue-$n-$slug"
wt="$ROOT/.claude/worktrees/$name"

# The pane the job seeker is looking at: the client with the latest activity (yaarjoy-claude-pane).
pane_of_user() {
  tmux list-clients -F '#{client_activity} #{pane_id}' | sort -rn | head -1 | cut -d' ' -f2-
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
    up=$(pane_of_user)
    [ -n "$up" ] || refuse "no tmux client attached: nowhere to show the pane"
    open=$(tmux list-panes -a -F '#{pane_id} #{pane_start_command}' | grep -F "$SELF run $n $slug" | cut -d' ' -f1 | head -1 || true)
    if [ -n "$open" ]; then
      echo "issue-$n is already open in pane $open"
    else
      p=$(tmux split-window -d -h -P -F '#{pane_id}' -t "$up" -c "$wt" "CLAUDE_PANE=1 bash -lc '$SELF run $n $slug'")
      bash "$PLACE" "$p" "issue-$n"
      echo "issue-$n opened in pane $p, beside pane $up"
    fi
    ;;
  run)
    [ -d "$wt" ] || refuse "no worktree $wt: run 'open' first"
    cd "$wt"
    # Only /exit (code 0) goes on to close the pane; any other end keeps it, and r resumes
    # the newest chat in this folder, the one after a /clear included (#453).
    # A chat killed before its first message saves nothing to resume, so r starts it again.
    chats="$HOME/.claude/projects/$(printf %s "$wt" | sed 's/[^A-Za-z0-9]/-/g')"
    code=0
    claude "issue $n" || code=$?
    while [ "$code" -ne 0 ]; do
      echo
      echo "issue-window: Claude ended unexpectedly (exit code $code); the pane and worktree stay."
      echo "Press r to resume this chat, any other key for a shell here."
      key=
      read -rsn1 key || true
      [ "$key" = r ] || exec bash -l
      code=0
      if compgen -G "$chats/*.jsonl" >/dev/null; then
        claude -c || code=$?
      else
        claude "issue $n" || code=$?
      fi
    done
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
