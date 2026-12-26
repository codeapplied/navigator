// Tooling audit (#962): downloads everything the page counts, read only: the setup issues with their links, closers and
// timeline (gh-app GraphQL, including each issue's board status), the PR lists of navigator and claude-config, the git
// logs of both repos, and the Applications and Proposals (navigator.db, freelance.db, opened read-only).
import { FREELANCE_DB, NAVIGATOR_DB, openDb } from "../data-dir";
import type { Commit, Issue, Pr, Raw } from "./lib";

const GH = process.env.TOOLING_AUDIT_GH ?? "/home/joy/.local/bin/gh-app";
const REPO = "codeapplied/navigator";

function gh(args: string[]): string {
  const r = Bun.spawnSync([GH, "gh", ...args]);
  if (r.exitCode !== 0) throw new Error(`gh ${args.slice(0, 3).join(" ")} failed: ${r.stderr.toString().slice(0, 300)}`);
  return r.stdout.toString();
}
const gql = (query: string, vars: Record<string, string> = {}) => {
  const args = ["api", "graphql", "-f", `query=${query}`];
  for (const [k, v] of Object.entries(vars)) args.push("-f", `${k}=${v}`);
  return JSON.parse(gh(args));
};

// The environment issues: `setup` until #1333, the layer labels since (docs/agents/triage-labels.md).
export const TOOLING_LABELS = ["setup", "behaviour", "data", "tools", "chat", "vm", "safety"];

const ISSUES = `query($cursor:String,$label:String!){repository(owner:"codeapplied",name:"navigator"){label(name:$label){issues(first:40,after:$cursor){pageInfo{hasNextPage endCursor} nodes{
 number title state stateReason createdAt closedAt body
 labels(first:10){nodes{name}}
 milestone{title}
 parent{number state}
 subIssues(first:50){nodes{number state}}
 blockedBy(first:30){nodes{number state}}
 blocking(first:30){nodes{number state}}
 closedByPullRequestsReferences(first:10,includeClosedPrs:true){nodes{number state mergedAt}}
 projectItems(first:3){nodes{project{title} fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{name}}}}
 timelineItems(first:100,itemTypes:[CLOSED_EVENT,REOPENED_EVENT,CROSS_REFERENCED_EVENT]){nodes{__typename
  ... on ClosedEvent{createdAt closer{__typename ... on PullRequest{number} ... on Commit{oid}}}
  ... on ReopenedEvent{createdAt}
  ... on CrossReferencedEvent{createdAt source{__typename ... on PullRequest{number merged}}}}}
 comments(last:100){totalCount nodes{createdAt body}}
}}}}}`;

export function fetchIssues(): Issue[] {
  const seen = new Map<number, Issue>();
  for (const label of TOOLING_LABELS) {
    let cursor = "";
    for (;;) {
      const lab = gql(ISSUES, cursor ? { label, cursor } : { label }).data.repository.label;
      if (!lab) break; // a label not made yet: nothing to read
      for (const n of lab.issues.nodes) seen.set(n.number, n);
      if (!lab.issues.pageInfo.hasNextPage) break;
      cursor = lab.issues.pageInfo.endCursor;
    }
  }
  return [...seen.values()];
}

// Parents, sub-issues and blockers that carry no tooling label (TOOLING_LABELS): their title and state, so a family draws whole.
export function fetchOutside(issues: Issue[]): Raw["outside"] {
  const have = new Set(issues.map((i) => i.number));
  const need = new Set<number>();
  for (const i of issues) {
    if (i.parent) need.add(i.parent.number);
    for (const s of [...i.subIssues.nodes, ...i.blockedBy.nodes]) need.add(s.number);
  }
  const want = [...need].filter((n) => !have.has(n));
  const out: Raw["outside"] = {};
  for (let k = 0; k < want.length; k += 40) {
    const part = want.slice(k, k + 40);
    const q = `{repository(owner:"codeapplied",name:"navigator"){${part.map((n) => `i${n}:issue(number:${n}){number title state}`).join(" ")}}}`;
    for (const v of Object.values(gql(q).data.repository) as any[]) if (v) out[v.number] = v;
  }
  return out;
}

const prs = (repo: string): Pr[] =>
  JSON.parse(gh(["pr", "list", "--repo", repo, "--state", "all", "--limit", "2000", "--json", "number,title,body,headRefName,mergedAt,state"]));

function gitLog(repo: string, label: string): Commit[] {
  const r = Bun.spawnSync(["git", "-C", repo, "log", "--all", "--format=%H|%aI|%s"]);
  if (r.exitCode !== 0) throw new Error(`git log in ${repo} failed: ${r.stderr.toString().slice(0, 200)}`);
  return r.stdout.toString().trim().split("\n").filter(Boolean).map((l) => {
    const [h, d, ...s] = l.split("|");
    return { h, d, s: s.join("|"), repo: label };
  });
}

export function fetchRaw(root: string, claudeDir = "/home/joy/.claude"): Raw {
  const issues = fetchIssues();
  const db = openDb(NAVIGATOR_DB, { readonly: true });
  const apps = db.query("SELECT id, company, status, applied_at, created_at FROM applications WHERE kind = 'job'").all() as Raw["apps"];
  db.close();
  let proposals = 0;
  try {
    const f = openDb(FREELANCE_DB, { readonly: true });
    proposals = (f.query("SELECT COUNT(*) AS n FROM proposal").get() as { n: number }).n;
    f.close();
  } catch { /* no proposal table yet: zero */ }
  return {
    fetchedAt: new Date().toISOString(),
    issues,
    outside: fetchOutside(issues),
    navPRs: prs(REPO),
    cfgPRs: prs("codeapplied/claude-config"),
    commits: [...gitLog(root, "navigator"), ...gitLog(claudeDir, "claude-config")],
    apps,
    proposals,
  };
}

// GitHub's own count of the tooling issues, to set beside the download's (a comma in label: is OR).
export function fetchTotals(): { all: number; open: number; closed: number } {
  const n = (q: string) => +gh(["api", "-X", "GET", "search/issues", "-f", `q=repo:${REPO} is:issue label:${TOOLING_LABELS.join(",")} ${q}`, "--jq", ".total_count"]).trim();
  return { all: n(""), open: n("is:open"), closed: n("is:closed") };
}
