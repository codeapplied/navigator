#!/bin/bash
# Ctrl+b w after exit (#781): run on every client-session-changed. When the session this client was
# on no longer exists, the client was moved here because that session ended, so open the picker.
# Args: client name, client pid, new session id; or "clear" on client-detached, which drops the
# stored id of every client no longer attached (that hook has no client variables).
# TMUX_CMD lets tests use another server.
set -u
tmux_() { ${TMUX_CMD:-tmux} "$@"; }
if [ "${1:-}" = clear ]; then
  live=" $(tmux_ list-clients -F '#{client_pid}' | tr '\n' ' ')"
  for opt in $(tmux_ show -g | sed -n 's/^\(@prev-session-[0-9]*\) .*/\1/p'); do
    case "$live" in *" ${opt#@prev-session-} "*) ;; *) tmux_ set -gu "$opt" ;; esac
  done
  exit 0
fi
client=$1 pid=$2 sid=$3
prev=$(tmux_ show -gqv "@prev-session-$pid")
tmux_ set -g "@prev-session-$pid" "$sid"
if [ -n "$prev" ] && ! tmux_ has-session -t "$prev" 2>/dev/null; then
  tmux_ choose-tree -Zw -t "$(tmux_ display -p -c "$client" '#{pane_id}')"
fi
