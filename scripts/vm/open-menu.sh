#!/bin/bash
# The open menu (2026-12-25, fast lane, PR #1308; reverses #521's "Ctrl+b w stays as tmux ships it"):
# Enter in the Ctrl+b w list, or in the Work map (Ctrl+b W), asks where the pick goes:
#   t  This tab      this tab shows it (a pane: its tab, that pane selected)
#   n  New tab       the next + in VS Code opens it, within 2 minutes (navi-tab.sh reads OPEN_NEXT)
#   h  Beside me     the pane splits in beside yours; a tab pick brings its active pane
#   s  Swap places   your pane and the picked one trade places; nothing closes
#   c  Cancel
# One place only: a chat shows in one VS Code tab at a time. Every pick but s moves it: another tab
# showing it is let go (detach, never kill: the chat keeps running), and a VS Code tab let go closes
# (tested 2026-12-25). Tabs are let go one by one, by the session's own client list, before a move
# empties a session, so no tab lands on another chat through detach-on-destroy off.
#
#   open-menu.sh pick <target> <client>          draw the menu; <target> is choose-tree's %% (=s: or
#                                                =s:w. for a tab, =s:w.p for a pane) or a pane id (%5)
#   open-menu.sh do <t|n|h|s> <target> <client>  the action
#
# TMUX_CMD lets tests use another server; OPEN_NEXT is n's hand-off file.
# Installed as ~/.config/tmux/open-menu.sh (docs/vm-setup.md). Tests: bun test scripts/vm/open-menu.test.ts
set -u
tmux_() { ${TMUX_CMD:-tmux} "$@"; }
next=${OPEN_NEXT:-$HOME/.cache/navi-open/next}
SELF=$(readlink -f "$0")
fail() { echo "open-menu: $1" >&2; exit 2; }

cmd=${1:-}
case "$cmd" in
  pick) [ $# -eq 3 ] || fail "usage: open-menu.sh pick <target> <client>"; act=""; target=$2; client=$3 ;;
  do) [ $# -eq 4 ] || fail "usage: open-menu.sh do <t|n|h|s> <target> <client>"; act=$2; target=$3; client=$4
      case "$act" in t|n|h|s) ;; *) fail "'$act' is not t, n, h or s" ;; esac ;;
  *) fail "usage: open-menu.sh pick <target> <client> | do <t|n|h|s> <target> <client>" ;;
esac

say() { tmux_ display-message -c "$client" -d 5000 "$1"; }

# A tab pick names a session or window (it ends in : or .); a pane pick names one pane.
case "$target" in *: | *.) kind=tab ;; *) kind=pane ;; esac
pane=$(tmux_ display -p -t "$target" '#{pane_id}' 2>/dev/null) || pane=""
[ -n "$pane" ] || { say "open menu: $target is gone"; exit 0; }
sid=$(tmux_ display -p -t "$pane" '#{session_id}')
sname=$(tmux_ display -p -t "$pane" '#{session_name}')
alone=$([ "$(tmux_ list-panes -s -t "$sid" | wc -l)" = 1 ] && echo 1)
# The client's own pane and tab, from the client list: display -c names no target, so it can answer for another tab.
read -r mine mysid < <(tmux_ list-clients -F '#{client_name}	#{pane_id} #{session_id}' | awk -F'\t' -v c="$client" '$1 == c { print $2; exit }')
[ -n "${mine:-}" ] || fail "no client $client"
# The other VS Code tabs showing the pick's tab.
others() { tmux_ list-clients -t "$sid" -F '#{client_name}' | grep -vxF "$client"; }
letgo() { local c; for c in $(others); do tmux_ detach-client -t "$c"; done; }

if [ "$cmd" = pick ]; then
  elsewhere=$(others | wc -l)
  # Warning lines are plain items that do nothing: a name starting with "-" (tmux's disabled item) is
  # read as a flag when it comes first, and the menu never draws (PR #1309).
  warn=()
  if [ "$sid" != "$mysid" ] && [ "$elsewhere" -gt 0 ]; then warn+=("⚠ open in another tab: it moves from there" "" ""); fi
  if [ -n "$alone" ] && [ "$sid" != "$mysid" ]; then warn+=("⚠ h leaves its tab empty: that tab closes" "" ""); fi
  q() { printf "run-shell \"'%s' do %s '%s' '%s'\"" "$SELF" "$1" "$target" "$client"; }
  if [ -n "${OPEN_MENU_DRY:-}" ]; then printf '%s\n' "${warn[@]}" | grep -v '^$'; exit 0; fi
  tmux_ display-menu -c "$client" -T "#[align=centre]Open $sname" "${warn[@]}" \
    "This tab" t "$(q t)" "New tab" n "$(q n)" "Beside me (split)" h "$(q h)" "Swap places" s "$(q s)" "" "Cancel" c ""
  exit 0
fi

case "$act" in
  t)
    letgo
    tmux_ switch-client -c "$client" -t "$pane"
    tmux_ select-window -t "$pane"
    tmux_ select-pane -t "$pane"
    ;;
  n)
    if [ "$kind" = tab ] || [ -n "$alone" ]; then
      [ "$sid" != "$mysid" ] || { say "$sname is in this tab already: press + for a bare terminal"; exit 0; }
      letgo; hand=$sid; label=$sname
    else
      # One pane of a tab with others: it gets a tab (tmux session) of its own, hidden until the +.
      name="$sname-moved"; i=2
      while tmux_ has-session -t "=$name" 2>/dev/null; do name="$sname-moved-$i"; i=$((i + 1)); done
      holder=$(tmux_ new-session -d -P -F '#{pane_id}' -s "$name" -c "$(tmux_ display -p -t "$pane" '#{pane_current_path}')" 'sleep 3600') || { say "open menu: no new tab"; exit 0; }
      tmux_ join-pane -d -s "$pane" -t "$holder"
      tmux_ kill-pane -t "$holder"
      hand=$(tmux_ display -p -t "$pane" '#{session_id}'); label=$name
    fi
    mkdir -p "$(dirname "$next")" && printf '%s\n' "$hand" > "$next"
    say "click + in VS Code within 2 minutes: $label opens in a new tab"
    ;;
  h)
    [ "$pane" != "$mine" ] || { say "that pane is yours already"; exit 0; }
    [ "$(tmux_ display -p -t "$pane" '#{window_id}')" != "$(tmux_ display -p -t "$mine" '#{window_id}')" ] || { say "it is beside you already"; exit 0; }
    [ -z "$alone" ] || letgo  # the move empties its tab: let the other VS Code tabs go first
    tmux_ join-pane -d -h -s "$pane" -t "$mine"
    ;;
  s)
    [ "$pane" != "$mine" ] || { say "that pane is yours already"; exit 0; }
    tmux_ swap-pane -d -s "$pane" -t "$mine"
    ;;
esac
exit 0
