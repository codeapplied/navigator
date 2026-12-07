import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema, COMPETENCY_SEED_SQL } from "./schema";
import { pendingDrafts, pendingSummary } from "./pending";

function seeded(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT'), ('internship','Easy Flux','BD Intern')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'elocity words'), (2, 'easy flux words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  // a draft Fact with every blocker, one confirmed Fact, one Fact from the other Experience
  db.exec("INSERT INTO fact (statement) VALUES ('draft')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (1, 1, 'draft')");
  db.exec("INSERT INTO fact_number (fact_id, label, value) VALUES (1, 'records', 7670)");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision) VALUES ('done', 'solo', 'within_experience')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (2, 1, 'done')");
  db.exec("UPDATE fact SET status = 'confirmed', readback_id = 1 WHERE id = 2");
  db.exec("INSERT INTO fact (statement) VALUES ('other experience')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (3, 2, 'other')");
  db.exec("INSERT INTO context (experience_id, section, body) VALUES (1, 'learned', 'a lesson')");
  db.exec(`INSERT INTO artifact (experience_id, kind, title, location, public) VALUES
    (1, 'repo', 'public repo', 'https://github.com/x/r', 1),
    (1, 'file', 'private deck', 'inbox/elocity/deck.pdf', 0)`);
  db.exec("INSERT INTO party (kind, name) VALUES ('person', 'Founder')");
  db.exec("INSERT INTO experience_party (experience_id, party_id, role) VALUES (1, 1, 'manager')");
  db.exec("INSERT INTO claim_limit (experience_id, subject, must_not_say) VALUES (1, 'tender', 'win rate')");
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement) VALUES (1, 'trait', 'initiative', 'starts things')");
  db.exec("INSERT INTO open_question (chunk_id, about, question) VALUES (1, 'fact 1', 'which month?'), (2, 'other', 'not this one')");
  return db;
}

test("lists one Experience's unconfirmed drafts, with what blocks each Artifact (an unknown owner, date or number precision blocks no Fact, #1116)", () => {
  const p = pendingDrafts(seeded(), 1);
  expect(p.facts.map((f) => f.statement)).toEqual(["draft"]);
  expect(p.facts[0].blockers).toEqual([]);
  expect(p.facts[0].numbers.map((n: any) => n.value)).toEqual([7670]);
  expect(p.context.map((c: any) => c.body)).toEqual(["a lesson"]);
  expect(p.artifacts.map((a: any) => [a.title, a.blockers])).toEqual([["public repo", ["own_work"]], ["private deck", ["own_work"]]]);
  expect(p.parties.map((x: any) => [x.name, x.role])).toEqual([["Founder", "manager"]]);
  expect(p.claimLimits.map((c: any) => c.subject)).toEqual(["tender"]);
  expect(p.attributes.map((a: any) => a.statement)).toEqual(["starts things"]);
  expect(p.openQuestions.map((q: any) => q.question)).toEqual(["which month?"]);
});

test("the summary counts pending drafts per Experience and leaves out Experiences with none", () => {
  const db = seeded();
  expect(pendingSummary(db)).toEqual([
    { experience_id: 1, org: "Elocity", title: "MT", total: 8, parked: [] },
    { experience_id: 2, org: "Easy Flux", title: "BD Intern", total: 2, parked: [] },
  ]);
  db.exec("DELETE FROM open_question WHERE chunk_id = 2");
  db.exec("DELETE FROM fact_source WHERE fact_id = 3");
  db.exec("DELETE FROM fact WHERE id = 3");
  expect(pendingSummary(db).map((s) => s.experience_id)).toEqual([1]);
});

test("context with no date blocks nothing, and a non-weakness attribute with no evidence carry the blockers their confirm gates enforce", () => {
  const db = seeded();
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement) VALUES (1, 'weakness', 'initiative', 'opinion only')");
  const p = pendingDrafts(db, 1);
  expect(p.context.map((c: any) => c.blockers)).toEqual([[]]);
  expect(p.attributes.map((a: any) => [a.statement, a.blockers])).toEqual([["starts things", ["evidence"]], ["opinion only", []]]);
});

test("lists unconfirmed viewpoints and goals whose source chunk belongs to the Experience", () => {
  const db = seeded();
  db.exec("INSERT INTO viewpoint (statement) VALUES ('elocity view'), ('easy flux view')");
  db.exec("INSERT INTO viewpoint_source (viewpoint_id, chunk_id, quote) VALUES (1, 1, 'q'), (2, 2, 'q')");
  db.exec("INSERT INTO goal (kind, statement) VALUES ('learn', 'playbook')");
  db.exec("INSERT INTO goal_source (goal_id, chunk_id, quote) VALUES (1, 1, 'q')");
  const p = pendingDrafts(db, 1);
  expect(p.viewpoints.map((v: any) => v.statement)).toEqual(["elocity view"]);
  expect(p.goals.map((g: any) => g.statement)).toEqual(["playbook"]);
});

test("a parked open question leaves the Read-back and is counted under its issue", () => {
  const db = seeded();
  const parked = [{ item: "open_question 1", issue: 88 }];
  const p = pendingDrafts(db, 1, parked);
  expect(p.openQuestions).toEqual([]);
  expect(p.parked.map((q: any) => [q.question, q.issue])).toEqual([["which month?", 88]]);
  expect(pendingSummary(db, parked)[0]).toEqual({ experience_id: 1, org: "Elocity", title: "MT", total: 7, parked: [{ issue: 88, count: 1 }] });
});

test("an Experience whose only drafts are parked is still listed, with nothing pending", () => {
  const db = seeded();
  db.exec("DELETE FROM fact_source WHERE fact_id = 3");
  db.exec("DELETE FROM fact WHERE id = 3");
  db.exec("INSERT INTO open_question (chunk_id, about, question) VALUES (2, 'held', 'later')");
  expect(pendingSummary(db, [{ item: "open_question 2", issue: 88 }, { item: "open_question 3", issue: 88 }])[1])
    .toEqual({ experience_id: 2, org: "Easy Flux", title: "BD Intern", total: 0, parked: [{ issue: 88, count: 2 }] });
});
