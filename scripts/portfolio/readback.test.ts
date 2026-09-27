import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { recordReadback, confirmRows } from "./readback";
import { installHistoryTriggers } from "./history";

function seeded(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words')");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision) VALUES ('ready', 'solo', 'within_experience')");
  db.exec("INSERT INTO artifact (experience_id, kind, title, location, public) VALUES (1, 'repo', 'r', 'https://github.com/x/r', 1)");
  return db;
}

test("recordReadback stores the reply verbatim, presented and confirmed now", () => {
  const db = seeded();
  const id = recordReadback(db, 1, "1 yes, 2 drop it");
  const rb = db.query("SELECT * FROM readback WHERE id = ?").get(id) as any;
  expect(rb.user_reply).toBe("1 yes, 2 drop it");
  expect(rb.confirmed_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
});

test("confirmRows confirms each row against the Read-back", () => {
  const db = seeded();
  const id = recordReadback(db, 1, "yes");
  confirmRows(db, id, [{ table: "fact", id: 1 }]);
  expect(db.query("SELECT status, readback_id FROM fact WHERE id = 1").get()).toEqual({ status: "confirmed", readback_id: id });
});

test("confirmRows refuses a table with no confirm step", () => {
  const db = seeded();
  const id = recordReadback(db, 1, "yes");
  expect(() => confirmRows(db, id, [{ table: "tag", id: 1 }])).toThrow(/not confirmable/);
});

test("a blocked row fails the whole batch inside a transaction, confirming nothing", () => {
  const db = seeded();
  const id = recordReadback(db, 1, "yes to both");
  expect(() => db.transaction(() => confirmRows(db, id, [{ table: "fact", id: 1 }, { table: "artifact", id: 1 }]))()).toThrow(/own_work/);
  expect((db.query("SELECT status FROM fact WHERE id = 1").get() as any).status).toBe("unconfirmed");
});

test("confirmRows throws on an id that matches no row, rather than confirming nothing silently", () => {
  const db = seeded();
  const id = recordReadback(db, 1, "yes");
  expect(() => confirmRows(db, id, [{ table: "fact", id: 999 }])).toThrow(/fact 999/);
});

test("confirmRows confirms a real row when history triggers also write a row_history entry", () => {
  const db = seeded();
  installHistoryTriggers(db);
  const id = recordReadback(db, 1, "yes");
  confirmRows(db, id, [{ table: "fact", id: 1 }]);
  expect((db.query("SELECT status FROM fact WHERE id = 1").get() as any).status).toBe("confirmed");
});

test("confirmRows confirms a viewpoint and a goal", () => {
  const db = seeded();
  db.exec("INSERT INTO viewpoint (statement) VALUES ('v')");
  db.exec("INSERT INTO goal (kind, statement) VALUES ('build', 'g')");
  const id = recordReadback(db, 1, "yes");
  confirmRows(db, id, [{ table: "viewpoint", id: 1 }, { table: "goal", id: 1 }]);
  expect((db.query("SELECT status FROM viewpoint WHERE id = 1").get() as any).status).toBe("confirmed");
  expect((db.query("SELECT status FROM goal WHERE id = 1").get() as any).status).toBe("confirmed");
});
