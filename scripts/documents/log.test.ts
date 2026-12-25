// Tests for scripts/documents/log.ts: logging a Sent Document against its
// Application, with what it claimed and what backed it.
import { test, expect, afterAll } from "bun:test";
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, SENT_DOCUMENT_SQL } from "./schema";
import { createSchema, COMPETENCY_SEED_SQL } from "../portfolio/schema";
import { logDocument, markSent, factsSnapshot, sectionSurvey, standingApplication, standingDocuments, documentsFor, currentBase, sendBase, leftOffBase, SURVEY_SECTIONS, type SectionVerdict, type SentDocumentInput } from "./log";
import { assertNoBaseTableAccess } from "../../resume/access-contract";
import { migrate as migrateFreelance, addPlatformProfile, recordGig, openProposal } from "../freelance/freelance";

const TMP = mkdtempSync(join(tmpdir(), "sent-document-test-"));
afterAll(() => rmSync(TMP, { recursive: true, force: true }));

function navigator(): Database {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  for (const sql of SENT_DOCUMENT_SQL) db.exec(sql);
  db.exec("INSERT INTO applications (id, job_url, company, job_title, status) VALUES (1, 'https://example.com/j/1', 'Signzy', 'GTM Associate', 'prospect'), (2, 'https://example.com/j/2', 'Acme', 'Analyst', 'applied')");
  return db;
}

function input(over: Partial<SentDocumentInput> = {}): SentDocumentInput {
  return {
    applicationId: 1,
    kind: "form_answer",
    createdAt: "2026-09-24T10:00:00Z",
    body: "I cleaned a 13,000-record dataset.",
    content: { kind: "form_answer", parts: [{ text: "I cleaned a 13,000-record dataset.", facts: [4] }] },
    factsSnapshot: [],
    framings: [{ framingId: 1, experienceId: 1, discipline: "Sales / revenue operations" }],
    findings: [{ check: "claim-limit-prose", where: "form_answer: part 1", message: "check by hand, Claim limit 2", resolution: "no backend-use claim made" }],
    gaps: ["Salesforce"],
    translations: [{ requirement: "HubSpot experience", category: "CRM", substitute: "Pipedrive", facts: [6] }],
    limitsChecked: [{ claimLimitId: 2, how: "no claim the sales team used the backend" }],
    requirementMap: [
      { requirement: "HubSpot experience", verdict: "translated", facts: [6] },
      { requirement: "Salesforce", verdict: "gap", facts: [] },
    ],
    ...over,
  };
}

test("logDocument writes one row with every field, and a file's sha256", () => {
  const db = navigator();
  const pdf = join(TMP, "r.pdf");
  writeFileSync(pdf, "pdf bytes");
  const id = logDocument(db, input({ kind: "resume", path: pdf, note: "v1", sectionSurvey: sectionSurvey(emptyPortfolio(), emptySurvey()) }));
  const row = db.query("SELECT * FROM sent_document WHERE id = ?").get(id) as any;
  expect(row.kind).toBe("resume");
  expect(row.sent_at).toBeNull();
  expect(row.sha256).toBe(createHash("sha256").update("pdf bytes").digest("hex"));
  expect(JSON.parse(row.translations)).toEqual([{ requirement: "HubSpot experience", category: "CRM", substitute: "Pipedrive", facts: [6] }]);
  expect(JSON.parse(row.findings)[0].resolution).toBe("no backend-use claim made");
  expect(row.note).toBe("v1");
});

test("a Private Document is never logged, and an unknown kind is refused", () => {
  const db = navigator();
  expect(() => logDocument(db, input({ kind: "story_card" }))).toThrow(/Private Document/);
  expect(() => logDocument(db, input({ kind: "gap_report" }))).toThrow(/Private Document/);
  expect(() => logDocument(db, input({ kind: "memo" }))).toThrow(/unknown Document kind/);
  expect(db.query("SELECT COUNT(*) AS n FROM sent_document").get()).toEqual({ n: 0 });
});

test("a Sent Document needs an existing Application", () => {
  const db = navigator();
  expect(() => logDocument(db, input({ applicationId: 99 }))).toThrow(/no Application #99: create it first/);
});

test("supersedes_id must name an earlier Document of the same kind for the same Application", () => {
  const db = navigator();
  const first = logDocument(db, input({ kind: "outreach_message" }));
  expect(logDocument(db, input({ kind: "outreach_message", supersedesId: first }))).toBeGreaterThan(first);
  expect(() => logDocument(db, input({ kind: "form_answer", supersedesId: first }))).toThrow(/not an earlier form_answer/);
  expect(() => logDocument(db, input({ kind: "outreach_message", applicationId: 2, supersedesId: first }))).toThrow(/Application #2/);
});

test("every logged finding needs a resolution, createdAt must be UTC ISO, and a path must exist", () => {
  const db = navigator();
  expect(() => logDocument(db, input({ findings: [{ check: "unmatched-number", where: "b1", message: "m", resolution: " " }] }))).toThrow(/needs a resolution.*unmatched-number \(b1\)/);
  expect(() => logDocument(db, input({ createdAt: "2026-09-24 10:00" }))).toThrow(/UTC ISO/);
  expect(() => logDocument(db, input({ path: join(TMP, "missing.pdf") }))).toThrow(/no file at/);
});

test("markSent stamps sent_at once", () => {
  const db = navigator();
  const id = logDocument(db, input());
  markSent(db, id, "2026-09-24T11:00:00Z");
  expect(documentsFor(db, 1)).toEqual([{ id, kind: "form_answer", created_at: "2026-09-24T10:00:00Z", sent_at: "2026-09-24T11:00:00Z", supersedes_id: null }]);
  expect(() => markSent(db, id, "2026-09-24T12:00:00Z")).toThrow(/already marked sent/);
  expect(() => markSent(db, 999, "2026-09-24T12:00:00Z")).toThrow(/doesn't exist/);
});

test("standingApplication creates the standing prospect once and reuses it", () => {
  const db = navigator();
  const a = standingApplication(db, "linkedin", "2026-09-24T10:00:00Z");
  expect(standingApplication(db, "linkedin", "2026-09-25T10:00:00Z")).toBe(a);
  const b = standingApplication(db, "standalone_resume", "2026-09-24T10:00:00Z");
  expect(b).not.toBe(a);
  expect(db.query("SELECT company, job_title, status, job_url, created_at FROM applications WHERE id = ?").get(b)).toEqual({
    company: "(standalone)", job_title: "Standalone Resume", status: "prospect", job_url: null, created_at: "2026-09-24T10:00:00Z",
  });
  const c = standingApplication(db, "booking_page", "2026-12-25T02:24:00Z");
  expect([a, b]).not.toContain(c);
  expect(standingApplication(db, "booking_page", "2026-12-26T10:00:00Z")).toBe(c);
  expect(db.query("SELECT company, job_title FROM applications WHERE id = ?").get(c)).toEqual({ company: "Google Calendar", job_title: "Booking page" });
});

test("factsSnapshot takes each confirmed Fact's statement, ownership and numbers, and refuses an unconfirmed one", () => {
  const p = new Database(":memory:");
  createSchema(p);
  p.exec(COMPETENCY_SEED_SQL);
  p.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT')");
  p.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'w')");
  p.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  p.exec("INSERT INTO fact (statement, ownership, happened_precision) VALUES ('Enriched 13,000 records.', 'solo', 'within_experience'), ('Draft.', 'solo', 'within_experience')");
  p.exec("INSERT INTO fact_number (fact_id, label, value, unit, precision, basis) VALUES (1, 'records', 13000, 'records', 'exact', 'documented')");
  p.exec("UPDATE fact SET status = 'confirmed', readback_id = 1 WHERE id = 1");
  expect(factsSnapshot(p, [1, 1])).toEqual([
    { id: 1, statement: "Enriched 13,000 records.", ownership: "solo", numbers: [{ label: "records", value: 13000, unit: "records", precision: "exact", basis: "documented" }] },
  ]);
  expect(() => factsSnapshot(p, [2])).toThrow(/Fact 2 is not a confirmed Fact/);
});

// A Portfolio with nothing confirmed in it, and every survey Section empty.
function emptyPortfolio(): Database {
  const p = new Database(":memory:");
  createSchema(p);
  p.exec(COMPETENCY_SEED_SQL);
  return p;
}
function emptySurvey(): SectionVerdict[] {
  return SURVEY_SECTIONS.map((section) => ({ section, used: [], leftOut: [] }));
}

test("a Resume is logged only with a survey sectionSurvey() checked, stored with the row", () => {
  const db = navigator();
  expect(() => logDocument(db, input({ kind: "resume" }))).toThrow(/a Resume needs its Section survey/);
  expect(() => logDocument(db, input({ kind: "resume", sectionSurvey: emptySurvey() }))).toThrow(/a Resume needs its Section survey/);
  const p = surveyPortfolio();
  const survey = sectionSurvey(p, fullSurvey());
  const id = logDocument(db, input({ kind: "resume", sectionSurvey: survey }));
  expect(JSON.parse((db.query("SELECT section_survey FROM sent_document WHERE id = ?").get(id) as any).section_survey)).toEqual(fullSurvey());
  expect((db.query("SELECT section_survey FROM sent_document WHERE id = ?").get(logDocument(db, input())) as any).section_survey).toBeNull();
});

test("a Resume is logged with its whole Requirement map, one verdict per Requirement", () => {
  const db = navigator();
  const survey = () => sectionSurvey(surveyPortfolio(), fullSurvey());
  expect(() => logDocument(db, input({ kind: "resume", sectionSurvey: survey(), requirementMap: undefined }))).toThrow(/a Resume needs its Requirement map/);
  expect(() => logDocument(db, input({ kind: "resume", sectionSurvey: survey(), requirementMap: [] }))).toThrow(/a Resume needs its Requirement map/);
  const map = [
    { requirement: "CRM administration", verdict: "direct", facts: [234, 236] },
    { requirement: "Outbound sequencing", verdict: "adjacent", facts: [255] },
    { requirement: "HubSpot experience", verdict: "translated", facts: [6] },
    { requirement: "Salesforce", verdict: "gap", facts: [] },
  ] as const;
  const id = logDocument(db, input({ kind: "resume", sectionSurvey: survey(), requirementMap: [...map] }));
  expect(JSON.parse((db.query("SELECT requirement_map FROM sent_document WHERE id = ?").get(id) as any).requirement_map)).toEqual(map);
  expect((db.query("SELECT requirement_map FROM sent_document WHERE id = ?").get(logDocument(db, input({ requirementMap: undefined }))) as any).requirement_map).toBeNull();
});

test("a Requirement map names each Requirement once, backs every verdict but a Gap with Facts, and agrees with the translations", () => {
  const db = navigator();
  const bad = (requirementMap: any[]) => () => logDocument(db, input({ requirementMap }));
  expect(bad([{ requirement: "CRM", verdict: "strong", facts: [1] }, ...input().requirementMap!])).toThrow(/CRM: verdict must be direct, adjacent, translated or gap/);
  expect(bad([{ requirement: "CRM", verdict: "direct", facts: [] }, ...input().requirementMap!])).toThrow(/CRM: a direct verdict cites its Facts/);
  expect(bad([{ requirement: "Salesforce", verdict: "gap", facts: [3] }, ...input().requirementMap!.slice(0, 1)])).toThrow(/Salesforce: a Gap cites no Fact/);
  expect(bad([...input().requirementMap!, { requirement: "salesforce ", verdict: "gap", facts: [] }])).toThrow(/Salesforce appears twice/i);
  expect(bad([{ requirement: "  ", verdict: "gap", facts: [] }, ...input().requirementMap!])).toThrow(/a Requirement needs its text/);
  expect(bad(input().requirementMap!.filter((r) => r.verdict !== "translated"))).toThrow(/HubSpot experience is a translation but isn't mapped as translated/);
});

test("review choices are stored with the row, each with a reason and who decided", () => {
  const db = navigator();
  const choice = { workstreamId: 6, label: "Tender tracking system", status: "out" as const, reason: "too technical for sales roles", who: "job seeker" as const, facts: [10, 11] };
  const id = logDocument(db, input({ reviewChoices: [choice] }));
  expect(JSON.parse((db.query("SELECT review_choices FROM sent_document WHERE id = ?").get(id) as any).review_choices)).toEqual([choice]);
  expect((db.query("SELECT review_choices FROM sent_document WHERE id = ?").get(logDocument(db, input())) as any).review_choices).toBeNull();
  const bad = (over: object) => () => logDocument(db, input({ reviewChoices: [{ ...choice, ...over }] }));
  expect(bad({ reason: " " })).toThrow(/Tender tracking system: needs a reason/);
  expect(bad({ who: "someone" })).toThrow(/who must be the job seeker, a rule or Claude/);
  expect(bad({ status: "maybe" })).toThrow(/status must be in or out/);
  expect(bad({ workstreamId: null, facts: [] })).toThrow(/names a Workstream or its Facts/);
});

test("sectionSurvey needs every survey Section exactly once, an empty one included", () => {
  const p = emptyPortfolio();
  expect(sectionSurvey(p, emptySurvey())).toEqual(emptySurvey());
  const missing = emptySurvey().filter((v) => v.section !== "Projects and Papers" && v.section !== "Skills and Tools");
  expect(() => sectionSurvey(p, missing)).toThrow(/Section survey is missing: Projects and Papers, Skills and Tools/);
  expect(() => sectionSurvey(p, [...emptySurvey(), { section: "Experience", used: [], leftOut: [] }])).toThrow(/Experience appears twice/);
});

// A Portfolio holding one confirmed Experience per kind-derived Section
// (ids 1-5, Facts 1-5 in order), plus Skill 1 shown by Fact 1.
function surveyPortfolio(): Database {
  const p = emptyPortfolio();
  const kinds = ["job", "project", "education", "position", "achievement"];
  kinds.forEach((kind, i) => {
    const n = i + 1;
    p.exec(`INSERT INTO experience (kind, org, title) VALUES ('${kind}', 'Org ${n}', 'T ${n}')`);
    p.exec(`INSERT INTO chunk (experience_id, raw_text) VALUES (${n}, 'w')`);
    p.exec(`INSERT INTO readback (chunk_id, confirmed_at) VALUES (${n}, '2026-09-24T00:00:00Z')`);
    p.exec(`INSERT INTO fact (statement, ownership, happened_precision) VALUES ('Fact ${n}.', 'solo', 'within_experience')`);
    p.exec(`INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (${n}, ${n}, 'q')`);
    p.exec(`UPDATE fact SET status = 'confirmed', readback_id = ${n} WHERE id = ${n}`);
  });
  p.exec("INSERT INTO skill (name, kind) VALUES ('CRM data hygiene', 'skill')");
  p.exec("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, 1)");
  return p;
}

function fullSurvey(): SectionVerdict[] {
  return [
    { section: "Experience", used: [1], leftOut: [] },
    { section: "Projects and Papers", used: [], leftOut: [{ id: 2, reason: "too thin", facts: [2] }] },
    { section: "Education", used: [3], leftOut: [] },
    { section: "Leadership & Activities", used: [5], leftOut: [{ id: 4, reason: "no trait or outlier path for this role", facts: [4] }] },
    { section: "Skills and Tools", used: [1], leftOut: [] },
  ];
}

test("sectionSurvey passes a survey that accounts for every confirmed Experience and Skill, in Section order", () => {
  const p = surveyPortfolio();
  expect(sectionSurvey(p, [...fullSurvey()].reverse())).toEqual(fullSurvey());
});

test("sectionSurvey refuses an Experience or Skill left unaccounted for, misplaced, or counted twice", () => {
  const p = surveyPortfolio();
  const skipped = fullSurvey();
  skipped[1] = { section: "Projects and Papers", used: [], leftOut: [] };
  skipped[4] = { section: "Skills and Tools", used: [], leftOut: [] };
  expect(() => sectionSurvey(p, skipped)).toThrow(/Projects and Papers: #2 not surveyed; Skills and Tools: #1 not surveyed/);
  const misplaced = fullSurvey();
  misplaced[0] = { section: "Experience", used: [1, 3], leftOut: [] };
  expect(() => sectionSurvey(p, misplaced)).toThrow(/Experience: #3 isn't a confirmed entry of this Section/);
  const twice = fullSurvey();
  twice[0] = { section: "Experience", used: [1], leftOut: [{ id: 1, reason: "too thin", facts: [1] }] };
  expect(() => sectionSurvey(p, twice)).toThrow(/Experience: #1 is both used and left out/);
});

test("everything left out carries a reason resting on that entry's own Facts", () => {
  const p = surveyPortfolio();
  const wrong = fullSurvey();
  wrong[1] = { section: "Projects and Papers", used: [], leftOut: [{ id: 2, reason: " ", facts: [3] }] };
  wrong[3] = { section: "Leadership & Activities", used: [5], leftOut: [{ id: 4, reason: "Gap", facts: [] }] };
  expect(() => sectionSurvey(p, wrong)).toThrow(
    /Projects and Papers: #2 needs a reason; Projects and Papers: #2's reason cites Fact 3, which isn't one of its confirmed Facts; Leadership & Activities: #4 has confirmed Facts \(4\): cite the ones behind its reason/,
  );
});

test("an entry with no confirmed Facts is left out without citing one", () => {
  const p = surveyPortfolio();
  p.exec("INSERT INTO experience (kind, org, title) VALUES ('project', 'Org 6', 'Draft only')");
  const bare = fullSurvey();
  bare[1] = { section: "Projects and Papers", used: [], leftOut: [{ id: 2, reason: "too thin", facts: [2] }, { id: 6, reason: "no confirmed Facts yet", facts: [] }] };
  expect(sectionSurvey(p, bare)[1]).toEqual(bare[1]);
});

test("log.ts reads the Portfolio through builder_* views only", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "log.ts"));
});

// A navigator.db holding an india Base Resume citing Facts 6 and 234, superseded
// once, and an international one; returns the current india base's id.
function withBase(db: Database): { india: number; old: number } {
  const standing = standingApplication(db, "standalone_resume", "2026-10-01T10:00:00Z");
  const pdf = (name: string) => {
    const p = join(TMP, name);
    writeFileSync(p, name);
    return p;
  };
  const base = (path: string, supersedesId?: number) =>
    logDocument(db, input({
      applicationId: standing, kind: "resume", path, supersedesId, createdAt: "2026-10-01T10:00:00Z",
      factsSnapshot: [6, 234].map((id) => ({ id, statement: `Fact ${id}.`, ownership: "solo", numbers: [] })),
      sectionSurvey: sectionSurvey(emptyPortfolio(), emptySurvey()),
    }));
  const old = base(pdf("gtm-engineering-base-india_n_1.pdf"));
  const india = base(pdf("gtm-engineering-base-india_n_2.pdf"), old);
  base(pdf("gtm-engineering-base-international_n_2.pdf"));
  return { india, old };
}

const fitCheck = [
  { requirement: "CRM administration", verdict: "direct", facts: [234], onBase: true },
  { requirement: "HubSpot experience", verdict: "translated", facts: [6], onBase: true },
  { requirement: "Event marketing", verdict: "adjacent", facts: [300], onBase: false },
  { requirement: "Salesforce admin certification", verdict: "gap", facts: [], onBase: false },
] as const;

test("currentBase finds the newest unsuperseded Base Resume per market", () => {
  const db = navigator();
  expect(() => currentBase(db, "india")).toThrow(/no current india Base Resume/);
  const { india } = withBase(db);
  expect(currentBase(db, "india").id).toBe(india);
  expect(currentBase(db, "international").path).toContain("gtm-engineering-base-international");
});

test("currentBase finds a base finalized in place under data/resumes/current/", () => {
  const db = navigator();
  const { india } = withBase(db);
  mkdirSync(join(TMP, "current"), { recursive: true });
  const path = join(TMP, "current", "gtm-engineering-india.pdf");
  writeFileSync(path, "rebuilt");
  const rebuilt = logDocument(db, input({
    applicationId: currentBaseApp(db), kind: "resume", path, supersedesId: india, createdAt: "2026-10-08T10:00:00Z",
    factsSnapshot: [{ id: 6, statement: "Fact 6.", ownership: "solo", numbers: [] }],
    sectionSurvey: sectionSurvey(emptyPortfolio(), emptySurvey()),
  }));
  expect(currentBase(db, "india").id).toBe(rebuilt);
  expect(currentBase(db, "international").path).toContain("gtm-engineering-base-international");
});

test("currentBase finds a base under its recruiter-facing name, I for India and G for international", () => {
  const db = navigator();
  const { india } = withBase(db);
  mkdirSync(join(TMP, "current"), { recursive: true });
  const log = (name: string, supersedesId?: number) => {
    const path = join(TMP, "current", name);
    writeFileSync(path, name);
    return logDocument(db, input({
      applicationId: currentBaseApp(db), kind: "resume", path, supersedesId, createdAt: "2026-10-29T10:00:00Z",
      factsSnapshot: [{ id: 6, statement: "Fact 6.", ownership: "solo", numbers: [] }],
      sectionSurvey: sectionSurvey(emptyPortfolio(), emptySurvey()),
    }));
  };
  const i = log("Navaneeth-Joypal-Resume-I.pdf", india);
  expect(currentBase(db, "india").id).toBe(i);
  expect(currentBase(db, "international").path).toContain("gtm-engineering-base-international");
  const g = log("Navaneeth-Joypal-Resume-G.pdf");
  expect(currentBase(db, "international").id).toBe(g);
});

test("currentBase returns what a Fit check judges against", () => {
  const db = navigator();
  withBase(db);
  const base = currentBase(db, "india");
  expect(base.facts_snapshot.map((f) => f.id)).toEqual([6, 234]);
  expect(base.section_survey).toEqual(sectionSurvey(emptyPortfolio(), emptySurvey()));
  expect(Array.isArray(base.requirement_map)).toBe(true);
});

test("sendBase copies the Base Resume onto the Job's Application, sent, with the Job's Fit check", () => {
  const db = navigator();
  const { india } = withBase(db);
  const id = sendBase(db, { applicationId: 1, baseId: india, fitCheck: [...fitCheck], sentAt: "2026-10-07T09:00:00Z" });
  const [copy, base] = [id, india].map((i) => db.query("SELECT * FROM sent_document WHERE id = ?").get(i) as any);
  for (const col of ["kind", "created_at", "path", "sha256", "body", "content", "facts_snapshot", "framings", "findings", "limits_checked", "section_survey"]) expect(copy[col]).toBe(base[col]);
  expect(copy.application_id).toBe(1);
  expect(copy.sent_at).toBe("2026-10-07T09:00:00Z");
  expect(copy.supersedes_id).toBeNull();
  expect(JSON.parse(copy.requirement_map)).toEqual(fitCheck);
  expect(JSON.parse(copy.gaps)).toEqual(["Salesforce admin certification"]);
  expect(JSON.parse(copy.translations)).toEqual([]);
  expect(copy.note).toBe(`Base Resume #${india} sent as-is`);
  expect(leftOffBase(db)).toEqual([{ sendId: id, company: "Signzy", jobTitle: "GTM Associate", requirement: "Event marketing", facts: [300] }]);
});

test("sendBase sends only the current base, to a Job, with an honest Fit check", () => {
  const db = navigator();
  const { india, old } = withBase(db);
  const send = (over: object) => () => sendBase(db, { applicationId: 1, baseId: india, fitCheck: [...fitCheck], sentAt: "2026-10-07T09:00:00Z", ...over });
  expect(send({ baseId: old })).toThrow(/is superseded: send the current one/);
  expect(send({ baseId: logDocument(db, input()) })).toThrow(/is not a Base Resume/);
  expect(send({ applicationId: currentBaseApp(db) })).toThrow(/sent to a Job's Application/);
  expect(send({ applicationId: 99 })).toThrow(/no Application #99/);
  expect(send({ fitCheck: [] })).toThrow(/needs its Fit check/);
  expect(send({ sentAt: "2026-10-07" })).toThrow(/UTC ISO/);
  expect(send({ fitCheck: [{ requirement: "Event marketing", verdict: "adjacent", facts: [300], onBase: true }] })).toThrow(/Fact 300 isn't on the base/);
  expect(send({ fitCheck: [{ requirement: "CRM administration", verdict: "direct", facts: [234], onBase: false }] })).toThrow(/every Fact it cites is on the base/);
  expect(send({ fitCheck: [{ requirement: "Salesforce", verdict: "gap", facts: [], onBase: true }] })).toThrow(/a Gap is never on the base/);
  expect(db.query("SELECT COUNT(*) AS n FROM sent_document WHERE application_id = 1 AND kind = 'resume'").get()).toEqual({ n: 0 });
});

function currentBaseApp(db: Database): number {
  return standingApplication(db, "standalone_resume", "2026-10-01T10:00:00Z");
}

// A freelance.db holding one Upwork profile (#1) and one Proposal (#1).
function freelanceDb(): Database {
  const f = new Database(":memory:");
  f.exec("PRAGMA foreign_keys = ON");
  migrateFreelance(f);
  const profile = addPlatformProfile(f, { platform: "upwork", url: "https://www.upwork.com/freelancers/~01", now: "2026-09-28T06:00:00Z" });
  const gig = recordGig(f, { platform: "upwork", url: "https://www.upwork.com/jobs/~01", title: "Clean our Pipedrive", now: "2026-09-28T06:00:00Z" });
  openProposal(f, { gigId: gig, platformProfileId: profile, now: "2026-09-28T06:00:00Z" });
  return f;
}

const freelanceInput = (over: Partial<SentDocumentInput>) =>
  input({ applicationId: undefined, gaps: [], translations: [], framings: [], ...over });

test("standingDocuments lists the current version of each standing public Document, and nothing tied to one Job or Proposal", () => {
  const db = navigator();
  const f = freelanceDb();
  const linkedin = standingApplication(db, "linkedin", "2026-09-24T10:00:00Z");
  const resume = standingApplication(db, "standalone_resume", "2026-09-24T10:00:00Z");
  const li1 = logDocument(db, input({ applicationId: linkedin, kind: "linkedin_copy", createdAt: "2026-09-25T10:00:00Z" }));
  const li2 = logDocument(db, input({ applicationId: linkedin, kind: "linkedin_copy", createdAt: "2026-09-26T10:00:00Z", supersedesId: li1 }));
  const cv = logDocument(db, input({ applicationId: resume, kind: "resume", createdAt: "2026-09-25T10:00:00Z", sectionSurvey: sectionSurvey(emptyPortfolio(), emptySurvey()) }));
  const p1 = logDocument(db, freelanceInput({ kind: "platform_profile", platformProfileId: 1, freelance: f, createdAt: "2026-09-28T08:00:00Z" }));
  const p2 = logDocument(db, freelanceInput({ kind: "platform_profile", platformProfileId: 1, freelance: f, createdAt: "2026-09-28T09:00:00Z", supersedesId: p1 }));
  logDocument(db, freelanceInput({ kind: "proposal_letter", proposalId: 1, freelance: f }));
  logDocument(db, input({ applicationId: 1, kind: "form_answer" }));
  expect(standingDocuments(db).map((d) => [d.id, d.surface])).toEqual([
    [li2, "LinkedIn"],
    [cv, "Standalone Resume"],
    [p2, "Platform profile #1"],
  ]);
});

test("a Proposal letter is logged against its Proposal, a Platform profile against its platform profile", () => {
  const db = navigator();
  const f = freelanceDb();
  const letter = logDocument(db, freelanceInput({ kind: "proposal_letter", proposalId: 1, freelance: f }));
  const profile = logDocument(db, freelanceInput({ kind: "platform_profile", platformProfileId: 1, freelance: f }));
  expect(db.query("SELECT kind, application_id, proposal_id, platform_profile_id FROM sent_document WHERE id IN (?, ?) ORDER BY id").all(letter, profile)).toEqual([
    { kind: "proposal_letter", application_id: null, proposal_id: 1, platform_profile_id: null },
    { kind: "platform_profile", application_id: null, proposal_id: null, platform_profile_id: 1 },
  ]);
  expect(logDocument(db, freelanceInput({ kind: "platform_profile", platformProfileId: 1, supersedesId: profile, freelance: f }))).toBeGreaterThan(profile);
});

test("each kind belongs to exactly its own target, and a freelance target must exist", () => {
  const db = navigator();
  const f = freelanceDb();
  expect(() => logDocument(db, freelanceInput({ kind: "proposal_letter", freelance: f }))).toThrow(/a proposal_letter is logged against a Proposal/);
  expect(() => logDocument(db, freelanceInput({ kind: "proposal_letter", proposalId: 1, applicationId: 1, freelance: f }))).toThrow(/a proposal_letter is logged against a Proposal/);
  expect(() => logDocument(db, freelanceInput({ kind: "platform_profile", proposalId: 1, freelance: f }))).toThrow(/a platform_profile is logged against a platform profile/);
  expect(() => logDocument(db, input({ proposalId: 1, freelance: f }))).toThrow(/a form_answer is logged against an Application/);
  expect(() => logDocument(db, freelanceInput({ kind: "proposal_letter", proposalId: 9, freelance: f }))).toThrow(/no Proposal #9 in freelance.db/);
  expect(() => logDocument(db, freelanceInput({ kind: "platform_profile", platformProfileId: 9, freelance: f }))).toThrow(/no platform profile #9 in freelance.db/);
});

test("a send removes that Document's Draft from the Job's folder and leaves the others (#774)", () => {
  const root = join(TMP, "drafts-root");
  mkdirSync(join(root, "job-1"), { recursive: true });
  mkdirSync(join(root, "job-2"), { recursive: true });
  for (const f of ["q1.json", "q2.json"]) writeFileSync(join(root, "job-1", f), "{}");
  writeFileSync(join(root, "job-2", "q1.json"), "{}");
  const db = navigator();
  markSent(db, logDocument(db, input()), "2026-09-24T11:00:00Z", { draftsRoot: root, draft: "q1.json" });
  expect(readdirSync(join(root, "job-1"))).toEqual(["q2.json"]);
  expect(existsSync(join(root, "job-2", "q1.json"))).toBe(true);
});
