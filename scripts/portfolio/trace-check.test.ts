// Tests for scripts/portfolio/trace-check.ts (#1107 D6).
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema } from "./schema";
import { traceCheck } from "./trace-check";

function seeded(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  // The gates stop new bad rows; the listing exists to catch rows that predate them, so drop them for the test.
  db.exec("DROP TRIGGER viewpoint_quoting_gate_insert");
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Acme','Analyst')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'w')");
  db.exec("INSERT INTO party (kind, name) VALUES ('person', 'Speaker')");
  db.exec("INSERT INTO artifact (kind, title, location) VALUES ('video', 'Ep', 'u')");
  const v = (stmt: string, stance: string | null, party: number | null, art: number | null) =>
    db.query("INSERT INTO viewpoint (statement, stance, speaker_party_id, source_artifact_id) VALUES (?, ?, ?, ?)").run(stmt, stance, party, art);
  v("complete", "quoting", 1, 1);
  v("no speaker", "quoting", null, 1);
  v("no source", "quoting", 1, null);
  v("no position", "quoting", 1, 1);
  v("believe row", "believe", null, null);
  v("unknown stance", null, null, null);
  db.exec("INSERT INTO viewpoint_source (viewpoint_id, chunk_id, quote, locator) VALUES (1, 1, 'q', '00:41:12')");
  return db;
}

test("lists each quoting row with a missing speaker, source artifact or quote position, naming what is missing", () => {
  const r = traceCheck(seeded());
  expect(r.quotingGaps.map((g) => [g.statement, g.missing])).toEqual([
    ["no speaker", ["speaker", "quote position"]],
    ["no source", ["source artifact", "quote position"]],
    ["no position", ["quote position"]],
  ]);
});

test("rows with no stance are listed apart as stance unknown, not as failures", () => {
  const r = traceCheck(seeded());
  expect(r.stanceUnknown.map((x) => x.statement)).toEqual(["unknown stance"]);
  expect(r.quotingTotal).toBe(4);
});
