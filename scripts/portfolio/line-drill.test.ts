// Tests for line-drill.ts and the line_drill and line_recompute tables (#814).
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema } from "./schema";
import { loadLineEvidence, type LineEvidence } from "./line-evidence";
import { decideDrill, lineStatus, rewordLine, saveDrill, saveRecompute } from "./line-drill";

function db(): Database {
  const d = new Database(":memory:");
  createSchema(d);
  d.run("INSERT INTO experience (id, kind, org, title) VALUES (1, 'job', 'Elocity', 'MA')");
  d.run(`INSERT INTO line_evidence (wording, experience_id, source, method, result, precision, my_part, before_n, after_n, made_on)
         VALUES ('Cut days in stage from 13 to 7', 1, 'pipedrive.db', 'median days', '13 to 7 days', 'exact', 'built the report', 12, 23, '2026-11-07')`);
  return d;
}
const rec = (d: Database, wording = "Cut days in stage from 13 to 7") => loadLineEvidence(d).get(wording)! as LineEvidence;
const drill = (d: Database, r: LineEvidence, grade: "hold" | "soften" | "cut" = "hold") =>
  saveDrill(d, { lineEvidenceId: r.id, wording: r.wording, transcript: [{ q: "What did you decide?", a: "Which stages to chase" }], grade, gradeReason: "held up", softerWording: grade === "soften" ? "Helped cut days in stage" : null });

test("a line ships once drilled, held by the job seeker, and its number recomputed to match", () => {
  const d = db();
  const r = rec(d);
  expect(lineStatus(d, r).ships).toBe(false);
  decideDrill(d, drill(d, r), "hold");
  expect(lineStatus(d, r)).toMatchObject({ numberMayPrint: false, ships: false });
  saveRecompute(d, r, { measures: "median days deals sat per stage", value: "13 to 7 days", working: "steps", matches: true });
  expect(lineStatus(d, r)).toMatchObject({ numberMayPrint: true, ships: true });
});

test("a data-counted number ships on its matching recompute with no drill; a drill decided cut still stands (#1035 D5)", () => {
  const d = db();
  const r = rec(d);
  saveRecompute(d, r, { measures: "median days deals sat per stage", value: "13 to 7 days", working: "steps", matches: true });
  expect(lineStatus(d, r)).toMatchObject({ numberMayPrint: true, ships: true });
  const open = drill(d, r); // a drill started and not yet decided
  expect(lineStatus(d, r).ships).toBe(false);
  decideDrill(d, open, "cut");
  expect(lineStatus(d, r).ships).toBe(false);
});

test("a mismatched recompute blocks the number, and the line ships only as scope", () => {
  const d = db();
  const r = rec(d);
  decideDrill(d, drill(d, r), "hold");
  saveRecompute(d, r, { measures: "median days deals sat per stage", value: "13 to 11 days", working: "steps", matches: false });
  expect(lineStatus(d, r)).toMatchObject({ numberMayPrint: false, ships: false });
  const scope = rec(d, "Built the stage report reps used in reviews");
  expect(scope).toBeUndefined();
  const id = rewordLine(d, r.id, "Built the stage report reps used in reviews", { scopeOnly: true });
  const s = loadLineEvidence(d).get("Built the stage report reps used in reviews")!;
  expect(s.id).toBe(id);
  expect(s.result).toBeNull();
  decideDrill(d, drill(d, s), "hold");
  expect(lineStatus(d, s).ships).toBe(true);
});

test("changed wording needs a new drill: a softened line's new record starts undrilled", () => {
  const d = db();
  const r = rec(d);
  const first = drill(d, r, "soften");
  decideDrill(d, first, "soften");
  const id = rewordLine(d, r.id, "Helped cut days in stage");
  const softer = loadLineEvidence(d).get("Helped cut days in stage")!;
  expect(softer.id).toBe(id);
  expect(lineStatus(d, softer).drill).toBeNull();
  expect(lineStatus(d, r).drill?.decision).toBe("soften");
});

test("editing a record's working needs a new recompute; a drill of other wording never counts", () => {
  const d = db();
  const r = rec(d);
  saveRecompute(d, r, { measures: "m", value: "13 to 7 days", working: "steps", matches: true });
  d.run("UPDATE line_evidence SET method = 'mean days'");
  expect(lineStatus(d, rec(d)).recompute).toBeNull();
  saveDrill(d, { lineEvidenceId: r.id, wording: "Some older wording", transcript: [], grade: "hold", gradeReason: "r", softerWording: null });
  expect(lineStatus(d, rec(d)).drill).toBeNull();
});

test("a soften grade needs its softer wording", () => {
  const d = db();
  const r = rec(d);
  expect(() => saveDrill(d, { lineEvidenceId: r.id, wording: r.wording, transcript: [], grade: "soften", gradeReason: "r", softerWording: null })).toThrow();
});

test("a db made before the tables existed reads as not drilled", () => {
  const d = new Database(":memory:");
  expect(lineStatus(d, { id: 1, wording: "x", result: null } as LineEvidence)).toMatchObject({ drill: null, ships: false });
});
