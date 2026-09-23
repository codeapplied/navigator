// Tests for the render seam's second half (issue #31): commitBuild() turns a
// passing RenderResult into a permanent, logged, correctly-gated artifact.
// Mirrors render.test.ts's fixture pattern; the passing-build test is
// Tectonic-dependent (slow, run less often per the spec's testing
// decisions) and asserts on the produced PDF and the build_log row's column
// values, never on PDF byte-equality.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { render } from "./render";
import { commitBuild, commitBaseBuild, BUILD_LOG_SCHEMA_SQL } from "./build-log";
import { assertNoBaseTableAccess } from "./access-contract";
import { compile, FIXTURE, type ResumeContent } from "./build";
import type { RenderResult } from "./render";
import type { Selection } from "./selection";

const PROFILE = {
  full_name: "Test Person",
  email: "test@example.com",
  phone: "+91 6369555936",
  address: "Testville",
  linkedin: "linkedin.com/in/testperson",
  middle_name: "Navaneeth",
};

const REPO_ROOT = join(import.meta.dir, "..");
const SCRATCH = join(import.meta.dir, "build", "build-log-test-scratch");
const RENDER_OUT = join(SCRATCH, "render");
const RESUMES_DIR = join(SCRATCH, "resumes");

function freshPortfolioDb(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  return db;
}

function freshNavigatorDb(): Database {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE applications (
      id INTEGER PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'applied'
    );
  `);
  return db;
}

function addExperience(db: Database, kind: string, org: string, title: string, start_date: string): number {
  return (
    db.query("INSERT INTO experience (kind, org, title, start_date) VALUES (?,?,?,?) RETURNING id").get(kind, org, title, start_date) as any
  ).id;
}

function addFact(db: Database, experienceId: number, statement: string, ownership: string): number {
  const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text) VALUES (?, ?) RETURNING id").get(experienceId, statement) as any).id;
  const readbackId = (db.query("INSERT INTO readback (chunk_id, confirmed_at) VALUES (?, '2026-09-20T00:00:00Z') RETURNING id").get(chunkId) as any).id;
  const factId = (
    db
      .query("INSERT INTO fact (statement, ownership, happened_on, happened_precision) VALUES (?, ?, '2026', 'within_experience') RETURNING id")
      .get(statement, ownership) as any
  ).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?,?,?)").run(factId, chunkId, statement);
  db.query("UPDATE fact SET status='confirmed', readback_id=? WHERE id=?").run(readbackId, factId);
  return factId;
}

function sel(experiences: Selection["experiences"], extra: Partial<Selection> = {}): Selection {
  return { name: "build-log-test", target: "Senior Product Manager", instructions: "test", experiences, ...extra };
}

// render.report (including requirementMapping, which holdBack's Gap signal
// reads) is computed once, inside render(); extra must be folded into the
// selection BEFORE render() runs, not applied by mutating the returned
// selection afterwards, or the report won't reflect it.
function passingRender(outDir: string, extra: Partial<Selection> = {}) {
  const portfolioDb = freshPortfolioDb();
  const job = addExperience(portfolioDb, "job", "Elocity Technologies", "Chief of Staff", "2026-04");
  const intern = addExperience(portfolioDb, "internship", "Easy Flux Polymers", "B2B Field Sales Intern", "2025-04");
  const factA = addFact(portfolioDb, job, "Built and owned a tender tracking system covering 5 Canadian procurement portals.", "solo");
  const factB = addFact(portfolioDb, intern, "Ran a B2B cold-outreach funnel, closing 2 orders (recalled) as part of a two-person intern team.", "solo");

  const selection = sel(
    [
      { id: job, bullets: [{ text: "Built and owned a tender tracking system covering 5 Canadian procurement portals.", facts: [factA] }] },
      { id: intern, bullets: [{ text: "Ran a B2B cold-outreach funnel, closing 2 orders (recalled) as part of a two-person intern team.", facts: [factB] }] },
    ],
    extra
  );

  const result = render(portfolioDb, selection, PROFILE, outDir);
  return { portfolioDb, selection, result };
}

// ---------------- commitBuild(): the logged, permanent artifact ----------------

test("commitBuild() copies the PDF permanently, writes one build_log row, and returns holdBack: false for a clean build", () => {
  const outDir = join(RENDER_OUT, "clean");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);
  expect(result.report.blocked).toBe(false);

  const navigatorDb = freshNavigatorDb();
  const now = new Date("2026-09-21T14:30:05.123Z");
  const commit = commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, { now });

  expect(existsSync(commit.pdfPath)).toBe(true);
  expect(commit.pdfPath.split(/[\\/]/).pop()).toBe("senior-product-manager_navaneeth_6369555936_20260921T143005Z.pdf");
  expect(commit.holdBack).toBe(false);
  expect(commit.holdBackReasons).toEqual([]);

  const rows = navigatorDb.query("SELECT * FROM build_log").all() as any[];
  expect(rows.length).toBe(1);
  const row = rows[0];
  expect(row.id).toBe(commit.buildLogId);
  expect(row.name).toBe("build-log-test");
  expect(row.target).toBe("Senior Product Manager");
  expect(row.application_id).toBeNull();
  expect(row.pdf_path).toBe(commit.pdfPath);
  expect(row.pages).toBe(1);
  expect(row.pdf_sha256).toMatch(/^[0-9a-f]{64}$/);
  expect(row.template_dirty === 0 || row.template_dirty === 1).toBe(true);
  expect(row.tectonic_version).toBe(result.build!.tectonicVersion);
  expect(row.tectonic_bundle).toBe(result.build!.tectonicBundle);

  const facts = JSON.parse(row.facts_snapshot);
  expect(facts.length).toBe(2);
  expect(facts.map((f: any) => f.statement)).toContain("Built and owned a tender tracking system covering 5 Canadian procurement portals.");

  const report = JSON.parse(row.report);
  expect(report.blocked).toBe(false);

  const storedSelection = JSON.parse(row.selection);
  expect(storedSelection.name).toBe("build-log-test");
}, 30_000);

test("commitBuild() writes the given application_id onto the row", () => {
  const outDir = join(RENDER_OUT, "with-application");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);

  const navigatorDb = freshNavigatorDb();
  navigatorDb.exec("INSERT INTO applications (id) VALUES (7)");
  const commit = commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, {
    applicationId: 7,
    now: new Date("2026-09-21T15:00:00Z"),
  });

  const row = navigatorDb.query("SELECT application_id FROM build_log WHERE id = ?").get(commit.buildLogId) as any;
  expect(row.application_id).toBe(7);
}, 30_000);

test("commitBuild() refuses to overwrite an existing filename", () => {
  const outDir = join(RENDER_OUT, "collision");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);
  const navigatorDb = freshNavigatorDb();
  const now = new Date("2026-09-21T16:00:00Z");

  commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, { now });
  expect(() => commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, { now })).toThrow(/already exists/);

  expect((navigatorDb.query("SELECT COUNT(*) AS c FROM build_log").get() as any).c).toBe(1);
}, 30_000);

test("commitBuild() throws and writes no build_log row when the render is blocked", () => {
  const portfolioDb = freshPortfolioDb();
  const outDir = join(RENDER_OUT, "blocked");
  rmSync(outDir, { recursive: true, force: true });
  const blockedResult = render(portfolioDb, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [999] }] }]), PROFILE, outDir);
  expect(blockedResult.report.blocked).toBe(true);

  const navigatorDb = freshNavigatorDb();
  expect(() => commitBuild(portfolioDb, navigatorDb, sel([]), PROFILE, blockedResult, REPO_ROOT, RESUMES_DIR)).toThrow(/blocked/);
  // The schema is applied lazily inside commitBuild() -- a refusal that
  // throws before that point never creates the table at all, which is
  // itself evidence no row could have been written.
  expect(navigatorDb.query("SELECT name FROM sqlite_master WHERE name = 'build_log'").get()).toBeNull();
});

// ---------------- commitBaseBuild(): the base-Resume commit entry point (issue #53) ----------------

test("commitBaseBuild() accepts a genuine multi-page PDF and logs the real page count, where commitBuild() would throw for pages !== 1", () => {
  const outDir = join(RENDER_OUT, "base-multipage");
  rmSync(outDir, { recursive: true, force: true });
  const baseResumesDir = join(SCRATCH, "resumes-base-multipage");
  rmSync(baseResumesDir, { recursive: true, force: true });

  // A genuine multi-page PDF, produced directly through build.ts's compile()
  // (issue #53's own testing decision) -- many Experience entries so the
  // rendered content overflows one page. No dependency on check.ts/render.ts
  // to produce it.
  const manyExperiences: ResumeContent["experience"] = Array.from({ length: 20 }, (_, i) => ({
    org: `Overflow Co ${i}`,
    title: "Engineer",
    dates: "2020 - 2021",
    bullets: ["Did a substantial thing worth a full line of bullet text in the rendered PDF output."],
  }));
  const bigBuild = compile({ ...FIXTURE, experience: manyExperiences }, join(outDir, "compile"), "base-multipage-fixture");
  expect(bigBuild.pages).toBeGreaterThan(1);

  // Wraps the multi-page BuildResult into the same shape render() returns,
  // reusing a genuine (small, one-page) passing render's report/selection --
  // commitBaseBuild() only reads render.build.pages for its own page-count
  // check, never render.report, so swapping in a bigger build here is safe.
  const { portfolioDb, selection, result } = passingRender(join(outDir, "small-render"));
  const multiPageResult: RenderResult = { report: result.report, build: bigBuild };

  const navigatorDb = freshNavigatorDb();
  const now = new Date("2026-09-23T10:00:00Z");
  const commit = commitBaseBuild(portfolioDb, navigatorDb, selection, PROFILE, multiPageResult, REPO_ROOT, baseResumesDir, { now });

  expect(existsSync(commit.pdfPath)).toBe(true);
  // Same <role>_<middleName>_<phone>_<timestamp>.pdf convention as
  // commitBuild() (see the "copies the PDF permanently..." test above).
  expect(commit.pdfPath.split(/[\\/]/).pop()).toBe("senior-product-manager_navaneeth_6369555936_20260923T100000Z.pdf");
  const row = navigatorDb.query("SELECT pages FROM build_log WHERE id = ?").get(commit.buildLogId) as any;
  expect(row.pages).toBe(bigBuild.pages);
  expect(row.pages).toBeGreaterThan(1);
}, 30_000);

test("commitBaseBuild() cleans up the copied PDF and leaves the filename retryable when the DB write fails", () => {
  const outDir = join(RENDER_OUT, "base-fk-failure");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);
  const navigatorDb = freshNavigatorDb();
  const now = new Date("2026-09-23T11:00:00Z");

  // Mirrors commitBuild()'s own "cleans up ... when the DB write fails" test
  // above -- proves the cleanup-on-failure behaviour genuinely carries over
  // to commitBaseBuild() through the shared runCommit(), not just by
  // construction. Page count is incidental here (1 page is fine: this test
  // is about the DB-failure path, not the page-budget relaxation).
  expect(() =>
    commitBaseBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, { applicationId: 999, now })
  ).toThrow();

  const expectedFilename = "senior-product-manager_navaneeth_6369555936_20260923T110000Z.pdf";
  expect(existsSync(join(RESUMES_DIR, expectedFilename))).toBe(false);
  expect((navigatorDb.query("SELECT COUNT(*) AS c FROM build_log").get() as any).c).toBe(0);

  navigatorDb.exec("INSERT INTO applications (id) VALUES (999)");
  const commit = commitBaseBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, { applicationId: 999, now });
  expect(existsSync(commit.pdfPath)).toBe(true);
}, 30_000);

test("commitBaseBuild() still refuses to log a blocked render", () => {
  const portfolioDb = freshPortfolioDb();
  const outDir = join(RENDER_OUT, "base-blocked");
  rmSync(outDir, { recursive: true, force: true });
  const blockedResult = render(portfolioDb, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [999] }] }]), PROFILE, outDir);
  expect(blockedResult.report.blocked).toBe(true);

  const navigatorDb = freshNavigatorDb();
  expect(() => commitBaseBuild(portfolioDb, navigatorDb, sel([]), PROFILE, blockedResult, REPO_ROOT, RESUMES_DIR)).toThrow(/blocked/);
  expect(navigatorDb.query("SELECT name FROM sqlite_master WHERE name = 'build_log'").get()).toBeNull();
});

// ---------------- hold-back gate ----------------

test("holdBack is true when the report maps a requirement to a Gap, independent of highStakes", () => {
  const outDir = join(RENDER_OUT, "gaps");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  // Must be part of the selection render() runs check() against -- holdBack
  // reads render.report.requirementMapping, computed once at render() time.
  const { portfolioDb, selection, result } = passingRender(outDir, { gaps: ["5 years of enterprise SaaS sales leadership"] });
  expect(result.report.requirementMapping.some((r) => r.mapping === "gap")).toBe(true);

  const navigatorDb = freshNavigatorDb();
  const commit = commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, {
    now: new Date("2026-09-21T17:00:00Z"),
  });

  expect(commit.holdBack).toBe(true);
  expect(commit.holdBackReasons.join(" ")).toMatch(/Gap/);
}, 30_000);

test("holdBack is true when the selection carries flags", () => {
  const outDir = join(RENDER_OUT, "flags");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);
  selection.flags = ["claim limit #3 acknowledged"];

  const navigatorDb = freshNavigatorDb();
  const commit = commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, {
    now: new Date("2026-09-21T18:00:00Z"),
  });

  expect(commit.holdBack).toBe(true);
  expect(commit.holdBackReasons.join(" ")).toMatch(/flag/);
}, 30_000);

test("holdBack is true when the caller marks the target high-stakes, even with a clean report", () => {
  const outDir = join(RENDER_OUT, "high-stakes");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);

  const navigatorDb = freshNavigatorDb();
  const commit = commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, {
    highStakes: true,
    now: new Date("2026-09-21T19:00:00Z"),
  });

  expect(commit.holdBack).toBe(true);
  expect(commit.holdBackReasons).toEqual(["high-stakes target"]);
}, 30_000);

// ---------------- failure modes ----------------

test("commitBuild() cleans up the copied PDF and leaves the filename retryable when the DB write fails", () => {
  const outDir = join(RENDER_OUT, "fk-failure");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);
  const navigatorDb = freshNavigatorDb();
  const now = new Date("2026-09-21T20:00:00Z");

  // application_id REFERENCES applications(id) and foreign_keys is turned on
  // by BUILD_LOG_SCHEMA_SQL -- application 999 doesn't exist, so the INSERT
  // must fail.
  expect(() =>
    commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, { applicationId: 999, now })
  ).toThrow();

  const expectedFilename = "senior-product-manager_navaneeth_6369555936_20260921T200000Z.pdf";
  expect(existsSync(join(RESUMES_DIR, expectedFilename))).toBe(false);
  expect((navigatorDb.query("SELECT COUNT(*) AS c FROM build_log").get() as any).c).toBe(0);

  // The same (role, now) pair must still be usable -- the orphan cleanup
  // above is what makes this retry possible instead of hitting the
  // "already exists" guard forever.
  navigatorDb.exec("INSERT INTO applications (id) VALUES (999)");
  const commit = commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, { applicationId: 999, now });
  expect(existsSync(commit.pdfPath)).toBe(true);
}, 30_000);

test("commitBuild() throws and copies no PDF when a cited Fact no longer resolves in the Portfolio", () => {
  const outDir = join(RENDER_OUT, "missing-fact");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);

  // Simulates a separate capture session dropping a cited Fact between
  // render() (which validated it existed) and commitBuild() running later
  // against the same live portfolioDb handle.
  const citedFactId = selection.experiences[0].bullets[0].facts[0];
  portfolioDb.query("UPDATE fact SET status = 'unconfirmed' WHERE id = ?").run(citedFactId);

  const navigatorDb = freshNavigatorDb();
  expect(() =>
    commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, REPO_ROOT, RESUMES_DIR, { now: new Date("2026-09-21T21:00:00Z") })
  ).toThrow(/no longer resolve/);
  expect(readdirSync(RESUMES_DIR)).toEqual([]);
}, 30_000);

test("commitBuild() throws (rather than silently logging a clean template) when repoRoot isn't a git repository", () => {
  const outDir = join(RENDER_OUT, "no-git");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);
  const notARepo = mkdtempSync(join(tmpdir(), "build-log-no-git-"));

  const navigatorDb = freshNavigatorDb();
  expect(() =>
    commitBuild(portfolioDb, navigatorDb, selection, PROFILE, result, notARepo, RESUMES_DIR, { now: new Date("2026-09-21T22:00:00Z") })
  ).toThrow(/git log failed/);
  expect(readdirSync(RESUMES_DIR)).toEqual([]);
}, 30_000);

test("commitBuild() throws rather than silently truncating the phone segment when profile.phone has no separating space", () => {
  const outDir = join(RENDER_OUT, "bad-phone");
  rmSync(outDir, { recursive: true, force: true });
  rmSync(RESUMES_DIR, { recursive: true, force: true });
  const { portfolioDb, selection, result } = passingRender(outDir);
  const navigatorDb = freshNavigatorDb();

  expect(() =>
    commitBuild(portfolioDb, navigatorDb, selection, { ...PROFILE, phone: "+916369555936" }, result, REPO_ROOT, RESUMES_DIR, {
      now: new Date("2026-09-21T23:00:00Z"),
    })
  ).toThrow(/profile\.phone/);
}, 30_000);

// ---------------- schema ----------------

test("BUILD_LOG_SCHEMA_SQL is idempotent (safe to apply to a db that already has the table)", () => {
  const navigatorDb = freshNavigatorDb();
  navigatorDb.exec(BUILD_LOG_SCHEMA_SQL);
  expect(() => navigatorDb.exec(BUILD_LOG_SCHEMA_SQL)).not.toThrow();
});

// ---------------- Access contract (wayfinder issue #11) ----------------

test("build-log.ts never names a portfolio base table directly -- only builder_* views", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "build-log.ts"));
});
