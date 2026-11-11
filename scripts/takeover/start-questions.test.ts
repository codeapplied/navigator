import { expect, test } from "bun:test";
import { buildPaneOf, questionsIn, startChecksIn } from "./start-questions.ts";

const T = (m: number) => new Date(Date.parse("2026-11-05T05:00:00Z") + m * 60_000).toISOString();
const typed = (m: number, text: string) => ({ type: "user", timestamp: T(m), origin: { kind: "human" }, promptSource: "typed", message: { content: text } });
const said = (m: number, text: string, tools: any[] = []) => ({ type: "assistant", timestamp: T(m), message: { content: [{ type: "text", text }, ...tools] } });
const bash = (command: string) => ({ type: "tool_use", id: `t${command.length}`, name: "Bash", input: { command } });
const chat = (lines: any[], cwd = "/home/joy/navigator") => lines.map((l) => JSON.stringify({ cwd, ...l })).join("\n");

test("a start check runs from `issue <n>` to the body-agreed comment", () => {
  const j = chat([
    typed(0, "issue 812"),
    said(1, "Walk me through the last time. Which one?"),
    typed(5, "the resume one"),
    said(6, "Posting.", [bash('gh-app gh issue comment 812 --body "body updated (start check agreed 2026-11-05)"')]),
    said(7, "Next: anything else?"),
    typed(9, "no"),
  ]);
  const [s] = startChecksIn(j, "c1");
  expect(s).toMatchObject({ issue: 812, endedBy: "body agreed", buildPane: false });
  const qs = questionsIn(j, "c1");
  expect(qs.map((q) => [q.issue, q.answer, q.n])).toEqual([[812, "the resume one", 1]]);
  expect(qs[0].asked).toBe("Walk me through the last time. Which one?");
});

test("the skill loading for the same issue is the same start; a commit ends it", () => {
  const j = chat([
    typed(0, "issue 700"),
    said(1, "", [{ type: "tool_use", id: "s", name: "Skill", input: { skill: "yaarjoy-navi-issue-start", args: "700" } }]),
    said(2, "Small path. Go?"),
    typed(3, "go"),
    said(4, "", [bash("git commit -m x")]),
  ]);
  const s = startChecksIn(j, "c");
  expect(s).toHaveLength(1);
  expect(s[0].endedBy).toBe("commit");
  expect(questionsIn(j, "c")).toHaveLength(1);
});

test("a question asked after the end is not a start-check question", () => {
  const j = chat([typed(0, "issue 5"), said(1, "starting now, say stop to halt"), said(2, "Merge?"), typed(3, "yes")]);
  expect(startChecksIn(j, "c")[0].endedBy).toBe("starting now");
  expect(questionsIn(j, "c")).toHaveLength(0);
});

test("a build pane's start check is marked apart", () => {
  expect(buildPaneOf("/home/joy/navigator/.claude/worktrees/issue-855-cold-takeover-questions")).toBe(true);
  expect(buildPaneOf("/home/joy/navigator")).toBe(false);
  const j = chat([typed(0, "issue 9"), said(1, "Which?"), typed(2, "A")], "/x/.claude/worktrees/issue-9-a");
  expect(questionsIn(j, "c")[0].buildPane).toBe(true);
});

test("a grep for the pane command opens nothing", () => {
  const j = chat([typed(0, "issue 4"), said(1, "", [bash("grep issue-window.sh open 4 x")]), said(2, "Ok?"), typed(3, "ok")]);
  expect(startChecksIn(j, "c")[0].endedBy).toBe("chat end");
});
