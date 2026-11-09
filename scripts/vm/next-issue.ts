// The parent chat's next move after a child issue is done (#873): which issue it opens next.
// Next = a ready issue inside the parent's own family on GitHub: the parent's sub-issue tree,
// open, every blocked-by link closed, not In progress on the board, and not a container whose own
// sub-issues are still open (those are picked instead). Among the ready ones, the one that unblocks
// the most others in the family, then the lowest number. None left, or the cap of 5 In progress
// (#526) reached: it says so and names no issue; the parent tells the job seeker and opens nothing
// outside the family.
//
// Run: bun scripts/vm/next-issue.ts <parent issue> [--after <done issue>]
//   a done issue whose next was opened already (issue-window.sh's after-<done> lock) gets none at once;
//   prints "next: #<n> <title> · <reason>" or "none: <reason>"; exit 0 either way, 2 on bad input.
// Reads only: gh-app for the tree and links, gh-project items for the board.
// Tests: bun test scripts/vm/next-issue.test.ts

import { existsSync, readFileSync } from "node:fs";

export interface Node {
  number: number;
  title: string;
  open: boolean;
  blockedBy: { number: number; open: boolean }[];
  children: number[];
}

export const CAP = 5;

export function pick(family: Node[], running: number[], after: number | null): string {
  // The done issue still shows In progress until its chat's /exit; it no longer counts.
  const inProgress = running.filter((n) => n !== after);
  if (inProgress.length >= CAP)
    return `none: ${inProgress.length} issues In progress (${inProgress.map((n) => `#${n}`).join(" ")}), the cap is ${CAP}`;
  const byNo = new Map(family.map((n) => [n.number, n]));
  const busy = new Set(inProgress);
  const ready = family.filter((n) =>
    n.open && n.number !== after && !busy.has(n.number)
    && n.blockedBy.every((b) => !b.open)
    && n.children.every((c) => !byNo.get(c)?.open));
  if (!ready.length) {
    const open = family.filter((n) => n.open && n.number !== after);
    if (!open.length) return "none: every issue in the family is closed";
    const held = open.map((n) => {
      if (busy.has(n.number)) return `#${n.number} In progress`;
      const b = n.blockedBy.filter((x) => x.open).map((x) => `#${x.number}`);
      if (b.length) return `#${n.number} blocked by ${b.join(" ")}`;
      return `#${n.number} waits on its sub-issues`;
    });
    return `none: nothing ready in the family (${held.join(", ")})`;
  }
  const unblocks = (n: Node) => family.filter((m) => m.open && m.blockedBy.some((b) => b.number === n.number)).length;
  ready.sort((a, b) => unblocks(b) - unblocks(a) || a.number - b.number);
  const c = ready[0];
  const u = unblocks(c);
  const why = [
    after ? `after #${after}` : null,
    "ready: every blocker closed",
    u ? `unblocks ${u} in the family` : null,
    ready.length > 1 ? `${ready.length - 1} other ready: ${ready.slice(1).map((n) => `#${n.number}`).join(" ")}` : null,
  ].filter(Boolean).join("; ");
  return `next: #${c.number} ${c.title} · ${why}`;
}

function gh(...args: string[]): string {
  const p = Bun.spawnSync(["gh-app", "gh", ...args], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`gh-app gh ${args.join(" ")}: ${p.stderr.toString().trim()}`);
  return p.stdout.toString();
}

const API = "repos/codeapplied/navigator/issues";

// The parent's sub-issue tree, walked down to depth 4, with each issue's blockers.
export function family(parent: number): Node[] {
  const out: Node[] = [];
  const walk = (n: number, depth: number) => {
    const subs = JSON.parse(gh("api", `${API}/${n}/sub_issues?per_page=100`)) as any[];
    for (const s of subs) {
      if (out.some((x) => x.number === s.number)) continue;
      const blockedBy = (JSON.parse(gh("api", `${API}/${s.number}/dependencies/blocked_by?per_page=100`)) as any[])
        .map((b) => ({ number: b.number, open: b.state === "open" }));
      const node: Node = { number: s.number, title: s.title, open: s.state === "open", blockedBy, children: [] };
      out.push(node);
      if (node.open && depth < 4 && (s.sub_issues_summary?.total ?? 0) > 0) {
        const before = out.length;
        walk(s.number, depth + 1);
        node.children = out.slice(before).map((x) => x.number);
      }
    }
  };
  walk(parent, 1);
  return out;
}

export function inProgress(): number[] {
  const p = Bun.spawnSync(["gh-project", "items"], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`gh-project items: ${p.stderr.toString().trim()}`);
  return p.stdout.toString().split("\n").map((l) => l.split("\t"))
    .filter((f) => f[1] === "In progress").map((f) => Number(f[0].replace("#", "")));
}

if (import.meta.main) {
  const a = process.argv.slice(2);
  const parent = Number(a[0]);
  const i = a.indexOf("--after");
  const after = i >= 0 ? Number(a[i + 1]) : null;
  if (!Number.isInteger(parent) || parent < 1 || (after !== null && (!Number.isInteger(after) || after < 1))) {
    console.error("usage: bun scripts/vm/next-issue.ts <parent issue> [--after <done issue>]");
    process.exit(2);
  }
  // One open per done (#873): a done issue whose next was opened already gets none, before any claim.
  const lock = `${process.env.ISSUE_WINDOW_STATE ?? `${process.env.HOME}/.cache/issue-window`}/after-${after}`;
  if (after !== null && existsSync(lock)) {
    console.log(`none: #${readFileSync(lock, "utf8").trim()} was already opened after #${after}`);
    process.exit(0);
  }
  try {
    console.log(pick(family(parent), inProgress(), after));
  } catch (e) {
    console.log(`none: GitHub didn't answer (${(e as Error).message.split("\n")[0]}); open nothing, tell the job seeker`);
  }
}
