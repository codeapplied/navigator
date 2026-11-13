// Sets the order of a parent's sub-issues on its GitHub page: the one source of order inside a family
// (#914 D4). next-issue.ts takes the first ready one in this order. The reason for each place is a row in
// the parent's Decisions, written when the order is set.
//
// Run: bun scripts/vm/issue-order.ts <parent> <n> [<n>...]   reads only: prints the moves that put the listed
//        sub-issues first, in that order (the rest keep their order after them), each as the command that makes it.
// Claude runs each printed command as its own Bash call, so the job seeker sees a box for each (#837): a write
// run from inside this script would show none. The command is GraphQL's reprioritizeSubIssue, not the REST
// sub_issues/priority path: gh-app refuses every sub_issue write there, to keep a link from making a loop (#827),
// and a reorder makes no link (Q-914-2 A). Run it again after the moves: it prints "already in that order".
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
  const [parent, ...wanted] = a.map(Number);
  if (!parent || !wanted.length || [parent, ...wanted].some((x) => !Number.isInteger(x) || x < 1) || new Set(wanted).size !== wanted.length) {
    console.error("usage: bun scripts/vm/issue-order.ts <parent> <n> [<n>...]");
    process.exit(2);
  }
  const subs = (JSON.parse(gh(["api", `${API}/${parent}/sub_issues?per_page=100`])) as any[]).map((s) => ({ n: s.number as number, id: s.node_id as string }));
  const idOf = new Map(subs.map((s) => [s.n, s.id]));
  const missing = wanted.filter((n) => !idOf.has(n));
  if (missing.length) {
    console.error(`refused: not a sub-issue of #${parent}: ${missing.map((n) => `#${n}`).join(" ")}`);
    process.exit(1);
  }
  const parentId = JSON.parse(gh(["api", `${API}/${parent}`])).node_id as string;
  const moves = plan(subs.map((s) => s.n), wanted);
  for (const m of moves) {
    const where = m.after !== null ? `after #${m.after}` : `before #${m.before}`;
    const pos = m.after !== null ? `afterId: "${idOf.get(m.after)}"` : `beforeId: "${idOf.get(m.before!)}"`;
    console.log(`# move #${m.n} ${where}`);
    console.log(`/home/joy/.local/bin/gh-app gh api --write graphql -f 'query=mutation { reprioritizeSubIssue(input: { issueId: "${parentId}", subIssueId: "${idOf.get(m.n)}", ${pos} }) { issue { number } } }'`);
  }
  if (!moves.length) console.log("already in that order: " + subs.map((s) => `#${s.n}`).join(" "));
}
