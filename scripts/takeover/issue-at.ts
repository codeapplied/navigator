// An issue as it stood at a moment, rebuilt from GitHub's edit history (#855): the body and every comment cut to
// time t, each back to its newest version by t. The labellers judge a question against this, not today's text,
// so an answer written in later is not scored as one the chat should have read.
//
// GitHub lists an edited post's original as its oldest edit, so the newest edit at or before t is the text then;
// a post never edited is its body as it is now.
//
//   bun scripts/takeover/issue-at.ts <n> <ISO time>     prints the issue as it stood, in markdown
//
// Records are cached in scratch/records/<n>.json (git-ignored); --fresh fetches again.
// Tests: bun test scripts/takeover/issue-at.test.ts

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const EDITS = "userContentEdits(first: 100) { totalCount nodes { editedAt diff } }";
const QUERY = `query($number: Int!) { repository(owner: "codeapplied", name: "navigator") { issue(number: $number) {
  number title createdAt body author { login } ${EDITS}
  comments(first: 100) { totalCount nodes { createdAt body author { login } ${EDITS} } } } } }`;

export interface Post { createdAt: string; body: string; author?: { login: string } | null; userContentEdits: { totalCount: number; nodes: { editedAt: string; diff: string | null }[] } }
export interface IssueRecord extends Post { number: number; title: string; comments: { totalCount: number; nodes: Post[] } }

const CACHE = join(import.meta.dir, "..", "..", "scratch", "records");

export function fetchIssue(n: number, fresh = false): IssueRecord {
  const file = join(CACHE, `${n}.json`);
  if (!fresh && existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  const raw = execFileSync("gh-app", ["gh", "api", "graphql", "-F", `number=${n}`, "-f", `query=${QUERY}`], { encoding: "utf8", maxBuffer: 64 << 20 });
  const issue: IssueRecord = JSON.parse(raw).data.repository.issue;
  if (issue.comments.totalCount > issue.comments.nodes.length) throw new Error(`#${n}: ${issue.comments.totalCount} comments, read ${issue.comments.nodes.length}`);
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file, JSON.stringify(issue));
  return issue;
}

// A post's text at t, or null when it did not exist yet.
export function textAt(p: Post, t: number): string | null {
  if (Date.parse(p.createdAt) > t) return null;
  const edits = p.userContentEdits.nodes.filter((e) => typeof e.diff === "string" && Date.parse(e.editedAt) <= t);
  if (!edits.length) return p.userContentEdits.nodes.length ? null : p.body;
  return edits.reduce((a, b) => (Date.parse(b.editedAt) > Date.parse(a.editedAt) ? b : a)).diff;
}

export function issueAt(r: IssueRecord, t: number): string | null {
  const body = textAt(r, t);
  if (body === null) return null;
  const out = [`# #${r.number} ${r.title}`, `filed ${r.createdAt} by ${r.author?.login ?? "?"}`, "", body];
  for (const c of r.comments.nodes) {
    const text = textAt(c, t);
    if (text !== null) out.push("", `--- comment by ${c.author?.login ?? "?"}, ${c.createdAt}`, "", text);
  }
  return out.join("\n");
}

if (import.meta.main) {
  const [n, at] = process.argv.slice(2);
  const text = issueAt(fetchIssue(Number(n), process.argv.includes("--fresh")), Date.parse(at));
  console.log(text ?? `#${n} did not exist at ${at}`);
}
