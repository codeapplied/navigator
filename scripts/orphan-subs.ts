// Orphan sub-issue scan (#918): open issues whose parent is closed. next-issue.ts only picks from an open
// parent's tree, so such an issue never gets offered again. Lists them; exits 1 when there are any, 0 and
// "none" when not. Backstop for links made after a close: `ship land` and `gh-app gh issue close` refuse
// the close itself.
//
// Run: bun scripts/orphan-subs.ts
// GitHub goes through gh-app (ORPHAN_SUBS_GH overrides it).

export interface OpenIssue {
  number: number;
  title: string;
  parent: { number: number; state: string } | null;
}

export interface Orphan { number: number; title: string; parent: number }

export function orphans(issues: OpenIssue[]): Orphan[] {
  return issues
    .filter((i) => i.parent && i.parent.state === "CLOSED")
    .map((i) => ({ number: i.number, title: i.title, parent: i.parent!.number }))
    .sort((a, b) => a.number - b.number);
}

export function line(o: Orphan): string {
  return `Orphan sub-issue: #${o.number} ${o.title}: parent #${o.parent} is closed → re-link it under an open parent, or move it out as a follow-up (\`Follow-up of #${o.parent}\`)`;
}

const QUERY = `query($cursor:String){repository(owner:"codeapplied",name:"navigator"){issues(states:OPEN,first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{number title parent{number state}}}}}`;

function fetchOpen(gh: string[]): OpenIssue[] {
  const all: OpenIssue[] = [];
  let cursor = "";
  for (;;) {
    const args = [...gh, "api", "graphql", "-f", `query=${QUERY}`];
    if (cursor) args.push("-f", `cursor=${cursor}`);
    const r = Bun.spawnSync(args, { stdout: "pipe", stderr: "pipe" });
    if (r.exitCode !== 0) {
      console.error(`orphan-subs: gh failed: ${r.stderr.toString().trim()}`);
      process.exit(2);
    }
    const page = JSON.parse(r.stdout.toString()).data.repository.issues;
    all.push(...page.nodes);
    if (!page.pageInfo.hasNextPage) return all;
    cursor = page.pageInfo.endCursor;
  }
}

if (import.meta.main) {
  const gh = (process.env.ORPHAN_SUBS_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
  const found = orphans(fetchOpen(gh));
  if (!found.length) {
    console.log("none");
  } else {
    for (const o of found) console.log(line(o));
    process.exit(1);
  }
}
