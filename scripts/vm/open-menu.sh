#!/bin/bash
# The open menu (2026-12-25, fast lane, PR #1308; reverses #521's "Ctrl+b w stays as tmux ships it"):
# Enter in the Ctrl+b w list, or in the Work map (Ctrl+b W), asks where the pick goes:
# (Words, agreed 2026-12-26: a VS Code tab shows one tmux session; a tmux window is a name in the
# bar; a pane is a split box. Here "tab" means VS Code tab.)
#   t  This VS Code tab  this tab shows it (a pane: its tab, that pane selected)
#   n  New VS Code tab   the next + in VS Code opens it, within 2 minutes (navi-tab.sh reads OPEN_NEXT)
#   h  Beside me (new pane)  the pane splits in beside yours; a tab pick brings its active pane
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
  if [ "$sid" != "$mysid" ] && [ "$elsewhere" -gt 0 ]; then warn+=("⚠ open in another VS Code tab: it moves from there" "" ""); fi
  if [ -n "$alone" ] && [ "$sid" != "$mysid" ]; then warn+=("⚠ h leaves its VS Code tab empty: that tab closes" "" ""); fi
  # t swaps what this VS Code tab shows: the tmux session it showed keeps running, unseen when no other
  # VS Code tab shows it (2026-12-26); the bar then counts it (tabs.ts) and Ctrl+b w lists it.
  if [ "$sid" != "$mysid" ] && [ "$(tmux_ list-clients -t "$mysid" | wc -l)" -le 1 ]; then
    mysname=$(tmux_ display -p -t "$mysid" '#{session_name}')
    warn+=("⚠ t: $mysname goes to no VS Code tab (keeps running)" "" "")
  fi
  # What each key moves (2026-12-26): a VS Code tab row (a tmux session or window) moves whole for t and
  # n, but h and s take only its active pane; a pane row moves that pane alone, t showing its whole tab.
  if [ "$kind" = tab ]; then moves="t, n: the whole VS Code tab · h, s: its active pane"
  else moves="t: shows its VS Code tab · n, h, s: this pane only"; fi
  q() { printf "run-shell \"'%s' do %s '%s' '%s'\"" "$SELF" "$1" "$target" "$client"; }
  if [ -n "${OPEN_MENU_DRY:-}" ]; then printf '%s\n' "${warn[@]}" | grep -v '^$'; exit 0; fi
  # The title names what was picked by the agreed words (2026-12-26): a VS Code tab (a tmux session or
  # one of its tmux windows) or a pane, then its chat's name (the pane title, its status mark dropped).
  # tmux reads # in a title as a format, so a chat named "#1315 …" has each # doubled.
  # A plain shell's title is the machine's name: it shows as "shell", so it never reads as a chat.
  chat=$(tmux_ display -p -t "$pane" '#{?#{==:#{pane_title},#{host}},shell,#{pane_title}}' | sed -E 's/^[^A-Za-z0-9]+ //')
  what=$([ "$kind" = tab ] && echo "VS Code tab $sname" || echo "pane in $sname")
  title="Open $what${chat:+ · $chat}"
  # Enter alone still picks "This VS Code tab" (PR #1308's habit): the highlight starts on it, past the
  # moves line and the warnings (-C counts rows from 0; each line is 3 arguments). Review of PR #1323.
  first=$((1 + ${#warn[@]} / 3))
  tmux_ display-menu -c "$client" -C "$first" -T "#[align=centre]${title//#/##}" "${moves//#/##}" "" "" "${warn[@]//#/##}" \
    "This VS Code tab" t "$(q t)" "New VS Code tab" n "$(q n)" "Beside me (new pane)" h "$(q h)" "Swap places" s "$(q s)" "" "Cancel" c ""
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
