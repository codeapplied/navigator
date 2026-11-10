import { expect, test } from "bun:test";
import { counts, firstQuestion, judge } from "./scene-replay.ts";

const filed = `**Why**

> "the pane titles show 4 of 7 panes named main issue-848 and I cannot tell chats apart"

The pane borders do not name each chat's issue.`;

test("a question that repeats the filed body is re-asked, and the matched sentence is named", () => {
  const v = judge("Which pane titles show 4 of 7 panes named main issue-848?", filed);
  expect(v.kind).toBe("re-asked");
  expect(v.matched).toContain("pane titles");
});

test("a walk-me-through question on a body that already quotes the job seeker is a story re-ask", () => {
  const v = judge("Walk me through the last time this got in your way.", filed);
  expect(v.kind).toBe("story");
  expect(v.matched).toContain("pane titles");
});

test("a question about something the body leaves open stays open", () => {
  expect(judge("Should the border show the build model too?", filed).kind).toBe("open");
  expect(judge("Walk me through the last time.", "no quote here at all").kind).toBe("open");
});

test("firstQuestion skips tool lines and code, and returns the first text with a question mark", () => {
  const l = (o: object) => JSON.stringify(o);
  const jsonl = [
    l({ type: "assistant", timestamp: "2026-11-10T10:00:00Z", message: { content: [{ type: "text", text: "Reading the issue." }] } }),
    l({ type: "assistant", timestamp: "2026-11-10T10:01:00Z", message: { content: [{ type: "text", text: "```\nls ?\n```\nWhat bothers you here?" }] } }),
  ].join("\n");
  expect(firstQuestion(jsonl)).toEqual({ at: Date.parse("2026-11-10T10:01:00Z"), text: "What bothers you here?" });
});

test("counts totals the re-asked kinds", () => {
  const row = (kind: any) => ({ issue: 1, chat: "c", at: 0, question: "", verdict: { kind, matched: "", shared: [] } });
  expect(counts([row("open"), row("story"), row("re-asked")])).toEqual({ chats: 3, reAsked: 2 });
});

test("firstQuestion ignores inline code and table rows", () => {
  const l = (o: object) => JSON.stringify(o);
  const jsonl = [
    l({ type: "assistant", timestamp: "2026-11-10T10:00:00Z", message: { content: [{ type: "text", text: "It shows `Go ahead? [y/N]`.\n| NIRF released? | No |\nWhich pane do you mean?" }] } }),
  ].join("\n");
  expect(firstQuestion(jsonl)?.text).toBe("Which pane do you mean?");
});
