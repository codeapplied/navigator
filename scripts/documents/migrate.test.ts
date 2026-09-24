// Tests for scripts/documents/migrate.ts: bringing data/navigator.db up to
// scripts/documents/schema.ts without losing a row.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { migrate } from "./migrate";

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

function addDocument(db: Database): number {
  return (db.query(
    `INSERT INTO sent_document (application_id, kind, created_at, body, content, facts_snapshot, framings, findings, gaps, translations, limits_checked)
     VALUES (1, 'resume', '2026-09-24T10:00:00Z', 'text', '{}', '[]', '[]', '[]', '[]', '[]', '[]') RETURNING id`,
  ).get() as { id: number }).id;
}

test("migrate adds 'prospect' and sent_document, keeps every row, and build_log still points at its Application", () => {
  const db = legacy();
  const before = db.query("SELECT * FROM applications ORDER BY id").all();
  expect(migrate(db)).toEqual(["applications: added status 'prospect'", "created sent_document"]);
  expect(db.query("SELECT * FROM applications ORDER BY id").all()).toEqual(before);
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

test("after migrate, a prospect may have no job_url; nothing else may", () => {
  const db = legacy();
  migrate(db);
  db.exec("INSERT INTO applications (company, job_title, status) VALUES ('LinkedIn', 'Profile copy', 'prospect')");
  expect(() => db.exec("INSERT INTO applications (company, job_title, status) VALUES ('Acme', 'Analyst', 'applied')")).toThrow(/CHECK constraint/);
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
