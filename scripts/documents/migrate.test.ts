// Tests for scripts/documents/migrate.ts: bringing navigator.db up to
// scripts/documents/schema.ts without losing a row.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { migrate } from "./migrate";
import { APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, MARKET_SQL, SENT_DOCUMENT_SQL } from "./schema";

// navigator.db's applications and build_log exactly as they stood on
// 2026-09-24 (main = cac2b7f), bugged timestamp defaults included.
const LEGACY_SQL = `
CREATE TABLE applications (
  id           INTEGER PRIMARY KEY,
  job_url      TEXT NOT NULL,
  apply_url    TEXT,
  company      TEXT NOT NULL,
  job_title    TEXT NOT NULL,
  location     TEXT,
  ats          TEXT,
  source       TEXT,
  status       TEXT NOT NULL DEFAULT 'applied'
    CHECK (status IN ('applied','screening','interview','offer','rejected','withdrawn','no_response','skipped')),
  skip_reason  TEXT,
  applied_at   TEXT,
  resume_path  TEXT,
  salary_asked TEXT,
  notes        TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-0T%H:%M:%SZ','now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
CREATE TRIGGER applications_touch AFTER UPDATE ON applications
  BEGIN UPDATE applications SET updated_at = strftime('%Y-%m-0T%H:%M:%SZ','now') WHERE id = NEW.id; END;
CREATE TABLE build_log (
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
INSERT INTO applications (id, job_url, company, job_title, status, applied_at, resume_path, created_at, updated_at) VALUES
  (1, 'https://example.com/job/1', 'EcoCeres', 'Sales Analyst', 'applied', '2026-09-20T12:59:02Z', 'F:\\navigator\\cv.pdf', '2026-09-20T13:12:08Z', '2026-09-20T13:12:08Z'),
  (2, 'https://example.com/job/2', 'GenTwo', 'Customer Data Specialist', 'skipped', NULL, NULL, '2026-09-20T13:12:08Z', '2026-09-20T13:12:08Z');
INSERT INTO build_log (id, created_at, name, target, application_id, selection, facts_snapshot, report, pdf_path, pdf_sha256, pages, template_dirty, tectonic_version, tectonic_bundle)
  VALUES (1, '2026-09-22T15:22:26Z', 'x', 'y', 1, '{}', '[]', '{}', 'p.pdf', 'abc', 1, 0, '0.17.0', 'v33');
`;

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

function legacy(): Database {
  const db = new Database(":memory:");
  db.exec(LEGACY_SQL);
  return db;
}

function addDocumentFor(db: Database, applicationId: number): number {
  return (db.query(
    `INSERT INTO sent_document (application_id, kind, created_at, body, content, facts_snapshot, framings, findings, gaps, translations, limits_checked)
     VALUES (?, 'resume', '2026-09-24T10:00:00Z', 'text', '{}', '[]', '[]', '[]', '[]', '[]', '[]') RETURNING id`,
  ).get(applicationId) as { id: number }).id;
}
const addDocument = (db: Database) => addDocumentFor(db, 1);

test("migrate adds 'prospect', sent_document and company_url, keeps every row, and build_log still points at its Application", () => {
  const db = legacy();
  const before = db.query("SELECT * FROM applications ORDER BY id").all();
  expect(migrate(db)).toEqual(["applications: added status 'prospect'", "created sent_document", "created posting_share and posting_need", "created need_dropped", "created market_code, market_posting and market_need", "created market_review", "created question and answer_version", "created job_scorecard", "created contacts", "applications: stage set on 2 open jobs", "created review_findings"]);
  // db.query() caches by SQL text; re-running the identical "before" query on
  // the same connection after applications was dropped and rebuilt with an
  // extra column returns stale, misaligned column data (a bun:sqlite
  // caveat), so the post-migrate read uses db.prepare() instead.
  const after = db.prepare("SELECT * FROM applications ORDER BY id").all() as Record<string, unknown>[];
  // kind and stage are new (#1259), and setting stage touches updated_at
  expect(after.map(({ company_url, kind, stage, updated_at, ...rest }) => rest)).toEqual(before.map(({ updated_at, ...rest }: any) => rest));
  expect(after.every((r) => r.company_url === null)).toBe(true);
  expect(db.query("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(db.query("SELECT a.company FROM build_log b JOIN applications a ON a.id = b.application_id").get()).toEqual({ company: "EcoCeres" });
});

test("a second migrate changes nothing", () => {
  const db = legacy();
  migrate(db);
  const schema = db.query("SELECT sql FROM sqlite_master ORDER BY name").all();
  expect(migrate(db)).toEqual([]);
  expect(db.query("SELECT sql FROM sqlite_master ORDER BY name").all()).toEqual(schema);
});

test("after migrate, only an applied Application needs a job_url: an outreach with none can still reach an outcome", () => {
  const db = legacy();
  migrate(db);
  const id = (db.query("INSERT INTO applications (company, job_title, status) VALUES ('Acme', 'Outreach: Head of Growth', 'prospect') RETURNING id").get() as { id: number }).id;
  for (const status of ["no_response", "rejected", "interview", "skipped"]) {
    db.query("UPDATE applications SET status = ? WHERE id = ?").run(status, id);
  }
  expect(() => db.query("UPDATE applications SET status = 'applied' WHERE id = ?").run(id)).toThrow(/CHECK constraint/);
  expect(() => db.exec("INSERT INTO applications (company, job_title, status) VALUES ('Acme', 'Analyst', 'applied')")).toThrow(/CHECK constraint/);
});

test("a db already migrated under the first rule (job_url required unless prospect) is rebuilt to the new one, keeping every row", () => {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const firstRule = APPLICATIONS_SQL.replace(/CHECK \(job_url[^)]*\)/, "CHECK (job_url IS NOT NULL OR status = 'prospect')");
  expect(firstRule).toContain("OR status = 'prospect')");
  db.exec(firstRule);
  db.exec(APPLICATIONS_TOUCH_SQL);
  for (const sql of SENT_DOCUMENT_SQL) db.exec(sql);
  db.exec("INSERT INTO applications (id, job_url, company, job_title, status, created_at, updated_at) VALUES (6, NULL, 'The Global Talent Co.', 'GTM Engineer', 'prospect', '2026-09-24T10:00:00Z', '2026-09-24T10:00:00Z')");
  addDocumentFor(db, 6);
  const before = db.query("SELECT * FROM applications ORDER BY id").all();
  expect(migrate(db)).toEqual(["applications: job_url required only when applied", "created posting_share and posting_need", "created need_dropped", "created market_code, market_posting and market_need", "created market_review", "created question and answer_version", "created job_scorecard", "created contacts", "applications: stage set on 2 open jobs", "created review_findings"]);
  expect(db.prepare("SELECT * FROM applications ORDER BY id").all().map(({ kind, stage, updated_at, ...rest }: any) => rest)).toEqual(before.map(({ kind, stage, updated_at, ...rest }: any) => rest));
  expect(db.query("PRAGMA foreign_key_check").all()).toEqual([]);
  db.exec("UPDATE applications SET status = 'no_response' WHERE id = 6");
  expect(migrate(db)).toEqual([]);
});

test("applications without company_url gains it on migrate, keeping every row", () => {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const withoutCompanyUrl = APPLICATIONS_SQL.replace("\n  company_url  TEXT,", "");
  expect(withoutCompanyUrl).not.toContain("company_url");
  db.exec(withoutCompanyUrl);
  db.exec(APPLICATIONS_TOUCH_SQL);
  for (const sql of SENT_DOCUMENT_SQL) db.exec(sql);
  db.exec("INSERT INTO applications (id, company, job_title, status, created_at, updated_at) VALUES (7, 'Swish Club', 'GTM Intern', 'prospect', '2026-09-27T10:00:00Z', '2026-09-27T10:00:00Z')");
  addDocumentFor(db, 7);
  const before = db.query("SELECT id, job_url, apply_url, company, job_title, status FROM applications ORDER BY id").all();
  expect(migrate(db)).toEqual(["applications: added company_url", "created posting_share and posting_need", "created need_dropped", "created market_code, market_posting and market_need", "created market_review", "created question and answer_version", "created job_scorecard", "created contacts", "applications: stage set on 2 open jobs", "created review_findings"]);
  expect(db.query("SELECT id, job_url, apply_url, company, job_title, status FROM applications ORDER BY id").all()).toEqual(before);
  db.query("UPDATE applications SET company_url = 'https://example.com' WHERE id = 7").run();
  expect(db.query("SELECT company_url FROM applications WHERE id = 7").get()).toEqual({ company_url: "https://example.com" });
  expect(migrate(db)).toEqual([]);
});

test("after migrate, created_at and updated_at default to a real UTC ISO time", () => {
  const db = legacy();
  migrate(db);
  const id = (db.query("INSERT INTO applications (company, job_title, status) VALUES ('Acme', 'Analyst', 'prospect') RETURNING id").get() as { id: number }).id;
  db.query("UPDATE applications SET notes = 'x' WHERE id = ?").run(id);
  const row = db.query("SELECT created_at, updated_at FROM applications WHERE id = ?").get(id) as { created_at: string; updated_at: string };
  expect(row.created_at).toMatch(ISO);
  expect(row.updated_at).toMatch(ISO);
});

test("sent_document is append-only: sent_at is set once, nothing else is edited, nothing is deleted", () => {
  const db = legacy();
  migrate(db);
  const id = addDocument(db);
  db.query("UPDATE sent_document SET sent_at = '2026-09-24T11:00:00Z' WHERE id = ?").run(id);
  expect(() => db.query("UPDATE sent_document SET sent_at = '2026-09-24T12:00:00Z' WHERE id = ?").run(id)).toThrow(/already set/);
  expect(() => db.query("UPDATE sent_document SET body = 'edited' WHERE id = ?").run(id)).toThrow(/never edited/);
  expect(() => db.query("DELETE FROM sent_document WHERE id = ?").run(id)).toThrow(/never removed/);
});

test("sent_document refuses a kind that isn't a Sent Document", () => {
  const db = legacy();
  migrate(db);
  expect(() =>
    db.exec(`INSERT INTO sent_document (application_id, kind, created_at, body, content, facts_snapshot, framings, findings, gaps, translations, limits_checked)
             VALUES (1, 'story_card', '2026-09-24T10:00:00Z', 't', '{}', '[]', '[]', '[]', '[]', '[]', '[]')`),
  ).toThrow(/CHECK constraint/);
});

test("a sent_document from before the Section survey gains section_survey, keeps its rows, and freezes the new column", () => {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  // Before the survey there was no Requirement map or review choices either.
  const beforeSurvey = SENT_DOCUMENT_SQL.map((sql) =>
    sql.replace(/\n  (section_survey|requirement_map|review_choices) [^\n]*/g, "").replace(", section_survey, requirement_map, review_choices ON", " ON"),
  );
  expect(beforeSurvey.join()).not.toMatch(/section_survey|requirement_map|review_choices/);
  for (const sql of beforeSurvey) db.exec(sql);
  db.exec("INSERT INTO applications (id, company, job_title, status) VALUES (1, 'Signzy', 'GTM Associate', 'prospect')");
  const id = addDocument(db);
  const before = db.query("SELECT * FROM sent_document").all();
  expect(migrate(db)).toEqual(["sent_document: added section_survey", "sent_document: added requirement_map", "sent_document: added review_choices", "created posting_share and posting_need", "created need_dropped", "created market_code, market_posting and market_need", "created market_review", "created question and answer_version", "created job_scorecard", "created contacts", "applications: stage set on 2 open jobs", "created review_findings"]);
  expect(db.prepare("SELECT * FROM sent_document").all()).toEqual((before as object[]).map((r) => ({ ...r, section_survey: null, requirement_map: null, review_choices: null })));
  expect(() => db.query("UPDATE sent_document SET section_survey = '[]' WHERE id = ?").run(id)).toThrow(/never edited/);
  expect(migrate(db)).toEqual([]);
});

test("a sent_document from before the Requirement map gains requirement_map, keeps its rows, and freezes the new column", () => {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  const beforeMap = SENT_DOCUMENT_SQL.map((sql) => sql.replace(/\n  (requirement_map|review_choices) [^\n]*/g, "").replace(", requirement_map, review_choices ON", " ON"));
  expect(beforeMap.join()).not.toMatch(/requirement_map|review_choices/);
  for (const sql of beforeMap) db.exec(sql);
  db.exec("INSERT INTO applications (id, company, job_title, status) VALUES (1, 'Signzy', 'GTM Associate', 'prospect')");
  const id = addDocument(db);
  const before = db.query("SELECT * FROM sent_document").all();
  expect(migrate(db)).toEqual(["sent_document: added requirement_map", "sent_document: added review_choices", "created posting_share and posting_need", "created need_dropped", "created market_code, market_posting and market_need", "created market_review", "created question and answer_version", "created job_scorecard", "created contacts", "applications: stage set on 2 open jobs", "created review_findings"]);
  expect(db.prepare("SELECT * FROM sent_document").all()).toEqual((before as object[]).map((r) => ({ ...r, requirement_map: null, review_choices: null })));
  expect(() => db.query("UPDATE sent_document SET requirement_map = '[]' WHERE id = ?").run(id)).toThrow(/never edited/);
  expect(migrate(db)).toEqual([]);
});

test("a sent_document from before the review page gains review_choices, keeps its rows, and freezes the new column", () => {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  const beforeReview = SENT_DOCUMENT_SQL.map((sql) => sql.replace(/\n  review_choices [^\n]*/, "").replace(", review_choices ON", " ON"));
  expect(beforeReview.join()).not.toContain("review_choices");
  for (const sql of beforeReview) db.exec(sql);
  db.exec("INSERT INTO applications (id, company, job_title, status) VALUES (1, 'Signzy', 'GTM Associate', 'prospect')");
  const id = addDocument(db);
  const before = db.query("SELECT * FROM sent_document").all();
  expect(migrate(db)).toEqual(["sent_document: added review_choices", "created posting_share and posting_need", "created need_dropped", "created market_code, market_posting and market_need", "created market_review", "created question and answer_version", "created job_scorecard", "created contacts", "applications: stage set on 2 open jobs", "created review_findings"]);
  expect(db.prepare("SELECT * FROM sent_document").all()).toEqual((before as object[]).map((r) => ({ ...r, review_choices: null })));
  expect(() => db.query("UPDATE sent_document SET review_choices = '[]' WHERE id = ?").run(id)).toThrow(/never edited/);
  expect(migrate(db)).toEqual([]);
});

// sent_document exactly as it stood before the freelance kinds (main = 5713649).
const PRE_FREELANCE_SENT_DOCUMENT_SQL = [
  `CREATE TABLE sent_document (
  id              INTEGER PRIMARY KEY,
  application_id  INTEGER NOT NULL REFERENCES applications(id),
  kind            TEXT NOT NULL CHECK (kind IN ('resume','cover_letter','form_answer','outreach_message','linkedin_copy','case_study')),
  created_at      TEXT NOT NULL,
  sent_at         TEXT,
  supersedes_id   INTEGER REFERENCES sent_document(id),
  path            TEXT,
  sha256          TEXT,
  body            TEXT NOT NULL,
  content         TEXT NOT NULL,
  facts_snapshot  TEXT NOT NULL,
  framings        TEXT NOT NULL,
  findings        TEXT NOT NULL,
  gaps            TEXT NOT NULL,
  translations    TEXT NOT NULL,
  limits_checked  TEXT NOT NULL,
  note            TEXT,
  section_survey  TEXT,
  CHECK ((path IS NULL) = (sha256 IS NULL))
)`,
  `CREATE TRIGGER sent_document_frozen BEFORE UPDATE OF id, application_id, kind, created_at, supersedes_id, path, sha256, body, content, facts_snapshot, framings, findings, gaps, translations, limits_checked, note, section_survey ON sent_document
  BEGIN SELECT RAISE(ABORT, 'a logged Document is never edited: log a new one that supersedes it'); END`,
  `CREATE TRIGGER sent_document_sent_once BEFORE UPDATE OF sent_at ON sent_document WHEN OLD.sent_at IS NOT NULL
  BEGIN SELECT RAISE(ABORT, 'sent_at is already set'); END`,
  `CREATE TRIGGER sent_document_kept BEFORE DELETE ON sent_document
  BEGIN SELECT RAISE(ABORT, 'a logged Document is never removed'); END`,
];

function preFreelance(): Database {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  for (const sql of PRE_FREELANCE_SENT_DOCUMENT_SQL) db.exec(sql);
  db.exec("CREATE TABLE profile (id INTEGER PRIMARY KEY, full_name TEXT NOT NULL)");
  db.exec("INSERT INTO applications (id, company, job_title, status) VALUES (1, 'Signzy', 'GTM Associate', 'prospect')");
  const first = addDocument(db);
  db.query(
    `INSERT INTO sent_document (application_id, kind, created_at, supersedes_id, body, content, facts_snapshot, framings, findings, gaps, translations, limits_checked)
     VALUES (1, 'resume', '2026-09-25T10:00:00Z', ?, 'text 2', '{}', '[]', '[]', '[]', '[]', '[]', '[]')`,
  ).run(first);
  db.exec(`UPDATE sent_document SET sent_at = '2026-09-24T11:00:00Z' WHERE id = ${first}`);
  return db;
}

const freelanceRow = (kind: string, column: string) =>
  `INSERT INTO sent_document (${column}, kind, created_at, body, content, facts_snapshot, framings, findings, gaps, translations, limits_checked)
   VALUES (1, '${kind}', '2026-09-28T10:00:00Z', 't', '{}', '[]', '[]', '[]', '[]', '[]', '[]')`;

test("a pre-freelance sent_document is rebuilt for Proposals and platform profiles, keeping every row and its rules; profile gains languages and the optional form fields", () => {
  const db = preFreelance();
  const before = db.query("SELECT * FROM sent_document ORDER BY id").all();
  expect(migrate(db)).toEqual(["sent_document: can belong to a Proposal or a platform profile", "profile: added languages", "profile: added pronouns, gender, race, hispanic_latino, veteran_status, sms_consent, remote_ok, contractor_ok", "created posting_share and posting_need", "created need_dropped", "created market_code, market_posting and market_need", "created market_review", "created question and answer_version", "created job_scorecard", "created contacts", "applications: stage set on 2 open jobs", "created review_findings"]);
  expect(db.prepare("SELECT * FROM sent_document ORDER BY id").all()).toEqual(
    (before as object[]).map((r) => ({ ...r, proposal_id: null, platform_profile_id: null, requirement_map: null, review_choices: null })),
  );
  expect(db.query("PRAGMA foreign_key_check").all()).toEqual([]);
  db.exec(freelanceRow("proposal_letter", "proposal_id"));
  db.exec(freelanceRow("platform_profile", "platform_profile_id"));
  expect(() => db.exec(freelanceRow("proposal_letter", "application_id"))).toThrow(/CHECK constraint/);
  expect(() => db.exec(freelanceRow("resume", "proposal_id"))).toThrow(/CHECK constraint/);
  expect(() => db.exec(freelanceRow("platform_profile", "proposal_id"))).toThrow(/CHECK constraint/);
  expect(() => db.exec("UPDATE sent_document SET proposal_id = 2 WHERE kind = 'proposal_letter'")).toThrow(/never edited/);
  expect(() => db.exec("UPDATE sent_document SET sent_at = '2026-09-28T12:00:00Z' WHERE id = 1")).toThrow(/already set/);
  expect(() => db.exec("DELETE FROM sent_document WHERE id = 1")).toThrow(/never removed/);
  db.exec(`UPDATE profile SET languages = '[{"language":"English","level":"Fluent"}]'`);
  expect(migrate(db)).toEqual([]);
});

test("a db with Shares but no market sample gains market_code, market_posting and market_need; a Share can be counted in the sample and a wording is never edited", () => {
  const db = legacy();
  migrate(db);
  db.exec("DROP TABLE market_review; DROP TRIGGER market_need_wording_kept; DROP TABLE market_need; DROP TABLE market_posting; DROP TABLE market_code");
  db.exec("INSERT INTO posting_share (kind, source, company, job_title, posting_text, shared_at) VALUES ('url', 'https://jobs.example.com/1', 'Atlan', 'ABDR', 'text', '2026-10-28T12:44:56Z')");
  expect(migrate(db)).toEqual(["created market_code, market_posting and market_need", "created market_review"]);
  db.exec("INSERT INTO market_code (code, meaning, added_at) VALUES ('crm-admin', 'runs and cleans the CRM', '2026-10-31T00:00:00Z')");
  db.exec(`INSERT INTO market_posting (url, feed, company, job_title, family, market, posting_text, share_id, pulled_at)
           VALUES ('https://jobs.example.com/1', 'share', 'Atlan', 'ABDR', 'BDR / outbound', 'india', 'text', 1, '2026-10-31T00:00:00Z')`);
  db.exec("INSERT INTO market_need (posting_id, kind, wording, code) VALUES (1, 'must', 'Pipedrive or HubSpot admin', 'crm-admin')");
  expect(() => db.exec("UPDATE market_need SET wording = 'CRM admin' WHERE id = 1")).toThrow(/never edited/);
  expect(() => db.exec("UPDATE market_code SET tag = 'maybe' WHERE code = 'crm-admin'")).toThrow(/CHECK constraint/);
  expect(() =>
    db.exec(`INSERT INTO market_posting (url, feed, company, job_title, family, market, posting_text, pulled_at)
             VALUES ('https://jobs.example.com/2', 'ashby', 'X', 'Y', 'GTM', 'mars', 't', '2026-10-31T00:00:00Z')`),
  ).toThrow(/CHECK constraint/);
  db.exec("UPDATE market_code SET tag = 'strength' WHERE code = 'crm-admin'");
  expect(migrate(db)).toEqual([]);
  db.exec("INSERT INTO posting_share (kind, source, shared_at) VALUES ('mention', 'a RevOps role at a fintech', '2026-10-29T10:00:00Z')");
  db.exec("INSERT INTO market_posting (feed, company, job_title, family, market, share_id, pulled_at) VALUES ('share', '?', 'RevOps', 'GTM / RevOps', 'india', 2, '2026-10-31T00:00:00Z')");
  expect(() =>
    db.exec("INSERT INTO market_posting (url, feed, company, job_title, family, market, posting_text, share_id, pulled_at) VALUES ('https://x.example/9', 'share', 'A', 'B', 'C', 'india', 't', 1, '2026-10-31T00:00:00Z')"),
  ).toThrow(/UNIQUE constraint/);
  expect(() =>
    db.exec("INSERT INTO market_posting (feed, company, job_title, family, market, pulled_at) VALUES ('ashby', 'A', 'B', 'C', 'india', '2026-10-31T00:00:00Z')"),
  ).toThrow(/CHECK constraint/);
});

test("a first-version market_posting (link and text required, a Share allowed twice) is rebuilt, keeping its rows and its needs", () => {
  const db = legacy();
  migrate(db);
  db.exec("DROP TABLE market_review; DROP TRIGGER market_need_wording_kept; DROP TABLE market_need; DROP TABLE market_posting");
  db.exec(`CREATE TABLE market_posting (
  id INTEGER PRIMARY KEY, url TEXT NOT NULL UNIQUE CHECK (url LIKE 'http%'),
  feed TEXT NOT NULL CHECK (feed IN ('ashby','greenhouse','lever','personio','share','other')),
  company TEXT NOT NULL, job_title TEXT NOT NULL, family TEXT NOT NULL, market TEXT NOT NULL CHECK (market IN ('india','abroad')),
  location TEXT, years_asked TEXT, salary TEXT, posted_at TEXT, posting_text TEXT NOT NULL,
  share_id INTEGER REFERENCES posting_share(id), pulled_at TEXT NOT NULL)`);
  db.exec(MARKET_SQL[2]);
  db.exec(MARKET_SQL[3]);
  db.exec("INSERT INTO market_code (code, meaning, added_at) VALUES ('crm-admin', 'runs and cleans the CRM', '2026-10-31T00:00:00Z')");
  db.exec("INSERT INTO market_posting (url, feed, company, job_title, family, market, posting_text, pulled_at) VALUES ('https://x.example/1', 'ashby', 'A', 'B', 'C', 'abroad', 't', '2026-10-31T00:00:00Z')");
  db.exec("INSERT INTO market_need (posting_id, kind, wording, code) VALUES (1, 'must', 'CRM admin', 'crm-admin')");
  expect(migrate(db)).toEqual(["market_posting: screenshot and mention Shares allowed, a Share counted once", "created market_review"]);
  expect(db.query("SELECT url FROM market_posting").all()).toEqual([{ url: "https://x.example/1" }]);
  expect(db.query("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(migrate(db)).toEqual([]);
});

test("a db with the market sample but no market_review gains it; a posting is reviewed once per batch, ranks don't tie, and calls are checked", () => {
  const db = legacy();
  migrate(db);
  db.exec("DROP TABLE market_review");
  expect(migrate(db)).toEqual(["created market_review"]);
  db.exec("INSERT INTO market_posting (url, feed, company, job_title, family, market, posting_text, pulled_at) VALUES ('https://x.example/1', 'ashby', 'A', 'B', 'C', 'abroad', 't', '2026-10-31T00:00:00Z')");
  db.exec("INSERT INTO market_posting (url, feed, company, job_title, family, market, posting_text, pulled_at) VALUES ('https://x.example/2', 'ashby', 'D', 'E', 'C', 'india', 't', '2026-10-31T00:00:00Z')");
  const add = (posting: number, batch: number, rank: number | null, call = "APPLY") =>
    db.exec(`INSERT INTO market_review (posting_id, batch, claude_call, claude_read, call_shown_first, seeker_call, rank, reviewed_at)
             VALUES (${posting}, ${batch}, '${call}', '{}', 0, 'SKIP', ${rank ?? "NULL"}, '2026-10-31T00:00:00Z')`);
  add(1, 2, 1);
  add(2, 2, 2);
  add(1, 4, null); // shown again in a later batch (the prediction test)
  expect(() => add(1, 2, 3)).toThrow(/UNIQUE constraint/);
  expect(() => add(2, 4, null, "MAYBE")).not.toThrow();
  db.exec("INSERT INTO market_posting (url, feed, company, job_title, family, market, posting_text, pulled_at) VALUES ('https://x.example/3', 'ashby', 'F', 'G', 'C', 'india', 't', '2026-10-31T00:00:00Z')");
  expect(() => add(3, 2, 1)).toThrow(/UNIQUE constraint/);
  expect(() => add(3, 2, 3, "YES")).toThrow(/CHECK constraint/);
  expect(db.query("PRAGMA foreign_key_check").all()).toEqual([]);
  expect(migrate(db)).toEqual([]);
});

test("applications gains kind and stage, outreach rows become person with a contacts row, open jobs get a stage; a second run changes nothing and sent_document is untouched (#1259)", () => {
  const db = new Database(":memory:");
  db.exec(APPLICATIONS_SQL.replace(/\n  kind .*\n  stage .*\n/, "\n")); // the schema as it was before #1259
  db.exec(APPLICATIONS_TOUCH_SQL);
  db.exec("INSERT INTO applications (id, company, job_title, job_url, status, notes) VALUES (1, 'Acme', 'GTM Engineer', 'https://a.example', 'applied', 'x'), (2, 'Beta', 'Analyst', NULL, 'prospect', 'Picked APPLY in market batch 1 (#714).'), (3, 'Gamma', 'Outreach: Ann Lee, GTM career guidance', NULL, 'prospect', 'Title: Head of Ops. Email ann@gamma.io (High: site).'), (4, '(standalone)', 'Standalone Resume', NULL, 'prospect', NULL)");
  const done = migrate(db);
  expect(done).toContain("created contacts");
  const kinds = db.query("SELECT id, kind, stage FROM applications ORDER BY id").all();
  expect(kinds).toEqual([{ id: 1, kind: "job", stage: "S5" }, { id: 2, kind: "job", stage: "S1" }, { id: 3, kind: "person", stage: null }, { id: 4, kind: "job", stage: null }]);
  expect(db.query("SELECT application_id, name, title, email, email_confidence FROM contacts").all()).toEqual([{ application_id: 3, name: "Ann Lee", title: "Head of Ops", email: "ann@gamma.io", email_confidence: "High" }]);
  expect(migrate(db)).toEqual([]);
});

test("a sent_document from before the booking page is rebuilt to take kind booking_page, keeping every row and its rules", () => {
  const db = legacy();
  migrate(db);
  addDocument(db);
  // Put back the table as it was before booking_page, rows and all.
  const old = SENT_DOCUMENT_SQL[0].replace(",'booking_page'", "").replace("CREATE TABLE sent_document (", "CREATE TABLE sent_document_old (");
  db.exec(old);
  db.exec("INSERT INTO sent_document_old SELECT * FROM sent_document");
  db.exec("DROP TABLE sent_document");
  db.exec("ALTER TABLE sent_document_old RENAME TO sent_document");
  for (const sql of SENT_DOCUMENT_SQL.slice(1)) db.exec(sql);
  const before = db.query("SELECT * FROM sent_document ORDER BY id").all();
  expect(migrate(db)).toEqual(["sent_document: added kind booking_page"]);
  expect(db.query("SELECT * FROM sent_document ORDER BY id").all()).toEqual(before);
  db.exec(`INSERT INTO sent_document (application_id, kind, created_at, body, content, facts_snapshot, framings, findings, gaps, translations, limits_checked)
           VALUES (1, 'booking_page', '2026-12-25T02:24:00Z', 't', '{}', '[]', '[]', '[]', '[]', '[]', '[]')`);
  expect(() => db.exec("UPDATE sent_document SET body = 'x' WHERE kind = 'booking_page'")).toThrow(/never edited/);
  expect(() => db.exec("DELETE FROM sent_document WHERE id = 1")).toThrow(/never removed/);
  expect(migrate(db)).toEqual([]);
});
