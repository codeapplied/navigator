import { test, expect } from "bun:test";
import { paneStates, watchClaims, scorePane, episodes, caughtAfter, totals, waitsOnYou } from "./pane-replay";

// Each fixture is the 812 build chat's own record cut to the rows the replay reads,
// at their real times (2026-11-06, UTC), with the text shortened (#826).
const row = (t: string, o: object) => JSON.stringify({ timestamp: `2026-11-06T${t}Z`, ...o });
const say = (t: string, text: string) => row(t, { type: "assistant", message: { content: [{ type: "text", text }] } });
const stop = (t: string) => row(t, { type: "system", subtype: "stop_hook_summary" });
const human = (t: string, text: string) => row(t, { type: "user", origin: { kind: "human" }, promptSource: "typed", message: { content: text } });
const enqueue = (t: string, content = "") => row(t, { type: "queue-operation", operation: "enqueue", content });
const dequeue = (t: string) => row(t, { type: "queue-operation", operation: "dequeue" });
const useBg = (t: string, id: string, input: object, name = "Bash") =>
  row(t, { type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] } });
const launched = (t: string, id: string, result: object) =>
  row(t, { type: "user", toolUseResult: result, message: { content: [{ type: "tool_result", tool_use_id: id, content: "started" }] } });
const done = (task: string) => `<task-notification>\n<task-id>${task}</task-id>\n<status>completed</status>\n</task-notification>`;
const at = (t: string) => Date.parse(`2026-11-06T${t}Z`);
const MIN = 60_000;

// Stall 1: the reviewer helper ran past the turn's end, its report queued at 10:12:05,
// and the /ultrareview confirm box held the chat until 10:31:27.
const stall1 = [
  human("10:05:00", "go"),
  useBg("10:05:10", "u1", { description: "Review PR 817", run_in_background: true }, "Agent"),
  launched("10:05:11", "u1", { agentId: "a4cb", status: "async_launched" }),
  say("10:11:49", "PR #817 is open; the reviewer is checking it now. I'll report when it finishes."),
  stop("10:11:49"),
  enqueue("10:12:05", done("a4cb")),
  enqueue("10:24:06"),
  dequeue("10:31:27"),
  row("10:31:27", { type: "user", origin: { kind: "peer" }, message: { content: "[Subagent hand-back]" } }),
  say("10:33:38", "merged #817"),
  stop("10:33:47"),
  human("10:40:00", "next"),
].join("\n");

// Stall 2: the turn ended after #814's round-1 questions; the next prompt came 20 h later.
const stall2 = [
  human("11:10:43", "i dont have at the moment"),
  say("11:11:00", "Here are the decisions. Which do you pick?"),
  stop("11:11:01"),
  JSON.stringify({ timestamp: "2026-11-07T07:20:19Z", type: "user", origin: { kind: "human" }, promptSource: "typed", message: { content: "want you to do the heavy lifting" } }),
].join("\n");

test("stall 1: the helper's wait, then the stuck queue reads as blocked until the box closed", () => {
  const s = paneStates(stall1);
  expect(s.find((x) => x.state === "helper")).toMatchObject({ from: at("10:11:49"), to: at("10:12:05") });
  const ep = episodes(s);
  expect(ep).toHaveLength(2); // the box, and the last wait before "next"
  expect(ep[0]).toMatchObject({ from: at("10:12:05"), to: at("10:31:27"), state: "blocked" });
});

test("stall 2: a 20 h wait on the job seeker", () => {
  const ep = episodes(paneStates(stall2));
  expect(ep).toHaveLength(1);
  expect(ep[0].state).toBe("you");
  expect(Math.round((ep[0].to - ep[0].from) / MIN)).toBe(1209);
});

// The launching chat's watch on 812, as it ran: "waiting on you" until 16:41 IST, then
// "working" through stall 2. A watch ends with its task notification.
const watchRun = (id: string, task: string, start: string, end: string, last: string) => [
  useBg(start, id, { command: `/home/joy/navigator/scripts/vm/issue-window.sh watch 812 drill-rule ${last}`, run_in_background: true }),
  launched(start, id, { backgroundTaskId: task }),
  enqueue(end, done(task)),
];

test("watch claims: each run said its <last> argument from its start to its end", () => {
  const c = watchClaims([
    ...watchRun("w1", "b1", "10:49:00", "11:11:30", `"waiting on you"`),
    ...watchRun("w2", "b2", "11:12:00", "23:59:00", "working"),
  ].join("\n"), "launcher");
  expect(c.map((x) => x.said)).toEqual(["waiting on you", "working"]);
  expect(c[1]).toMatchObject({ issue: 812, from: at("11:12:00"), to: at("23:59:00") });
});

test("both stalls: the watch missed them, B caught them at once, A (modeled) too", () => {
  const claims1 = watchClaims(watchRun("w0", "b0", "10:00:00", "10:45:00", "working").join("\n"), "l");
  const claims2 = watchClaims([
    ...watchRun("w1", "b1", "10:49:00", "11:11:30", `"waiting on you"`),
    ...watchRun("w2", "b2", "11:12:00", "23:59:00", "working"),
  ].join("\n"), "l");
  const p1 = scorePane(812, "c", paneStates(stall1), claims1);
  const p2 = scorePane(812, "c", paneStates(stall2), claims2);
  expect(p1.episodes[0].caughtAfter).toEqual({ now: null, B: 0, A: 0 });
  // The stale "waiting on you" that ended 30 s into stall 2 is no catch.
  expect(p2.episodes[0].caughtAfter).toEqual({ now: null, B: 0, A: 0 });
  // Three waits: the box, stall 1's 6 min wait before "next", and stall 2.
  expect(totals([p1, p2], "now")).toMatchObject({ scored: 3, missed: 3 });
  expect(totals([p1, p2], "B")).toMatchObject({ scored: 3, caught: 3 });
});

test("a Lavish poll or a watch for the job seeker's presses is waiting on them; A can't tell", () => {
  expect(waitsOnYou("LAVISH_AXI_PORT=4900 lavish-axi poll page", "")).toBe(true);
  expect(waitsOnYou("pane-watch.sh %74 '^review:'", "Watch my pane for your presses")).toBe(true);
  expect(waitsOnYou("pane-watch.sh %73 ready", "Watch my pane until the server is ready")).toBe(false);
  const s = paneStates([
    human("12:00:00", "go"),
    useBg("12:01:00", "l1", { command: "lavish-axi poll review", description: "Wait for your Send", run_in_background: true }),
    launched("12:01:01", "l1", { backgroundTaskId: "bl" }),
    say("12:01:05", "Answer on the page."),
    stop("12:01:06"),
    human("12:40:00", "done"),
  ].join("\n"));
  const p = scorePane(1, "c", s, []);
  expect(p.episodes).toHaveLength(1);
  expect(p.episodes[0].why).toContain("a helper waits for you");
  expect(p.episodes[0].caughtAfter).toMatchObject({ B: 0, A: null });
});

test("a helper that waits on nobody is no wait, and B flags it as a false alarm", () => {
  const s = paneStates([
    human("12:00:00", "go"),
    useBg("12:01:00", "r1", { description: "Review the PR", run_in_background: true }, "Agent"),
    launched("12:01:01", "r1", { agentId: "ar", status: "async_launched" }),
    say("12:01:05", "The reviewer runs; I'll report."),
    stop("12:01:06"),
    enqueue("12:30:00", done("ar")),
    dequeue("12:30:00"),
    row("12:30:00", { type: "user", origin: { kind: "task-notification" }, message: { content: done("ar") } }),
    say("12:31:00", "Reviewed."),
    stop("12:31:01"),
    human("12:32:00", "ok"),
  ].join("\n"));
  expect(episodes(s)).toHaveLength(0);
  const p = scorePane(1, "c", s, []);
  expect(totals([p], "B")).toMatchObject({ scored: 0, falseAlarms: 1 });
  expect(totals([p], "A")).toMatchObject({ falseAlarms: 0 });
});

test("a permission box open for minutes mid-turn is a wait", () => {
  const s = paneStates([
    human("12:00:00", "go"),
    useBg("12:00:10", "p1", { description: "Install the tool", command: "sudo x" }),
    row("12:09:00", { type: "user", permissionDecision: { source: "user_permanent" }, message: { content: [{ type: "tool_result", tool_use_id: "p1", content: "ok" }] } }),
    say("12:09:10", "Installed."),
    stop("12:09:11"),
    human("12:09:30", "thanks"),
  ].join("\n"));
  const ep = episodes(s);
  expect(ep).toHaveLength(1);
  expect(ep[0]).toMatchObject({ from: at("12:00:10"), to: at("12:09:00") });
  expect(ep[0].why).toContain("permission box");
});

test("caughtAfter: a flag must still be on 5 min in", () => {
  const ep = { from: 0, to: 60 * MIN };
  expect(caughtAfter(ep, [{ from: -10 * MIN, to: 30_000 }])).toBeNull();
  expect(caughtAfter(ep, [{ from: 2 * MIN, to: 60 * MIN }])).toBe(2 * MIN);
  expect(caughtAfter(ep, [{ from: 6 * MIN, to: 60 * MIN }])).toBeNull();
});
