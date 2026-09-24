// Tests for scripts/portfolio/framing.ts: reading a saved Framing and saving
// the better version back (spec decision 15).
import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers } from "./history";
import { disciplines, framingsFor, framingsOf, saveFraming } from "./framing";

let root: string;
// Every handle is closed before cleanup: Windows won't remove a directory
// holding an open database file.
let opened: Database[] = [];
const open = () => {
  const db = new Database(join(root, "portfolio", "portfolio.db"));
  opened.push(db);
  return db;
};

// Experience 1 holds confirmed Facts 1-3 and unconfirmed Fact 4; Experience 2
// holds confirmed Fact 5.
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "portfolio-framing-test-"));
  mkdirSync(join(root, "portfolio"));
  const db = open();
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT'), ('internship','Easy Flux','BD Intern')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'e'), (2, 'f')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  for (const [exp, s] of [[1, "a"], [1, "b"], [1, "c"], [1, "d"], [2, "e"]] as const) {
    const id = (db.query("INSERT INTO fact (statement, ownership, happened_precision) VALUES (?, 'solo', 'within_experience') RETURNING id").get(s) as { id: number }).id;
    db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?, ?, ?)").run(id, exp, s);
  }
  db.exec("UPDATE fact SET status = 'confirmed', readback_id = 1 WHERE id IN (1, 2, 3, 5)");
  db.close();
  writeFileSync(join(root, "portfolio", "portfolio.md"), "placeholder\n");
});
afterEach(() => {
  for (const db of opened) db.close();
  opened = [];
  rmSync(root, { recursive: true, force: true });
});

test("a saved Framing reads back with its lead and Bullets in order", () => {
  const id = saveFraming("yes, save that framing", { experienceId: 1, discipline: "Sales / revenue operations", lead: "CRM first", bullets: [[2], [1, 3]] }, root);
  const db = open();
  expect(framingsFor(db, "Sales / revenue operations")).toEqual([{ id, experienceId: 1, discipline: "Sales / revenue operations", lead: "CRM first", bullets: [[2], [1, 3]] }]);
  expect(framingsOf(db, 1).map((f) => f.id)).toEqual([id]);
  expect(disciplines(db)).toEqual(["Sales / revenue operations"]);
  expect((db.query("SELECT reply_text FROM row_history WHERE table_name = 'framing'").get() as { reply_text: string }).reply_text).toBe("yes, save that framing");
});

test("saving again for the same Experience and discipline replaces it in place", () => {
  const first = saveFraming("ok", { experienceId: 1, discipline: "Data", lead: "old", bullets: [[1], [2]] }, root);
  const second = saveFraming("better", { experienceId: 1, discipline: "Data", lead: "new", bullets: [[3], [1]] }, root);
  expect(second).toBe(first);
  expect(framingsFor(open(), "Data")).toEqual([{ id: first, experienceId: 1, discipline: "Data", lead: "new", bullets: [[3], [1]] }]);
});

test("a Framing citing an unconfirmed Fact, or another Experience's Fact, is refused and nothing changes", () => {
  const id = saveFraming("ok", { experienceId: 1, discipline: "Data", lead: "kept", bullets: [[1]] }, root);
  expect(() => saveFraming("try", { experienceId: 1, discipline: "Data", lead: "x", bullets: [[4]] }, root)).toThrow(/Fact 4 is not a confirmed Fact/);
  expect(() => saveFraming("try", { experienceId: 1, discipline: "Data", lead: "x", bullets: [[5]] }, root)).toThrow(/Fact 5 is not one of Experience 1's Facts/);
  expect(() => saveFraming("try", { experienceId: 1, discipline: "Data", lead: "x", bullets: [[1], []] }, root)).toThrow(/every Bullet at least one Fact/);
  expect(framingsFor(open(), "Data")).toEqual([{ id, experienceId: 1, discipline: "Data", lead: "kept", bullets: [[1]] }]);
});

test("builder_framing hides a Bullet's Fact once it is no longer confirmed", () => {
  saveFraming("ok", { experienceId: 1, discipline: "Data", lead: null, bullets: [[1], [2]] }, root);
  const db = open();
  db.exec("UPDATE fact SET status = 'unconfirmed' WHERE id = 2");
  expect(framingsFor(db, "Data")[0].bullets).toEqual([[1]]);
});
