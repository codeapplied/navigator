#!/bin/bash
# usage: runs-1096.sh p1|p2   runs 3 sessions of the prompt, sequentially, via the committed replay/run.sh
cd /home/joy/navigator/.claude/worktrees/issue-1096-ingest-header-link-entrance
export REPLAY_ROOT=$(cat scratch/replay-root.txt)
run=docs/audits/reorg-2026-12-03/replay/run.sh
case $1 in
  p1) ns="1 2 3"; prompt='ingest the grade sheet, then issue 765' ;;
  p2) ns="4 5 6"; prompt='https://www.loom.com/share/<id>
loom video for the question they asked. this can be reused. It is for the Secfix GTM Engineer application, the question: "What is one technical skill you learned in the past 6 months to solve a technical problem? How did you learn it and what was the result?"' ;;
esac
for n in $ns; do
  bash "$run" "$n" "$prompt"
  python3 -c "import json,sys;d=json.load(open('$REPLAY_ROOT/out-$n/result.json'));print('run $n cost', d.get('total_cost_usd'))"
done
echo "batch $1 finished"
