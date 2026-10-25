import { test, expect } from "bun:test";
import { leftoverLines, parseMerged } from "./leftovers";
import type { Row } from "./vm/worktrees";

const row = (o: Partial<Row>): Row => ({
  name: "issue-9", path: "/r/.claude/worktrees/issue-9-x", repo: "/r", main: false, branch: "issue-9-x", issue: 9,
  issueState: "closed", merged: true, unsaved: false, panes: [], claim: null, chat: false, pr: null, bytes: 2 * 1024 ** 2, removable: true, ...o,
});

test("a planted removable worktree shows with its removal command, its tab and its branch", () => {
  const lines = leftoverLines([row({ panes: [{ id: "%7", where: "9-x:0.1" }] })], []);
  expect(lines).toEqual([
    "Worktree 🧹: issue-9 (2 MB) → git -C /r worktree remove /r/.claude/worktrees/issue-9-x",
    "Tab: 9-x:0.1 (issue-9 is removable) → tmux kill-pane -t %7",
    "Branch: issue-9-x (merged) → git -C /r branch -d issue-9-x",
  ]);
});

test("a worktree that is not removable is not listed", () => {
  expect(leftoverLines([row({ removable: false })], [])).toEqual([]);
});

test("a merged branch with no worktree is listed once; one held by a worktree or main is not", () => {
  const merged = parseMerged("/r", "main|/r\nold-fix|\nissue-9-x|\nlive|/r/wt/live\n");
  expect(merged.map((m) => m.branch)).toEqual(["old-fix", "issue-9-x", "live"]);
  const lines = leftoverLines([row({})], merged);
  expect(lines.filter((l) => l.startsWith("Branch:"))).toEqual([
    "Branch: issue-9-x (merged) → git -C /r branch -d issue-9-x",
    "Branch: old-fix (merged, no worktree) → git -C /r branch -d old-fix",
  ]);
});

test("a path with a space is quoted", () => {
  expect(leftoverLines([row({ path: "/r/a b" })], [])[0]).toContain("remove '/r/a b'");
});
