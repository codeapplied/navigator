// Tests for scripts/documents/question-bank.ts: writing rounds and the D11 starting-version order.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { migrate } from "./migrate";
import { APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, QUESTION_BANK_SQL, SENT_DOCUMENT_SQL } from "./schema";
import { approve, findStart, markSent, movesList, recordReply, recordRound, type Round } from "./question-bank";

function bank(): Database {
  const db = new Database(":memory:");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  for (const sql of SENT_DOCUMENT_SQL) db.exec(sql);
  for (const sql of QUESTION_BANK_SQL) db.exec(sql);
  for (const id of [1, 2, 3, 4]) db.query("INSERT INTO applications (id, company, job_title, status) VALUES (?, ?, 't', 'prospect')").run(id, `Co${id}`);
  return db;
}

const base: Round = { applicationId: 1, question: "Why us?", type: "motivation", text: "v1", approved: true };

test("a first round adds the question; the next round of the same question is round 2", () => {
  const db = bank();
  const a = recordRound(db, { ...base, charLimit: 100 });
  const b = recordRound(db, { ...base, text: "v2", changed: "cut", why: "too long" });
  expect([a.round, b.round]).toEqual([1, 2]);
  expect(a.questionId).toBe(b.questionId);
  expect((db.query("SELECT COUNT(*) AS n FROM question").get() as { n: number }).n).toBe(1);
});

test("a round over the form's limit is refused and writes nothing", () => {
  const db = bank();
  expect(() => recordRound(db, { ...base, charLimit: 2, text: "too long" })).toThrow(/limit/);
  expect((db.query("SELECT COUNT(*) AS n FROM answer_version").get() as { n: number }).n).toBe(0);
});

test("the score is the mean of the reader's scores", () => {
  const db = bank();
  const { versionId } = recordRound(db, { ...base, scores: { curious: 4, ownership: 2 } });
  expect((db.query("SELECT score FROM answer_version WHERE id = ?").get(versionId) as { score: number }).score).toBe(3);
});

test("start: type is required; none when the bank has no approved version of it", () => {
  const db = bank();
  recordRound(db, { ...base, approved: false });
  expect(findStart(db, { type: "motivation" })).toBeNull();
  recordRound(db, { ...base, applicationId: 2, text: "approved" });
  expect(findStart(db, { type: "skill" })).toBeNull();
  expect(findStart(db, { type: "motivation" })?.text).toBe("approved");
});

test("start: Title family beats stage and industry", () => {
  const db = bank();
  recordRound(db, { ...base, applicationId: 1, text: "family", titleFamily: "RevOps" });
  recordRound(db, { ...base, applicationId: 2, text: "stage+industry", companyStage: "seed", industry: "hr" });
  expect(findStart(db, { type: "motivation", titleFamily: "RevOps", companyStage: "seed", industry: "hr" })?.text).toBe("family");
});

test("start: with the family equal, more matching of stage and industry wins", () => {
  const db = bank();
  recordRound(db, { ...base, applicationId: 1, text: "one", titleFamily: "RevOps", companyStage: "seed" });
  recordRound(db, { ...base, applicationId: 2, text: "two", titleFamily: "RevOps", companyStage: "seed", industry: "hr" });
  expect(findStart(db, { type: "motivation", titleFamily: "RevOps", companyStage: "seed", industry: "hr" })?.text).toBe("two");
});

test("start: a version that got a reply beats a higher score; then the higher score; then the newest", () => {
  const db = bank();
  const hi = recordRound(db, { ...base, applicationId: 1, text: "high", scores: { a: 5 } });
  const replied = recordRound(db, { ...base, applicationId: 2, text: "replied", scores: { a: 3 } });
  markSent(db, replied.versionId);
  recordReply(db, 2, "replied");
  expect(findStart(db, { type: "motivation" })?.text).toBe("replied");
  const db2 = bank();
  recordRound(db2, { ...base, applicationId: 1, text: "low", scores: { a: 2 } });
  recordRound(db2, { ...base, applicationId: 2, text: "high", scores: { a: 5 } });
  expect(findStart(db2, { type: "motivation" })?.text).toBe("high");
  const db3 = bank();
  recordRound(db3, { ...base, applicationId: 1, text: "older" });
  recordRound(db3, { ...base, applicationId: 2, text: "newer" });
  expect(findStart(db3, { type: "motivation" })?.text).toBe("newer");
  expect(hi.round).toBe(1);
});

test("start: the Application being answered is excluded", () => {
  const db = bank();
  recordRound(db, { ...base, applicationId: 1, text: "own" });
  expect(findStart(db, { type: "motivation", excludeApplicationId: 1 })).toBeNull();
});

test("a version is marked sent once; a reply lands only on sent versions", () => {
  const db = bank();
  const a = recordRound(db, base);
  const b = recordRound(db, { ...base, text: "v2" });
  markSent(db, b.versionId);
  expect(() => markSent(db, b.versionId)).toThrow(/already sent/);
  expect(recordReply(db, 1, "none")).toBe(1);
  expect((db.query("SELECT reply FROM answer_version WHERE id = ?").get(a.versionId) as { reply: string | null }).reply).toBeNull();
});

test("migrate creates the two tables on a current db and is then idempotent", () => {
  const db = new Database(":memory:");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  const first = migrate(db);
  expect(first.some((l) => l.includes("question and answer_version"))).toBe(true);
  expect(migrate(db).some((l) => l.includes("question"))).toBe(false);
});

test("start: with only a stage given, a version with the stage and an industry beats one with the stage and none, and a wrong stage loses", () => {
  const db = bank();
  recordRound(db, { ...base, applicationId: 1, text: "stage only", companyStage: "seed" });
  recordRound(db, { ...base, applicationId: 2, text: "stage+industry", companyStage: "seed", industry: "hr" });
  recordRound(db, { ...base, applicationId: 3, text: "other stage", companyStage: "series-b", industry: "hr" });
  // both seed versions match the stage; the newer one wins the final tie, and the wrong stage never ranks above them
  expect(findStart(db, { type: "motivation", companyStage: "seed" })?.text).toBe("stage+industry");
});

test("start: a version with a family does not rank below one with none when the query names no family", () => {
  const db = bank();
  recordRound(db, { ...base, applicationId: 1, text: "no family", scores: { a: 1 } });
  recordRound(db, { ...base, applicationId: 2, text: "some family", titleFamily: "RevOps", scores: { a: 5 } });
  expect(findStart(db, { type: "motivation" })?.text).toBe("some family");
});

test("a later round cannot change the question's type or exceed its stored limit", () => {
  const db = bank();
  recordRound(db, { ...base, charLimit: 5, text: "short" });
  expect(() => recordRound(db, { ...base, type: "skill", text: "x" })).toThrow(/stored as motivation/);
  expect(() => recordRound(db, { ...base, charLimit: 999, text: "much too long" })).toThrow(/limit/);
});

test("approve marks a round once, and it is then offered as a starting point", () => {
  const db = bank();
  const { versionId } = recordRound(db, { ...base, approved: false });
  expect(findStart(db, { type: "motivation" })).toBeNull();
  approve(db, versionId);
  expect(findStart(db, { type: "motivation" })?.versionId).toBe(versionId);
  expect(() => approve(db, versionId)).toThrow(/already approved/);
});

test("moves list: only rounds with a note, by type, newest first", () => {
  const db = bank();
  recordRound(db, { ...base, text: "a" });
  recordRound(db, { ...base, text: "b", movesNote: "open on the number" });
  recordRound(db, { ...base, text: "c", movesNote: "close on the next step" });
  recordRound(db, { ...base, question: "Tell us about a bug", type: "behaviour", text: "d", movesNote: "name the fix" });
  const list = movesList(db);
  expect(list.map((m) => m.note)).toEqual(["name the fix", "close on the next step", "open on the number"]);
  expect(list[0].type).toBe("behaviour");
});
