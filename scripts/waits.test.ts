import { test, expect } from "bun:test";
import { waitsIn, scanChat, matchesBox, suggestedReplies, topicOf, askPart, askedBack, summary, istDay, rightOf, measure, startedSummary, relayRows } from "./waits";
import { chatInfo, startedBy, relaysIn, typedIn } from "./chats";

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

test("with no Reply with box, the suggestion is the My pick line (2026-12-26 on)", () => {
  const ask = "| A | … |\n| B | … |\n\nMy pick: **A**. Red team: it fails if …\n\nShould job chats keep the box (A), or drop it (B)?";
  expect(suggestedReplies(ask)).toEqual(["A"]);
  expect(matchesBox(suggestedReplies(ask)[0], "a")).toBe(true);
  expect(suggestedReplies("A table of options, and a question?")).toEqual([]);
  // A Reply with box still wins on older replies.
  expect(suggestedReplies("My pick: **A**\n**Reply with:**\n```\nB\n```")).toEqual(["B"]);
  // "reply with" in prose with no box after it: the pick still counts (review of #1358).
  expect(suggestedReplies("The reply with box is gone.\n\nMy pick: **B**.")).toEqual(["B"]);
  // A drifted line is still read.
  expect(suggestedReplies("**My pick: A**\n\nWhich?")).toEqual(["A"]);
  expect(suggestedReplies("My pick: V1 + V6. It fails if …")).toEqual(["V1 + V6"]);
  expect(suggestedReplies("| x | My pick: **A** |")).toEqual(["A"]);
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

const relayLine = (min: number, fromName: string, body: string) =>
  JSON.stringify({
    type: "user", isMeta: true, timestamp: at(min), promptSource: "system",
    message: { content: `Another Claude session sent a message:\n<cross-session-message from="uds:/s/4242.sock" from-name="${fromName}">\n${body}\n</cross-session-message>` },
    origin: { kind: "peer", from: "uds:/s/4242.sock", verifiedPeerPid: 4242, name: fromName, body },
  });

test("a relay that arrives while an ask stands and is followed by Claude's work is a wait answered by relay", () => {
  const w = waitsIn([say(0, startCheck), relayLine(4, "main-9", 'The job seeker said "go".'), say(5, "Starting.")].join("\n"), "c");
  expect(w).toHaveLength(1);
  expect(w[0]).toMatchObject({ answeredIn: "relay", answer: "go", waitedMs: 4 * 60_000, tookSuggestion: true, relay: { fromName: "main-9", verifiedPeerPid: 4242 } });
});

test("a relayed answer that the chat refused and asked again about makes a second wait, typed this time", () => {
  const w = waitsIn([
    say(0, startCheck), relayLine(1, "main-9", 'The job seeker said "go".'),
    say(2, "I can't take a relay as your go. Please answer here.\n\n**Reply with:**\n```\ngo\n```"), human(3, "go"),
  ].join("\n"), "c");
  expect(w.map((x) => x.answeredIn)).toEqual(["relay", "this pane"]);
});

test("a typed answer after a relay stays a typed wait and carries the relay", () => {
  const w = waitsIn([say(0, startCheck), relayLine(1, "main-9", 'said "go"'), human(3, "go")].join("\n"), "c");
  expect(w).toHaveLength(1);
  expect(w[0]).toMatchObject({ answeredIn: "this pane", waitedMs: 3 * 60_000, relay: { fromName: "main-9" } });
});

test("a relay when no ask stands, and a subagent hand-back, are no wait", () => {
  const handBack = JSON.stringify({ type: "user", isMeta: true, timestamp: at(2), message: { content: "<agent-message from=\"a\">report</agent-message>" }, origin: { kind: "peer", from: "a", name: "a", body: "report" } });
  const w = waitsIn([say(0, "Done: merged."), relayLine(1, "main-9", "fyi"), handBack, say(3, startCheck), handBack].join("\n"), "c");
  expect(w).toHaveLength(0);
});

test("an ask with no answer before the file ends is listed as unanswered, not as a wait", () => {
  const s = scanChat([say(0, startCheck), human(2, "go"), say(5, "Which one?")].join("\n"), "c");
  expect(s.waits).toHaveLength(1);
  expect(s.unanswered).toMatchObject([{ chat: "c", topic: "pick among options" }]);
});

test("the topic sets whose call it was; a start check is Claude's only when the box was taken as it stood", () => {
  const w = (topic: string, tookSuggestion: boolean | null) => ({ topic, tookSuggestion }) as any;
  expect(rightOf(w("start check", true))).toBe("Alone");
  expect(rightOf(w("start check", false))).toBe("Waits");
  expect(rightOf(w("merge", true))).toBe("Alone");
  expect(rightOf(w("GitHub post or close", null))).toBe("Act then tell");
  expect(rightOf(w("install", true))).toBe("Waits");
  expect(rightOf(w("something new", true))).toBe("Waits");
});

test("waits in a chat another chat started are counted apart, with the starter and where the answer came from", () => {
  const parent = chatInfo(JSON.stringify({ type: "custom-title", customTitle: "main-1" }) + "\n" + JSON.stringify({ type: "assistant", timestamp: at(-5), message: { content: [{ type: "tool_use", id: "t", name: "Bash", input: { command: "issue-window.sh open 7 abc" } }] } }), "P", "/p/P.jsonl");
  const childText = [JSON.stringify({ type: "custom-title", customTitle: "7-abc" }), human(0, "issue 7"), say(1, startCheck), human(4, "go"), say(5, "Next?"), relayLine(6, "main-1", 'said "B"'), say(7, "ok")].join("\n");
  const child = chatInfo(childText, "C", "/p/C.jsonl");
  const index = { chats: [parent, child], links: startedBy([parent, child]) };
  const ms = measure([...scanChat(childText, "C").waits, ...waitsIn([say(0, startCheck), human(1, "go")].join("\n"), "Z")], index);
  expect(ms.map((m) => [m.chat, m.startedBy?.name ?? null, m.right, m.answeredIn])).toEqual([["C", "main-1", "Alone", "this pane"], ["C", "main-1", "Waits", "relay"], ["Z", null, "Alone", "this pane"]]);
  const s = startedSummary(ms, 0).join("\n");
  expect(s).toContain("| all chats | 3 |");
  expect(s).toContain("| in a chat another chat started | 2 | 0.1 | 2 | 1 | 1 | 0 | 1 |");
});

test("the default summary counts typed waits only, so #822's numbers hold", () => {
  const w = waitsIn([say(0, startCheck), relayLine(1, "x", 'said "go"'), say(2, "ok")].join("\n"), "c");
  expect(summary(w.filter((x) => x.answeredIn === "this pane")).join("\n")).not.toContain("start check");
});

test("relayRows ties a relay to the sender's typed line and says so when none matches", () => {
  const sender = chatInfo([JSON.stringify({ type: "custom-title", customTitle: "main-9" }), human(0, "1")].join("\n") + "\n" + say(9, "x"), "S", "/p/S.jsonl");
  const rel = relaysIn([relayLine(3, "main-9", 'answer is "1"'), relayLine(4, "main-9", 'answer is "2"')].join("\n"), "R");
  const text = new Map([["S", [human(0, "1"), say(9, "x")].join("\n")]]);
  const rows = relayRows(rel, { chats: [sender], links: new Map() }, (c) => typedIn(text.get(c) ?? ""));
  expect(rows.map((r) => [r.sender, r.typedLine?.text ?? null])).toEqual([["S", "1"], ["S", null]]);
});

test("a relay that quotes no words is an other relay, not an answer", () => {
  const w = waitsIn([say(0, startCheck), relayLine(2, "main-9", "FYI #765 is unblocked"), say(3, "ok")].join("\n"), "c");
  expect(w[0]).toMatchObject({ answeredIn: "other relay", relay: { fromName: "main-9" } });
});
