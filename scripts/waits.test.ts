import { test, expect } from "bun:test";
import { waitsIn, matchesBox, suggestedReplies, topicOf, askPart, askedBack, summary, istDay } from "./waits";

const T0 = Date.parse("2026-11-06T10:00:00Z");
const at = (min: number) => new Date(T0 + min * 60_000).toISOString();
const say = (min: number, text: string, extra: object = {}) =>
  JSON.stringify({ type: "assistant", timestamp: at(min), message: { content: [{ type: "text", text }] }, ...extra });
const human = (min: number, text: string, promptSource = "typed", extra: object = {}) =>
  JSON.stringify({ type: "user", timestamp: at(min), origin: { kind: "human" }, promptSource, message: { content: text }, ...extra });
const use = (min: number, id: string, name: string, input: object) =>
  JSON.stringify({ type: "assistant", timestamp: at(min), message: { content: [{ type: "tool_use", id, name, input }] } });
const result = (min: number, id: string, content: string, extra: object = {}) =>
  JSON.stringify({ type: "user", timestamp: at(min), message: { content: [{ type: "tool_result", tool_use_id: id, content }] }, ...extra });

const startCheck = "Plan: two lines.\n\n**Next move:** ready to start? On go I rewrite the body.\n\n**Reply with:**\n```\ngo\n```";

test("a typed reply to a Reply with box is a wait, timed from Claude's last line, and took the box", () => {
  const w = waitsIn([say(0, startCheck), human(12, "Go!")].join("\n"), "c1");
  expect(w).toHaveLength(1);
  expect(w[0]).toMatchObject({ chat: "c1", kind: "reply", topic: "start check", answer: "Go!", waitedMs: 12 * 60_000, tookSuggestion: true });
});

test("an accepted prompt suggestion took the suggestion even with no box", () => {
  const w = waitsIn([say(0, "Shall I close #12 now?"), human(1, "yes, close it", "suggestion_accepted")].join("\n"), "c");
  expect(w[0].tookSuggestion).toBe(true);
});

test("an answer of the job seeker's own counts as own; no box offered is null", () => {
  const own = waitsIn([say(0, startCheck), human(3, "wait, first explain the trace")].join("\n"), "c");
  expect(own[0].tookSuggestion).toBe(false);
  const none = waitsIn([say(0, "Which of the two pages reads better?"), human(3, "the second")].join("\n"), "c");
  expect(none[0].tookSuggestion).toBeNull();
});

test("a queued message, a pane-typed prompt, meta lines and subagent lines are no wait", () => {
  const w = waitsIn([
    say(0, startCheck),
    human(1, "also check the band", "queued"),
    human(2, "issue 822", "sdk"),
    human(3, "go", "typed", { isMeta: true }),
    say(4, startCheck, { isSidechain: true }),
    human(5, "go", "typed", { isSidechain: true }),
  ].join("\n"), "c");
  expect(w).toHaveLength(0);
});

test("a new ask after a reply that asked nothing (end of a task) is no wait", () => {
  const w = waitsIn([say(0, "Done: PR #900 merged, change map posted."), human(600, "issue 823")].join("\n"), "c");
  expect(w).toHaveLength(0);
});

test("a chat's first message is no wait", () => {
  expect(waitsIn(human(0, "issue 822"), "c")).toHaveLength(0);
});

test("a question box is timed from shown to answered; all Recommended picks took the suggestion", () => {
  const input = { questions: [{ question: "Rename the Skills heading?", options: [] }] };
  const w = waitsIn([
    use(0, "q1", "AskUserQuestion", input),
    result(7, "q1", "answered", { toolUseResult: { answers: { "Rename the Skills heading?": "Rename it (Recommended)" } } }),
  ].join("\n"), "c");
  expect(w[0]).toMatchObject({ kind: "question", topic: "pick among options", waitedMs: 7 * 60_000, tookSuggestion: true });
});

test("a permission prompt answered by the job seeker is a wait; an auto-approved call is not", () => {
  const w = waitsIn([
    use(0, "b1", "Bash", { command: "ls", description: "List files" }),
    result(0, "b1", "a b", { permissionDecision: { decision: "accept", source: "config", reasonType: "classifier" } }),
    use(1, "b2", "Bash", { command: "sudo apt-get install x", description: "Install x" }),
    result(3, "b2", "ok", { permissionDecision: { decision: "accept", source: "user_temporary", grantScope: "once" } }),
  ].join("\n"), "c");
  expect(w).toHaveLength(1);
  expect(w[0]).toMatchObject({ kind: "permission", topic: "install", answer: "yes", waitedMs: 2 * 60_000 });
});

test("the box match ignores case and punctuation, allows added or dropped words, and not a filled placeholder", () => {
  expect(matchesBox("yes, close it", "Yes close it.")).toBe(true);
  expect(matchesBox("A", "A, go")).toBe(true);
  expect(matchesBox("yes, close it", "yes")).toBe(true);
  expect(matchesBox("A", "B")).toBe(false);
  expect(matchesBox("go", "good")).toBe(false);
  expect(matchesBox("1 yes. 2 <one line>", "1 yes 2 master thesis")).toBe(false);
});

test("suggested replies are the code boxes after Reply with, not earlier code", () => {
  expect(suggestedReplies("Run:\n```\nbun test\n```\n**Reply with:**\n```\nB\n```\nor\n```\nA\n```")).toEqual(["B", "A"]);
  expect(suggestedReplies("```\nbun test\n```")).toEqual([]);
});

test("the topic comes from the asking part, so report words don't sort it", () => {
  const text = "I deleted the old branch and sent the test mail.\n\n**Next move:** pick A or B.";
  expect(topicOf(askPart(text))).toBe("pick among options");
  expect(topicOf("Next move: shall I submit the application?")).toBe("submit or send");
  expect(topicOf("Reply with:\n```\nyes, install it\n```")).toBe("install");
});

test("an answer that asks back is flagged", () => {
  expect(askedBack("unclear, why linkedin?")).toBe(true);
  expect(askedBack("did you find the reason behind it?")).toBe(true);
  expect(askedBack("go")).toBe(false);
});

test("the summary has a row per topic and per IST day", () => {
  const w = waitsIn([say(0, startCheck), human(10, "go"), say(11, "Which one?"), human(20, "the first")].join("\n"), "c");
  const s = summary(w).join("\n");
  expect(s).toContain("| start check | 1 | 0.2 | 10 | 1/1 | 0 |");
  expect(s).toContain(`| ${istDay(T0)} | 2 |`);
  expect(istDay(Date.parse("2026-11-06T19:00:00Z"))).toBe("2026-11-07");
});

test("a second message before Claude's next text (after an interrupt) is no second wait", () => {
  const w = waitsIn([say(0, startCheck), human(2, "go"), human(3, "also add a test")].join("\n"), "c");
  expect(w).toHaveLength(1);
});
