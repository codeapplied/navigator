// Leftovers the Check button reports (#553): worktrees ready to remove (#547's 🧹 test, read from the
// worktree refresh's saved rows), the tmux panes still open in them, and local branches already merged
// into origin/main that no worktree holds. One line each, with the command that removes it. This script
// removes nothing: the job seeker says yes first (~/.claude/rules/safe-execution.md, Deletions).
//
// Run: bun scripts/leftovers.ts

import { REPOS, savedRows, size, type Row } from "./vm/worktrees";

export interface MergedBranch { repo: string; branch: string; checkedOut: boolean }

// `git branch --merged origin/main --format='%(refname:short)|%(worktreepath)'`: a branch with a worktree
// path is held by it. main itself is never a leftover.
export function parseMerged(repo: string, out: string): MergedBranch[] {
  return out.split("\n").filter(Boolean).flatMap((l) => {
    const [branch = "", wt = ""] = l.split("|");
    return branch && branch !== "main" ? [{ repo, branch, checkedOut: wt !== "" }] : [];
  });
}

const sh = (s: string) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);

export function leftoverLines(rows: Row[], merged: MergedBranch[]): string[] {
  const out: string[] = [];
  for (const r of rows.filter((x) => x.removable)) {
    out.push(`Worktree 🧹: ${r.name} (${size(r.bytes)}) → git -C ${sh(r.repo)} worktree remove ${sh(r.path)}`);
    for (const p of r.panes) out.push(`Tab: ${p.where} (${r.name} is removable) → tmux kill-pane -t ${sh(p.id)}`);
    if (r.branch && r.branch !== "main") out.push(`Branch: ${r.branch} (merged) → git -C ${sh(r.repo)} branch -d ${sh(r.branch)}`);
  }
  const held = new Set(rows.filter((x) => x.removable).map((x) => `${x.repo}\0${x.branch}`));
  for (const b of merged.filter((m) => !m.checkedOut && !held.has(`${m.repo}\0${m.branch}`)))
    out.push(`Branch: ${b.branch} (merged, no worktree) → git -C ${sh(b.repo)} branch -d ${sh(b.branch)}`);
  return out;
}

if (import.meta.main) {
  const merged = REPOS.flatMap((repo) => {
    const r = Bun.spawnSync(["git", "-C", repo, "branch", "--merged", "origin/main", "--format=%(refname:short)|%(worktreepath)"]);
    return r.exitCode === 0 ? parseMerged(repo, r.stdout.toString()) : [];
  });
  for (const line of leftoverLines(savedRows(), merged)) console.log(line);
}
