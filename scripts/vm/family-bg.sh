#!/bin/bash
# Starts a background chat (`claude --bg`) as this chat's child (#942). A daemon starts that chat, so
# NAVI_LAUNCH never reaches it: this chat records the launch, then adopts the new chat by the job id
# `claude --bg` prints. Run it in the parent's own tool call.
#
#   family-bg.sh [--issue <n>] <claude --bg args>
#
# Prints claude's own output (the job id, `claude stop <id>`) then the adopt line. Without a record
# (adopt fails) the chat still runs, as a chat no family action reaches.
set -u
here="$(dirname "$(readlink -f "$0")")"
issue=()
if [ "${1:-}" = "--issue" ]; then issue=(--issue "$2"); shift 2; fi
id="$(bun "$here/family.ts" launch)" || exit 1
out="$(claude --bg "$@")" || { echo "$out"; exit 1; }
echo "$out"
job="$(printf '%s\n' "$out" | sed -n 's/^backgrounded · \([^ ]*\) .*/\1/p' | head -1)"
[ -n "$job" ] || { echo "family-bg: no job id in claude's output" >&2; exit 1; }
# Claude writes its session file a moment after it starts.
for _ in $(seq 1 30); do
  bun "$here/family.ts" adopt "$id" "$job" "${issue[@]}" 2>/dev/null && exit 0
  sleep 1
done
bun "$here/family.ts" adopt "$id" "$job" "${issue[@]}"
