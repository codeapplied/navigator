import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers } from "./history";
import { applyReadback } from "./apply-readback";

const APPLY_TS = join(import.meta.dir, "apply-readback.ts");

function seed(db: Database): Database {
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words')");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision) VALUES ('ready', 'solo', 'within_experience')");
  db.exec("INSERT INTO open_question (chunk_id, about, question) VALUES (1, 'fact 1 count', 'How many?')");
  return db;
}

test("saves the reply as an own_words chunk and records the Read-back against it", () => {
  const db = seed(new Database(":memory:"));
  const { chunk, readback } = applyReadback(db, { experience_id: 1, reply: "1 yes" });
  expect(db.query("SELECT experience_id, raw_text, provenance FROM chunk WHERE id = ?").get(chunk)).toEqual({ experience_id: 1, raw_text: "1 yes", provenance: "own_words" });
  expect(db.query("SELECT chunk_id, user_reply FROM readback WHERE id = ?").get(readback)).toEqual({ chunk_id: chunk, user_reply: "1 yes" });
});

test("sets fields, answers open questions and confirms rows against the new Read-back", () => {
  const db = seed(new Database(":memory:"));
  const { readback } = applyReadback(db, {
    experience_id: 1,
    reply: "1 yes, call it shipped; 2 about 40",
    set: [{ table: "fact", id: 1, fields: { statement: "shipped" } }],
    answers: [{ question: 1, answer: "about 40" }],
    confirm: [{ table: "fact", id: 1 }],
  });
  expect(db.query("SELECT statement, status, readback_id FROM fact WHERE id = 1").get()).toEqual({ statement: "shipped", status: "confirmed", readback_id: readback });
  const q = db.query("SELECT answer, answered_at FROM open_question WHERE id = 1").get() as any;
  expect(q.answer).toBe("about 40");
  expect(q.answered_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
});

test("refuses a column the table doesn't have, and the id column", () => {
  const db = seed(new Database(":memory:"));
  expect(() => applyReadback(db, { experience_id: 1, reply: "x", set: [{ table: "fact", id: 1, fields: { statment: "typo" } }] })).toThrow(/fact has no column statment/);
  expect(() => applyReadback(db, { experience_id: 1, reply: "x", set: [{ table: "fact", id: 1, fields: { id: 5 } }] })).toThrow(/id/);
});

test("throws on a row or question that doesn't exist, rather than changing nothing silently", () => {
  const db = seed(new Database(":memory:"));
  expect(() => applyReadback(db, { experience_id: 1, reply: "x", set: [{ table: "fact", id: 999, fields: { statement: "s" } }] })).toThrow(/fact 999/);
  expect(() => applyReadback(db, { experience_id: 1, reply: "x", answers: [{ question: 999, answer: "a" }] })).toThrow(/open_question 999/);
});

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "portfolio-apply-readback-test-"));
  mkdirSync(join(root, "portfolio"));
  const db = seed(new Database(join(root, "portfolio", "portfolio.db")));
  installHistoryTriggers(db);
  db.close();
  writeFileSync(join(root, "portfolio", "portfolio.md"), "placeholder\n");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

function run(stdin: string) {
  return Bun.spawnSync(["bun", APPLY_TS], { stdin: Buffer.from(stdin), env: { ...process.env, PORTFOLIO_ROOT: root } });
}

test("the command reads the plan from stdin and writes it in one backed-up session", () => {
  const r = run(JSON.stringify({ experience_id: 1, reply: "1 yes", confirm: [{ table: "fact", id: 1 }] }));
  expect(r.exitCode).toBe(0);
  expect(JSON.parse(r.stdout.toString())).toEqual({ chunk: 2, readback: 1 });
  const db = new Database(join(root, "portfolio", "portfolio.db"), { readonly: true });
  expect((db.query("SELECT status FROM fact WHERE id = 1").get() as any).status).toBe("confirmed");
  expect((db.query("SELECT reply_text FROM row_history WHERE table_name = 'fact'").get() as any).reply_text).toBe("1 yes");
  db.close();
});

test("the command rolls everything back when one step fails", () => {
  const r = run(JSON.stringify({ experience_id: 1, reply: "1 yes", confirm: [{ table: "fact", id: 999 }] }));
  expect(r.exitCode).not.toBe(0);
  expect(r.stderr.toString()).toMatch(/fact 999/);
  const db = new Database(join(root, "portfolio", "portfolio.db"), { readonly: true });
  expect((db.query("SELECT COUNT(*) n FROM chunk").get() as any).n).toBe(1);
  db.close();
});
