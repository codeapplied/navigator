#!/usr/bin/env bash
# Box pane strip (#397): the title line on top of a parking box pane, set per pane by parking.ts.
# Shows Claude's 5-hour and 7-day usage, 5 blocks and the percent, from the numbers Claude's status
# line saves (~/.claude/state/usage: "<5h> <7d>"), and VM ✓/✗ for the browser bridge (port 9222).
# Usage: usage-strip.sh   (tmux runs it every status-interval)
f="${PARKING_USAGE:-$HOME/.claude/state/usage}"
port="${PARKING_BRIDGE_PORT:-9222}"
bar() {
  local p=$1 n s="" i c
  n=$(( (p + 10) / 20 ))
  for i in 1 2 3 4 5; do [ "$i" -le "$n" ] && s+="▰" || s+="▱"; done
  if [ "$p" -ge 80 ]; then c="#dc4646"; elif [ "$p" -ge 50 ]; then c="#e6c83c"; else c="#50c878"; fi
  printf '#[fg=%s]%s %s%%#[default]' "$c" "$s" "$p"
}
read -r five seven _ < "$f" 2>/dev/null
[[ "$five" =~ ^[0-9]+$ ]] && five=$(bar "$five") || five="–"
[[ "$seven" =~ ^[0-9]+$ ]] && seven=$(bar "$seven") || seven="–"
if timeout 0.3 bash -c "</dev/tcp/127.0.0.1/$port" 2>/dev/null; then vm="#[fg=#50c878]VM ✓#[default]"; else vm="#[fg=#dc4646]VM ✗#[default]"; fi
printf ' 5h %s · 7d %s │ %s ' "$five" "$seven" "$vm"
