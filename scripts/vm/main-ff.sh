#!/bin/bash
# Fast-forward the main folder's main to origin/main (#480), so a chat or a build started there reads
# current rules, skills and scripts. Refresh origin first (yaarjoy-git, Repo access); this only merges.
#
#   main-ff.sh    one plain line on what happened: fast-forwarded, already current, or why it left
#                 the folder as it is (on another branch, unsaved changes to tracked files, diverged).
#                 Always exits 0: a folder that can't be updated never stops the chat or build.
#
# Tests: bun test scripts/vm/main-ff.test.ts
ROOT=${MAIN_FF_ROOT:-/home/joy/navigator}

say() { echo "main-ff: $*"; }

branch=$(git -C "$ROOT" branch --show-current 2>/dev/null) || { say "$ROOT is not a git folder: left as it is"; exit 0; }
[ "$branch" = main ] || { say "the main folder is on '${branch:-a detached commit}', not main: left as it is"; exit 0; }
git -C "$ROOT" rev-parse -q --verify origin/main >/dev/null || { say "no origin/main here: left as it is"; exit 0; }
# Untracked files don't block a fast-forward; git itself refuses when one would be overwritten.
[ -z "$(git -C "$ROOT" status --porcelain -uno)" ] || { say "the main folder has unsaved changes: left as it is"; exit 0; }
[ "$(git -C "$ROOT" rev-parse HEAD)" != "$(git -C "$ROOT" rev-parse origin/main)" ] || { say "the main folder is current"; exit 0; }
if git -C "$ROOT" merge-base --is-ancestor origin/main HEAD; then
  say "the main folder is ahead of origin/main: left as it is"; exit 0
fi
behind=$(git -C "$ROOT" rev-list --count HEAD..origin/main)
if git -C "$ROOT" merge -q --ff-only origin/main >/dev/null 2>&1; then
  say "main folder fast-forwarded $behind commits to $(git -C "$ROOT" log -1 --format=%h origin/main)"
else
  say "the main folder's main can't fast-forward to origin/main (diverged, or an untracked file is in the way): left as it is"
fi
exit 0
