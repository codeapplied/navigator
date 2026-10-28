// Tests for scripts/documents/fit-page.ts: the Fit check page (#237) and what
// the job seeker's Apply or Skip does to the Application.
import { test, expect, afterAll } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, JOB_NEEDS_SQL, SENT_DOCUMENT_SQL } from "./schema";
import { createSchema, COMPETENCY_SEED_SQL } from "../portfolio/schema";
import { logDocument, sectionSurvey, standingApplication, leftOffBase, SURVEY_SECTIONS, type FitCheckEntry } from "./log";
import { applyJob, fitData, renderFitPage, repeatWarnings, skipJob, submitFit, yearsReason, type FitFile } from "./fit-page";

const TMP = mkdtempSync(join(tmpdir(), "fit-page-test-"));
afterAll(() => rmSync(TMP, { recursive: true, force: true }));

function portfolio(): Database {
  const p = new Database(":memory:");
  createSchema(p);
  p.exec(COMPETENCY_SEED_SQL);
  for (const [id, s] of [[6, "Built <HubSpot> flows"], [234, "Ran CRM admin"], [300, "Ran events"]] as const) {
    p.query("INSERT INTO fact (id, statement, ownership, happened_precision, status) VALUES (?, ?, 'solo', 'within_experience', 'confirmed')").run(id, s);
  }
  return p;
}

function navigator(): Database {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  for (const sql of SENT_DOCUMENT_SQL) db.exec(sql);
  for (const sql of JOB_NEEDS_SQL) db.exec(sql);
  db.exec(`INSERT INTO applications (id, job_url, company, job_title, status) VALUES
    (1, 'https://example.com/j/1', 'Signzy', 'GTM Associate', 'prospect'),
    (2, 'https://example.com/j/2', 'Acme', 'Analyst', 'prospect'),
    (3, 'https://example.com/j/3', 'Beta', 'Ops', 'prospect'),
    (4, 'https://example.com/j/4', 'Gamma', 'Ops', 'applied')`);
  db.exec(`INSERT INTO posting_share (id, application_id, kind, source, company, job_title, posting_text, shared_at)
    VALUES (1, 1, 'url', 'https://example.com/j/1', 'Signzy', 'GTM Associate', 'We need 5+ years of sales.\nCRM <admin> skills.', '2026-10-20T10:00:00Z')`);
  const standing = standingApplication(db, "standalone_resume", "2026-10-01T10:00:00Z");
  const base = (name: string) => {
    const path = join(TMP, name);
    writeFileSync(path, name);
    logDocument(db, {
      applicationId: standing, kind: "resume", path, createdAt: "2026-10-01T10:00:00Z", body: "b", content: { kind: "resume" } as any,
      factsSnapshot: [6, 234].map((id) => ({ id, statement: `Fact ${id}.`, ownership: "solo", numbers: [] })),
      requirementMap: [{ requirement: "Base need", verdict: "direct", facts: [6] }], framings: [], findings: [], gaps: [], translations: [], limitsChecked: [],
      sectionSurvey: sectionSurvey(portfolio(), SURVEY_SECTIONS.map((section) => ({ section, used: [], leftOut: [] }))),
    } as any);
  };
  base("gtm-engineering-base-india_n_1.pdf");
  base("gtm-engineering-base-international_n_1.pdf");
  return db;
}

const fit: FitCheckEntry[] = [
  { requirement: "CRM <admin> skills", verdict: "direct", facts: [234], onBase: true },
  { requirement: "Event marketing", verdict: "adjacent", facts: [300], onBase: false },
  { requirement: "5+ years of sales", verdict: "gap", facts: [], onBase: false },
];
const file = (over: Partial<FitFile> = {}): FitFile => ({ applicationId: 1, shareId: 1, market: "india", fitCheck: fit, ...over });

test("yearsReason names the longest years-of-experience Gap, and only a Gap", () => {
  expect(yearsReason(fit)).toBe("Requires 5 years");
  expect(yearsReason([{ requirement: "3-5 years in SaaS", verdict: "gap", facts: [], onBase: false }, { requirement: "8 years of golf", verdict: "direct", facts: [6], onBase: true }])).toBe("Requires 5 years");
  expect(yearsReason([{ requirement: "Salesforce", verdict: "gap", facts: [], onBase: false }])).toBe("");
});

test("fitData sorts each need on the base, left off or Gap, and attaches its Facts", () => {
  const d = fitData(portfolio(), navigator(), file());
  expect(d.entries.map((e) => e.section)).toEqual(["on", "left", "gap"]);
  expect(d.entries[0].facts[0].used).toBe(true);
  expect(d.entries[1].facts[0].used).toBe(false);
  expect(d.share.postingText).toContain("5+ years");
  expect(d.skipReason).toBe("Requires 5 years");
});

test("fitData refuses a Fit check sendBase would refuse, and an unknown Fact or Share", () => {
  const nav = navigator();
  const p = portfolio();
  const bad = (fitCheck: FitCheckEntry[]) => () => fitData(p, nav, file({ fitCheck }));
  expect(bad([{ requirement: "Events", verdict: "adjacent", facts: [300], onBase: true }])).toThrow(/Fact 300 isn't on the base/);
  expect(bad([{ requirement: "Gap", verdict: "gap", facts: [], onBase: true }])).toThrow(/a Gap is never on the base/);
  expect(bad([{ requirement: "Ghost", verdict: "adjacent", facts: [999], onBase: false }])).toThrow(/Fact 999 is not in the Portfolio/);
  expect(bad([])).toThrow(/one entry per Requirement/);
  expect(() => fitData(p, nav, file({ shareId: 9 }))).toThrow(/no Share #9/);
  expect(() => fitData(p, nav, file({ applicationId: 9 }))).toThrow(/no Application #9/);
});

test("the page has the six tabs, the counts, the posting, and escapes what it shows", () => {
  const html = renderFitPage(fitData(portfolio(), navigator(), file()));
  for (const tab of ["Decide", "On the Resume (1)", "Left off (1)", "Gaps (1)", "Posting", "Your list (0)"]) expect(html).toContain(`>${tab}</button>`);
  expect(html).toContain("CRM &lt;admin&gt; skills");
  expect(html).toContain("We need 5+ years of sales.\nCRM &lt;admin&gt; skills.");
  expect(html).not.toContain("<admin>");
  expect(html).toContain('value="Requires 5 years"');
  expect(html).toContain("Fact 234 · ownership solo");
  expect(html).toContain("1 Fact behind it");
});

test("the Decide tab warns of a need left off in 3 Fit checks, this Job included", () => {
  const nav = navigator();
  const p = portfolio();
  const send = (applicationId: number) => submitFit(nav, file({ applicationId }), "2026-10-21T09:00:00Z");
  send(2);
  expect(repeatWarnings(nav, fit, 1)).toEqual([]);
  expect(renderFitPage(fitData(p, nav, file()))).not.toContain("Left off in 3 Fit checks");
  send(3);
  const warnings = repeatWarnings(nav, fit, 1);
  expect(warnings.map((w) => w.requirement)).toEqual(["Event marketing"]);
  expect(warnings[0].earlier.map((e) => e.company).sort()).toEqual(["Acme", "Beta"]);
  expect(renderFitPage(fitData(p, nav, file()))).toContain("Left off in 3 Fit checks");
});

test("Apply keeps the Application prospect and refuses one that is not", () => {
  const nav = navigator();
  applyJob(nav, 1);
  expect(nav.query("SELECT status FROM applications WHERE id = 1").get()).toEqual({ status: "prospect" });
  expect(() => applyJob(nav, 4)).toThrow(/is applied, not prospect/);
  expect(() => applyJob(nav, 99)).toThrow(/no Application #99/);
});

test("Skip sets skipped with its reason, keeps no Fit check, and needs a reason", () => {
  const nav = navigator();
  expect(() => skipJob(nav, 1, "  ")).toThrow(/needs its reason/);
  skipJob(nav, 1, "Requires 5 years");
  expect(nav.query("SELECT status, skip_reason FROM applications WHERE id = 1").get()).toEqual({ status: "skipped", skip_reason: "Requires 5 years" });
  expect(nav.query("SELECT COUNT(*) AS n FROM sent_document WHERE application_id = 1").get()).toEqual({ n: 0 });
  expect(() => skipJob(nav, 1, "again")).toThrow(/is skipped, not prospect/);
});

test("submit saves the Fit check through sendBase on the current base, and leaves the status to the write step", () => {
  const nav = navigator();
  const id = submitFit(nav, file(), "2026-10-21T09:00:00Z");
  const row = nav.query("SELECT application_id, sent_at, requirement_map, gaps, note FROM sent_document WHERE id = ?").get(id) as any;
  expect(row.application_id).toBe(1);
  expect(row.sent_at).toBe("2026-10-21T09:00:00Z");
  expect(JSON.parse(row.requirement_map)).toEqual(fit);
  expect(JSON.parse(row.gaps)).toEqual(["5+ years of sales"]);
  expect(row.note).toMatch(/^Base Resume #\d+ sent as-is$/);
  expect(leftOffBase(nav).map((r) => r.requirement)).toEqual(["Event marketing"]);
  expect(nav.query("SELECT status FROM applications WHERE id = 1").get()).toEqual({ status: "prospect" });
});

test("submit refuses a skipped Job and a Fit check that does not hold", () => {
  const nav = navigator();
  skipJob(nav, 2, "Requires 5 years");
  expect(() => submitFit(nav, file({ applicationId: 2 }), "2026-10-21T09:00:00Z")).toThrow(/is skipped, not prospect/);
  expect(() => submitFit(nav, file({ fitCheck: [{ requirement: "Events", verdict: "adjacent", facts: [300], onBase: true }] }), "2026-10-21T09:00:00Z")).toThrow(/Fact 300 isn't on the base/);
  expect(() => submitFit(nav, file(), "2026-10-21")).toThrow(/UTC ISO/);
});

test("a company name cannot close the page's inline script", () => {
  const nav = navigator();
  nav.run("UPDATE applications SET company = 'Evil</script><img src=x onerror=alert(1)>' WHERE id = 1");
  const html = renderFitPage(fitData(portfolio(), nav, file()));
  expect(html).not.toContain("</script><img");
  expect(html.match(/<\/script>/g)?.length).toBe(3); // the Tailwind tag, the page's own script and the This annoys me script
  expect(html).toContain("Evil\\u003c/script\\u003e");
});

test("the page carries the This annoys me button", () => {
  expect(renderFitPage(fitData(portfolio(), navigator(), file()))).toContain("annoys-btn");
});
