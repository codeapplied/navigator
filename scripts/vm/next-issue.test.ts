import { test, expect } from "bun:test";
import { pick, type Node } from "./next-issue.ts";

const n = (number: number, o: Partial<Node> = {}): Node => ({ number, title: `t${number}`, open: true, blockedBy: [], children: [], ...o });

test("picks the ready sibling after the done one, with its reason", () => {
  const fam = [n(1, { open: false }), n(2, { blockedBy: [{ number: 1, open: false }] }), n(3, { blockedBy: [{ number: 2, open: true }] })];
  expect(pick(fam, [], 1)).toBe("next: #2 t2 · after #1; ready: every blocker closed; unblocks 1 in the family");
});

test("skips blocked, In progress and container issues, and the done one", () => {
  const fam = [n(5), n(6, { blockedBy: [{ number: 99, open: true }] }), n(7), n(8, { children: [9] }), n(9)];
  expect(pick(fam, [7], 5)).toBe("next: #9 t9 · after #5; ready: every blocker closed");
});

test("prefers the one that unblocks the most, then the lowest number", () => {
  const fam = [n(4), n(3), n(2), n(10, { blockedBy: [{ number: 4, open: true }] }), n(11, { blockedBy: [{ number: 4, open: true }] })];
  expect(pick(fam, [], null)).toStartWith("next: #4 t4 · ready: every blocker closed; unblocks 2 in the family; 2 other ready: #2 #3");
});

test("nothing ready: none, naming what holds each open issue; never an issue outside the family", () => {
  const fam = [n(2, { blockedBy: [{ number: 3, open: true }] }), n(3), n(4, { children: [5] }), n(5, { blockedBy: [{ number: 2, open: true }] })];
  expect(pick(fam, [3], null)).toBe("none: nothing ready in the family (#2 blocked by #3, #3 In progress, #4 waits on its sub-issues, #5 blocked by #2)");
  expect(pick([n(1, { open: false })], [], 1)).toBe("none: every issue in the family is closed");
});

test("the cap of 5 In progress opens nothing; the done issue no longer counts", () => {
  expect(pick([n(9)], [1, 2, 3, 4, 5], null)).toBe("none: 5 issues In progress (#1 #2 #3 #4 #5), the cap is 5");
  expect(pick([n(9)], [1, 2, 3, 4, 5], 5)).toStartWith("next: #9");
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
