import { expect, test } from "bun:test";
import { addGapNote, answer, counts, emptyState, postingCounts, stateOf, statePath, suggestionProblems, unconfirmedDraftFacts, type Suggestion } from "./suggestions";
import type { FitCheckEntry } from "./log";

const fitCheck: FitCheckEntry[] = [
  { requirement: "Build target lists in Apollo", verdict: "translated", facts: [248], onBase: true },
  { requirement: "Run SEA campaigns", verdict: "gap", facts: [], onBase: false },
];
const s = (over: Partial<Suggestion> = {}): Suggestion => ({
  id: "s1", requirement: "Build target lists in Apollo", line: "Built a Clay waterfall", why: "No ICP named.", means: "Leads judged before outreach.",
  move: "Reframe", pro: "Lead with the rule.", rec: "change", needs: ["enrichment"], ...over,
});

test("a Suggestion must name a Fit check requirement and a printed line word for word (#1010)", () => {
  expect(suggestionProblems([s()], fitCheck, ["Built a Clay waterfall"])).toEqual([]);
  const bad = suggestionProblems([s({ requirement: "Something else", line: "Not printed" })], fitCheck, ["Built a Clay waterfall"]);
  expect(bad.join("\n")).toContain("not a requirement");
  expect(bad.join("\n")).toContain("not printed");
});

test("a Suggestion needs its why and meaning, a known move, and a drafted line cites Facts (D8, D9)", () => {
  const bad = suggestionProblems([s({ id: "x", why: "", means: " ", pro: "", move: "Polish" as Suggestion["move"], rec: "maybe" as Suggestion["rec"], draft: { text: "t", facts: [] } })], fitCheck, ["Built a Clay waterfall"]);
  for (const w of ["an id is", "no why", "no means", "no pro", "move must be", "rec must be", "cite its confirmed Facts"]) expect(bad.join("\n")).toContain(w);
  expect(suggestionProblems([s(), s()], fitCheck, ["Built a Clay waterfall"]).join("\n")).toContain("id used twice");
});

test("answers move a Suggestion open -> yes -> confirmed, and undo leaves the original (D3)", () => {
  let st = emptyState();
  expect(stateOf(st, "s1")).toBe("open");
  st = answer(st, s(), "yes", "t1");
  expect(stateOf(st, "s1")).toBe("yes");
  expect(() => answer(st, s(), "confirm", "t2")).toThrow("no drafted line");
  const drafted = s({ draft: { text: "Built an ICP-led list", facts: [248] } });
  st = answer(st, drafted, "confirm", "t2");
  expect(stateOf(st, "s1")).toBe("confirmed");
  st = answer(st, drafted, "undo", "t3");
  expect(stateOf(st, "s1")).toBe("undone");
  expect(st.suggestions.s1.history.map((h) => h.answer)).toEqual(["yes", "confirm", "undo"]);
  expect(() => answer(emptyState(), s(), "confirm", "t")).toThrow("is open");
});

test("a no can be reopened, and counts report answers and undos for the after-review measure", () => {
  let st = answer(emptyState(), s(), "no", "t1");
  st = answer(st, s(), "yes", "t2");
  st = answer(st, s({ id: "s2" }), "no", "t3");
  st = answer(st, s({ id: "s3", draft: { text: "x", facts: [1] } }), "yes", "t4");
  st = answer(st, s({ id: "s3", draft: { text: "x", facts: [1] } }), "undo", "t5");
  expect(counts(st)).toEqual({ answered: 3, yes: 1, no: 1, confirmed: 0, undone: 1, gapNotes: 0 });
});

test("a Gap note is kept only for a real Gap, with what was done, and writes no Fact (D6)", () => {
  expect(() => addGapNote(emptyState(), fitCheck, "Build target lists in Apollo", "did it", "t")).toThrow("not a Gap");
  expect(() => addGapNote(emptyState(), fitCheck, "Run SEA campaigns", "  ", "t")).toThrow("needs what");
  expect(addGapNote(emptyState(), fitCheck, "Run SEA campaigns", " ran Google Ads ", "t").gaps).toEqual([{ requirement: "Run SEA campaigns", note: "ran Google Ads", at: "t" }]);
});

test("the answers sit in the Job's Drafts folder, and posting counts come from the tally", () => {
  expect(statePath(30, "/d/drafts")).toBe("/d/drafts/job-30/suggestions.outcomes.json");
  const tally = { postings: 27, onList: [{ need: "ownership", count: 19 }], rare: [{ need: "lead-qualification", count: 6 }] };
  expect(postingCounts(["ownership", "lead-qualification", "unknown"], tally)).toBe("ownership 19 of 27 · lead-qualification 6 of 27 · unknown 0 of 27");
});

test("a drafted line citing a Fact that is not confirmed is named, so the build refuses it (D8)", () => {
  const drafted = [s({ draft: { text: "x", facts: [248, 999] } }), s({ id: "s2" })];
  expect(unconfirmedDraftFacts(drafted, new Set([248]))).toEqual(["s1: Fact 999 is not a confirmed Fact"]);
  expect(unconfirmedDraftFacts(drafted, new Set([248, 999]))).toEqual([]);
});
