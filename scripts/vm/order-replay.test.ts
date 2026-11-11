import { test, expect } from "bun:test";
import { replay, earlier, chooserOf, type Claim } from "./order-replay.ts";
import type { Node } from "./next-issue.ts";

const n = (number: number, o: Partial<Node> = {}): Node => ({ number, title: "", open: true, blockedBy: [], children: [], ...o });
// #830 on 2026-11-11, cut down: the order puts #383 before #839.
const fam = [n(837, { open: false }), n(383), n(839), n(840, { blockedBy: [{ number: 839, open: true }] })];

test("earlier: the ready siblings placed before an issue, skipping In progress and blocked ones", () => {
  expect(earlier(fam, [], 839)).toEqual([383]);
  expect(earlier(fam, [383], 839)).toEqual([]);
  expect(earlier(fam, [], 840)).toEqual([383, 839]);
});

test("a rule-made claim out of order counts as made, and the new rule takes the first ready instead", () => {
  const c: Claim = { ts: "2026-11-11T10:00:00Z", issue: 839, chooser: "Claude", family: fam, running: [] };
  const r = replay([c]);
  expect(r.asMade.map((x) => x.before)).toEqual([[383]]);
  expect(r.newRule).toEqual([]);
});

test("the job seeker's own pick is counted as made and never replaced", () => {
  const c: Claim = { ts: "2026-11-11T10:00:00Z", issue: 839, chooser: "job seeker", family: fam, running: [] };
  const r = replay([c, { ...c, issue: 1, family: null }]);
  expect(r.asMade.length).toBe(1);
  expect(r.newRule).toEqual([]);
});

test("who chose: a typed number is the job seeker's, a matching picker line the picker's, else Claude's", () => {
  expect(chooserOf({ issue: 914, lastUser: "issue 914", lastPicker: "" })).toBe("job seeker");
  expect(chooserOf({ issue: 914, lastUser: "issue 9140", lastPicker: "" })).toBe("Claude");
  expect(chooserOf({ issue: 871, lastUser: "yes, go", lastPicker: "next: #871 Question · ready" })).toBe("picker");
  expect(chooserOf({ issue: 871, lastUser: "[peer]", lastPicker: "" })).toBe("Claude");
});
