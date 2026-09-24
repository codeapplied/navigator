import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers } from "./history";
import { undo } from "./undo";

function freshDb(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Co','T')");
  return db;
}

const lastHistoryId = (db: Database) => (db.query("SELECT max(id) AS id FROM row_history").get() as any).id as number;

test("undoing an insert removes the row", () => {
  const db = freshDb();
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  undo(db, lastHistoryId(db));
  expect(db.query("SELECT * FROM tag").all()).toEqual([]);
});

test("undoing an update restores only the changed columns, so a chunk change can be undone past chunk_immutable", () => {
  const db = freshDb();
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words')");
  db.exec("UPDATE chunk SET provenance = 'own_words' WHERE id = 1");
  undo(db, lastHistoryId(db));
  expect(db.query("SELECT raw_text, provenance FROM chunk WHERE id = 1").get()).toEqual({ raw_text: "words", provenance: "unknown" });
});

test("undoing a delete puts a join-table row back", () => {
  const db = freshDb();
  db.exec("INSERT INTO skill (name) VALUES ('x')");
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  db.exec("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, 1)");
  db.exec("DELETE FROM skill_fact");
  undo(db, lastHistoryId(db));
  expect(db.query("SELECT skill_id, fact_id FROM skill_fact").all()).toEqual([{ skill_id: 1, fact_id: 1 }]);
});

test("undo itself is recorded, so it can be undone too", () => {
  const db = freshDb();
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  const before = lastHistoryId(db);
  undo(db, before);
  expect(lastHistoryId(db)).toBeGreaterThan(before);
});

test("undo refuses a legacy apply.ts entry and an unknown id", () => {
  const db = freshDb();
  db.exec("INSERT INTO row_history (table_name, row_id, action, before_json, after_json, reply_text) VALUES ('fact', 1, 'edit_narrow', '{}', '{}', 'old')");
  expect(() => undo(db, lastHistoryId(db))).toThrow(/legacy/);
  expect(() => undo(db, 999999)).toThrow(/no row_history entry/);
});

test("undo refuses when the row has changed since the recorded change", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement) VALUES ('v1')");
  db.exec("UPDATE fact SET statement = 'v2' WHERE id = 1");
  const firstEdit = lastHistoryId(db);
  db.exec("UPDATE fact SET statement = 'v3', ownership = 'solo' WHERE id = 1");
  expect(() => undo(db, firstEdit)).toThrow(/changed since/);
  expect((db.query("SELECT statement FROM fact WHERE id = 1").get() as any).statement).toBe("v3");
});

test("undo refuses to delete an inserted row that was edited afterwards", () => {
  const db = freshDb();
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  const insert = lastHistoryId(db);
  db.exec("UPDATE tag SET name = 'electric vehicles' WHERE id = 1");
  expect(() => undo(db, insert)).toThrow(/changed since/);
});

test("undoing a join-table delete works after its rowid has been reused", () => {
  const db = freshDb();
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Co2','T2')");
  db.exec("INSERT INTO tag (name) VALUES ('ev'), ('retail')");
  db.exec("INSERT INTO experience_tag (experience_id, tag_id) VALUES (1, 1)");
  db.exec("DELETE FROM experience_tag");
  const deletion = lastHistoryId(db);
  db.exec("INSERT INTO experience_tag (experience_id, tag_id) VALUES (2, 2)");
  undo(db, deletion);
  expect(db.query("SELECT experience_id, tag_id FROM experience_tag ORDER BY experience_id").all()).toEqual([
    { experience_id: 1, tag_id: 1 },
    { experience_id: 2, tag_id: 2 },
  ]);
});
