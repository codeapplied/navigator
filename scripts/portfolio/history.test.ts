import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers, historyTriggersCurrent } from "./history";

function freshDb(reply: string | null = "the user said so"): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  if (reply !== null) db.query("INSERT INTO write_context (id, reply_text) VALUES (1, ?)").run(reply);
  return db;
}

function history(db: Database, table: string): any[] {
  return db.query("SELECT * FROM row_history WHERE table_name = ? ORDER BY id").all(table) as any[];
}

test("an insert is recorded with the full row and the reply that drove it", () => {
  const db = freshDb();
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Co','T')");
  const [h] = history(db, "experience");
  expect(h.action).toBe("insert");
  expect(h.row_id).toBe(1);
  expect(h.before_json).toBeNull();
  expect(JSON.parse(h.after_json)).toMatchObject({ id: 1, org: "Co", title: "T" });
  expect(h.reply_text).toBe("the user said so");
});

test("an update keeps both the before and after row", () => {
  const db = freshDb();
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  db.exec("UPDATE tag SET name = 'electric vehicles' WHERE id = 1");
  const h = history(db, "tag")[1];
  expect(h.action).toBe("update");
  expect(JSON.parse(h.before_json).name).toBe("ev");
  expect(JSON.parse(h.after_json).name).toBe("electric vehicles");
});

test("a delete on a join table with no id column is recorded by rowid", () => {
  const db = freshDb();
  db.exec("INSERT INTO skill (name) VALUES ('x')");
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  db.exec("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, 1)");
  db.exec("DELETE FROM skill_fact");
  const h = history(db, "skill_fact")[1];
  expect(h.action).toBe("delete");
  expect(JSON.parse(h.before_json)).toEqual({ skill_id: 1, fact_id: 1 });
  expect(h.after_json).toBeNull();
});

test("a write outside a write session is still recorded, with no reply text", () => {
  const db = freshDb(null);
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  const [h] = history(db, "tag");
  expect(h.action).toBe("insert");
  expect(h.reply_text).toBeNull();
});

test("row_history and write_context are never recorded themselves", () => {
  const db = freshDb();
  db.exec("UPDATE write_context SET reply_text = 'other' WHERE id = 1");
  expect(history(db, "write_context")).toEqual([]);
  expect(history(db, "row_history")).toEqual([]);
});

test("installing is a no-op when current, and rebuilds after a column is added", () => {
  const db = freshDb();
  expect(historyTriggersCurrent(db)).toBe(true);
  expect(installHistoryTriggers(db)).toBe(false);
  db.exec("ALTER TABLE tag ADD COLUMN note TEXT");
  expect(historyTriggersCurrent(db)).toBe(false);
  expect(installHistoryTriggers(db)).toBe(true);
  db.exec("INSERT INTO tag (name, note) VALUES ('x', 'y')");
  expect(JSON.parse(history(db, "tag")[0].after_json).note).toBe("y");
});
