// Tests for the render seam (issue #30): buildResumeContent() maps a passed
// Selection + confirmed Portfolio data + the profile row into the ResumeContent
// shape build.ts's compile() already knows how to turn into a PDF; render()
// wires check() in front of it so a blocked selection never reaches Tectonic.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { buildResumeContent, render, renderBase } from "./render";
import { assertNoBaseTableAccess } from "./access-contract";
import type { Selection } from "./selection";

const PROFILE = {
  full_name: "Test Person",
  email: "test@example.com",
  phone: "+1 555 0100",
  address: "Testville",
  linkedin: "linkedin.com/in/testperson",
};

const SCRATCH = join(import.meta.dir, "build", "render-test-scratch");

function freshDb(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  return db;
}

function addExperience(
  db: Database,
  kind: string,
  org: string,
  title: string,
  start_date: string | null,
  end_date: string | null = null
): number {
  return (
    db
      .query("INSERT INTO experience (kind, org, title, start_date, end_date) VALUES (?,?,?,?,?) RETURNING id")
      .get(kind, org, title, start_date, end_date) as any
  ).id;
}

// Mirrors check.test.ts's addFact: one confirmed Fact (chunk -> readback -> fact -> fact_source).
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
  return { name: "render-test", target: "test role", instructions: "test", experiences, ...extra };
}

// ---------------- buildResumeContent: section mapping ----------------

test("maps job and internship experiences into the Experience section, in selection order", () => {
  const db = freshDb();
  const job = addExperience(db, "job", "Elocity Technologies", "Chief of Staff", "2026-04");
  const intern = addExperience(db, "internship", "Easy Flux Polymers", "B2B Field Sales Intern", "2025-04", "2025-06");
  const factA = addFact(db, job, "Owned the tender tracking system.", "solo");
  const factB = addFact(db, intern, "Ran cold-pitch outreach.", "solo");

  const content = buildResumeContent(
    db,
    sel([
      { id: intern, bullets: [{ text: "Ran cold-pitch outreach.", facts: [factB] }] },
      { id: job, bullets: [{ text: "Owned the tender tracking system.", facts: [factA] }] },
    ]),
    PROFILE
  );

  expect(content.experience?.map((e) => e.org)).toEqual(["Easy Flux Polymers", "Elocity Technologies"]);
  expect(content.experience?.[0].bullets).toEqual(["Ran cold-pitch outreach."]);
  expect(content.projects).toBeUndefined();
});

test("maps project, position and achievement kinds into their own sections", () => {
  const db = freshDb();
  const project = addExperience(db, "project", "Tender Tracker (public rebuild)", "Solo project", "2026");
  const position = addExperience(db, "position", "IIM Udaipur", "Placement Committee Coordinator", "2025");
  const achievement = addExperience(db, "achievement", "State Chess Association", "State-ranked player", "2019");
  const f1 = addFact(db, project, "Rebuilt the tender tracker as a public case study.", "solo");
  const f2 = addFact(db, position, "Coordinated the placement committee.", "solo");
  const f3 = addFact(db, achievement, "Ranked among the top state players.", "solo");

  const content = buildResumeContent(
    db,
    sel([
      { id: project, bullets: [{ text: "Rebuilt the tender tracker as a public case study.", facts: [f1] }] },
      { id: position, bullets: [{ text: "Coordinated the placement committee.", facts: [f2] }] },
      { id: achievement, bullets: [{ text: "Ranked among the top state players.", facts: [f3] }] },
    ]),
    PROFILE
  );

  expect(content.projects?.[0].org).toBe("Tender Tracker (public rebuild)");
  expect(content.positions?.[0].org).toBe("IIM Udaipur");
  expect(content.extracurricular?.[0].org).toBe("State Chess Association");
});

test("maps an education experience with no bullets into a plain Education entry", () => {
  const db = freshDb();
  const edu = addExperience(db, "education", "IIM Udaipur", "MBA", "2024-07", "2026-04");

  const content = buildResumeContent(db, sel([{ id: edu, bullets: [] }]), PROFILE);

  expect(content.education).toEqual([{ school: "IIM Udaipur", degreeField: "MBA", dates: "Jul 2024 - Apr 2026" }]);
  expect(content.experience).toBeUndefined();
});

test("folds an education experience's bullets into the degree line as a suffix (e.g. a GPA)", () => {
  const db = freshDb();
  const edu = addExperience(db, "education", "IIM Udaipur", "MBA", "2024-07", "2026-04");
  const f1 = addFact(db, edu, "MBA CGPA: 2.1/4.", "not_applicable");

  const content = buildResumeContent(db, sel([{ id: edu, bullets: [{ text: "CGPA 2.1/4", facts: [f1] }] }]), PROFILE);

  expect(content.education).toEqual([{ school: "IIM Udaipur", degreeField: "MBA, CGPA 2.1/4", dates: "Jul 2024 - Apr 2026" }]);
});

test("maps several education experiences into several Education entries, since the Template's Education section holds any number", () => {
  const db = freshDb();
  const edu1 = addExperience(db, "education", "School A", "Degree A", "2018");
  const edu2 = addExperience(db, "education", "School B", "Degree B", "2020");

  const content = buildResumeContent(
    db,
    sel([
      { id: edu1, bullets: [] },
      { id: edu2, bullets: [] },
    ]),
    PROFILE
  );

  expect(content.education).toEqual([
    { school: "School A", degreeField: "Degree A", dates: "2018 - Present" },
    { school: "School B", degreeField: "Degree B", dates: "2020 - Present" },
  ]);
});

test("routes a deemphasized education experience into educationOther instead of the Education array", () => {
  const db = freshDb();
  const edu = addExperience(db, "education", "IISER Pune", "BS-MS (Year 1 of 5)", "2016-04", "2017-03");

  const content = buildResumeContent(db, sel([{ id: edu, bullets: [], deemphasized: true }]), PROFILE);

  expect(content.education).toBeUndefined();
  expect(content.educationOther).toBe("IISER Pune - BS-MS (Year 1 of 5), Apr 2016 - Mar 2017");
});

test("throws when the selection cites an experience id the Portfolio doesn't have", () => {
  const db = freshDb();
  expect(() => buildResumeContent(db, sel([{ id: 999, bullets: [{ text: "Did a thing.", facts: [] }] }]), PROFILE)).toThrow(/999/);
});

test("builds the person block from the profile row", () => {
  const db = freshDb();
  const content = buildResumeContent(db, sel([]), PROFILE);
  expect(content.person).toEqual({
    name: "Test Person",
    addressLine: "Testville",
    contactLine: "test@example.com | +1 555 0100",
    linkLine: "linkedin.com/in/testperson",
  });
});

test("omits Skills -- the Selection shape has no field naming which skills to print", () => {
  const db = freshDb();
  const content = buildResumeContent(db, sel([]), PROFILE);
  expect(content.skills).toBeUndefined();
});

// ---------------- render(): the check() gate ----------------

test("render() never invokes Tectonic when check() blocks the selection", () => {
  const db = freshDb();
  const outDir = join(SCRATCH, "blocked");
  rmSync(outDir, { recursive: true, force: true });

  // Cites a Fact id that doesn't exist -- check() must block this.
  const result = render(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [999] }] }]), PROFILE, outDir);

  expect(result.report.blocked).toBe(true);
  expect(result.build).toBeUndefined();
  expect(existsSync(outDir)).toBe(false);
});

test("render() blocks (not throws) when the selection cites an experience id the Portfolio doesn't have", () => {
  const db = freshDb();
  const outDir = join(SCRATCH, "bad-experience-id");
  rmSync(outDir, { recursive: true, force: true });

  const result = render(db, sel([{ id: 999, bullets: [{ text: "Did a thing.", facts: [] }] }]), PROFILE, outDir);

  expect(result.report.blocked).toBe(true);
  expect(result.build).toBeUndefined();
  expect(existsSync(outDir)).toBe(false);
});

test("render() compiles a selection citing more than one education experience (Template's Education section holds any number)", () => {
  const db = freshDb();
  const edu1 = addExperience(db, "education", "School A", "Degree A", "2018");
  const edu2 = addExperience(db, "education", "School B", "Degree B", "2020");
  const f1 = addFact(db, edu1, "Studied at School A.", "solo");
  const f2 = addFact(db, edu2, "Studied at School B.", "solo");
  const outDir = join(SCRATCH, "double-education");
  rmSync(outDir, { recursive: true, force: true });

  const result = render(
    db,
    sel([
      { id: edu1, bullets: [{ text: "Studied at School A.", facts: [f1] }] },
      { id: edu2, bullets: [{ text: "Studied at School B.", facts: [f2] }] },
    ]),
    PROFILE,
    outDir
  );

  expect(result.report.blocked).toBe(false);
  expect(result.build).toBeDefined();
  expect(result.build!.pages).toBe(1);

  const text = readFileSync(result.build!.txtPath, "utf8");
  expect(text).toContain("School A");
  expect(text).toContain("School B");
}, 30_000);

test("render() compiles a real one-page PDF from confirmed Portfolio data once check() passes", () => {
  const db = freshDb();
  const job = addExperience(db, "job", "Elocity Technologies", "Chief of Staff", "2026-04");
  const intern = addExperience(db, "internship", "Easy Flux Polymers", "B2B Field Sales Intern", "2025-04", "2025-06");
  const factA = addFact(db, job, "Built and owned a tender tracking system covering 5 Canadian procurement portals.", "solo");
  const factB = addFact(db, intern, "Ran a B2B cold-outreach funnel, closing 2 orders (recalled) as part of a two-person intern team.", "solo");

  const outDir = join(SCRATCH, "passing");
  const result = render(
    db,
    sel([
      { id: job, bullets: [{ text: "Built and owned a tender tracking system covering 5 Canadian procurement portals.", facts: [factA] }] },
      { id: intern, bullets: [{ text: "Ran a B2B cold-outreach funnel, closing 2 orders (recalled) as part of a two-person intern team.", facts: [factB] }] },
    ]),
    PROFILE,
    outDir
  );

  expect(result.report.blocked).toBe(false);
  expect(result.build).toBeDefined();
  expect(existsSync(result.build!.pdfPath)).toBe(true);
  expect(result.build!.pages).toBe(1);

  const text = readFileSync(result.build!.txtPath, "utf8");
  expect(text).toContain("EXPERIENCE");
  expect(text).toContain("Elocity Technologies");
  expect(text).toContain("Easy Flux Polymers");
}, 30_000);

// ---------------- renderBase(): the base-path entry point (issue #52) ----------------

test("renderBase() never invokes Tectonic when check() blocks the selection -- skipPageBudget doesn't bypass other Fit rules", () => {
  const db = freshDb();
  const outDir = join(SCRATCH, "base-blocked");
  rmSync(outDir, { recursive: true, force: true });

  const result = renderBase(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [999] }] }]), PROFILE, outDir);

  expect(result.report.blocked).toBe(true);
  expect(result.build).toBeUndefined();
  expect(existsSync(outDir)).toBe(false);
});

test("renderBase() blocks (not throws) when the selection cites an experience id the Portfolio doesn't have", () => {
  const db = freshDb();
  const outDir = join(SCRATCH, "base-bad-experience-id");
  rmSync(outDir, { recursive: true, force: true });

  const result = renderBase(db, sel([{ id: 999, bullets: [{ text: "Did a thing.", facts: [] }] }]), PROFILE, outDir);

  expect(result.report.blocked).toBe(true);
  expect(result.build).toBeUndefined();
  expect(existsSync(outDir)).toBe(false);
});

test("renderBase() compiles a real multi-page PDF for a selection that exceeds the one-page budget, where render() would block it", () => {
  const db = freshDb();
  const job = addExperience(db, "job", "Test Co", "Tester", "2026-01");
  const factId = addFact(db, job, "Did a thing many times over and over.", "solo");
  // Spread across many experiences with a realistic bullet count each, not
  // one entry with dozens of bullets: \TBul's per-Bullet \parbox (issue #50)
  // makes tabularray sum every \parbox's width while measuring the column,
  // and ~31+ side by side in one cell overflows TeX's max dimension -- a
  // ceiling no real entry's bullet count would ever approach.
  const bullets = Array.from({ length: 8 }, () => ({ text: "Did a thing many times over and over.", facts: [factId] }));
  const experiences = Array.from({ length: 10 }, () => ({ id: job, bullets }));

  // render() would block this exact selection for exceeding PAGE_BUDGET_LINES (proven in check.test.ts).
  const outDir = join(SCRATCH, "base-multipage");
  const result = renderBase(db, sel(experiences), PROFILE, outDir);

  expect(result.report.blocked).toBe(false);
  expect(result.build).toBeDefined();
  expect(existsSync(result.build!.pdfPath)).toBe(true);
  expect(result.build!.pages).toBeGreaterThan(1);
}, 30_000);

// ---------------- Access contract (wayfinder issue #11) ----------------

test("render.ts never names a base table directly -- only builder_* views", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "render.ts"));
});
