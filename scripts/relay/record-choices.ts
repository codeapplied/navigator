// Saves GitHub's own record of every past 🟪 choice (#864): each issue or PR whose body or a comment holds a
// choice marker, read with check.ts's THREAD_QUERY (every post with its full edit history) and its REST timeline
// (mentioned, labeled, assigned and the rest; comments are already in the record). Search may skip HTML comments
// and issue bodies, so it sweeps every issue, PR and comment instead.
//
// Run: bun scripts/relay/record-choices.ts            writes fixtures/choices/<n>.json, one per hit
//      bun scripts/relay/record-choices.ts --list     prints the hits only
//      bun scripts/relay/record-choices.ts --issue <n> <dir>   saves one issue's record to <dir>/<n>.json (a live run)

import { mkdirSync, writeFileSync } from "node:fs";
import { THREAD_QUERY } from "./check.ts";

const REPO = "codeapplied/navigator";
const [OWNER, NAME] = REPO.split("/");
const GH = (process.env.RELAY_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
const MARKER = /<!--\s*choice\s+[^>]*\bid=/;

function gh(args: string[]): string {
  const r = Bun.spawnSync([...GH, ...args], { stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`gh ${args.slice(0, 2).join(" ")}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}
// Every page of a REST list, joined.
const pages = (path: string): any[] => JSON.parse(gh(["api", "--paginate", "--slurp", path])).flat();

export function hits(issues: { number: number; body?: string | null }[], comments: { issue_url: string; body?: string | null }[]): number[] {
  const found = new Set<number>();
  for (const i of issues) if (MARKER.test(i.body ?? "")) found.add(i.number);
  for (const c of comments) if (MARKER.test(c.body ?? "")) found.add(Number(c.issue_url.split("/").pop()));
  return [...found].sort((a, b) => a - b);
}

// One timeline event as GitHub returned it, its copied user and issue objects cut to who and which.
const who = (u: any) => (u ? { login: u.login, id: u.id, type: u.type } : null);
export function slim(e: any) {
  return {
    event: e.event, created_at: e.created_at ?? e.committer?.date ?? null, actor: who(e.actor),
    ...(e.label && { label: e.label.name }), ...(e.assignee && { assignee: who(e.assignee) }),
    ...(e.rename && { rename: e.rename }), ...(e.commit_id && { commit_id: e.commit_id }), ...(e.sha && { sha: e.sha }),
    ...(e.source?.issue && { source: { number: e.source.issue.number, type: e.source.type } }),
    ...(e.state_reason !== undefined && { state_reason: e.state_reason }),
  };
}

// GitHub's record of one issue or PR, every page of comments joined (as choices.ts reads it). wait.ts reads it too.
export function record(n: number): any {
  const nodes: unknown[] = [];
  let after: string | null = null;
  for (;;) {
    const args = ["api", "graphql", "-F", `owner=${OWNER}`, "-F", `name=${NAME}`, "-F", `number=${n}`, "-f", `query=${THREAD_QUERY}`];
    if (after) args.push("-f", `after=${after}`);
    const r = JSON.parse(gh(args));
    const c = r.data.repository.issue.comments;
    nodes.push(...c.nodes);
    if (!c.pageInfo.hasNextPage) {
      r.data.repository.issue.comments = { totalCount: c.totalCount, pageInfo: { hasNextPage: false, endCursor: null }, nodes };
      return r;
    }
    after = c.pageInfo.endCursor;
  }
}

function save(n: number, dir: string) {
  mkdirSync(dir, { recursive: true });
  const timeline = pages(`repos/${REPO}/issues/${n}/timeline?per_page=100`).filter((e) => e.event !== "commented").map(slim);
  writeFileSync(`${dir}/${n}.json`, JSON.stringify({ number: n, saved: new Date().toISOString(), record: record(n), timeline }, null, 1) + "\n");
}

if (import.meta.main && Bun.argv.includes("--issue")) {
  const i = Bun.argv.indexOf("--issue");
  save(Number(Bun.argv[i + 1]), Bun.argv[i + 2]);
  console.log(`saved #${Bun.argv[i + 1]} to ${Bun.argv[i + 2]}`);
} else if (import.meta.main) {
  const issues = pages(`repos/${REPO}/issues?state=all&per_page=100`);
  const comments = pages(`repos/${REPO}/issues/comments?per_page=100`);
  const found = hits(issues, comments);
  console.log(`swept ${issues.length} issues and PRs, ${comments.length} comments: ${found.length} hold a choice marker`);
  console.log(found.map((n) => `#${n}`).join(" "));
  if (!Bun.argv.includes("--list")) {
    const dir = `${import.meta.dir}/fixtures/choices`;
    for (const n of found) save(n, dir);
    console.log(`saved ${found.length} records to ${dir}`);
  }
}
