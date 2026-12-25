#!/bin/bash
# A worker chat (#1297, part of #1287): one Claude chat per piece of a Job, opened by the Job's lead from the
# piece's card, in a pane split in beside the lead. The card names the worker, so no hand-typed name, no id
# read off the screen, no empty shell left after /exit (pilot-log 08:02, 08:05, 08:06, 09:15).
#
#   worker-window.sh open <card> <model>
#       <card>   <job folder>/cards/<piece>.md, a job folder being
#                /home/joy/navigator-data/companies/<company>/job-<n> (D2: the start command carries
#                `$(cat <card>)`, which is how family.ts (pieceCard, #1293) knows a worker by its card).
#                Its first line is `label: <emoji> <company>·<piece>` (D1); a card without it is refused.
#       <model>  opus, sonnet, fable, or a full model id.
#       Splits a pane in beside the lead's pane ($TMUX_PANE, D3); a lead with no pane splits in beside the pane
#       the job seeker is looking at (claude-pane-place.sh). The pane's @job option holds the label, which the
#       pane's border shows. Claude starts with --name <label> and --session-id <new id>, with CLAUDE_FROM=<lead
#       pane> and NAVI_LAUNCH=<id> set (#883); the pane closes when the chat ends (no shell left, no resume
#       prompt: `claude --resume <session id>` from the main folder brings a closed worker back).
#       Appends the worker's row to <job folder>/index.md (D4): piece, label, pane, model, session id, card,
#       started (IST, read from the clock).
#   worker-window.sh list    the open workers, one "<pane> <label>" line each; empty when none
#
# Tests: bun test scripts/vm/worker-window.test.ts (real tmux, private server)
{
set -euo pipefail

SELF=$(readlink -f "$0")
ROOT=${WORKER_WINDOW_ROOT:-/home/joy/navigator}
# Where a job folder may sit; FAMILY_CARDS is family.ts's own test hook for the same path (pieceCard).
CARDS_ROOT=${FAMILY_CARDS:-/home/joy/navigator-data/companies}

refuse() { echo "worker-window: $*" >&2; exit 2; }
export LC_ALL=C.UTF-8

worker_panes() {
  tmux list-panes -a -F '#{pane_id}	#{@job}	#{pane_start_command}' 2>/dev/null \
    | awk -F'\t' '$3 ~ /CLAUDE_FROM=%[0-9]+/ && $3 ~ /\$\(cat [^)]*\/cards\/[^)]*\.md\)/ { print $1 " " $2 }' || true
}

cmd=${1:-}
case "$cmd" in
  list)
    worker_panes
    ;;
  open)
    [ $# -eq 3 ] || refuse "usage: worker-window.sh open <card> <model>"
    card=$2 model=$3
    [[ "$model" =~ ^[a-z0-9][a-z0-9.-]*$ ]] || refuse "'$model': the model is opus, sonnet, fable or a model id"
    # The card: an existing file in <company>/job-<n>/cards/, a name pieceCard() recognises (letters, digits, "-").
    [[ "$card" =~ ^$CARDS_ROOT/[a-z0-9-]+/job-[0-9]+/cards/[a-z0-9-]+\.md$ ]] \
      || refuse "'$card' is not a piece card: it must be $CARDS_ROOT/<company>/job-<n>/cards/<piece>.md (lowercase letters, digits, '-')"
    [ -f "$card" ] || refuse "no card at $card"
    first=$(head -n 1 "$card")
    [[ "$first" == "label: "* ]] || refuse "the card's first line must be 'label: <emoji> <company>·<piece>' (D1); it is: ${first:0:80}"
    label=${first#label: }
    label=${label%$'\r'}
    # The label reaches a shell command and a tmux option: no quotes, $, backtick, backslash, '#', control characters.
    [ -n "$label" ] && [ "${#label}" -le 60 ] || refuse "the label is empty or over 60 characters"
    case "$label" in *[\'\"\$\`\\#\|]*) refuse "the label holds a quote, \$, backtick, backslash, '#' or '|': $label" ;; esac
    printf '%s' "$label" | LC_ALL=C grep -qP '[\x00-\x1f\x7f]' && refuse "the label holds a control character"
    [[ "$label" == *" "*"·"* ]] || refuse "the label is '<emoji> <company>·<piece>': $label"
    piece=$(basename "$card" .md)
    job=$(dirname "$(dirname "$card")")
    while read -r p l; do
      [ "$l" != "$label" ] || refuse "a worker named $label is already open (pane $p)"
    done < <(worker_panes | sed 's/^\([^ ]*\) /\1 /')
    id=$(cat /proc/sys/kernel/random/uuid)
    # The launch record (#883): the lead's Claude as parent; family-launch.sh adds the child once Claude starts.
    launch=$(bun "$(dirname "$SELF")/family.ts" launch 2>/dev/null || true)
    fl=$(dirname "$SELF")/family-launch.sh
    [ -x "$fl" ] || fl=
    lead=${TMUX_PANE:-none}
    # $(cat <card>) stays literal here: the pane's own bash expands it, and family.ts reads it from the start command.
    run="CLAUDE_PANE=1 CLAUDE_FROM=$lead${launch:+ NAVI_LAUNCH=$launch} bash -lc 'cd $ROOT && ${fl:+$fl }claude --session-id $id --name \"$label\" --model $model \"\$(cat $card)\"'"
    if [ "$lead" != none ] && [ "$(tmux display-message -p -t "$lead" '#{pane_id}' 2>/dev/null || true)" = "$lead" ]; then
      p=$(tmux split-window -d -h -P -F '#{pane_id}' -t "$lead" -c "$ROOT" "$run") \
        || refuse "no room to split beside the lead (pane $lead): widen or close a pane, then open again"
      where="beside the lead (pane $p)"
    else
      # A lead with no pane: beside the pane the job seeker is looking at, as job chats do (#1283).
      tmux has-session -t "=$label" 2>/dev/null && refuse "a tmux session named $label already exists"
      p=$(tmux new-session -d -P -F '#{pane_id}' -s "$label" -n chat -c "$ROOT" "$run") \
        || refuse "could not open a pane for $label"
      where="pane $p"
    fi
    tmux set-option -p -t "$p" @job "$label"
    place=$(dirname "$SELF")/claude-pane-place.sh
    [ ! -f "$place" ] || bash "$place" "$p" "$label" || true
    # The job's index.md (D4): one row per worker, under its own heading, started read from the clock (IST).
    started=$(TZ=Asia/Kolkata date '+%Y-%m-%d %H:%M')
    index=$job/index.md
    row="| $piece | $label | $p | $model | $id | cards/$piece.md | $started |"
    hdr='## Workers (worker-window.sh)'
    if grep -qxF "$hdr" "$index" 2>/dev/null; then
      # Insert the row right under the Workers table (after its last consecutive "|" line), wherever else the
      # file has grown; a file lacking a final newline is ended first by awk's own output.
      tmp=$(mktemp "$job/.index.XXXXXX")
      awk -v hdr="$hdr" -v row="$row" '
        st == 0 && $0 == hdr { st = 1; print; next }
        st == 1 && /^\|/ { seen = 1; print; next }
        st == 1 && seen { print row; st = 2; print; next }
        { print }
        END { if (st == 1) { if (!seen) { print "| Piece | Worker (border label) | Pane | Model | Session id | Card | Started (IST) |"; print "|---|---|---|---|---|---|---|" } print row } }
      ' "$index" > "$tmp" && mv "$tmp" "$index" || { rm -f "$tmp"; refuse "could not add the row to $index"; }
    else
      # No Workers section yet: add it at the end, after a newline if the file lacks one and a blank line.
      [ ! -s "$index" ] || [ -z "$(tail -c1 "$index")" ] || echo >> "$index"
      {
        [ -s "$index" ] && echo
        echo "$hdr"
        echo
        echo '| Piece | Worker (border label) | Pane | Model | Session id | Card | Started (IST) |'
        echo '|---|---|---|---|---|---|---|'
        echo "$row"
      } >> "$index"
    fi
    echo "worker opened: $label, $where, on $model, session $id; row added to $index"
    ;;
  *)
    refuse "usage: worker-window.sh open <card> <model> | list"
    ;;
esac
exit 0
}
