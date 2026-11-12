import { test, expect } from "bun:test";
import { replay, earlier, chooserOf, type Claim, readChats } from "./order-replay.ts";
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

test("readChats counts a ship open claim (#938) beside the board's, and only a claim ship reports", () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = require("node:fs");
  const root = mkdtempSync(`${require("node:os").tmpdir()}/replay-`);
  mkdirSync(`${root}/p`);
  const use = (id: string, command: string, ts: string) => JSON.stringify({ timestamp: ts, message: { content: [{ type: "tool_use", id, name: "Bash", input: { command } }] } });
  const res = (id: string, content: string, ts: string) => JSON.stringify({ timestamp: ts, message: { content: [{ type: "tool_result", tool_use_id: id, content }] } });
  writeFileSync(`${root}/p/c.jsonl`, [
    use("a", "/home/joy/navigator/scripts/vm/ship open 938 --slug x", "2026-11-12T06:00:00Z"),
    res("a", "ship: #938 claimed by draft PR #950\n950", "2026-11-12T06:00:01Z"),
    use("b", "gh-project start 939", "2026-11-12T06:01:00Z"),
    res("b", "#939: In progress", "2026-11-12T06:01:01Z"),
    use("c", "ship open 940", "2026-11-12T06:02:00Z"),
    res("c", "ship: FAILED at claim: #940 is claimed by PR #9 on issue-940-y", "2026-11-12T06:02:01Z"),
    use("d", "ship open 938", "2026-11-12T07:00:00Z"),
    res("d", "ship: PR #950 is already open from issue-938-x\n950", "2026-11-12T07:00:01Z"),
  ].join("\n"));
  expect(readChats(root, "2026-11-01T00:00:00Z").map((r) => [r.kind, r.issue])).toEqual([["start", 938], ["start", 939]]);
  require("node:fs").rmSync(root, { recursive: true, force: true });
});
