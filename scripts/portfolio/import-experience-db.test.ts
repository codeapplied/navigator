import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { importExperienceDb, IMPORT_MARKER } from "./import-experience-db";
import { installHistoryTriggers } from "./history";

const OLD_SCHEMA = `
CREATE TABLE experiences (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT, organization TEXT, title TEXT, context TEXT, start_date TEXT, end_date TEXT, depth TEXT, status TEXT, resume_experience_id TEXT, domain_tags TEXT, skill_tags TEXT, tag_confidence TEXT);
CREATE TABLE capabilities (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, skill TEXT, ownership TEXT, ownership_note TEXT);
CREATE TABLE connections (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, category TEXT, shape_type TEXT, name TEXT, description TEXT);
CREATE TABLE outcomes (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, description TEXT, claim_type TEXT, metric TEXT);
CREATE TABLE reflections (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, learning TEXT);
CREATE TABLE artifacts (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, title TEXT, type TEXT, status TEXT, location TEXT, description TEXT);
`;

let dir: string;
let oldDb: Database;
let db: Database;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "import-test-"));
  mkdirSync(join(dir, "inbox", "easyflux"), { recursive: true });
  writeFileSync(join(dir, "inbox", "easyflux", "deck.pdf"), "pdf");

  oldDb = new Database(":memory:");
  oldDb.exec(OLD_SCHEMA);
  oldDb.exec(`INSERT INTO experiences (id, slug, organization, title, domain_tags, skill_tags) VALUES
    (1, 'film', 'NSS Film Fest', 'Cinematography', 'film, science-communication', 'camera-work:solo, time-management:reflection, finalist:outcome')`);
  oldDb.exec(`INSERT INTO capabilities (experience_id, skill, ownership) VALUES ('1', 'Camera operation', 'Team')`);
  oldDb.exec(`INSERT INTO connections (experience_id, category, shape_type, name, description) VALUES
    ('1', 'External', 'mentor', 'Prof. Sanjeev G', 'gave access'), ('1', 'External', 'judge', 'NSS Film Fest', 'screening body')`);
  oldDb.exec(`INSERT INTO outcomes (experience_id, description, claim_type, metric) VALUES ('1', 'Festival finalist', 'Qualitative', 'Finalist (not winner)')`);
  oldDb.exec(`INSERT INTO reflections (experience_id, learning) VALUES ('1', 'Time management')`);
  oldDb.exec(`INSERT INTO artifacts (experience_id, title, type, location, description) VALUES
    ('1', 'Short film', 'Website (YouTube)', 'https://www.youtube.com/watch?v=abc', 'posted 2017'),
    ('1', 'Project post', 'URL', 'https://www.linkedin.com/in/x/details/projects/ (project ID 123)', 'LinkedIn project'),
    ('1', 'Deck', 'PDF', 'F:\\old\\place\\deck.pdf', 'the deck'),
    ('1', 'Lost report', 'PDF', 'Z:\\nowhere\\report.pdf', 'thesis report')`);

  db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('achievement', 'IISER Pune / NSS Film Fest', 'Cinematography')");
});

afterEach(() => {
  oldDb.close();
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const opts = () => ({ map: { 1: 1 }, inboxDir: join(dir, "inbox"), repoRoot: dir });

test("imports every old row as an unconfirmed draft, sourced from one import chunk", () => {
  const report = importExperienceDb(oldDb, db, opts());
  expect(report).toEqual({ chunks: 1, artifacts: 4, parties: 2, facts: 1, learnings: 1, skills: 2, tags: 2 });

  const chunk = db.query("SELECT * FROM chunk").get() as any;
  expect(chunk.raw_text.startsWith(IMPORT_MARKER)).toBe(true);
  expect(chunk.provenance).toBe("assistant_writeup");

  const artifacts = db.query("SELECT title, kind, location, public, held, note, status FROM artifact ORDER BY id").all() as any[];
  expect(artifacts[0]).toMatchObject({ kind: "video", location: "https://www.youtube.com/watch?v=abc", public: 1, status: "unconfirmed" });
  expect(artifacts[1]).toMatchObject({ kind: "post", location: "https://www.linkedin.com/in/x/details/projects/" });
  expect(artifacts[1].note).toContain("LinkedIn project ID 123");
  expect(artifacts[2]).toMatchObject({ kind: "file", location: "inbox/easyflux/deck.pdf", public: 0, held: 1 });
  expect(artifacts[3]).toMatchObject({ kind: "file", held: 0 });

  expect(db.query("SELECT p.kind, p.name, ep.role, ep.status FROM experience_party ep JOIN party p ON p.id = ep.party_id ORDER BY ep.id").all()).toEqual([
    { kind: "person", name: "Prof. Sanjeev G", role: "mentor", status: "unconfirmed" },
    { kind: "organisation", name: "NSS Film Fest", role: "judge", status: "unconfirmed" },
  ]);

  const fact = db.query("SELECT statement, kind, status FROM fact").get() as any;
  expect(fact).toEqual({ statement: "Festival finalist (Finalist (not winner))", kind: "outcome", status: "unconfirmed" });
  expect((db.query("SELECT quote FROM fact_source").get() as any).quote).toBe("Festival finalist");

  expect(db.query("SELECT section, body, status FROM context").get()).toEqual({ section: "learned", body: "Time management", status: "unconfirmed" });
  expect((db.query("SELECT name FROM skill ORDER BY name").all() as any[]).map((r) => r.name)).toEqual(["Camera operation", "camera work"]);
  expect((db.query("SELECT name FROM builder_experience_tag ORDER BY name").all() as any[]).map((r) => r.name)).toEqual(["film", "science-communication"]);
});

test("refuses to import twice", () => {
  importExperienceDb(oldDb, db, opts());
  expect(() => importExperienceDb(oldDb, db, opts())).toThrow(/already imported/);
});

test("refuses an old Experience with no mapping, and writes nothing", () => {
  expect(() => importExperienceDb(oldDb, db, { ...opts(), map: {} })).toThrow(/no mapping for old experience 1/);
  expect(db.query("SELECT count(*) AS n FROM chunk").get()).toEqual({ n: 0 });
});

test("reports true counts when history triggers are installed", () => {
  installHistoryTriggers(db);
  const report = importExperienceDb(oldDb, db, opts());
  expect(report.skills).toBe(2);
  expect(report.tags).toBe(2);
});
