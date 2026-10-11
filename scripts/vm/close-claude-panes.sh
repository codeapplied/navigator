#!/usr/bin/env bash
# Close Claude's helper panes (started as "CLAUDE_PANE=1 bash -l") in one tmux window.
# Claude sessions and the user's own panes are left alone.
# Usage: close-claude-panes.sh <window_id> [--dry-run]
win="${1:?usage: close-claude-panes.sh <window_id> [--dry-run]}"
n=0
while read -r id cmd; do
  [ "$cmd" = '"CLAUDE_PANE=1 bash -l"' ] || continue
  if [ "$2" = --dry-run ]; then echo "would close $id"; else tmux kill-pane -t "$id"; fi
  n=$((n + 1))
done < <(tmux list-panes -t "$win" -F '#{pane_id} #{pane_start_command}')
[ "$2" = --dry-run ] || tmux display-message "Closed $n Claude helper pane(s)"
