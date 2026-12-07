#!/bin/bash
# Opens the browsing chat (navigator #964, yaarjoy-navi-browser, The browsing chat): a pane beside the calling
# chat's own, running /usr/local/lib/navi-browse/start as navi-browse through its sudo rule (no password, no
# arguments). The task is read from /srv/navi-hand/task.md, which the caller writes first.
#   bash scripts/vm/browse-open.sh        prints the new pane's id
set -euo pipefail
[ -s /srv/navi-hand/task.md ] || { echo "browse-open: write /srv/navi-hand/task.md first" >&2; exit 2; }
from=${TMUX_PANE:?browse-open: run it from a chat inside tmux}
win=$(tmux display -p -t "$from" '#{window_id}')
tmux split-window -d -h -P -F '#{pane_id}' -t "$win" \
  "CLAUDE_PANE=1 CLAUDE_FROM=$from bash -lc 'sudo -n -u navi-browse /usr/local/lib/navi-browse/start; exec bash -l'"
