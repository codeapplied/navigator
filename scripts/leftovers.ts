// Leftovers the Check button reports (#553): worktrees ready to remove (#547's 🧹 test, read from the
// worktree refresh's saved rows), the tmux panes still open in them, and local branches already merged
// into origin/main that no worktree holds. One line each, with the command that removes it. This script
// removes nothing: the job seeker says yes first (~/.claude/rules/safe-execution.md, Deletions).
//
// Each worktree also gets the delete core's verdict (clear.ts, #1394): #547's test never reads git-ignored
// files, and a plain `git worktree remove` deletes them without a word, so a 🧹 row's command is clear.ts's,
// which bundles and logs. A row the delete core would keep (git-ignored files no tool rebuilds, such as paid
// eval results, #924) is a 👀 or ⛔ line with its reason, pointing at the clean-up page, and no command.
//
// Run: bun scripts/leftovers.ts

import { join } from "node:path";
import { factsOf, fetchOrigin, openPrs, verdict, type Verdict } from "./vm/clear";
import { REPOS, savedRows, size, type Row } from "./vm/worktrees";

export const CLEAR = join(import.meta.dir, "vm/clear.ts");
export interface Kept { verdict: Verdict; reasons: string[] }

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

// verdictOf: the delete core's verdict for a removable row; a row with none (unread) is kept, never offered.
export function leftoverLines(rows: Row[], merged: MergedBranch[], verdictOf: (r: Row) => Kept | null = () => null): string[] {
  const out: string[] = [];
  for (const r of rows.filter((x) => x.removable)) {
    const v = r.branch ? verdictOf(r) : null;
    if (v?.verdict === "safe") {
      out.push(`Worktree 🧹: ${r.name} (${size(r.bytes)}) → bun ${sh(CLEAR)} clear ${sh(r.repo)} ${sh(r.branch)}`);
    } else {
      const why = v ? `${v.verdict}: ${v.reasons.join("; ")}` : "needs a look: the delete core's verdict couldn't be read";
      out.push(`Worktree ${v?.verdict === "blocked" ? "⛔" : "👀"}: ${r.name} (${size(r.bytes)}) kept, ${why} → look on the clean-up page (Work map, Ctrl+b W, then c)`);
    }
    // a pane is offered for closing only beside a worktree offered for clearing
    if (v?.verdict === "safe") for (const p of r.panes) out.push(`Tab: ${p.where} (${r.name} is removable) → tmux kill-pane -t ${sh(p.id)}`);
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
  const rows = savedRows();
  const prs = new Map<string, ReturnType<typeof openPrs>>();
  const verdictOf = (r: Row): Kept | null => {
    if (!prs.has(r.repo)) prs.set(r.repo, fetchOrigin(r.repo) ? openPrs(r.repo) : null);
    const p = prs.get(r.repo)!;
    return p ? verdict(factsOf(r.repo, r.branch, p)) : null;
  };
  for (const line of leftoverLines(rows, merged, verdictOf)) console.log(line);
}
