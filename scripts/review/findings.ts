// The PR reviewers' finds and their fate (#1382 D6), in navigator.db's review_findings, so each finder's precision
// can be read on real PRs instead of a test set (D2). The Review step (docs/agents/github.md, Review) runs it twice:
// once the checker has reported, and again when Claude acts on the posted findings, with the same lines it gives
// review-comment.ts stamp.
//
//   bun scripts/review/findings.ts record <pr> [--repo claude-config] [--model <m>] <finds.md> <check.md>
//       finds.md: both finders' reports, one after the other; check.md: the checker's report
//   bun scripts/review/findings.ts fate <pr> [--repo claude-config] "<n> fixed <commit>" "<n> kept <why>" "<n> chose <option>" ...
//   bun scripts/review/findings.ts stats [--since YYYY-MM-DD]
//
// The shapes it reads (the agent files' Report sections):
//   find <code|spec>-<k> <sure|unsure> <place> :: <claim> :: <how it fails>       a finder's line
//   verdict <code|spec>-<k> <kept|dropped> :: <reason>                            the checker's line, one per find
//   - Finds: code-1, spec-2                                                       in each ### finding of the report
// It stops loudly, writing nothing, when a find has no verdict or two, a kept find sits in no ### finding, or a
// ### finding names a find that is not kept. Tests: bun test scripts/review

import type { Database } from "bun:sqlite";
import { parseReport } from "../review-comment.ts";

export interface Find { id: string; finder: "code" | "spec"; sure: "sure" | "unsure"; place: string; claim: string }
export interface Verdict { id: string; verdict: "kept" | "dropped"; reason: string }
export interface Row extends Find { verdict: Verdict["verdict"]; reason: string; reportNo: number | null }

const FIND = /^find\s+((code|spec)-\d+)\s+(sure|unsure)\s+(\S+)\s+::\s+(.+?)\s*$/;
const VERDICT = /^verdict\s+((?:code|spec)-\d+)\s+(kept|dropped)\s+::\s+(.+?)\s*$/;

export function parseFinds(text: string): Find[] {
  const out: Find[] = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t.startsWith("find ")) continue;
    const m = FIND.exec(t);
    if (!m) throw new Error(`a find line must read 'find <code|spec>-<k> <sure|unsure> <place> :: <claim> :: <how it fails>': ${t.slice(0, 120)}`);
    if (out.some((f) => f.id === m[1])) throw new Error(`find ${m[1]} is reported twice`);
    out.push({ id: m[1], finder: m[2] as Find["finder"], sure: m[3] as Find["sure"], place: m[4], claim: m[5] });
  }
  return out;
}

export function parseVerdicts(text: string): Verdict[] {
  const out: Verdict[] = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t.startsWith("verdict ")) continue;
    const m = VERDICT.exec(t);
    if (!m) throw new Error(`a verdict line must read 'verdict <code|spec>-<k> <kept|dropped> :: <reason>': ${t.slice(0, 120)}`);
    out.push({ id: m[1], verdict: m[2] as Verdict["verdict"], reason: m[3] });
  }
  return out;
}

// Each ### finding's number and the finds it carries ("- Finds: code-1, spec-2").
export function reportFinds(check: string): Map<number, string[]> {
  const out = new Map<number, string[]>();
  for (const f of parseReport(check)) {
    const part = check.split(/^###\s+/m).find((p) => p.startsWith(`${f.n}.`)) ?? "";
    const m = part.match(/^- Finds:[ \t]*(.+)$/m);
    if (!m) throw new Error(`finding ${f.n} has no '- Finds:' line naming the finds it carries`);
    out.set(f.n, m[1].split(/[,\s]+/).filter(Boolean));
  }
  return out;
}

export function joinRows(finds: Find[], verdicts: Verdict[], report: Map<number, string[]>): Row[] {
  const problems: string[] = [];
  const byId = new Map<string, Verdict[]>();
  for (const v of verdicts) byId.set(v.id, [...(byId.get(v.id) ?? []), v]);
  for (const v of verdicts) if (!finds.some((f) => f.id === v.id)) problems.push(`verdict for ${v.id}, which no finder reported`);
  const numberOf = new Map<string, number>();
  for (const [n, ids] of report) for (const id of ids) {
    if (numberOf.has(id)) problems.push(`${id} sits in findings ${numberOf.get(id)} and ${n}`);
    numberOf.set(id, n);
  }
  const rows = finds.map((f) => {
    const vs = byId.get(f.id) ?? [];
    if (vs.length !== 1) problems.push(`${f.id} has ${vs.length} verdicts, not 1`);
    const v = vs[0] ?? { verdict: "dropped" as const, reason: "" };
    const n = numberOf.get(f.id) ?? null;
    if (v.verdict === "kept" && n === null) problems.push(`${f.id} is kept but sits in no ### finding`);
    if (v.verdict === "dropped" && n !== null) problems.push(`${f.id} is dropped but finding ${n} carries it`);
    return { ...f, verdict: v.verdict, reason: v.reason, reportNo: v.verdict === "kept" ? n : null };
  });
  for (const id of numberOf.keys()) if (!finds.some((f) => f.id === id)) problems.push(`a finding carries ${id}, which no finder reported`);
  if (problems.length) throw new Error(`the review's reports don't join, nothing written:\n- ${problems.join("\n- ")}`);
  return rows;
}

export function record(db: Database, repo: string, pr: number, rows: Row[], model: string | null, now = new Date()): number {
  const round = ((db.query("SELECT MAX(round) AS r FROM review_findings WHERE repo = ? AND pr = ?").get(repo, pr) as { r: number | null }).r ?? 0) + 1;
  const insert = db.query(`INSERT INTO review_findings (repo, pr, round, finder, find_id, sure, place, claim, model, verdict, verdict_reason, report_no, found_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  db.transaction(() => {
    for (const r of rows) insert.run(repo, pr, round, r.finder, r.id, r.sure, r.place, r.claim, model, r.verdict, r.reason, r.reportNo, now.toISOString());
  })();
  return round;
}

// A decision line, as review-comment.ts stamp takes it: "<n> fixed <commit>", "<n> kept <why>", "<n> chose <option>".
export function parseFate(line: string): { n: number; fate: "fixed" | "not real" | "choice"; note: string } {
  const m = line.trim().match(/^(\d+)\s+(fixed|kept|chose)(?:\s+in\b)?:?\s*(.*)$/);
  if (!m) throw new Error(`a decision reads '<n> fixed <commit>', '<n> kept <why>' or '<n> chose <option>': ${line}`);
  return { n: Number(m[1]), fate: m[2] === "fixed" ? "fixed" : m[2] === "kept" ? "not real" : "choice", note: m[3] };
}

// Sets the fate of the newest round's finds behind each numbered finding. A number no kept find carries stops loudly.
export function setFates(db: Database, repo: string, pr: number, lines: string[], now = new Date()): number {
  const round = (db.query("SELECT MAX(round) AS r FROM review_findings WHERE repo = ? AND pr = ?").get(repo, pr) as { r: number | null }).r;
  if (!round) throw new Error(`no review of ${repo} PR #${pr} is recorded: run record first`);
  const fates = lines.map(parseFate);
  const update = db.query("UPDATE review_findings SET fate = ?, fate_note = ?, fate_at = ? WHERE repo = ? AND pr = ? AND round = ? AND report_no = ?");
  let changed = 0;
  db.transaction(() => {
    for (const f of fates) {
      const n = update.run(f.fate, f.note || null, now.toISOString(), repo, pr, round, f.n).changes;
      if (!n) throw new Error(`finding ${f.n} carries no recorded find in round ${round} of ${repo} PR #${pr}`);
      changed += n;
    }
  })();
  return changed;
}

export interface FinderStats { finder: string; finds: number; unsure: number; dropped: number; fixed: number; notReal: number; choice: number; open: number }

export function stats(db: Database, since?: string): FinderStats[] {
  const where = since ? "WHERE found_at >= ?" : "";
  const rows = db.query(`SELECT finder, COUNT(*) AS finds, SUM(sure = 'unsure') AS unsure, SUM(verdict = 'dropped') AS dropped,
      COUNT(CASE WHEN fate = 'fixed' THEN 1 END) AS fixed, COUNT(CASE WHEN fate = 'not real' THEN 1 END) AS notReal, COUNT(CASE WHEN fate = 'choice' THEN 1 END) AS choice,
      SUM(verdict = 'kept' AND fate IS NULL) AS open
    FROM review_findings ${where} GROUP BY finder ORDER BY finder`).all(...(since ? [since] : [])) as FinderStats[];
  return rows;
}

// One line per finder: how many finds, how many were real (fixed), and where the rest went.
export function statsLines(s: FinderStats[]): string[] {
  if (!s.length) return ["Finders: no finds recorded yet (review_findings is empty for the window)."];
  return s.map((f) => {
    const decided = f.fixed + f.notReal + f.dropped;
    const pct = decided ? `${Math.round((100 * f.fixed) / decided)}%` : "none decided";
    return `${f.finder} finder: ${f.finds} finds (${f.unsure} unsure), ${f.fixed} real (fixed) · ${f.notReal} not real · ${f.dropped} dropped by the checker · ${f.choice} choice · ${f.open} waiting · real share ${pct}`;
  });
}

function flag(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  const v = args[i + 1];
  if (!v || v.startsWith("--")) throw new Error(`${name} needs a value`);
  args.splice(i, 2);
  return v;
}

if (import.meta.main) {
  const { NAVIGATOR_DB, openDb } = await import("../data-dir.ts");
  const { backupDb } = await import("../backups.ts");
  const [cmd, ...args] = process.argv.slice(2);
  try {
    const repo = flag(args, "--repo") ?? "navigator";
    if (repo !== "navigator" && repo !== "claude-config") throw new Error(`--repo is navigator or claude-config, not ${repo}`);
    if (cmd === "stats") {
      const since = flag(args, "--since");
      if (since && !/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error("--since takes YYYY-MM-DD");
      const db = openDb(NAVIGATOR_DB, { readonly: true });
      try { console.log(statsLines(stats(db, since)).join("\n")); } finally { db.close(); }
    } else if (cmd === "record" || cmd === "fate") {
      const model = flag(args, "--model") ?? null;
      const pr = Number(args.shift());
      if (!Number.isInteger(pr) || pr < 1) throw new Error("a PR number is needed");
      let write: (db: Database) => string;
      if (cmd === "record") {
        if (args.length !== 2) throw new Error("record takes <finds.md> <check.md>");
        const check = await Bun.file(args[1]).text();
        const rows = joinRows(parseFinds(await Bun.file(args[0]).text()), parseVerdicts(check), reportFinds(check));
        write = (db) => `recorded ${rows.length} finds (${rows.filter((r) => r.verdict === "kept").length} kept) as round ${record(db, repo, pr, rows, model)} of ${repo} PR #${pr}`;
      } else {
        if (!args.length) throw new Error("fate takes one or more decision lines");
        write = (db) => `set the fate of ${setFates(db, repo, pr, args)} finds on ${repo} PR #${pr}`;
      }
      backupDb(NAVIGATOR_DB, "navigator");
      const db = openDb(NAVIGATOR_DB);
      try { console.log(write(db)); } finally { db.close(); }
    } else throw new Error("usage: findings.ts record|fate|stats (see the header)");
  } catch (e) { console.error(`findings: ${(e as Error).message}`); process.exit(1); }
}
