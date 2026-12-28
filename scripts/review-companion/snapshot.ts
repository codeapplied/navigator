// The review companion's snapshot (#1372): the PR description and each issue's body and comments as they stood at
// a moment, so a replayed review reads the spec the old reviewer read, not the one fixed after it. Exact and
// checkable (GitHub's edit history decides each version), so a script. Reads GitHub through gh-app; writes one file.
//
//   bun scripts/review-companion/snapshot.ts <case> <pr> <as_of ISO> <issue>...   writes snapshots/<case>.md
//   bun scripts/review-companion/snapshot.ts --all                                 every case in cases.yaml
//
// The body at as_of is the newest edit made before it; an issue never edited has its body. Comments are those
// created before as_of, as they read now (comment edits are not replayed). The PR description is its newest:
// GitHub keeps no history for it that the API returns the same way, so a fix written into it later can leak.
// Tests: bun test scripts/review-companion

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const DIR = join(import.meta.dir, "../../.claude/code-review/companion");
const GH = (process.env.COMPANION_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");

export interface Edit { editedAt: string; diff: string | null }
export interface Comment { author: { login: string } | null; createdAt: string; body: string }
export interface IssueRecord { number: number; title: string; body: string; userContentEdits: { nodes: Edit[] }; comments: { nodes: Comment[] } }

// The body as it read just before `asOf`. GitHub lists an edit's `diff` as the full text after that edit; the
// oldest entry is the body as first written.
export function bodyAt(issue: IssueRecord, asOf: string): string {
  const t = Date.parse(asOf);
  if (Number.isNaN(t)) throw new Error(`as_of is not a date: ${asOf}`);
  const edits = issue.userContentEdits.nodes.filter((e) => e.diff !== null);
  if (!edits.length) return issue.body;
  const before = edits.filter((e) => Date.parse(e.editedAt) < t).sort((a, b) => b.editedAt.localeCompare(a.editedAt));
  if (before.length) return before[0].diff!;
  throw new Error(`#${issue.number}: no version of the body before ${asOf}`);
}

// The issues a Done-when box names ("posted on #848", "its report on #865"): a box's record often sits there, and
// without them the companion reads a posted result as missing (the 2026-12-27 run: 14 of 18 false alarms, pr-885).
export function boxIssues(body: string, own: number[]): number[] {
  const boxes = body.split(/\r?\n/).filter((l) => /^\s*- \[[ xX]\]/.test(l));
  const refs = boxes.flatMap((l) => [...l.matchAll(/(?<![\w/])#(\d+)\b/g)].map((m) => Number(m[1])));
  return [...new Set(refs)].filter((n) => !own.includes(n));
}

function issueBlock(i: IssueRecord, asOf: string, heading: string): string[] {
  const t = Date.parse(asOf);
  const parts = [`## ${heading} #${i.number}: ${i.title}`, "", bodyAt(i, asOf).trim(), ""];
  for (const c of i.comments.nodes.filter((c) => Date.parse(c.createdAt) < t)) parts.push(`### Comment by ${c.author?.login ?? "ghost"}, ${c.createdAt}`, "", c.body.trim(), "");
  return parts;
}

export function render(prNumber: number, prBody: string, issues: IssueRecord[], asOf: string, named: IssueRecord[] = []): string {
  const parts = [`# Snapshot as of ${asOf}`, "", `## PR #${prNumber} description`, "", prBody.trim(), ""];
  for (const i of issues) parts.push(...issueBlock(i, asOf, "Issue"));
  for (const i of named) {
    try { parts.push(...issueBlock(i, asOf, "Named in a Done-when box: issue")); }
    catch { parts.push(`## Named in a Done-when box: issue #${i.number}: not yet filed at ${asOf}`, ""); }
  }
  return parts.join("\n");
}

function gql(query: string): any {
  const r = Bun.spawnSync([...GH, "api", "graphql", "-f", `query=${query}`], { stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`gh api failed: ${r.stderr.toString().slice(0, 300)}`);
  return JSON.parse(r.stdout.toString()).data.repository;
}

const REPO = `repository(owner:"codeapplied",name:"navigator")`;
const ISSUE_FIELDS = `number title body userContentEdits(first:100){nodes{editedAt diff}} comments(first:100){nodes{author{login} createdAt body}}`;

export function fetchIssue(n: number): IssueRecord {
  const i = gql(`query{${REPO}{issue(number:${n}){${ISSUE_FIELDS}}}}`).issue;
  if (!i) throw new Error(`#${n}: no such issue`);
  return i;
}

export function fetchPrBody(n: number): string {
  const p = gql(`query{${REPO}{pullRequest(number:${n}){body}}}`).pullRequest;
  if (!p) throw new Error(`PR #${n}: no such pull request`);
  return p.body;
}

export function write(name: string, pr: number, asOf: string, issues: number[]): string {
  const file = join(DIR, "snapshots", `${name}.md`);
  mkdirSync(dirname(file), { recursive: true });
  const own = issues.map(fetchIssue);
  // A number that is a pull request, not an issue, has no issue record: skipped, named in a line instead.
  const named = [...new Set(own.flatMap((i) => boxIssues(bodyAt(i, asOf), issues)))].flatMap((n) => { try { return [fetchIssue(n)]; } catch { return []; } });
  writeFileSync(file, render(pr, fetchPrBody(pr), own, asOf, named));
  return file;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (args[0] === "--all") {
    const { loadCases } = await import("./cases.ts");
    for (const c of loadCases()) console.log(`wrote ${write(c.name, c.pr, c.as_of, c.issues)}`);
  } else {
    const [name, pr, asOf, ...issues] = args;
    if (!name || !pr || !asOf || !issues.length) {
      console.error("usage: bun scripts/review-companion/snapshot.ts <case> <pr> <as_of ISO> <issue>...  |  --all");
      process.exit(2);
    }
    console.log(`wrote ${write(name, Number(pr), asOf, issues.map(Number))}`);
  }
}
