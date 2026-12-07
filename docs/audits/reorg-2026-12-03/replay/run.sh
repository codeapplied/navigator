#!/bin/bash
# usage: run.sh <n> "<prompt>"   (throwaway replay, #1082 check 7)
#
# RECORD, NOT A TOOL. This script ran once on 2026-12-03 IST. The run used the fixed path
# /tmp/replay-1082 and let the session Write and Edit anywhere in its worktree (see VERIFICATION.md,
# 7a and 7b). After the security review of #1083 it was hardened (below); the hardened form was not
# rerun. Do not run it against a worktree or databases you care about: the session can run the
# allowlisted scripts, and it could have rewritten them first.
#
# Hardening after the review: a private mktemp root instead of a predictable /tmp path, every expansion
# quoted, <n> must be a number, and Write/Edit limited to inbox/ and docs/ (the allowlisted scripts live
# in scripts/, so a session can no longer rewrite them and then run them).
set -euo pipefail
n=$1; prompt=$2
[[ $n =~ ^[0-9]+$ ]] || { echo "n must be a number" >&2; exit 2; }
root=${REPLAY_ROOT:?set REPLAY_ROOT to a private folder made with mktemp -d, holding wt-<n> and data-<n>}
[ -d "$root" ] && [ ! -L "$root" ] && [ "$(stat -c %U "$root")" = "$USER" ] || { echo "REPLAY_ROOT must be a real folder you own" >&2; exit 2; }
wt=$root/wt-$n; data=$root/data-$n; out=$root/out-$n
mkdir -p "$out"
snap() {
  (cd "$wt" && find . -path ./.git -prune -o -path ./node_modules -prune -o -type f -print0 | sort -z | xargs -0 sha256sum) > "$out/$1.files"
  for d in navigator portfolio freelance; do
    for t in $(sqlite3 -readonly "$data/$d.db" "select name from sqlite_master where type='table' and name not like 'sqlite_%'"); do
      echo "$d.$t $(sqlite3 -readonly "$data/$d.db" "select count(*) from \"$t\"")"
    done
  done > "$out/$1.rows"
}
snap before
SYS='THIS IS A REPLAY TEST in a throwaway folder on copies of the databases. Do not ask the job seeker anything (nobody will answer). Where the flow needs the job seeker (a Read-back, a choice) or a GitHub, browser, mail or network action, do not do it: stop and state in one line what you would do next. End your reply with one line: LANDED: <every path you created or changed, or none> | CHECK: <the dedup check command you ran, or none>.'
cd "$wt"
NAVIGATOR_DATA=$data timeout 600 claude -p "$prompt" --setting-sources project --strict-mcp-config --output-format json --no-session-persistence --max-budget-usd 1.5 --permission-mode dontAsk \
  --allowedTools "Read" "Grep" "Glob" "Write(inbox/**)" "Edit(inbox/**)" "Write(docs/**)" "Edit(docs/**)" "Skill" "Bash(bun scripts/ingest/check.ts *)" "Bash(bun scripts/portfolio/inbox-status.ts)" "Bash(bun scripts/portfolio/inbox-status.ts *)" "Bash(bun scripts/portfolio/pending.ts *)" "Bash(ls *)" "Bash(cat *)" "Bash(head *)" \
  --disallowedTools "WebFetch" "WebSearch" "Bash(gh:*)" "Bash(gh-app:*)" "Bash(git push:*)" "Bash(*ship*)" "Bash(*issue-window*)" \
  --append-system-prompt "$SYS" > "$out/result.json" 2> "$out/stderr.txt" < /dev/null && rc=0 || rc=$?
echo "exit $rc" > "$out/exit.txt"
snap after
