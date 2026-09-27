// Tests for scripts/documents/log.ts: logging a Sent Document against its
// Application, with what it claimed and what backed it.
import { test, expect, afterAll } from "bun:test";
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, SENT_DOCUMENT_SQL } from "./schema";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../portfolio/schema";
import { logDocument, markSent, factsSnapshot, standingApplication, documentsFor, type SentDocumentInput } from "./log";
import { assertNoBaseTableAccess } from "../../resume/access-contract";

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
    ...over,
  };
}

test("logDocument writes one row with every field, and a file's sha256", () => {
  const db = navigator();
  const pdf = join(TMP, "r.pdf");
  writeFileSync(pdf, "pdf bytes");
  const id = logDocument(db, input({ kind: "resume", path: pdf, note: "v1" }));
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
});

test("factsSnapshot takes each confirmed Fact's statement, ownership and numbers, and refuses an unconfirmed one", () => {
  const p = new Database(":memory:");
  p.exec(SCHEMA_SQL);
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

test("log.ts reads the Portfolio through builder_* views only", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "log.ts"));
});
