// Tests for line-evidence.ts and the line_evidence table (#813).
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema } from "./schema";
import { confirmLineEvidence, lineKey, loadLineEvidence, workingHash } from "./line-evidence";

function db(): Database {
  const d = new Database(":memory:");
  createSchema(d);
  d.exec("INSERT INTO experience (id, kind, org, title) VALUES (1, 'job', 'Elocity', 'MA')");
  return d;
}
const add = (d: Database, over: Record<string, unknown> = {}) => {
  const r = { wording: "Cut days in stage", source: "pipedrive.db, stage_id changes", method: "median days, split at the first review", result: "13 to 7 days", precision: "exact", my_part: "built the report; reps moved deals", before_n: null, after_n: null, ...over };
  d.query(`INSERT INTO line_evidence (wording, experience_id, source, method, result, precision, my_part, before_n, after_n, made_on)
           VALUES ($wording, 1, $source, $method, $result, $precision, $my_part, $before_n, $after_n, '2026-11-06')`)
    .run(Object.fromEntries(Object.entries(r).map(([k, v]) => [`$${k}`, v])) as any);
};

test("a before/after number with under 10 cases on either side is refused (#812, Decision 5)", () => {
  const d = db();
  expect(() => add(d, { before_n: 3, after_n: 23 })).toThrow(/min_10_cases/);
  expect(() => add(d, { before_n: 12, after_n: 9 })).toThrow(/min_10_cases/);
  add(d, { before_n: 10, after_n: 23 });
  expect(loadLineEvidence(d).get("Cut days in stage")?.beforeN).toBe(10);
});

test("a line with no result saves as scope only; a before/after count needs a result", () => {
  const d = db();
  add(d, { wording: "Built funnel reports", result: null, precision: null });
  expect(loadLineEvidence(d).get("Built funnel reports")?.result).toBeNull();
  expect(() => add(d, { wording: "x", result: null, precision: null, before_n: 20, after_n: 20 })).toThrow();
  expect(() => add(d, { wording: "y", result: "a result", precision: null })).toThrow();
});

test("wording is stored tidy, one record per wording, and lineKey tidies a printed line to match", () => {
  const d = db();
  expect(() => add(d, { wording: " Cut  days " })).toThrow();
  add(d);
  expect(() => add(d)).toThrow(/UNIQUE/);
  expect(lineKey("  Cut\n days   in stage ")).toBe("Cut days in stage");
});

const shown = (d: Database, wording: string) => { const r = loadLineEvidence(d).get(wording)!; return { id: r.id, sha256: workingHash(r) }; };

test("the Approve press confirms the records the page showed, once", () => {
  const d = db();
  add(d);
  add(d, { wording: "Not shown on the page" });
  const press = [shown(d, "Cut days in stage")];
  expect(confirmLineEvidence(d, press, "2026-11-06T10:00:00Z")).toBe(1);
  expect(confirmLineEvidence(d, press, "2026-11-07T10:00:00Z")).toBe(0);
  const all = loadLineEvidence(d);
  expect(all.get("Cut days in stage")?.confirmedAt).toBe("2026-11-06T10:00:00Z");
  expect(all.get("Not shown on the page")?.confirmedAt).toBeNull();
});

test("a record changed after the page showed it is not confirmed by the press", () => {
  const d = db();
  add(d);
  const press = [shown(d, "Cut days in stage")];
  d.run("UPDATE line_evidence SET result = '13 to 4 days'");
  expect(confirmLineEvidence(d, press, "2026-11-06T10:00:00Z")).toBe(0);
  expect(loadLineEvidence(d).get("Cut days in stage")?.confirmedAt).toBeNull();
});

test("a record is born unconfirmed, and editing a confirmed record's working unconfirms it", () => {
  const d = db();
  expect(() => d.run("INSERT INTO line_evidence (wording, experience_id, source, method, my_part, made_on, confirmed_at) VALUES ('x', 1, 's', 'm', 'p', '2026-11-06', '2026-11-06')")).toThrow(/only by the Approve press/);
  add(d);
  confirmLineEvidence(d, [shown(d, "Cut days in stage")], "2026-11-06T10:00:00Z");
  d.run("UPDATE line_evidence SET precision = 'estimated'");
  expect(loadLineEvidence(d).get("Cut days in stage")?.confirmedAt).toBeNull();
});

test("a stored wording with odd whitespace is still found by its tidied key", () => {
  const d = db();
  add(d, { wording: "Cut days in stage" });
  expect(loadLineEvidence(d).get(lineKey("Cut days in stage"))?.wording).toBe("Cut days in stage");
});

test("a db made before the table existed reads as no records and confirms nothing", () => {
  const d = new Database(":memory:");
  expect(loadLineEvidence(d).size).toBe(0);
  expect(confirmLineEvidence(d, [{ id: 1, sha256: "x" }], "2026-11-06T10:00:00Z")).toBe(0);
});
