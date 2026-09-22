// The check seam (issue #28): a pure function, no filesystem or Tectonic
// dependency. Given a Selection, the confirmed-only Portfolio views (read
// through db, a Database already open against portfolio.db), and the
// profile row, returns a report. Every rule in this file can BLOCK a
// render; the reported-only sections (term-reuse, requirement mapping,
// snapshot caveats, third-party names, Self-assessment -- issue #29) live in
// ./report.ts and are merged into the same CheckReport here, but they never
// block, however bad they look.
//
// Access contract (portfolio.md, wayfinder issue #11): this file may only
// query builder_* views, never a base table. schema.test.ts's
// "check.ts never names a base table" test (below, ported into
// check.test.ts) is the gate that enforces it.
import { Database } from "bun:sqlite";
import type { Selection, Bullet } from "./selection";
import { buildReportedSections, type ReportedSections } from "./report";

export interface CheckReport extends ReportedSections {
  blocked: boolean;
  failures: string[];
}

interface FactRow {
  id: number;
  statement: string;
  ownership: string;
  status: string;
}

interface FactNumberRow {
  id: number;
  fact_id: number;
  label: string;
  value: number | null;
  unit: string | null;
  precision: string;
  basis: string | null;
  as_of: string | null;
}

interface ClaimLimitRow {
  id: number;
  subject: string;
  must_not_say: string;
  pattern: string | null;
}

// A verb that claims more ownership than 'collaborated' allows. Hand-keyed,
// same list validated in prototypes/resume-render/PROTOTYPE-build.ts.
const HIGH_VERBS = /\b(led|owned|independently|single-handedly|drove|spearheaded|closed|quoted|negotiated)\b/i;
const HEDGE = /\b(about|roughly|approximately|around|nearly)\b|~/i;
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const numValue = (s: string) => parseFloat(s.replace(/,/g, ""));

// ---- one-page fit: a hand-calibrated, deliberately conservative estimate ----
// No Tectonic call is allowed here, so page-fit can't be measured directly.
// These constants were calibrated empirically (sweeping bullet/entry counts
// through resume/build.ts's real Tectonic pipeline and reading back page
// counts) rather than derived from font metrics alone. Recalibrate the same
// way if resume/template.tex's fonts, margins or box style change.
//   - CHARS_PER_LINE: ~119-121 measured for wrapped lowercase text at 10pt
//     Calibri in the bullet width; 100 leaves margin for real prose's wider
//     mixed-case/punctuation.
//   - Each entry costs ~2 "lines" for its \Entry header plus ~1 more for its
//     section box overhead; folded into one ENTRY_OVERHEAD_LINES=3 per
//     experience, since the Selection shape (issue #28) has no field saying
//     which of the template's six sections an experience belongs to, and
//     assuming a worst-case (each entry its own section) is conservative.
//   - PAGE_BUDGET_LINES: measured capacity was ~57-60 "lines" of pure bullet
//     content after a person block, one section and one entry header; 55
//     stays under that with margin. This does not model the Education or
//     Skills sections (outside the Selection shape's scope, issue #28).
const CHARS_PER_LINE = 100;
const ENTRY_OVERHEAD_LINES = 3;
const PAGE_BUDGET_LINES = 55;

function estimatedPageLines(selection: Selection): number {
  let lines = 0;
  for (const ex of selection.experiences) {
    lines += ENTRY_OVERHEAD_LINES;
    for (const b of ex.bullets) lines += Math.max(1, Math.ceil(b.text.length / CHARS_PER_LINE));
  }
  return lines;
}

// ---- per-bullet checks ----

function checkFactsExistAndConfirmed(db: Database, b: Bullet, where: string, fail: (s: string) => void): FactRow[] {
  if (!b.facts.length) fail(`${where}: no Facts linked`);
  const facts: FactRow[] = [];
  for (const id of b.facts) {
    const f = db.query("SELECT id, statement, ownership, status FROM builder_fact WHERE id = ?").get(id) as FactRow | null;
    if (!f) fail(`${where}: cites Fact ${id}, which does not exist or is not confirmed`);
    else facts.push(f);
  }
  return facts;
}

// Every number in the bullet must resolve by value to a linked fact_number,
// or appear literally in a cited Fact's own statement. Known limitation
// (carried from the prototype, not closed by issue #28): value-only
// matching cannot disambiguate two same-valued numbers in one bullet.
function checkNumbers(db: Database, b: Bullet, facts: FactRow[], where: string, fail: (s: string) => void): void {
  const numbers = facts.length
    ? (db.query(
        `SELECT * FROM builder_fact_number WHERE fact_id IN (${facts.map(() => "?").join(",")})`
      ).all(...facts.map((f) => f.id)) as FactNumberRow[])
    : [];
  const fromStatements = new Set(facts.flatMap((f) => (f.statement.match(NUMBER) ?? []).map(numValue)));
  const fromNumbers = new Set(numbers.filter((n) => n.value != null).map((n) => n.value as number));
  const allowed = new Set([...fromStatements, ...fromNumbers]);

  for (const m of b.text.matchAll(NUMBER)) {
    const v = numValue(m[0]);
    const at = m.index!;
    if (allowed.has(v)) {
      const matching = numbers.filter((n) => n.value === v);
      if (matching.length) {
        const before = b.text.slice(Math.max(0, at - 20), at);
        const after = b.text.slice(at + m[0].length, at + m[0].length + 12);
        if (matching.some((n) => n.precision === "approx") && !HEDGE.test(before)) {
          fail(`${where}: number ${m[0]} is approximate in the cited Fact; the bullet needs a hedge (about/roughly/~) before it`);
        }
        if (matching.some((n) => n.precision === "at_least") && after.trim()[0] !== "+" && !/at least\s*$/i.test(before)) {
          fail(`${where}: number ${m[0]} is a floor ('at_least') in the cited Fact; add '+' or 'at least'`);
        }
        if (matching.some((n) => n.basis === "recalled") && !/recall|from memory/i.test(b.text)) {
          fail(`${where}: number ${m[0]} comes from a recalled Fact; the bullet must say so`);
        }
      }
      continue;
    }
    if (!checkDerivedFigure(v, m[0], b.text, numbers, at)) {
      fail(`${where}: number ${m[0]} is in no cited Fact and does not recompute from one`);
    }
  }
}

// A Derived figure (CONTEXT.md): a share/rate the builder works out from two
// stored fact_number inputs, never stated directly. Recognised only when the
// unresolved number is written as a percentage (e.g. "41%") -- the one form
// issue #28 requires ("rounds to nearest whole percent, never upward").
// Inputs are always the bullet's own cited Facts' numbers, so a Derived
// figure can never be compared to anything outside the Portfolio (no
// benchmark input is ever available to derive against).
function checkDerivedFigure(target: number, raw: string, text: string, numbers: FactNumberRow[], at: number): boolean {
  const after = text.slice(at + raw.length, at + raw.length + 1);
  if (after !== "%") return false;
  const values = numbers.filter((n) => n.value != null && n.value !== 0);
  for (const a of values) {
    for (const b of values) {
      if (a === b) continue;
      // 1e-9 correction absorbs float noise (e.g. 29/100*100 = 28.999999999999996 in
      // JS) without ever rounding a real fraction upward -- it can only pull a value
      // back up to the whole percent it already floating-point-approximates.
      const share = Math.floor(((a.value as number) / (b.value as number)) * 100 + 1e-9); // never rounds upward
      if (share !== target) continue;
      const needsAbout = a.precision === "approx" || a.basis === "recalled" || b.precision === "approx" || b.basis === "recalled";
      if (needsAbout && !HEDGE.test(text.slice(Math.max(0, at - 20), at))) continue;
      return true;
    }
  }
  return false;
}

function checkVerbCeiling(facts: FactRow[], b: Bullet, where: string, fail: (s: string) => void): void {
  if (facts.some((f) => f.ownership === "collaborated") && HIGH_VERBS.test(b.text)) {
    fail(`${where}: a cited Fact says 'collaborated', but the bullet uses '${b.text.match(HIGH_VERBS)![0]}', which claims more`);
  }
}

// Pattern-matched Claim limits are checked mechanically against every
// bullet, unconditionally -- this is what makes a competitor-name bar
// (issue #26 user story 36) and any other pattern-backed limit impossible to
// miss by accident, regardless of which Facts a bullet cites.
function checkPatternClaimLimits(db: Database, selection: Selection, fail: (s: string) => void): void {
  const limits = db.query("SELECT id, subject, must_not_say, pattern FROM builder_claim_limit WHERE pattern IS NOT NULL").all() as ClaimLimitRow[];
  for (const limit of limits) {
    let re: RegExp;
    try {
      re = new RegExp(limit.pattern!, "i");
    } catch {
      fail(`claim limit #${limit.id} (${limit.subject}) has an invalid pattern and could not be checked: ${limit.pattern}`);
      continue;
    }
    for (const ex of selection.experiences) {
      for (const b of ex.bullets) {
        if (re.test(b.text)) fail(`experience ${ex.id} bullet "${b.text}": violates claim limit #${limit.id} (${limit.subject}): ${limit.must_not_say}`);
      }
    }
  }
}

// A prose-only Claim limit (no pattern) can't be checked mechanically. When
// it guards a Fact a bullet cites, issue #28 requires it be "checked ...
// by explicit acknowledgement in the selection" -- read here as a
// selection.flags entry that names the limit (by id or by its subject),
// showing the agent actually considered it rather than never having seen it.
function checkProseClaimLimits(db: Database, b: Bullet, facts: FactRow[], flags: string[], where: string, fail: (s: string) => void): void {
  if (!facts.length) return;
  const rows = db.query(
    `SELECT DISTINCT cl.id, cl.subject, cl.must_not_say, cl.pattern
     FROM builder_claim_limit cl JOIN builder_claim_limit_fact cf ON cf.claim_limit_id = cl.id
     WHERE cl.pattern IS NULL AND cf.fact_id IN (${facts.map(() => "?").join(",")})`
  ).all(...facts.map((f) => f.id)) as ClaimLimitRow[];
  for (const limit of rows) {
    const subject = limit.subject.trim().toLowerCase();
    const acknowledged = flags.some(
      (f) => f.includes(`#${limit.id}`) || f.includes(`claim limit ${limit.id}`) || (subject.length > 0 && f.toLowerCase().includes(subject))
    );
    if (!acknowledged) {
      fail(`${where}: cites a Fact guarded by prose claim limit #${limit.id} (${limit.subject}), which is not pattern-matchable and has no acknowledging flag`);
    }
  }
}

interface ExperienceKindRow {
  id: number;
  kind: string;
}

// Every cited experience must exist and be confirmed (render.ts, issue #30,
// resolves org/title/dates through the same builder_experience view and
// needs this checked first); at most one may be kind='education', since the
// Template (issue #27) has only one Education slot.
function checkExperiences(db: Database, selection: Selection, fail: (s: string) => void): void {
  let educationCount = 0;
  for (const ex of selection.experiences) {
    const row = db.query("SELECT id, kind FROM builder_experience WHERE id = ?").get(ex.id) as ExperienceKindRow | null;
    if (!row) {
      fail(`experience ${ex.id}: does not exist in the Portfolio`);
      continue;
    }
    if (row.kind === "education") educationCount++;
  }
  if (educationCount > 1) fail(`selection cites ${educationCount} education experiences; the Template has only one Education slot`);
}

export function check(db: Database, selection: Selection, profile: Record<string, unknown>): CheckReport {
  const failures: string[] = [];
  const fail = (s: string) => failures.push(s);
  const flags = selection.flags ?? [];

  checkExperiences(db, selection, fail);
  for (const ex of selection.experiences) {
    ex.bullets.forEach((b, i) => {
      const where = `experience ${ex.id} bullet ${i + 1}`;
      const facts = checkFactsExistAndConfirmed(db, b, where, fail);
      checkNumbers(db, b, facts, where, fail);
      checkVerbCeiling(facts, b, where, fail);
      checkProseClaimLimits(db, b, facts, flags, where, fail);
    });
  }
  checkPatternClaimLimits(db, selection, fail);

  const lines = estimatedPageLines(selection);
  if (lines > PAGE_BUDGET_LINES) {
    fail(
      `estimated content (${lines} lines) is over one page (budget ${PAGE_BUDGET_LINES} lines); prune in order: bullets mapped to no requirement, then whole low-relevance sections/entries, then bullets mapped only to context terms -- never merge or shorten a bullet to lose a qualifier or truncate a number`
    );
  }

  return { blocked: failures.length > 0, failures, ...buildReportedSections(db, selection, profile) };
}
