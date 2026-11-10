// Blocker-loop scan (#827): finds loops among open issues, through blocked-by links and parent → sub-issue
// links ("A can't finish before B"). gh-app refuses a new link that closes a loop; this finds any already there.
//
// Run: bun scripts/issue-loops.ts   (prints each loop, or "no loops"; exit 1 when one is found)
// GitHub goes through gh-app (ISSUE_LOOPS_GH overrides it).

export interface Edge { from: number; to: number; kind: "blocked-by" | "sub-issue" }

// Each loop once, as the edges in order: from → to, then to's next edge, back to the first issue.
export function findLoops(edges: Edge[]): Edge[][] {
  const out = new Map<number, Edge[]>();
  for (const e of edges) out.set(e.from, [...(out.get(e.from) ?? []), e]);
  const loops: Edge[][] = [];
  const done = new Set<number>();
  const walk = (node: number, path: Edge[], onPath: Map<number, number>) => {
    for (const e of out.get(node) ?? []) {
      const at = onPath.get(e.to);
      if (at !== undefined) { loops.push([...path.slice(at), e]); continue; }
      if (done.has(e.to)) continue;
      onPath.set(e.to, path.length + 1);
      walk(e.to, [...path, e], onPath);
      onPath.delete(e.to);
    }
    done.add(node);
  };
  for (const start of [...out.keys()].sort((a, b) => a - b)) {
    if (!done.has(start)) walk(start, [], new Map([[start, 0]]));
  }
  return loops;
}

export const describe = (loop: Edge[]) =>
  loop.map((e) => `#${e.from} ${e.kind === "blocked-by" ? "is blocked by" : "has sub-issue"} #${e.to}`).join(", ");

if (import.meta.main) {
  const gh = (process.env.ISSUE_LOOPS_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
  const call = (args: string[]) => {
    const r = Bun.spawnSync([...gh, ...args]);
    if (r.exitCode !== 0) { console.error(`gh ${args.join(" ")} failed: ${r.stderr.toString().trim()}`); process.exit(2); }
    return r.stdout.toString().trim();
  };
  const open = call(["issue", "list", "--state", "open", "--limit", "1000", "--json", "number", "--jq", ".[].number"])
    .split("\n").filter(Boolean).map(Number);
  const isOpen = new Set(open);
  const edges: Edge[] = [];
  for (const n of open) {
    for (const [path, kind] of [["dependencies/blocked_by", "blocked-by"], ["sub_issues", "sub-issue"]] as const) {
      const lines = call(["api", `repos/codeapplied/navigator/issues/${n}/${path}?per_page=100`, "--jq", ".[] | select(.state == \"open\") | .number"]);
      for (const to of lines.split("\n").filter(Boolean).map(Number)) if (isOpen.has(to)) edges.push({ from: n, to, kind });
    }
  }
  const loops = findLoops(edges);
  if (!loops.length) console.log(`no loops among ${open.length} open issues (${edges.length} links)`);
  for (const l of loops) console.log(`loop: ${describe(l)}`);
  process.exit(loops.length ? 1 : 0);
}
