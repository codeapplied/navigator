#!/bin/bash
# The VS Code `navi-tab` terminal profile, run by the + button (#520; changed by PR #1308, reversing
# #520's "+ joins the oldest waiting tab" and its "fresh main tab with Claude"):
# + opens a bare terminal in ~/navigator, tab `shell·<time>`; Claude starts only when you type `claude`.
# One exception: within 2 minutes of n (New tab) in the open menu (open-menu.sh), + opens that pick.
# Chats waiting for a tab are opened from the Ctrl+b w list instead (the bar says "ready: Ctrl+b w").
# Installed as ~/.config/tmux/navi-tab.sh (docs/vm-setup.md). Tests: bun test scripts/vm/tabs.test.ts
set -uo pipefail
next=${OPEN_NEXT:-$HOME/.cache/navi-open/next}
if [ -f "$next" ]; then
  sid=$(head -1 "$next")
  age=$(( $(date +%s) - $(stat -c %Y "$next") ))
  rm -f "$next"  # one + per n
  if [ "$age" -le 120 ] && tmux has-session -t "$sid" 2>/dev/null; then
    exec tmux attach -t "$sid"
  fi
fi
# Each tab gets its own name, the time it opened, so no two share one (2026-12-25).
exec tmux new-session -s "shell·$(date +%H%M%S)" -c "$HOME/navigator"
