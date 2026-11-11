import { expect, test } from "bun:test";
import { CHANGES, CORRECTION, takeoversIn } from "./misses.ts";

const T = (m: number) => new Date(Date.parse("2026-11-05T05:00:00Z") + m * 60_000).toISOString();
const typed = (m: number, text: string) => ({ type: "user", timestamp: T(m), origin: { kind: "human" }, promptSource: "typed", message: { content: text } });
const said = (m: number, text: string, tools: any[] = []) => ({ type: "assistant", timestamp: T(m), message: { content: [{ type: "text", text }, ...tools] } });
const bash = (command: string) => ({ type: "tool_use", id: command, name: "Bash", input: { command } });
const chat = (lines: any[]) => lines.map((l) => JSON.stringify({ cwd: "/home/joy/navigator", ...l })).join("\n");

test("the claim and the reads come before the first change", () => {
  const j = chat([
    typed(0, "issue 812"),
    said(1, "", [bash("gh-project start 812"), bash("gh-app gh issue view 812")]),
    said(2, "x".repeat(250) + " Which one?"),
    typed(3, "I already said in the issue: the resume one"),
    said(4, "", [bash('gh-app gh issue comment 812 --body "body updated (start check agreed)"')]),
  ]);
  const [t] = takeoversIn(j, "c");
  expect(t.reads.map((r) => r.what)).toEqual(["gh-project start 812", "gh-app gh issue view 812"]);
  expect(t.firstAction?.what).toContain("gh issue comment");
  expect(t.firstReply.length).toBeGreaterThan(200);
  expect(t.corrections.map((c) => c.text)).toEqual(["I already said in the issue: the resume one"]);
});

test("a change is told from a look", () => {
  expect(CHANGES.test("git commit -m x")).toBe(true);
  expect(CHANGES.test("gh-app gh pr create --title t")).toBe(true);
  expect(CHANGES.test("gh-project start 5")).toBe(false);
  expect(CHANGES.test("gh-app gh issue view 5")).toBe(false);
  expect(CHANGES.test("sqlite3 -readonly -safe x.db 'select 1'")).toBe(false);
});

test("a plain answer is no correction", () => {
  expect(CORRECTION.test("go")).toBe(false);
  expect(CORRECTION.test("yes to all")).toBe(false);
  expect(CORRECTION.test("as i said, the second one")).toBe(true);
});
