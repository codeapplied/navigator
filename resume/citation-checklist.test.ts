// Tests for the base-Resume citation-checklist helper (issue #51): a pure
// function enumerating every confirmed Experience together with the ids of
// every confirmed Fact attributed to it, via the new builder_fact_experience
// view (scripts/portfolio/schema.ts) -- so an agent assembling a base
// Resume's Selection has a mechanical checklist and misses nothing by
// omission. Fixture helpers follow check.test.ts's addFact pattern.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { citationChecklist, groupBySection, SECTION_ORDER } from "./citation-checklist";
import { assertNoBaseTableAccess } from "./access-contract";

function freshDb(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  return db;
}

function addExperience(db: Database, org: string, title: string, kind = "job"): number {
  return (
    db
      .query("INSERT INTO experience (kind, org, title, start_date) VALUES (?, ?, ?, '2026-01') RETURNING id")
      .get(kind, org, title) as any
  ).id;
}

// Adds a Fact sourced from a chunk under experienceId; confirms it unless told not to.
function addFact(db: Database, experienceId: number, statement: string, confirmed = true): number {
  const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text) VALUES (?, ?) RETURNING id").get(experienceId, statement) as any).id;
  const factId = (
    db.query("INSERT INTO fact (statement, ownership, happened_on, happened_precision) VALUES (?, 'solo', '2026-01', 'approx') RETURNING id").get(statement) as any
  ).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?,?,?)").run(factId, chunkId, statement);
  if (confirmed) {
    const readbackId = (db.query("INSERT INTO readback (chunk_id, confirmed_at) VALUES (?, '2026-09-20T00:00:00Z') RETURNING id").get(chunkId) as any).id;
    db.query("UPDATE fact SET status='confirmed', readback_id=? WHERE id=?").run(readbackId, factId);
  }
  return factId;
}

test("an Experience with confirmed Facts includes all of them", () => {
  const db = freshDb();
  const exId = addExperience(db, "Test Co", "Tester");
  const f1 = addFact(db, exId, "Did the first thing.");
  const f2 = addFact(db, exId, "Did the second thing.");

  const checklist = citationChecklist(db);
  const entry = checklist.find((e) => e.id === exId)!;
  expect(entry.facts.map((f) => f.id).sort()).toEqual([f1, f2].sort());
});

test("an Experience with zero confirmed Facts still appears, with an empty Fact list", () => {
  const db = freshDb();
  const exId = addExperience(db, "Empty Co", "Nobody");

  const checklist = citationChecklist(db);
  const entry = checklist.find((e) => e.id === exId);
  expect(entry).toBeDefined();
  expect(entry!.facts).toEqual([]);
});

test("an unconfirmed Fact never appears in the checklist, even alongside a confirmed one", () => {
  const db = freshDb();
  const exId = addExperience(db, "Test Co", "Tester");
  const confirmed = addFact(db, exId, "Confirmed thing.");
  addFact(db, exId, "Unconfirmed thing.", false);

  const checklist = citationChecklist(db);
  const entry = checklist.find((e) => e.id === exId)!;
  expect(entry.facts.map((f) => f.id)).toEqual([confirmed]);
});

test("a Fact whose only source chunk belongs to a different Experience than expected is attributed to the chunk's real Experience, not one that also has Facts of its own", () => {
  const db = freshDb();
  const expected = addExperience(db, "Expected Co", "Intended Role");
  const actual = addExperience(db, "Actual Co", "Real Owner");
  // expected has a genuine Fact of its own, so a bug that misattributed the
  // other Fact to expected (instead of dropping or duplicating it) would
  // surface as an extra id here, not just an empty list turning non-empty.
  const expectedOwnFact = addFact(db, expected, "A fact that really does belong to Expected Co.");
  const misfiled = addFact(db, actual, "Misfiled-sounding thing.");

  const checklist = citationChecklist(db);
  const expectedEntry = checklist.find((e) => e.id === expected)!;
  const actualEntry = checklist.find((e) => e.id === actual)!;
  expect(expectedEntry.facts.map((f) => f.id)).toEqual([expectedOwnFact]);
  expect(actualEntry.facts.map((f) => f.id)).toEqual([misfiled]);
});

test("covers more than one Experience in one checklist call", () => {
  const db = freshDb();
  const ex1 = addExperience(db, "Co A", "Role A");
  const ex2 = addExperience(db, "Co B", "Role B");
  const f1 = addFact(db, ex1, "Thing at A.");
  const f2 = addFact(db, ex2, "Thing at B.");

  const checklist = citationChecklist(db);
  expect(checklist.find((e) => e.id === ex1)!.facts.map((f) => f.id)).toEqual([f1]);
  expect(checklist.find((e) => e.id === ex2)!.facts.map((f) => f.id)).toEqual([f2]);
});

test("citation-checklist.ts never names a base table directly -- only builder_* views", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "citation-checklist.ts"));
});

test("groupBySection buckets Experiences by their kind's Section", () => {
  const db = freshDb();
  const job = addExperience(db, "Co A", "Engineer", "job");
  const project = addExperience(db, "Thesis", "Author", "project");
  const position = addExperience(db, "Club", "Head", "position");
  const achievement = addExperience(db, "Robot drive", "Builder", "achievement");

  const bySection = groupBySection(citationChecklist(db));
  expect(bySection["Experience"]!.map((e) => e.id)).toEqual([job]);
  expect(bySection["Projects and Papers"]!.map((e) => e.id)).toEqual([project]);
  expect(bySection["Leadership & Activities"]!.map((e) => e.id).sort()).toEqual([position, achievement].sort());
});

test("groupBySection keeps a Section with zero Experiences visible as an empty array", () => {
  const db = freshDb();
  addExperience(db, "Co A", "Engineer", "job");

  const bySection = groupBySection(citationChecklist(db));
  expect(bySection["Leadership & Activities"]).toEqual([]);
  expect(Object.keys(bySection).sort()).toEqual([...SECTION_ORDER].sort());
});
