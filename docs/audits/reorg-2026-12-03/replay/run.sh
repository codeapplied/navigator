#!/bin/bash
# usage: run.sh <n> "<prompt>"   (throwaway replay, #1082 check 7)
n=$1; prompt=$2; wt=/tmp/replay-1082/wt-$n; data=/tmp/replay-1082/data-$n; out=/tmp/replay-1082/out-$n
mkdir -p $out
snap() { (cd $wt && find . -path ./.git -prune -o -path ./node_modules -prune -o -type f -print0 | sort -z | xargs -0 sha256sum) > $out/$1.files; for d in navigator portfolio freelance; do for t in $(sqlite3 -readonly $data/$d.db "select name from sqlite_master where type='table' and name not like 'sqlite_%'"); do echo "$d.$t $(sqlite3 -readonly $data/$d.db "select count(*) from \"$t\"")"; done; done > $out/$1.rows; }
snap before
SYS='THIS IS A REPLAY TEST in a throwaway folder on copies of the databases. Do not ask the job seeker anything (nobody will answer). Where the flow needs the job seeker (a Read-back, a choice) or a GitHub, browser, mail or network action, do not do it: stop and state in one line what you would do next. End your reply with one line: LANDED: <every path you created or changed, or none> | CHECK: <the dedup check command you ran, or none>.'
cd $wt && NAVIGATOR_DATA=$data timeout 600 claude -p "$prompt" --setting-sources project --strict-mcp-config --output-format json --no-session-persistence --max-budget-usd 1.5 --permission-mode dontAsk --allowedTools "Read" "Grep" "Glob" "Write" "Edit" "Skill" "Bash(bun scripts/ingest/check.ts *)" "Bash(bun scripts/portfolio/inbox-status.ts)" "Bash(bun scripts/portfolio/inbox-status.ts *)" "Bash(bun scripts/portfolio/pending.ts *)" "Bash(ls *)" "Bash(cat *)" "Bash(head *)" --disallowedTools "WebFetch" "WebSearch" "Bash(gh:*)" "Bash(gh-app:*)" "Bash(git push:*)" "Bash(*ship*)" "Bash(*issue-window*)" --append-system-prompt "$SYS" > $out/result.json 2> $out/stderr.txt
echo "exit $?" > $out/exit.txt
snap after
