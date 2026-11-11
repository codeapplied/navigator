import { test, expect } from "bun:test";
import { pick, type Node } from "./next-issue.ts";

const n = (number: number, o: Partial<Node> = {}): Node => ({ number, title: `t${number}`, open: true, blockedBy: [], children: [], ...o });

test("picks the ready sibling after the done one, with its reason", () => {
  const fam = [n(1, { open: false }), n(2, { blockedBy: [{ number: 1, open: false }] }), n(3, { blockedBy: [{ number: 2, open: true }] })];
  expect(pick(fam, [], 1)).toBe("next: #2 t2 · after #1; ready: every blocker closed; first ready in the sub-issue order");
});

test("skips blocked, In progress and container issues, and the done one", () => {
  const fam = [n(5), n(6, { blockedBy: [{ number: 99, open: true }] }), n(7), n(8, { children: [9] }), n(9)];
  expect(pick(fam, [7], 5)).toBe("next: #9 t9 · after #5; ready: every blocker closed; first ready in the sub-issue order");
});

test("takes the first ready in the sub-issue order, over a lower number or more unblocked (#914, reversing #873's tie-break)", () => {
  // #830 on 2026-11-11: its order put #383 before #839; the old rule took #839 (unblocks 1).
  const fam = [n(855), n(383), n(839), n(840, { blockedBy: [{ number: 839, open: true }] }), n(831)];
  expect(pick(fam, [], null)).toBe("next: #855 t855 · ready: every blocker closed; first ready in the sub-issue order; 3 other ready: #383 #839 #831");
  expect(pick(fam, [855], null)).toStartWith("next: #383 t383");
});

test("nested sub-issues sit where the walk puts them: right after their container", () => {
  const fam = [n(1, { open: false }), n(2, { children: [3, 4] }), n(3, { open: false }), n(4), n(5)];
  expect(pick(fam, [], null)).toStartWith("next: #4 t4");
});

test("nothing ready: none, naming what holds each open issue; never an issue outside the family", () => {
  const fam = [n(2, { blockedBy: [{ number: 3, open: true }] }), n(3), n(4, { children: [5] }), n(5, { blockedBy: [{ number: 2, open: true }] })];
  expect(pick(fam, [3], null)).toBe("none: nothing ready in the family (#2 blocked by #3, #3 In progress, #4 waits on its sub-issues, #5 blocked by #2)");
  expect(pick([n(1, { open: false })], [], 1)).toBe("none: every issue in the family is closed");
});

test("no cap on issues In progress: five or more elsewhere still open the next one (#899)", () => {
  expect(pick([n(9)], [1, 2, 3, 4, 5], null)).toStartWith("next: #9");
  expect(pick([n(9)], [1, 2, 3, 4, 5, 6, 7], 5)).toStartWith("next: #9");
});

test("a done issue whose next was opened already gets none before any GitHub call", () => {
  const { mkdtempSync, writeFileSync, mkdirSync } = require("node:fs");
  const d = mkdtempSync("/tmp/next-issue-test-");
  mkdirSync(`${d}/state`);
  writeFileSync(`${d}/state/after-6`, "7\n");
  const p = Bun.spawnSync([process.execPath, `${import.meta.dir}/next-issue.ts`, "5", "--after", "6"],
    { env: { PATH: "/usr/bin:/bin", HOME: d, ISSUE_WINDOW_STATE: `${d}/state` }, stdout: "pipe" });
  expect(p.stdout.toString()).toBe("none: #7 was already opened after #6\n");
});
