import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, rmSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers } from "./history";
import { openForWrite, closeWrite, withWrite } from "./write";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "portfolio-write-test-"));
  mkdirSync(join(root, "portfolio"));
  const db = new Database(join(root, "portfolio", "portfolio.db"));
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  db.close();
  writeFileSync(join(root, "portfolio", "portfolio.md"), "placeholder\n");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test("a write session backs up first and records the job seeker's words on every change", () => {
  const db = openForWrite("yes, add the EV tag", root);
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  closeWrite(db, root);

  expect(readdirSync(join(root, "data", "backups")).length).toBe(1);
  const check = new Database(join(root, "portfolio", "portfolio.db"), { readonly: true });
  expect((check.query("SELECT reply_text FROM row_history WHERE table_name = 'tag'").get() as any).reply_text).toBe("yes, add the EV tag");
  expect(check.query("SELECT * FROM write_context").all()).toEqual([]);
  check.close();
});

test("a write session refuses to start without the job seeker's words", () => {
  expect(() => openForWrite("   ", root)).toThrow(/words/);
});

test("closing a write session flags a stray file in portfolio/", () => {
  const db = openForWrite("ok", root);
  writeFileSync(join(root, "portfolio", "notes.txt"), "stray");
  expect(() => closeWrite(db, root)).toThrow(/exactly portfolio.db and portfolio.md/);
});

test("withWrite clears the session's words even when the work throws, and rethrows", () => {
  expect(() => withWrite("try this", (db) => {
    db.exec("INSERT INTO tag (name) VALUES ('ev')");
    throw new Error("boom");
  }, root)).toThrow(/boom/);
  const check = new Database(join(root, "portfolio", "portfolio.db"), { readonly: true });
  expect(check.query("SELECT * FROM write_context").all()).toEqual([]);
  expect(check.query("SELECT * FROM tag").all()).toEqual([]);
  check.close();
});

test("withWrite commits the work and returns its result", () => {
  const id = withWrite("add it", (db) => (db.query("INSERT INTO tag (name) VALUES ('ev') RETURNING id").get() as any).id, root);
  expect(id).toBe(1);
  const check = new Database(join(root, "portfolio", "portfolio.db"), { readonly: true });
  expect(check.query("SELECT name FROM tag").all()).toEqual([{ name: "ev" }]);
  check.close();
});

const addLimit = (db: Database, pattern: string) => {
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job', 'Acme', 'Analyst')");
  db.query("INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern) VALUES (1, 'title', 'GTM engineer', ?)").run(pattern);
};

test("withWrite refuses a Claim limit pattern that isn't a valid case-insensitive JavaScript regex, and writes nothing", () => {
  expect(() => withWrite("add the limit", (db) => addLimit(db, String.raw`(?i)\bGTM\s+engineer\b`), root)).toThrow(/Claim limit 1.*pattern/);
  const check = new Database(join(root, "portfolio", "portfolio.db"), { readonly: true });
  expect(check.query("SELECT * FROM claim_limit").all()).toEqual([]);
  expect(check.query("SELECT * FROM experience").all()).toEqual([]);
  check.close();
});

test("withWrite saves a Claim limit with a valid pattern", () => {
  withWrite("add the limit", (db) => addLimit(db, String.raw`\bGTM\s+engineer\b`), root);
  const check = new Database(join(root, "portfolio", "portfolio.db"), { readonly: true });
  expect(check.query("SELECT pattern FROM claim_limit").all()).toEqual([{ pattern: String.raw`\bGTM\s+engineer\b` }]);
  check.close();
});
