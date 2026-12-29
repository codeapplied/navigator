import { test, expect } from "bun:test";
import { CLEAR, leftoverLines, parseMerged, type Kept } from "./leftovers";
import type { Row } from "./vm/worktrees";

const row = (o: Partial<Row>): Row => ({
  name: "issue-9", path: "/r/.claude/worktrees/issue-9-x", repo: "/r", main: false, branch: "issue-9-x", issue: 9,
  issueState: "closed", merged: true, unsaved: false, panes: [], claim: null, chat: false, pr: null, bytes: 2 * 1024 ** 2, removable: true, ...o,
});

const safe = (): Kept => ({ verdict: "safe", reasons: ["nothing unsaved"] });

test("a planted removable worktree the delete core calls safe shows with clear.ts's command (worktree and branch) and its tab", () => {
  const lines = leftoverLines([row({ panes: [{ id: "%7", where: "9-x:0.1" }] })], [], safe);
  expect(lines).toEqual([
    `Worktree 🧹: issue-9 (2 MB) → bun ${CLEAR} clear /r issue-9-x`,
    "Tab: 9-x:0.1 (issue-9 is removable) → tmux kill-pane -t %7",
  ]);
});

// The 2026-12-28 leftovers (#1394): removable by #547's test, but holding paid eval results git ignores, which a
// plain `git worktree remove` deleted without a word. Listed with the delete core's reason, no command.
test("a removable worktree holding git-ignored results is listed with its reason and no command", () => {
  const r = row({ name: "issue-1371", path: "/home/joy/navigator/.claude/worktrees/issue-1371-review-eval", repo: "/home/joy/navigator",
    branch: "issue-1371-review-eval", issue: 1371, bytes: 49 * 1024 ** 2, panes: [{ id: "%12", where: "1371-review-eval:0.1" }] });
  const kept: Kept = { verdict: "needs a look", reasons: ["git-ignored files that no commit saves: .claude/code-review/eval/results/"] };
  const lines = leftoverLines([r], [{ repo: "/home/joy/navigator", branch: "issue-1371-review-eval", checkedOut: true }], () => kept);
  expect(lines).toEqual([
    "Worktree 👀: issue-1371 (49 MB) kept, needs a look: git-ignored files that no commit saves: .claude/code-review/eval/results/ → look on the clean-up page (Work map, Ctrl+b W, then c)",
  ]);
  expect(lines.join("\n")).not.toContain("worktree remove");
});

test("a verdict that couldn't be read keeps the row: no command offered", () => {
  expect(leftoverLines([row({})], [])[0]).toContain("Worktree 👀: issue-9 (2 MB) kept, needs a look: the delete core's verdict couldn't be read");
  expect(leftoverLines([row({})], [], () => ({ verdict: "blocked", reasons: ["a live chat is in it (9-x)"] }))[0]).toStartWith("Worktree ⛔: issue-9");
});

test("a worktree that is not removable is not listed", () => {
  expect(leftoverLines([row({ removable: false })], [])).toEqual([]);
});

test("a merged branch with no worktree is listed once; one held by a worktree or main is not", () => {
  const merged = parseMerged("/r", "main|/r\nold-fix|\nissue-9-x|\nlive|/r/wt/live\n");
  expect(merged.map((m) => m.branch)).toEqual(["old-fix", "issue-9-x", "live"]);
  const lines = leftoverLines([row({})], merged, safe);
  // issue-9-x goes with its worktree's clear.ts line
  expect(lines.filter((l) => l.startsWith("Branch:"))).toEqual([
    "Branch: old-fix (merged, no worktree) → git -C /r branch -d old-fix",
  ]);
});

test("a path with a space is quoted", () => {
  expect(leftoverLines([row({ repo: "/r/a b" })], [], safe)[0]).toContain("clear '/r/a b' issue-9-x");
});
