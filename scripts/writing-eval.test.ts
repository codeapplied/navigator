import { expect, test } from "bun:test";
import { evaluate, runCases, type Case } from "./writing-eval.ts";

const rules = (t: string, ctx = {}) => evaluate(t, ctx).map((f) => f.rule);

test("each rule flags its own wording and names where it is written", () => {
  expect(rules("I built it solo.")).toContain("solo");
  expect(rules("Largely self-taught in SQL.")).toContain("self-taught");
  expect(rules("Glad to hit a wrong turn.")).toContain("idiom");
  expect(rules("Kindly revert at the earliest.")).toContain("indian-english-formula");
  expect(rules("Thanks so much!")).toContain("tone-marks");
  expect(rules("A reliable, dependable owner.")).toContain("trait-in-words");
  expect(rules("I think it worked, maybe.")).toContain("hedge");
  expect(evaluate("I built it solo.")[0].source).toContain("voice.md");
});

test("casual-framing is narrow: a role turned a role, never a result", () => {
  expect(rules("Engineer (IIT Madras) turned MBA (IIM Udaipur), building lead systems.")).toContain("casual-framing");
  expect(rules("analyst turned founder")).toContain("casual-framing");
  expect(rules("a pipeline that turned 7,670 records into 634 contacts")).not.toContain("casual-framing");
  expect(rules("The engineer turned the data into a report.")).not.toContain("casual-framing");
});

test("a plain, owned sentence is not flagged", () => {
  expect(evaluate("I sent 1,200 emails from the reps' mailboxes. Nine became demos.")).toEqual([]);
});

test("messy real input: mixed case, quotes, a line over 35 words, an unconfirmed fill", () => {
  const long = "- " + Array(40).fill("word").join(" ");
  expect(rules(long)).toContain("long-bullet");
  expect(rules("Ran “Marketo” for SOLO campaigns")).toContain("solo");
  expect(rules("Led a team of 5", { unconfirmed: ["LED A TEAM OF 5"] })).toContain("inferred-printed");
  expect(rules("as one of two interns", { chatWords: ["As one of two interns"] })).toContain("copied-chat-wording");
});

test("the check line: 6 of 9 passes, 5 of 9 fails, empty fails", () => {
  const mk = (n: number): Case[] =>
    Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, date: "2026-12-26", draft: i < n ? "built solo" : "built it", reason: "r", rule: "solo" }));
  expect(runCases(mk(6)).ok).toBe(true);
  expect(runCases(mk(5)).ok).toBe(false);
  expect(runCases([]).ok).toBe(false);
});

test("a case flagged for a different rule than its reason names counts as missed", () => {
  const r = runCases([{ id: "x", date: "2026-12-26", draft: "I built it solo!", reason: "r", rule: "hedge" }]);
  expect(r.rows[0].flagged).toBe(true);
  expect(r.rows[0].right).toBe(false);
});

test("the picked cases: 6 of 9 flagged, and the three not text-checkable stay as misses", async () => {
  const cases = (await Bun.file(new URL("../docs/writing-eval/cases.json", import.meta.url)).json()) as Case[];
  const r = runCases(cases);
  expect(r.ok).toBe(true);
  expect(r.rows.filter((x) => !x.right).map((x) => x.id).sort()).toEqual(["email-drafted-before-outcome", "outreach-too-technical", "tasks-listed-not-corporate-register"]);
});
