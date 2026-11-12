// The one reader of claims (#938, part of #840): an issue is claimed while an open PR works on it, the draft
// PR `ship open <n>` makes at the start. Reverses #168's board claim (`gh-project start`, In progress) and
// keeps #213's one claim per issue: `ship open` refuses an issue claimed from another branch.
//
// A PR claims each issue it closes (`Closes #n`, GitHub's closingIssuesReferences) and the issue its head
// branch names (`issue-<n>-<slug>`): a stopped chat's draft says `Part of #n`, which GitHub links to nothing.
// A PR marked ready for review still claims its issues until it merges or closes, so the minutes between
// `ship land`'s ready and the merge leave no gap.
//
// Run: bun scripts/vm/claims.ts              every claim, one line each: #<n>, PR #<p>, draft|ready, branch, since
//      bun scripts/vm/claims.ts <n>          "claim: PR #<p> (draft) on <branch>, since <UTC>" or "claim: none"
//      bun scripts/vm/claims.ts --issues     the claimed issue numbers, one per line
// Reads only: one gh-app call (gh pr list), no board.
// Tests: bun test scripts/vm/claims.test.ts

export interface Claim { issue: number; pr: number; branch: string; draft: boolean; since: string }
export interface OpenPr { number: number; isDraft: boolean; headRefName: string; createdAt: string; closingIssuesReferences?: { number: number }[] }

export const LIMIT = 500;
const BRANCH = /^issue-([1-9]\d*)-[a-z0-9]+(-[a-z0-9]+)*$/;

export function claimsOf(prs: OpenPr[]): Claim[] {
  const out: Claim[] = [];
  for (const p of prs) {
    const issues = new Set((p.closingIssuesReferences ?? []).map((r) => r.number));
    const m = p.headRefName.match(BRANCH);
    if (m) issues.add(Number(m[1]));
    for (const issue of issues) out.push({ issue, pr: p.number, branch: p.headRefName, draft: p.isDraft, since: p.createdAt });
  }
  return out.sort((a, b) => a.issue - b.issue || a.since.localeCompare(b.since));
}

export function openPrs(): OpenPr[] {
  const p = Bun.spawnSync(["gh-app", "gh", "pr", "list", "--repo", "codeapplied/navigator", "--state", "open", "--limit", String(LIMIT),
    "--json", "number,isDraft,headRefName,createdAt,closingIssuesReferences"], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`gh-app gh pr list: ${p.stderr.toString().trim()}`);
  const rows = JSON.parse(p.stdout.toString()) as OpenPr[];
  if (rows.length >= LIMIT) console.error(`note: ${LIMIT} open PRs read; later ones are not counted as claims`);
  return rows;
}

export const claims = (): Claim[] => claimsOf(openPrs());
export const claimed = (): number[] => [...new Set(claims().map((c) => c.issue))];

export function line(c: Claim): string {
  return `PR #${c.pr} (${c.draft ? "draft" : "ready"}) on ${c.branch}, since ${c.since}`;
}

if (import.meta.main) {
  const a = process.argv[2];
  if (a !== undefined && a !== "--issues" && !/^[1-9]\d*$/.test(a)) {
    console.error("usage: bun scripts/vm/claims.ts [<issue> | --issues]");
    process.exit(2);
  }
  let all: Claim[];
  try { all = claims(); } catch (e) {
    console.error(`claims: ${(e as Error).message.split("\n")[0]}`);
    process.exit(1);
  }
  if (a === "--issues") for (const n of new Set(all.map((c) => c.issue))) console.log(n);
  else if (a) {
    const mine = all.filter((c) => c.issue === Number(a));
    console.log(mine.length ? mine.map((c) => `claim: ${line(c)}`).join("\n") : "claim: none");
  } else for (const c of all) console.log(`#${c.issue}\tPR #${c.pr}\t${c.draft ? "draft" : "ready"}\t${c.branch}\t${c.since}`);
}
