#!/bin/bash
# throwaway setup for #1096 reruns: private root, 6 detached worktrees at HEAD, 6 database copies
set -euo pipefail
cd /home/joy/navigator/.claude/worktrees/issue-1096-ingest-header-link-entrance
root=$(mktemp -d)
echo "$root" > scratch/replay-root.txt
for n in 1 2 3 4 5 6; do
  git worktree add -q --detach "$root/wt-$n" HEAD
  mkdir "$root/data-$n"
  for d in navigator portfolio freelance; do cp /home/joy/navigator-data/$d.db "$root/data-$n/$d.db"; done
done
for n in 1 2 3; do
  printf '%s\n' '# Grade sheet (stand-in)' '' '| Subject | Grade |' '|---|---|' '| Physics 1 | B |' '| Chemistry 1 | A |' '| Mathematics 1 | B+ |' '' 'This is a made-up stand-in for the real grade sheet.' > "$root/wt-$n/inbox/grade_sheet_standin.md"
done
echo "root: $root"
ls "$root"
