#!/bin/bash
# The VS Code `navi-tab` terminal profile (#520): the + button joins the oldest line of work whose
# tab is waiting (a notice file from claude-pane-place.sh), else starts a fresh `main` tab with Claude.
# Installed as ~/.config/tmux/navi-tab.sh (docs/vm-setup.md). Tests: bun test scripts/vm/tabs.test.ts
set -uo pipefail
notices=${NAVI_TABS_DIR:-$HOME/.cache/navi-tabs}
waiting=$(ls -tr "$notices" 2>/dev/null | while read -r s; do
  tmux has-session -t "=$s" 2>/dev/null && { echo "$s"; break; }
done)
if [ -n "$waiting" ]; then
  exec tmux attach -t "=$waiting"
fi
exec tmux new-session -s "main-$(date +%H%M%S)" -c "$HOME" claude
