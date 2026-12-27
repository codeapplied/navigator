// The review companion's scorer (#1372): reads the companion's report lines and matches them to a case's expected
// findings by key, with no judge model: done-when by issue and box, reversal by the reversed issue, resume by words
// of the Bullet. Exact and checkable, so a script.
// Tests: bun test scripts/review-companion

import type { Case, Expected } from "./cases.ts";

export type Found =
  | { kind: "done-when"; issue: number; box: number; text: string }
  | { kind: "reversal"; issue: number; text: string }
  | { kind: "resume"; line: string; text: string };

export interface Report { found: Found[]; summary: string | null; unparsed: string[] }

const FINDING = /^\s*[`*-]*\s*finding\s+kind=(done-when|reversal|resume)\b(.*?)(?:\s+::\s+(.*))?$/;
const SUMMARY = /^\s*[`*]*\s*companion:\s*(\d+)\s+findings?\b/;

function field(rest: string, name: string): string | undefined {
  const q = rest.match(new RegExp(`\\b${name}="([^"]*)"`));
  if (q) return q[1];
  return rest.match(new RegExp(`\\b${name}=#?(\\S+)`))?.[1];
}

// Every finding line in the companion's text. A line that starts like a finding but can't be read is kept in
// `unparsed`, so the run reports it instead of scoring it as silence.
export function parse(text: string): Report {
  const found: Found[] = [];
  const unparsed: string[] = [];
  let summary: string | null = null;
  for (const raw of text.split(/\r?\n/)) {
    if (SUMMARY.test(raw)) { summary = raw.trim(); continue; }
    if (!/finding\s+kind=/.test(raw)) continue;
    const m = raw.match(FINDING);
    if (!m) { unparsed.push(raw.trim()); continue; }
    const [, kind, rest, tail] = m;
    const text = (tail ?? "").trim();
    if (kind === "resume") {
      const line = field(rest, "line");
      if (line) { found.push({ kind, line, text }); continue; }
    } else {
      const issue = Number(field(rest, "issue"));
      if (kind === "reversal" && Number.isInteger(issue) && issue > 0) { found.push({ kind, issue, text }); continue; }
      const box = Number(field(rest, "box"));
      if (kind === "done-when" && Number.isInteger(issue) && issue > 0 && Number.isInteger(box) && box > 0) { found.push({ kind, issue, box, text }); continue; }
    }
    unparsed.push(raw.trim());
  }
  return { found, summary, unparsed };
}

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);

export function matches(e: Expected, f: Found): boolean {
  if (e.kind !== f.kind) return false;
  if (e.kind === "done-when" && f.kind === "done-when") return e.issue === f.issue && e.box === f.box;
  if (e.kind === "reversal" && f.kind === "reversal") return e.issue === f.issue;
  if (e.kind === "resume" && f.kind === "resume") {
    const have = new Set(words(`${f.line} ${f.text}`));
    return words(e.line).every((w) => have.has(w));
  }
  return false;
}

export interface Scored { caught: Expected[]; missed: Expected[]; extras: Found[] }

// One review of one case: each expected finding is caught by at most one found line; every found line left over
// is an extra (on a healthy case, a false alarm).
export function score(c: Case, r: Report): Scored {
  const left = [...r.found];
  const caught: Expected[] = [];
  const missed: Expected[] = [];
  for (const e of c.expected) {
    const i = left.findIndex((f) => matches(e, f));
    if (i >= 0) { caught.push(e); left.splice(i, 1); } else missed.push(e);
  }
  return { caught, missed, extras: left };
}

export interface Review { case: string; rep: number; ok: boolean; error?: string; scored?: Scored; costUsd?: number; unparsed?: string[] }

const key = (e: Expected | Found) => e.kind === "resume" ? `resume "${e.line}"` : e.kind === "reversal" ? `reversal #${e.issue}` : `done-when #${e.issue} box ${e.box}`;

// The run's report: what the job seeker reads, every number counted here, none worked out by hand.
export function report(cases: Case[], reviews: Review[]): string {
  const out: string[] = [];
  const done = reviews.filter((r) => r.ok && r.scored);
  const failed = reviews.filter((r) => !r.ok);
  const bug = cases.filter((c) => c.expected.length);
  const healthy = cases.filter((c) => !c.expected.length);
  const expectedTotal = done.reduce((n, r) => n + (cases.find((c) => c.name === r.case)!.expected.length), 0);
  const caughtTotal = done.reduce((n, r) => n + r.scored!.caught.length, 0);
  const healthyReviews = done.filter((r) => !cases.find((c) => c.name === r.case)!.expected.length);
  const falseAlarms = healthyReviews.reduce((n, r) => n + r.scored!.extras.length, 0);
  const bugExtras = done.filter((r) => cases.find((c) => c.name === r.case)!.expected.length).reduce((n, r) => n + r.scored!.extras.length, 0);
  const cost = reviews.reduce((n, r) => n + (r.costUsd ?? 0), 0);

  out.push(`Cases: ${bug.length} with findings, ${healthy.length} healthy · reviews: ${done.length} done, ${failed.length} failed`);
  out.push(`Caught: ${caughtTotal} of ${expectedTotal} expected findings`);
  out.push(`False alarms: ${falseAlarms} on ${healthyReviews.length} healthy reviews`);
  out.push(`Extras on cases with findings: ${bugExtras}`);
  out.push(`Cost: $${cost.toFixed(2)}`);
  out.push("", "| Case | Expected | Caught | Missed | Extras |", "|---|---|---|---|---|");
  for (const c of cases) {
    const rs = done.filter((r) => r.case === c.name);
    const caught = rs.reduce((n, r) => n + r.scored!.caught.length, 0);
    const missed = [...new Set(rs.flatMap((r) => r.scored!.missed.map(key)))];
    const extras = [...new Set(rs.flatMap((r) => r.scored!.extras.map(key)))];
    out.push(`| ${c.name} | ${c.expected.length ? c.expected.map(key).join(", ") : "none (healthy)"} | ${caught} of ${c.expected.length * rs.length} | ${missed.join(", ") || "-"} | ${extras.join(", ") || "-"} |`);
  }
  for (const r of failed) out.push(`failed: ${r.case} rep ${r.rep}: ${r.error}`);
  for (const r of done) for (const u of r.unparsed ?? []) out.push(`unread line: ${r.case} rep ${r.rep}: ${u.slice(0, 200)}`);
  return out.join("\n");
}
