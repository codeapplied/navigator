#!/bin/bash
# Claude's follow-through on its own pane (#476): re-reads the pane every 2 s and ends printing one line.
# Run it under the Monitor tool with --stream (#1375), started BEFORE the command is typed into the pane, so a
# line is new when it appears after the start. One script behind one allow rule: a piped capture-pane or
# an until-loop goes to auto mode's reviewer, which refuses it at times (#473); this script is a single
# plain command.
#
#   pane-watch.sh <pane id> <pattern> [--stream]
#
#   done: <line>        a new line matches <pattern> (grep -E; anchor it, since the typed command shows in the pane too)
#   error: <line>       a new line shows an error (error:, fatal:, Traceback, command not found, No such file
#                       or directory, Permission denied, FAILED), or the pane is gone
#   question: <line>    the last line is new, stays the same for two reads, and ends in ?, [y/n] (any case), :
#                       or (END): a prompt waiting. Answering it is the chat's call (safe-execution.md,
#                       Claude's pane)
#   signal              `tmux wait-for -S claude-pane-<id without %>` was run, e.g. at the end of a typed command
#   timeout             8 min with nothing (PANE_WATCH_MAX, seconds)
#
# --stream (for the Monitor tool, #1375): a `question` line is printed and the watch goes on, so a prompt wakes
# the chat while the step still runs; a prompt prints once per place on screen, so the same words asked again
# further down print again. done, error, signal and timeout still end it. Under Monitor only stdout is an event, so
# with the flag a refusal (not Claude's pane, bad pane or pattern, `--stream` given as the pattern, wrong argument
# count) also prints `error: pane-watch: <why>` on stdout before exit 2. Without the flag, behaviour is unchanged.
#
# Refuses (exit 2) a pane that isn't Claude's: started with CLAUDE_PANE=1 or tagged @claude=1. Reads only:
# capture-pane and a wait-for listener; it types nothing into the pane. Lines above the cursor row at the
# start are ignored, found by position, so a repeated line counts. PANE_WATCH_EVERY is the seconds between reads (default 2).
#
# Tests: bun test scripts/vm/pane-watch.test.ts
set -uo pipefail

# Under Monitor only stdout is an event, so a refusal in --stream mode is also an `error:` line there.
refuse() { echo "pane-watch: $*" >&2; [ "${stream:-0}" = 1 ] && echo "error: pane-watch: $*"; exit 2; }

stream=0
for arg in "$@"; do [ "$arg" = "--stream" ] && stream=1; done   # so any refusal below also reaches Monitor on stdout
if [ $# -eq 3 ] && [ "$3" = "--stream" ]; then stream=1; set -- "$1" "$2"; fi
[ $# -eq 2 ] || refuse "usage: pane-watch.sh <pane id, like %12> <pattern> [--stream]"
pane=$1 pattern=$2
[[ "$pane" =~ ^%[0-9]+$ ]] || refuse "'$pane' is not a pane id (like %12)"
[ -n "$pattern" ] || refuse "the pattern is empty"
[ "$pattern" != "--stream" ] || refuse "--stream goes last, after the pattern"
echo x | grep -E -e "$pattern" >/dev/null 2>&1; [ $? -le 1 ] || refuse "'$pattern' is not a grep -E pattern"

info=$(tmux list-panes -a -F '#{pane_id} #{@claude} #{pane_start_command}' 2>/dev/null | grep -F -e "$pane " | head -1 || true)
case "$info" in
  "$pane "*) ;;
  *) refuse "no pane $pane" ;;
esac
rest=${info#"$pane "}
if [ "${rest%% *}" != 1 ] && [[ "$rest" != *CLAUDE_PANE=1* ]]; then
  refuse "$pane is not Claude's pane (started without CLAUDE_PANE=1, not tagged @claude=1)"
fi

every=${PANE_WATCH_EVERY:-2}
max=${PANE_WATCH_MAX:-480}
channel="claude-pane-${pane#%}"
errors='error:|fatal:|Traceback|command not found|No such file or directory|Permission denied|FAILED'

work=$(mktemp -d)
# A signal sent while nobody listened is kept by tmux and would end this watch at once: take it first.
timeout 0.3 tmux wait-for "$channel" >/dev/null 2>&1 || true
tmux wait-for "$channel" >/dev/null 2>&1 &
waiter=$!
trap 'kill "$waiter" 2>/dev/null; rm -rf "$work"' EXIT

# The pane's whole history and screen, by position: what is new is whatever sits at or below the cursor row
# of the start, so a line that repeats an earlier one still counts (a second run of the same step).
all() { tmux capture-pane -p -t "$pane" -S - 2>/dev/null | sed -e 's/[[:space:]]*$//'; }
row=$(tmux display -p -t "$pane" '#{e|+:#{history_size},#{cursor_y}}' 2>/dev/null || echo 0)
row=${row:-0}
first=$(all | sed -n "$((row + 1))p")
# Lines from the start row down, blanks dropped; the start row itself only once it has changed.
fresh() { all | tail -n +"$((row + 1))" | awk -v first="$first" 'NR == 1 && $0 == first { next } NF'; }
say() { printf '%s: %s\n' "$1" "$(printf '%s' "$2" | cut -c1-200)"; exit 0; }

prev= told= toldtext=
while [ "$SECONDS" -lt "$max" ]; do
  sleep "$every"
  kill -0 "$waiter" 2>/dev/null || { echo signal; exit 0; }
  tmux list-panes -a -F '#{pane_id}' 2>/dev/null | grep -qxF -e "$pane" || say error "pane $pane is gone"
  fresh >"$work/new"
  line=$(grep -E -e "$pattern" "$work/new" | head -1 || true)
  [ -z "$line" ] || say done "$line"
  line=$(grep -E -e "$errors" "$work/new" | head -1 || true)
  [ -z "$line" ] || say error "$line"
  last=$(tail -1 "$work/new")
  # A prompt is told once per place on screen: the same words asked again sit on a later line, so they count as new.
  [ "$last" = "$toldtext" ] || told=   # the prompt left the screen (a clear, a redraw): when it comes back it prints again
  key="$(wc -l <"$work/new"):$last"
  if [ -n "$last" ] && [ "$last" = "$prev" ] && [[ "$last" =~ (\?|\[[yY]/[nN]\]|:|\(END\))$ ]]; then
    if [ "$stream" = 1 ]; then
      [ "$key" = "$told" ] || { printf 'question: %s\n' "$(printf '%s' "$last" | cut -c1-200)"; told=$key; toldtext=$last; }
    else
      say question "$last"
    fi
  fi
  prev=$last
done
echo "timeout: nothing in $((max / 60)) min"
