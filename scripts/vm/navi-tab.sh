#!/bin/bash
# The VS Code `navi-tab` terminal profile (#520): the + button joins the oldest line of work whose
# tab is waiting (a notice file from claude-pane-place.sh), else starts a fresh `main` tab with Claude.
# Installed as ~/.config/tmux/navi-tab.sh (docs/vm-setup.md). Tests: bun test scripts/vm/tabs.test.ts
set -uo pipefail
notices=${NAVI_TABS_DIR:-$HOME/.cache/navi-tabs}
waiting=$(ls -tr "$notices" 2>/dev/null | while read -r s; do
  # Notice files are line-<n>; the tab is found by its @line option (renamed with the work, #583).
  id=$(tmux list-sessions -F "#{session_id}	#{@line}	#{session_name}" 2>/dev/null | awk -F'\t' -v k="$s" '"line-" $2 == k || $3 == k { print $1; exit }')
  [ -n "$id" ] && { echo "$id"; break; }
done)
if [ -n "$waiting" ]; then
  exec tmux attach -t "$waiting"
fi
# Claude is not the session's only program: /exit ends it, a shell stays so the tab does not close (#608).
# Each of the job seeker's own chats gets its own name, the time it opened, so no two share one (2026-12-25).
stamp=$(date +%H%M%S)
exec tmux new-session -s "main·$stamp" -n chat -c "$HOME/navigator" "claude --name main·${stamp:0:4}; exec bash -l"
