#!/bin/bash
# Puts a new Claude pane on screen (#335, #520): a pane started with CLAUDE_PANE=1 in a window of its own
# moves in as a split beside the pane the job seeker is looking at; their cursor stays where it is.
# 3 or more Claude panes in that window are spread evenly, and the bar names the new pane for 4 s.
# Windows and panes the job seeker opens (no CLAUDE_PANE=1) are left alone.
# With CLAUDE_FROM=<pane id> (#615) or NAVI_PARENT=<pane id> (an issue's build, #873, #920) in its command
# the pane joins beside that chat's pane instead, in that chat's tab, with no bar notice, whichever tab
# the job seeker is on.
#
#   claude-pane-place.sh <pane_id> <label> [<line> [<tab name>]]
#
# With a <line> (the top issue's number, #520) the pane belongs to that line of work instead: it sits
# in the tmux session whose @line option is <n> (named <n>-<slug>, #583; line-<n> when the slug is
# unknown), found by that option and never by name, a tab of its own, never beside the pane the job seeker is looking at. A
# new session opens in the background (the current tab never moves) and leaves a notice file in
# ~/.cache/navi-tabs that tabs.ts shows in the bar until a client shows that session. 3 or more
# Claude panes in the tab are spread evenly.
#
# Run by the after-new-window hook in scripts/vm/tmux.conf, and by issue-window.sh after its split.
# Installed as ~/.config/tmux/claude-pane-place.sh (docs/vm-setup.md).
# Tests: bun test scripts/vm/claude-pane-place.test.ts
set -uo pipefail

pane=${1:-} label=${2:-Claude} line=${3:-} tabname=${4:-}
[[ "$pane" =~ ^%[0-9]+$ ]] || { echo "claude-pane-place: usage: claude-pane-place.sh <pane_id> <label> [<line> [<tab name>]]" >&2; exit 2; }
[ -z "$line" ] || [[ "$line" =~ ^[1-9][0-9]*$ ]] || { echo "claude-pane-place: '$line' is not an issue number" >&2; exit 2; }

tmux display -p -t "$pane" '#{pane_start_command}' 2>/dev/null | grep -q 'CLAUDE_PANE=1' || exit 0

if [ -n "$line" ]; then
  notices=${NAVI_TABS_DIR:-$HOME/.cache/navi-tabs}
  # The tab: the session with @line = <line> (renamed with the work, #583), else the legacy line-<n> name.
  tab=$(tmux list-sessions -F "#{session_id}	#{@line}	#{session_name}" | awk -F'\t' -v l="$line" '$2 == l || $3 == "line-" l { print $1; exit }')
  if [ "$(tmux display -p -t "$pane" '#{session_id}')" != "${tab:-none}" ]; then
    # Only a pane alone in its window moves: one Claude split into another window stays put.
    [ "$(tmux display -p -t "$pane" '#{window_panes}')" = 1 ] || exit 0
    if [ -n "$tab" ]; then
      tmux join-pane -d -h -s "$pane" -t "$tab:"
    else
      new=${tabname:-line-$line}
      tmux has-session -t "=$new" 2>/dev/null && new="$new-$line"
      holder=$(tmux new-session -d -P -F '#{pane_id}' -s "$new" -c "$(tmux display -p -t "$pane" '#{pane_current_path}')" 'sleep 3600') || exit 0
      tmux join-pane -d -h -s "$pane" -t "$holder"
      tmux kill-pane -t "$holder"
      tab=$(tmux display -p -t "$pane" '#{session_id}')
    fi
  fi
  [ -n "$tab" ] || tab=$(tmux display -p -t "$pane" '#{session_id}')
  tmux set-option -t "$tab" @line "$line"
  # A tab nobody is looking at gets a notice that stays until a client shows it (tabs.ts clears it).
  if [ "$(tmux display -p -t "$tab:" '#{session_attached}')" = 0 ] && [ ! -e "$notices/line-$line" ]; then
    mkdir -p "$notices" && printf '#%s ready: Ctrl+b w' "$line" > "$notices/line-$line"
  fi
  [ "$(tmux list-panes -t "$pane" -F '#{pane_start_command}' | grep -c 'CLAUDE_PANE=1')" -ge 3 ] && tmux select-layout -E -t "$pane"
  exit 0
fi

# A pane opened by a Claude chat names that chat's pane in its command (CLAUDE_FROM=%12, #615; NAVI_PARENT=%12
# for an issue's build, #920; NAVI_PARENT=none names no pane): it joins
# beside it, in that chat's tab, whichever tab the job seeker is on. No flash; a bar notice only when that tab is out of sight (PR #1308). The job
# seeker checks it themself. A pane that is gone, or no CLAUDE_FROM, falls through to the way below.
from=$(tmux display -p -t "$pane" '#{pane_start_command}' | grep -oE '(CLAUDE_FROM|NAVI_PARENT)=%[0-9]+' | head -1 | cut -d= -f2)
if [ -n "$from" ] && [ "$from" != "$pane" ] && [ "$(tmux display -p -t "$from" '#{pane_id}' 2>/dev/null)" = "$from" ]; then
  if [ "$(tmux display -p -t "$pane" '#{window_id}')" != "$(tmux display -p -t "$from" '#{window_id}')" ]; then
    # Only a pane alone in its window moves: one Claude split into another window stays put.
    [ "$(tmux display -p -t "$pane" '#{window_panes}')" = 1 ] || exit 0
    tmux join-pane -d -h -s "$pane" -t "$from"
  fi
  [ "$(tmux list-panes -t "$pane" -F '#{pane_start_command}' | grep -c 'CLAUDE_PANE=1')" -ge 3 ] && tmux select-layout -E -t "$pane"
  # Out of sight (PR #1308, Q16): when the asker's tab isn't the one the job seeker typed in last, the bar
  # says where the chat went, until they use that tab (tabs.ts clears it).
  tab=$(tmux display -p -t "$from" '#{session_name}')
  focused=$(tmux list-clients -F '#{client_activity} #{session_name}' | sort -rn | head -1 | cut -d' ' -f2-)
  if [ "$tab" != "$focused" ]; then
    notices=${NAVI_TABS_DIR:-$HOME/.cache/navi-tabs}
    mkdir -p "$notices" && printf '%s opened beside %s' "$label" "$tab" > "$notices/beside-$tab"
  fi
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
