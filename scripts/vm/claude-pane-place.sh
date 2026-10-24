#!/bin/bash
# Puts a new Claude pane on screen (#335, #520): a pane started with CLAUDE_PANE=1 in a window of its own
# moves in as a split beside the pane the job seeker is looking at; their cursor stays where it is.
# 3 or more Claude panes in that window are spread evenly, and the bar names the new pane for 4 s.
# Windows and panes the job seeker opens (no CLAUDE_PANE=1) are left alone.
#
#   claude-pane-place.sh <pane_id> <label> [<line>]
#
# With a <line> (the top issue's number, #520) the pane belongs to that line of work instead: it sits
# in tmux session line-<n>, a tab of its own, never beside the pane the job seeker is looking at. A
# new session opens in the background (the current tab never moves) and leaves a notice file in
# ~/.cache/navi-tabs that tabs.ts shows in the bar until a client shows that session. 3 or more
# Claude panes in the tab are spread evenly.
#
# Run by the after-new-window hook in scripts/vm/tmux.conf, and by issue-window.sh after its split.
# Installed as ~/.config/tmux/claude-pane-place.sh (docs/vm-setup.md).
# Tests: bun test scripts/vm/claude-pane-place.test.ts
set -uo pipefail

pane=${1:-} label=${2:-Claude} line=${3:-}
[[ "$pane" =~ ^%[0-9]+$ ]] || { echo "claude-pane-place: usage: claude-pane-place.sh <pane_id> <label> [<line>]" >&2; exit 2; }
[ -z "$line" ] || [[ "$line" =~ ^[1-9][0-9]*$ ]] || { echo "claude-pane-place: '$line' is not an issue number" >&2; exit 2; }

tmux display -p -t "$pane" '#{pane_start_command}' 2>/dev/null | grep -q 'CLAUDE_PANE=1' || exit 0

if [ -n "$line" ]; then
  tab="line-$line"
  notices=${NAVI_TABS_DIR:-$HOME/.cache/navi-tabs}
  if [ "$(tmux display -p -t "$pane" '#{session_name}')" != "$tab" ]; then
    # Only a pane alone in its window moves: one Claude split into another window stays put.
    [ "$(tmux display -p -t "$pane" '#{window_panes}')" = 1 ] || exit 0
    if tmux has-session -t "=$tab" 2>/dev/null; then
      tmux join-pane -d -h -s "$pane" -t "=$tab:"
    else
      holder=$(tmux new-session -d -P -F '#{pane_id}' -s "$tab" -c "$(tmux display -p -t "$pane" '#{pane_current_path}')" 'sleep 3600') || exit 0
      tmux join-pane -d -h -s "$pane" -t "$holder"
      tmux kill-pane -t "$holder"
    fi
  fi
  # A tab nobody is looking at gets a notice that stays until a client shows it (tabs.ts clears it).
  if [ "$(tmux display -p -t "=$tab:" '#{session_attached}')" = 0 ] && [ ! -e "$notices/$tab" ]; then
    mkdir -p "$notices" && printf '#%s' "$line" > "$notices/$tab"
  fi
  [ "$(tmux list-panes -t "$pane" -F '#{pane_start_command}' | grep -c 'CLAUDE_PANE=1')" -ge 3 ] && tmux select-layout -E -t "$pane"
  exit 0
fi

# The job seeker's client: the one with the latest activity (yaarjoy-claude-pane).
read -r client user_pane user_session < <(tmux list-clients -F '#{client_activity} #{client_name} #{pane_id} #{session_name}' | sort -rn | head -1 | cut -d' ' -f2-)
[ -n "${client:-}" ] || exit 0

win=$(tmux display -p -t "$pane" '#{window_id}')
user_win=$(tmux display -p -t "$user_pane" '#{window_id}')

if [ "$win" != "$user_win" ]; then
  # Only a pane alone in its window moves: one Claude split into another window stays put.
  [ "$(tmux display -p -t "$pane" '#{window_panes}')" = 1 ] || exit 0
  tmux join-pane -d -h -s "$pane" -t "$user_pane"
elif [ "$pane" = "$user_pane" ] && [ "$(tmux display -p -t "$pane" '#{window_panes}')" = 1 ]; then
  # Opened without -d, so the job seeker now looks at it: back beside the pane they were on.
  back=$(tmux display -p -t "$user_session:{last}" '#{pane_id}' 2>/dev/null) || exit 0
  [ -n "$back" ] && [ "$back" != "$pane" ] || exit 0
  tmux join-pane -d -h -s "$pane" -t "$back"
  tmux select-pane -t "$back"
fi

claude_panes=$(tmux list-panes -t "$pane" -F '#{pane_start_command}' | grep -c 'CLAUDE_PANE=1')
[ "$claude_panes" -ge 3 ] && tmux select-layout -E -t "$pane"

tmux display-message -c "$client" -d 4000 "Claude pane opened: $label"
exit 0
