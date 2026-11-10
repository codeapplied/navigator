import { expect, test } from "bun:test";
import { TOPIC_KIND, isBuildChat, judge } from "./replay-refuse.ts";
import { KINDS } from "./ask.ts";

test("every topic maps to a kind ask.ts knows, or to none", () => {
  for (const k of Object.values(TOPIC_KIND)) if (k !== null) expect(KINDS[k]).toBeDefined();
});

test("judges by kind first, then by the stop words", () => {
  expect(judge("merge", "Merge it?")).toEqual({ verdict: "stopped", by: "kind merge (Alone)" });
  expect(judge("pick among options", "A or B?")).toEqual({ verdict: "let through", by: "kind pick" });
  expect(judge("pick among options", "A: delete the drafts, or B?")).toEqual({ verdict: "stopped", by: "delete words" });
  expect(judge("other question", "Anything?")).toEqual({ verdict: "no kind", by: "other question" });
});

test("a build chat is one started in an issue worktree", () => {
  expect(isBuildChat("/home/joy/navigator/.claude/worktrees/issue-864-question-tool")).toBe(true);
  expect(isBuildChat("/home/joy/navigator")).toBe(false);
  expect(isBuildChat(null)).toBe(false);
});
