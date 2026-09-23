// The second half of the render seam (issue #31): turns a RenderResult that
// already passed check() (render.ts, issue #30) into a permanent, logged,
// correctly-gated artifact. render.ts compiles to caller-owned scratch
// space; this file copies that PDF to its permanent name under
// data/resumes/, writes one build_log row to navigator.db, and computes the
// hold-back signal a calling agent uses before attaching the PDF to an
// Application or treating it as final.
//
// Access contract (portfolio.md, wayfinder issue #11): like check.ts and
// render.ts, this file may only query builder_* views on portfolioDb, never
// a base table.
import type { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import type { RenderResult } from "./render";
import type { Selection } from "./selection";

// IF NOT EXISTS: navigator.db's other tables (applications, profile) are
// added by hand, not migrated by a script (CLAUDE.md's folder structure
// notes navigator.db's schema "grows on demand"). This statement is the
// schema's source of truth; commitBuild() applies it lazily on first use
// rather than requiring a separate migration step. FK enforcement is turned
// on for the same session, same convention as portfolio.db's SCHEMA_SQL, so
// a dangling application_id (e.g. a since-deleted Application) is rejected
// rather than silently written.
export const BUILD_LOG_SCHEMA_SQL = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS build_log (
  id               INTEGER PRIMARY KEY,
  created_at       TEXT NOT NULL,
  name             TEXT NOT NULL,
  target           TEXT NOT NULL,
  application_id   INTEGER REFERENCES applications(id),
  selection        TEXT NOT NULL,
  facts_snapshot   TEXT NOT NULL,
  report           TEXT NOT NULL,
  pdf_path         TEXT NOT NULL,
  pdf_sha256       TEXT NOT NULL,
  pages            INTEGER NOT NULL,
  template_commit  TEXT,
  template_dirty   INTEGER NOT NULL,
  tectonic_version TEXT NOT NULL,
  tectonic_bundle  TEXT NOT NULL
);
`;

export interface CommitOptions {
  applicationId?: number | null;
  // Whether the calling agent judges this build's target high-stakes.
  // There's no stored or mechanical definition of "high-stakes" (CONTEXT.md
  // has none) -- it's the caller's own judgement call, taken as-is here.
  highStakes?: boolean;
  now?: Date; // overridable for tests
}

export interface CommitResult {
  buildLogId: number;
  pdfPath: string;
  // Per issue #26: a high-stakes target or a Gap/flag makes the calling
  // agent hold the PDF back from being attached to an Application or
  // treated as final until the user replies -- this never blocks the render
  // itself (commitBuild() has already run by the time this is read). "Gap"
  // is read off the report's own requirementMapping (CONTEXT.md's Gap:
  // "a requirement of a Job that no Fact supports"), not the selection's raw
  // gaps field, so a gap surfaced only via an assessment entry's requirement
  // still counts. "flag" is the selection's own flags -- the agent's
  // explicit, low-noise notes -- not report.ts's third-party-name/term-reuse
  // signals, which are deliberately over-inclusive soft caveats (report.ts:
  // "safe to over-flag ... never blocks") and would hold back nearly every
  // build if wired in here.
  holdBack: boolean;
  holdBackReasons: string[];
}

function utcTimestamp(d: Date): string {
  // "20260921T143005Z" -- UTC, colon- and dash-free, seconds precision.
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
}

const SLUG_MAX_LEN = 40;

// A short slug from the target, e.g. "Senior Product Manager, Growth" ->
// "senior-product-manager-growth". Truncated at a word boundary so a long
// target can't produce a filename that overflows Windows' path limits.
function slugify(s: string): string {
  let out = s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (out.length > SLUG_MAX_LEN) out = out.slice(0, SLUG_MAX_LEN).replace(/-[^-]*$/, "");
  return out || "role";
}

// profile.phone is "+<country code> <digits>" (e.g. "+91 6369555936",
// matching the existing joypalnavaneeth_6369555936.pdf naming). Strips the
// leading "+<digits> " and any remaining non-digit characters. Throws rather
// than silently producing an empty filename segment when profile.phone
// doesn't carry the expected separating space.
function phoneDigits(caller: Caller, phone: string): string {
  const digits = phone.replace(/^\+\d+\s*/, "").replace(/\D/g, "");
  if (!digits) throw new Error(`build-log.${caller}: could not read digits out of profile.phone: ${JSON.stringify(phone)}`);
  return digits;
}

// The last commit that touched resume/ and whether resume/ currently has
// uncommitted changes -- the whole folder, not just template.tex, per issue
// #31's own column description ("1 if resume/ had uncommitted edits"),
// since resume/ holds the builder code as well as the Template. Throws
// rather than silently recording "clean, no history" when git itself fails
// (not a repo, git unavailable) -- that's a materially different, unlogged
// state, not evidence of a clean template.
function gitTemplateState(caller: Caller, repoRoot: string): { commit: string | null; dirty: boolean } {
  const log = Bun.spawnSync(["git", "log", "-1", "--format=%H", "--", "resume"], { cwd: repoRoot });
  if (log.exitCode !== 0) {
    throw new Error(`build-log.${caller}: git log failed (exit ${log.exitCode}): ${log.stderr.toString().trim()}`);
  }
  const status = Bun.spawnSync(["git", "status", "--porcelain", "--", "resume"], { cwd: repoRoot });
  if (status.exitCode !== 0) {
    throw new Error(`build-log.${caller}: git status failed (exit ${status.exitCode}): ${status.stderr.toString().trim()}`);
  }
  const commit = log.stdout.toString().trim();
  return { commit: commit || null, dirty: status.stdout.toString().trim().length > 0 };
}

interface FactSnapshotRow {
  id: number;
  statement: string;
  numbers: { label: string; value: number | null; unit: string | null; precision: string; basis: string | null; as_of: string | null }[];
}

// Each cited Fact's statement and numbers as they were at commit time -- not
// the whole builder_fact row, per issue #31's own wording ("each cited
// Fact's statement and numbers"). Batches both lookups (one query per table,
// not one per cited Fact id) and throws if a cited Fact no longer resolves
// in the Portfolio -- render()'s check() already verified every cited Fact
// exists at check time, but commitBuild() may run later, against the same
// live portfolioDb handle, after a separate capture session has edited or
// dropped it; a permanent, audit-purpose snapshot should fail loud in that
// window rather than silently record a null statement.
function factsSnapshot(caller: Caller, portfolioDb: Database, selection: Selection): FactSnapshotRow[] {
  const ids = [...new Set(selection.experiences.flatMap((ex) => ex.bullets.flatMap((b) => b.facts)))].sort((a, b) => a - b);
  if (!ids.length) return [];

  const placeholders = ids.map(() => "?").join(",");
  const facts = portfolioDb.query(`SELECT id, statement FROM builder_fact WHERE id IN (${placeholders})`).all(...ids) as {
    id: number;
    statement: string;
  }[];
  const missing = ids.filter((id) => !facts.some((f) => f.id === id));
  if (missing.length) {
    throw new Error(`build-log.${caller}: cited Fact(s) ${missing.join(", ")} no longer resolve in the Portfolio -- refusing to log a snapshot`);
  }

  const numbers = portfolioDb
    .query(`SELECT fact_id, label, value, unit, precision, basis, as_of FROM builder_fact_number WHERE fact_id IN (${placeholders})`)
    .all(...ids) as { fact_id: number; label: string; value: number | null; unit: string | null; precision: string; basis: string | null; as_of: string | null }[];
  const numbersByFact = new Map<number, FactSnapshotRow["numbers"]>();
  for (const { fact_id, ...n } of numbers) {
    if (!numbersByFact.has(fact_id)) numbersByFact.set(fact_id, []);
    numbersByFact.get(fact_id)!.push(n);
  }

  return facts.sort((a, b) => a.id - b.id).map((f) => ({ id: f.id, statement: f.statement, numbers: numbersByFact.get(f.id) ?? [] }));
}

type Caller = "commitBuild" | "commitBaseBuild";

// Shared by commitBuild() and commitBaseBuild() (issue #53), which differ
// only in whether a non-one-page PDF is refused. requireOnePage=false is
// reached only via commitBaseBuild(), never a per-call choice on
// commitBuild() itself.
function runCommit(
  caller: Caller,
  portfolioDb: Database,
  navigatorDb: Database,
  selection: Selection,
  profile: Record<string, unknown>,
  render: RenderResult,
  repoRoot: string,
  resumesDir: string,
  opts: CommitOptions,
  requireOnePage: boolean
): CommitResult {
  if (render.report.blocked || !render.build) {
    throw new Error(`build-log.${caller}: refuses to log a blocked render -- no build_log row for a blocked attempt`);
  }
  // Already extracted and page-counted inside render()'s compile() call, off
  // the very bytes about to be copied below -- re-running pdftotext here
  // would re-verify identical bytes, not new information.
  if (requireOnePage && render.build.pages !== 1) {
    throw new Error(`build-log.${caller}: compiled PDF is ${render.build.pages} pages, expected exactly 1`);
  }

  const now = opts.now ?? new Date();
  const timestamp = utcTimestamp(now);
  const role = slugify(selection.target);
  const middleName = String(profile.middle_name ?? "").toLowerCase();
  const phone = phoneDigits(caller, String(profile.phone ?? ""));
  const filename = `${role}_${middleName}_${phone}_${timestamp}.pdf`;

  mkdirSync(resumesDir, { recursive: true });
  const pdfPath = join(resumesDir, filename);
  if (existsSync(pdfPath)) {
    throw new Error(`build-log.${caller}: ${pdfPath} already exists -- refusing to overwrite a past Resume`);
  }

  // Everything that can fail without having touched the filesystem yet runs
  // first, so a bad Fact reference or an unreadable git repo never leaves a
  // permanent, unlogged PDF behind.
  const snapshot = factsSnapshot(caller, portfolioDb, selection);
  const { commit: templateCommit, dirty: templateDirty } = gitTemplateState(caller, repoRoot);

  copyFileSync(render.build.pdfPath, pdfPath);
  try {
    const pdfSha256 = createHash("sha256").update(readFileSync(pdfPath)).digest("hex");

    navigatorDb.exec(BUILD_LOG_SCHEMA_SQL);
    const row = navigatorDb
      .query(
        `INSERT INTO build_log
           (created_at, name, target, application_id, selection, facts_snapshot, report, pdf_path, pdf_sha256, pages, template_commit, template_dirty, tectonic_version, tectonic_bundle)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
         RETURNING id`
      )
      .get(
        now.toISOString().replace(/\.\d+Z$/, "Z"),
        selection.name,
        selection.target,
        opts.applicationId ?? null,
        JSON.stringify(selection),
        JSON.stringify(snapshot),
        JSON.stringify(render.report),
        pdfPath,
        pdfSha256,
        render.build.pages,
        templateCommit,
        templateDirty ? 1 : 0,
        render.build.tectonicVersion,
        render.build.tectonicBundle
      ) as { id: number };

    const holdBackReasons: string[] = [];
    if (opts.highStakes) holdBackReasons.push("high-stakes target");
    const gapCount = render.report.requirementMapping.filter((r) => r.mapping === "gap").length;
    if (gapCount) holdBackReasons.push(`${gapCount} requirement(s) mapped to a Gap`);
    if (selection.flags?.length) holdBackReasons.push(`${selection.flags.length} flag(s) on the selection`);

    return { buildLogId: row.id, pdfPath, holdBack: holdBackReasons.length > 0, holdBackReasons };
  } catch (err) {
    // The PDF copy already landed; without this, a DB-side failure (a
    // locked navigator.db, a bad row) leaves a permanent-looking PDF with no
    // build_log row, and a retry at the same (role, now) would then hit the
    // existsSync guard above forever. Best-effort: a failed cleanup doesn't
    // mask the original error.
    try {
      unlinkSync(pdfPath);
    } catch {
      // ignore
    }
    throw err;
  }
}

// Copies render.build's compiled PDF to its permanent, never-overwritten
// name under resumesDir, writes one build_log row to navigatorDb, and
// returns the hold-back signal. Refuses to log a blocked render (issue #31:
// "a blocked attempt gets no build_log row") -- call this only after
// checking render.report.blocked === false.
export function commitBuild(
  portfolioDb: Database,
  navigatorDb: Database,
  selection: Selection,
  profile: Record<string, unknown>,
  render: RenderResult,
  repoRoot: string,
  resumesDir: string,
  opts: CommitOptions = {}
): CommitResult {
  return runCommit("commitBuild", portfolioDb, navigatorDb, selection, profile, render, repoRoot, resumesDir, opts, true);
}

// The base-Resume commit entry point (issue #53): identical to commitBuild()
// except it accepts a compiled result with any page count instead of
// refusing anything but exactly one -- a base Resume is allowed to run
// longer than a page by design (renderBase(), issue #52). Not reached
// through CommitOptions or a flag on commitBuild(); a base Resume is
// committed by calling this entry point instead, the same conversational
// trigger renderBase() uses (CLAUDE.md), not a command or flag.
export function commitBaseBuild(
  portfolioDb: Database,
  navigatorDb: Database,
  selection: Selection,
  profile: Record<string, unknown>,
  render: RenderResult,
  repoRoot: string,
  resumesDir: string,
  opts: CommitOptions = {}
): CommitResult {
  return runCommit("commitBaseBuild", portfolioDb, navigatorDb, selection, profile, render, repoRoot, resumesDir, opts, false);
}
