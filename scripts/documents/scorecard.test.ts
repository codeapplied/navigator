// Tests for scripts/documents/scorecard.ts: the scorecard rules (parent D10) and the blind reader's result (D3, D6).
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, JOB_SCORECARD_SQL, QUESTION_BANK_SQL, SENT_DOCUMENT_SQL } from "./schema";
import { recordRound } from "./question-bank";
import { checkReview, checkScorecard, loadScorecard, recordReview, saveScorecard, type Review, type Scorecard, type Trait } from "./scorecard";

const URL = "https://example.com/about";
const trait = (name: string, weight: 1 | 2 | 3 = 1): Trait => ({
  name,
  weight,
  anchors: Object.fromEntries(["1", "2", "3", "4", "5"].map((l) => [l, { text: `level ${l}`, quote: "we ship weekly", source: URL }])) as Trait["anchors"],
});
const card = (): Scorecard => ({
  outcomes: ["onboard enterprise clients smoothly"],
  traits: [trait("curious"), trait("ownership", 3), trait("handles ambiguity"), trait("learns fast")],
  sources: [{ url: URL, fetched: "2026-11-13" }],
});

function bank(): Database {
  const db = new Database(":memory:");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  for (const sql of SENT_DOCUMENT_SQL) db.exec(sql);
  db.exec(JOB_SCORECARD_SQL);
  for (const sql of QUESTION_BANK_SQL) db.exec(sql);
  db.query("INSERT INTO applications (id, company, job_title, status) VALUES (1, 'Co', 't', 'prospect')").run();
  return db;
}

test("a scorecard with 4 core traits, anchors and sources passes", () => {
  expect(() => checkScorecard(card())).not.toThrow();
});

test("a scorecard missing a core trait is refused", () => {
  const c = card();
  c.traits[0] = trait("curiosity");
  expect(() => checkScorecard(c)).toThrow(/core trait "curious"/);
});

test("more than 6 traits is refused", () => {
  const c = card();
  c.traits.push(trait("a"), trait("b"), trait("c"));
  expect(() => checkScorecard(c)).toThrow(/4-6 traits/);
});

test("an anchor citing a page that is not in sources is refused", () => {
  const c = card();
  c.traits[1].anchors["3"].source = "https://elsewhere.example";
  expect(() => checkScorecard(c)).toThrow(/not in sources/);
});

test("an anchor with no quote is refused", () => {
  const c = card();
  c.traits[2].anchors["5"].quote = "";
  expect(() => checkScorecard(c)).toThrow(/needs text, quote and source/);
});

const answer = "I audited 15,000 records and removed 1,500 duplicates. I am a passionate self-starter.";
const review = (): Review => ({
  inferredTraits: ["ownership", "data care"],
  scores: {
    curious: { score: 0, evidence: null },
    ownership: { score: 4, evidence: "audited 15,000 records" },
    "handles ambiguity": { score: 0, evidence: null },
    "learns fast": { score: 0, evidence: null },
  },
  adjectives: [{ word: "passionate", quote: "passionate self-starter" }],
});

test("the weighted mean counts ownership's weight 3", () => {
  expect(checkReview(card(), answer, review())).toBeCloseTo(12 / 6, 5);
});

test("a score above 0 with no quote from the answer is refused (a claimed adjective earns 0)", () => {
  const r = review();
  r.scores.curious = { score: 3, evidence: "I am curious" };
  expect(() => checkReview(card(), answer, r)).toThrow(/curious: a score above 0 must quote/);
});

test("the reader must name traits before scoring", () => {
  const r = review();
  r.inferredTraits = [];
  expect(() => checkReview(card(), answer, r)).toThrow(/name the traits/);
});

test("an adjective quoted from words not in the answer is refused", () => {
  const r = review();
  r.adjectives = [{ word: "driven", quote: "driven professional" }];
  expect(() => checkReview(card(), answer, r)).toThrow(/not in the answer/);
});

test("a score for a trait not on the card is refused", () => {
  const r = review();
  r.scores.charisma = { score: 0, evidence: null };
  expect(() => checkReview(card(), answer, r)).toThrow(/not a trait/);
});

test("recordReview writes traits, scores, mean, adjective count and the full output onto the version", () => {
  const db = bank();
  saveScorecard(db, 1, card());
  expect(loadScorecard(db, 1)?.traits).toHaveLength(4);
  const { versionId } = recordRound(db, { applicationId: 1, question: "Why this role?", type: "motivation", text: answer });
  const out = recordReview(db, versionId, review());
  expect(out.adjectiveCount).toBe(1);
  const row = db.query("SELECT inferred_traits, scores, score, adjective_count, review FROM answer_version WHERE id = ?").get(versionId) as Record<string, string | number>;
  expect(JSON.parse(row.inferred_traits as string)).toEqual(["ownership", "data care"]);
  expect(JSON.parse(row.scores as string).ownership).toBe(4);
  expect(row.score).toBeCloseTo(2, 5);
  expect(row.adjective_count).toBe(1);
  expect(JSON.parse(row.review as string).adjectives[0].word).toBe("passionate");
});

test("recordReview with no scorecard saved says so and writes nothing", () => {
  const db = bank();
  const { versionId } = recordRound(db, { applicationId: 1, question: "Why?", type: "motivation", text: answer });
  expect(() => recordReview(db, versionId, review())).toThrow(/no scorecard/);
  expect((db.query("SELECT adjective_count FROM answer_version WHERE id = ?").get(versionId) as { adjective_count: number | null }).adjective_count).toBeNull();
});

test("an adjective with an empty quote is refused", () => {
  const r = review();
  r.adjectives = [{ word: "driven", quote: "" }];
  expect(() => checkReview(card(), answer, r)).toThrow(/not in the answer/);
});
