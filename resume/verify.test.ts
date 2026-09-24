// Tests for resume/verify.ts: a report-only check of a finished Resume
// against the confirmed Facts it cites.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { numbersIn, verifyClaims } from "./verify";

// Experience 1 (Elocity) and 2 (Easy Flux); chunk n belongs to Experience n.
function seeded(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT'), ('internship','Easy Flux','BD Intern')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'elocity words'), (2, 'easy flux words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  return db;
}

type N = [value: number, precision: string, basis?: string];
function addFact(db: Database, experienceId: number, statement: string, numbers: N[] = [], confirmed = true): number {
  const id = (db.query("INSERT INTO fact (statement, ownership, happened_precision) VALUES (?, 'solo', 'within_experience') RETURNING id").get(statement) as any).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?, ?, ?)").run(id, experienceId, statement);
  for (const [value, precision, basis] of numbers) {
    db.query("INSERT INTO fact_number (fact_id, label, value, precision, basis) VALUES (?, 'n', ?, ?, ?)").run(id, value, precision, basis ?? "documented");
  }
  if (confirmed) db.query("UPDATE fact SET status = 'confirmed', readback_id = 1 WHERE id = ?").run(id);
  return id;
}

test("numbersIn reads grouped, decimal, lakh and k numbers, and skips digits inside words", () => {
  expect(numbersIn("a 13,000-record set, ~1,500 orgs (30%), ₹3 lakh, 10+ papers, ₹140.56, 5k rows, B2B, 3D, 12th").map((n) => n.value)).toEqual([
    13000, 1500, 30, 300000, 10, 140.56, 5000,
  ]);
});

test("a claim whose numbers all match its cited Facts has no findings", () => {
  const db = seeded();
  const a = addFact(db, 1, "Enriched a 13,000-record dataset for a 4-person sales team.", [[13000, "exact"], [4, "exact"]]);
  expect(verifyClaims(db, [{ where: "b1", text: "Enriched a 13,000-record dataset for a 4-person sales team.", facts: [a] }])).toEqual([]);
});

test("a claim citing no Fact, or an unconfirmed or missing one, is reported", () => {
  const db = seeded();
  const draft = addFact(db, 1, "draft", [], false);
  const found = verifyClaims(db, [
    { where: "b1", text: "Did a thing.", facts: [] },
    { where: "b2", text: "Did another.", facts: [draft, 999] },
  ]);
  expect(found.map((f) => [f.check, f.where])).toEqual([
    ["uncited", "b1"],
    ["unconfirmed-fact", "b2"],
    ["unconfirmed-fact", "b2"],
  ]);
});

test("a number no cited Fact holds is reported, unless the statement states it or it is a floor-rounded share", () => {
  const db = seeded();
  const f = addFact(db, 1, "Turned 634 contacts into 309 leads over 3 stages.", [[634, "exact"], [309, "exact"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Turned 634 contacts into 309 leads.")).toEqual([]);
  expect(check("A 3-stage funnel.")).toEqual([]); // in the statement, not a fact_number
  expect(check("A 48% lead rate.")).toEqual([]); // floor(309 / 634 * 100) = 48
  expect(check("A 49% lead rate.")).toEqual(["unmatched-number"]); // rounded up: not supported
  expect(check("Turned 700 contacts into leads.")).toEqual(["unmatched-number"]);
});

test("an approx number needs a hedge before it; an at_least number needs + or 'at least'", () => {
  const db = seeded();
  const f = addFact(db, 1, "Removed about 1,500 duplicate orgs (about 30%) and read 10+ papers.", [[1500, "approx"], [30, "approx"], [10, "at_least"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Removed about 1,500 duplicate orgs (~30%).")).toEqual([]);
  expect(check("Removed 1,500 duplicate orgs (30%).")).toEqual(["missing-hedge", "missing-hedge"]);
  expect(check("Read 10+ papers.")).toEqual([]);
  expect(check("Read at least 10 papers.")).toEqual([]);
  expect(check("Read 10 papers.")).toEqual(["missing-hedge"]);
});

test("a recalled number needs the claim to say it is recalled", () => {
  const db = seeded();
  const f = addFact(db, 1, "Managed a budget of roughly ₹3 lakh.", [[300000, "approx", "recalled"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Managed a roughly ₹3 lakh budget (recalled).")).toEqual([]);
  expect(check("Managed a roughly ₹3 lakh budget.")).toEqual(["missing-recalled"]);
});
