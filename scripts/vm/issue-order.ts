// Sets the order of a parent's sub-issues on its GitHub page: the one source of order inside a family
// (#914 D4). next-issue.ts takes the first ready one in this order. The reason for each place is a row in
// the parent's Decisions, written when the order is set.
//
// Run: bun scripts/vm/issue-order.ts <parent> <n> [<n>...]          puts the listed sub-issues first, in
//        that order; the rest keep their order after them. Prints each move, then the new order.
//      bun scripts/vm/issue-order.ts <parent> <n>... --dry-run      prints the moves, changes nothing
// Each move is one 'gh-app gh api --write' call, so the job seeker sees a box for it (#837).
// Exit 0 done, 1 refused (a number that isn't a sub-issue of the parent), 2 usage.
// Tests: bun test scripts/vm/issue-order.test.ts

export interface Move { n: number; after: number | null; before: number | null }

// The fewest moves, one after another, that put `wanted` first in `current`'s order. Each move puts
// one issue right after the one before it in `wanted` (the first goes before the current first).
export function plan(current: number[], wanted: number[]): Move[] {
  const order = [...current];
  const moves: Move[] = [];
  wanted.forEach((n, i) => {
    const at = order.indexOf(n);
    if (at === i) return;
    order.splice(at, 1);
    order.splice(i, 0, n);
    moves.push(i === 0 ? { n, after: null, before: order[1] } : { n, after: wanted[i - 1], before: null });
  });
  return moves;
}

const API = "repos/codeapplied/navigator/issues";

function gh(args: string[]): string {
  const p = Bun.spawnSync(["/home/joy/.local/bin/gh-app", "gh", ...args], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`gh-app gh ${args.join(" ")}: ${p.stderr.toString().trim()}`);
  return p.stdout.toString();
}

if (import.meta.main) {
  const a = process.argv.slice(2);
  const dry = a.includes("--dry-run");
  const [parent, ...wanted] = a.filter((x) => x !== "--dry-run").map(Number);
  if (!parent || !wanted.length || [parent, ...wanted].some((x) => !Number.isInteger(x) || x < 1) || new Set(wanted).size !== wanted.length) {
    console.error("usage: bun scripts/vm/issue-order.ts <parent> <n> [<n>...] [--dry-run]");
    process.exit(2);
  }
  const subs = (JSON.parse(gh(["api", `${API}/${parent}/sub_issues?per_page=100`])) as any[]).map((s) => ({ n: s.number as number, id: s.id as number }));
  const idOf = new Map(subs.map((s) => [s.n, s.id]));
  const missing = wanted.filter((n) => !idOf.has(n));
  if (missing.length) {
    console.error(`refused: not a sub-issue of #${parent}: ${missing.map((n) => `#${n}`).join(" ")}`);
    process.exit(1);
  }
  const moves = plan(subs.map((s) => s.n), wanted);
  for (const m of moves) {
    const where = m.after !== null ? `after #${m.after}` : `before #${m.before}`;
    console.log(`${dry ? "would move" : "move"} #${m.n} ${where}`);
    if (dry) continue;
    const pos = m.after !== null ? ["-F", `after_id=${idOf.get(m.after)}`] : ["-F", `before_id=${idOf.get(m.before!)}`];
    gh(["api", "--write", "-X", "PATCH", `${API}/${parent}/sub_issues/priority`, "-F", `sub_issue_id=${idOf.get(m.n)}`, ...pos]);
  }
  if (!moves.length) console.log("already in that order");
  if (!dry) console.log("order: " + (JSON.parse(gh(["api", `${API}/${parent}/sub_issues?per_page=100`])) as any[]).map((s) => `#${s.number}`).join(" "));
}
