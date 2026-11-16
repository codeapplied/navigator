#!/usr/bin/env bash
# PROTOTYPE (#1000), throwaway: saves raw git and GitHub output once into fixture/, so the clean-up
# page prototype (popup.ts) reads rows without touching git or GitHub. Reads only; writes only fixture/.
#   bash capture.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out="$here/fixture"
mkdir -p "$out"
date -u +%Y-%m-%dT%H:%M:%SZ > "$out/captured-at.txt"

for pair in "navigator:$HOME/navigator:codeapplied/navigator" "claude:$HOME/.claude:codeapplied/claude-config"; do
  IFS=: read -r name repo slug <<< "$pair"
  git -C "$repo" worktree list --porcelain > "$out/$name.worktrees.txt"
  git -C "$repo" for-each-ref --format='%(refname)%09%(objectname)%09%(committerdate:iso-strict)%09%(upstream:track)' refs/heads refs/remotes/origin > "$out/$name.refs.txt"
  : > "$out/$name.cherry.txt"
  for b in $(git -C "$repo" for-each-ref --format='%(refname:short)' refs/heads); do
    [ "$b" = main ] && continue
    { echo "## $b"; git -C "$repo" cherry origin/main "$b"; } >> "$out/$name.cherry.txt"
  done
  : > "$out/$name.status-ignored.txt"
  git -C "$repo" worktree list --porcelain | sed -n 's/^worktree //p' | while read -r wt; do
    { echo "## $wt"; git -C "$wt" status --porcelain --ignored; } >> "$out/$name.status-ignored.txt"
  done
  gh-app gh api "repos/$slug/branches" --paginate > "$out/$name.branches.json"
done
echo "saved to $out"
