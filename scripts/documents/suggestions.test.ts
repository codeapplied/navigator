import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addGapNote, answer, counts, react, reactionsOf, emptyState, loadState, pickedOf, postingCounts, stateOf, statePath, suggestionProblems, unconfirmedDraftFacts, type Suggestion } from "./suggestions";
import type { FitCheckEntry } from "./log";

const fitCheck: FitCheckEntry[] = [
  { requirement: "Build target lists in Apollo", verdict: "translated", facts: [248], onBase: true },
  { requirement: "Run SEA campaigns", verdict: "gap", facts: [], onBase: false },
];
const s = (over: Partial<Suggestion> = {}): Suggestion => ({
  id: "s1", requirement: "Build target lists in Apollo", line: "Built a Clay waterfall", why: "No ICP named.", means: "Leads judged before outreach.",
  move: "Reframe", pro: "Lead with the rule.", rec: "change", needs: ["enrichment"], ...over,
});
const versions = s({
  variants: [
    { text: "Built an ICP-led list", source: "fact", facts: [248] },
    { text: "Prequalified leads in Hunter", source: "told", facts: [], basis: '"hunter->pipedrive->sharepoint" (2026-11-18)' },
  ],
});

test("a Suggestion must name a Fit check requirement and a printed line word for word (#1010)", () => {
  expect(suggestionProblems([s()], fitCheck, ["Built a Clay waterfall"])).toEqual([]);
  const bad = suggestionProblems([s({ requirement: "Something else", line: "Not printed" })], fitCheck, ["Built a Clay waterfall"]);
  expect(bad.join("\n")).toContain("not a requirement");
  expect(bad.join("\n")).toContain("not printed");
});

test("a Suggestion needs its why, meaning and move; a version says where it comes from (D8, D9, D12)", () => {
  const bad = suggestionProblems([s({
    id: "x", why: "", means: " ", pro: "", move: "Polish" as Suggestion["move"], rec: "maybe" as Suggestion["rec"],
    variants: [{ text: "t", source: "fact", facts: [] }, { text: "u", source: "inferred", facts: [] }, { text: "", source: "guess" as "fact", facts: [] }],
  })], fitCheck, ["Built a Clay waterfall"]);
  for (const w of ["an id is", "no why", "no means", "no pro", "move must be", "rec must be", "version 1: a version from your Facts must cite them", "version 2: a inferred version says what it rests on", "version 3: source must be", "version 3: no text"]) expect(bad.join("\n")).toContain(w);
  expect(suggestionProblems([s(), s()], fitCheck, ["Built a Clay waterfall"]).join("\n")).toContain("id used twice");
  expect(suggestionProblems([versions], fitCheck, ["Built a Clay waterfall"])).toEqual([]);
});

test("a version said to come from Facts may cite only confirmed ones; told and inferred ones are not checked here (D12)", () => {
  const v = s({ variants: [{ text: "x", source: "fact", facts: [248, 999] }, { text: "y", source: "inferred", facts: [777], basis: "reasoning" }] });
  expect(unconfirmedDraftFacts([v], new Set([248]))).toEqual(["s1 version 1: Fact 999 is not a confirmed Fact"]);
});

test("Show me versions, pick one, confirm it; undo leaves the original (D3, D13)", () => {
  let st = answer(emptyState(), versions, "versions", "t1");
  expect(stateOf(st, "s1")).toBe("asked");
  st = answer(st, versions, "pick", "t2", { variant: 0 });
  expect([stateOf(st, "s1"), pickedOf(st, "s1")]).toEqual(["picked", 0]);
  st = answer(st, versions, "confirm", "t3");
  expect(stateOf(st, "s1")).toBe("confirmed");
  st = answer(st, versions, "undo", "t4");
  expect(stateOf(st, "s1")).toBe("undone");
  expect(st.suggestions.s1.history.map((h) => h.answer)).toEqual(["versions", "pick", "confirm", "undo"]);
});

test("a version from what was told or inferred cannot be confirmed before a Read-back (D12)", () => {
  const st = answer(emptyState(), versions, "pick", "t1", { variant: 1 });
  expect(() => answer(st, versions, "confirm", "t2")).toThrow("needs your Read-back");
  expect(() => answer(emptyState(), versions, "pick", "t", { variant: 5 })).toThrow("no version 6");
  expect(() => answer(emptyState(), versions, "confirm", "t")).toThrow("has no version");
  expect(() => answer(emptyState(), versions, "confirm", "t", { variant: 1 })).toThrow("needs your Read-back");
  expect(stateOf(answer(emptyState(), versions, "confirm", "t", { variant: 0 }), "s1")).toBe("confirmed");
});

test("Here's what I did needs the note, and Not true and The line is fine can be reopened (D13)", () => {
  expect(() => answer(emptyState(), s(), "did", "t", { note: " " })).toThrow("needs what");
  let st = answer(emptyState(), s(), "did", "t1", { note: " ran it in Hunter " });
  expect(st.suggestions.s1.history[0].note).toBe("ran it in Hunter");
  st = answer(st, s(), "untrue", "t2");
  expect(stateOf(st, "s1")).toBe("untrue");
  expect(() => answer(st, s(), "fine", "t3")).toThrow("is untrue");
  st = answer(st, s(), "versions", "t3");
  expect(stateOf(st, "s1")).toBe("asked");
});

test("answers given before D13 read as asked and fine, and counts report them with undos", () => {
  const dir = mkdtempSync(join(tmpdir(), "sugg-"));
  const p = join(dir, "suggestions.outcomes.json");
  writeFileSync(p, JSON.stringify({ suggestions: { s1: { state: "yes", history: [{ answer: "yes", at: "t" }] }, s2: { state: "no", history: [{ answer: "no", at: "t" }] } }, gaps: [] }));
  let st = loadState(p);
  expect([stateOf(st, "s1"), stateOf(st, "s2")]).toEqual(["asked", "fine"]);
  st = answer(st, versions, "pick", "t1", { variant: 0 });
  st = answer(st, versions, "undo", "t2");
  expect(counts(st)).toMatchObject({ answered: 2, fine: 1, undone: 1, undoes: 1, gapNotes: 0 });
  rmSync(dir, { recursive: true, force: true });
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
  expect(postingCounts(["cross-team"], { ...tally, dropped: [{ need: "cross-team", count: 5 }] })).toBe("cross-team 5 of 27");
});

test("a Suggestion from the job seeker's own note needs no Job line (D14)", () => {
  expect(suggestionProblems([s({ requirement: "", asked: "Cut: remove engineer" })], fitCheck, ["Built a Clay waterfall"])).toEqual([]);
  expect(suggestionProblems([s({ requirement: "" })], fitCheck, ["Built a Clay waterfall"]).join("\n")).toContain("is not a requirement");
});

test("keep, drop and edit a version are recorded with reasons and leave the note's state as it is (D19)", () => {
  let st = answer(emptyState(), versions, "versions", "t1");
  st = react(st, versions, "drop", "t2", { variant: 0, reasons: ["too long", "sounds inflated"], note: "cut the numbers" });
  st = react(st, versions, "keep", "t3", { variant: 1 });
  expect(stateOf(st, "s1")).toBe("asked");
  expect(reactionsOf(st, "s1")).toEqual({ 0: { answer: "drop", reasons: ["too long", "sounds inflated"], note: "cut the numbers", text: undefined }, 1: { answer: "keep", reasons: undefined, note: undefined, text: undefined } });
  st = react(st, versions, "edit", "t4", { variant: 0, text: "Built an ICP-led list of 634 contacts" });
  expect(reactionsOf(st, "s1")[0]).toMatchObject({ answer: "edit", text: "Built an ICP-led list of 634 contacts" });
  expect(() => react(st, versions, "drop", "t", { variant: 0, reasons: ["meh"] })).toThrow("unknown reason");
  expect(() => react(st, versions, "edit", "t", { variant: 0, text: " " })).toThrow("needs the edited text");
  expect(() => react(st, versions, "keep", "t", { variant: 7 })).toThrow("no version 8");
});

test("a confirmed note can switch to another version from your Facts in one answer", () => {
  let st = answer(emptyState(), versions, "confirm", "t1", { variant: 0 });
  const three = s({ variants: [...versions.variants!, { text: "Tool-free version", source: "fact", facts: [248] }] });
  st = answer(st, three, "confirm", "t2", { variant: 2 });
  expect([stateOf(st, "s1"), pickedOf(st, "s1")]).toEqual(["confirmed", 2]);
  expect(() => answer(st, three, "confirm", "t3", { variant: 1 })).toThrow("needs your Read-back");
});
