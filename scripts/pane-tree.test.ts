import { test, expect } from "bun:test";
import { allowed, edges, familyAt, lint, opensIn, paneProblems, paneRecs, mermaid, type Hist } from "./pane-tree.ts";
import { chatInfo } from "./chats.ts";

const T0 = Date.parse("2026-11-09T05:00:00Z");
const at = (min: number) => new Date(T0 + min * 60_000).toISOString();
const bash = (min: number, command: string) =>
  JSON.stringify({ type: "assistant", timestamp: at(min), cwd: "", message: { content: [{ type: "tool_use", name: "Bash", input: { command } }] } });
const typed = (min: number, text: string, cwd: string) =>
  JSON.stringify({ type: "user", timestamp: at(min), cwd, origin: { kind: "human" }, promptSource: "typed", message: { content: text } });
const title = (name: string) => JSON.stringify({ type: "agent-name", agentName: name });
function chat(id: string, cwd: string, lines: string[]) {
  const t = [title(id), ...lines.map((l) => l.replace('"cwd":""', `"cwd":${JSON.stringify(cwd)}`))].join("\n");
  return { info: chatInfo(t, id, `/p/${id}.jsonl`), text: t };
}
const W = "/home/joy/navigator/.claude/worktrees";

test("finds build and chat opens; a read of the command opens nothing", () => {
  expect(opensIn("/home/joy/navigator/scripts/vm/issue-window.sh open 864 question-tool opus", 1)).toEqual([{ at: 1, issue: 864, kind: "build", name: "864-question-tool" }]);
  expect(opensIn(`tmux new-window -d -n issue-865 "CLAUDE_PANE=1 CLAUDE_FROM=$TMUX_PANE bash -lc 'claude --name main-865 \\"issue 865\\"; exec bash -l'"`, 2))
    .toEqual([{ at: 2, issue: 865, kind: "chat", name: "main-865" }]);
  expect(opensIn("grep 'issue-window.sh open 1 x' f", 3)).toEqual([]);
  expect(opensIn("cd /w && bun test scripts/pane-tree.test.ts # issue-window.sh open 1 x", 4)).toEqual([]);
});

test("links a renamed child by its first typed line, and marks a build's open of another issue as a sibling open", () => {
  const parent = chat("A", "/home/joy/navigator", [typed(0, "issue 848", ""), bash(1, "/x/issue-window.sh open 864 question-tool")]);
  const build = chat("B", `${W}/issue-864-question-tool`, [typed(2, "issue 864", ""), bash(30, `claude --name main-865 \\"issue 865\\"`)]);
  const next = chat("main·issue-848", "/home/joy/navigator", [typed(31, "issue 865", "")]);
  const all = [parent, build, next];
  const es = edges(all.map((c) => c.info), new Map(all.map((c) => [c.info.chat, c.text])));
  expect(es.map((e) => [e.parent, e.open.issue, e.child, e.sibling])).toEqual([["A", 864, "B", false], ["B", 865, "main·issue-848", true]]);
  expect(lint(es, T0).map((e) => e.open.issue)).toEqual([865]);
  expect(lint(es, T0 + 31 * 60_000)).toEqual([]);
  expect(mermaid(es)).toContain("==>|⚠ sibling #865|");
});

test("a child that starts over 10 min after the open is not linked", () => {
  const parent = chat("A", "/home/joy/navigator", [bash(0, "/x/issue-window.sh open 9 a")]);
  const late = chat("L", `${W}/issue-9-a`, [typed(12, "issue 9", "")]);
  const es = edges([parent.info, late.info], new Map([["A", parent.text], ["L", late.text]]));
  expect(es[0].child).toBeNull();
});

test("tmux records: NAVI_PARENT and CLAUDE_FROM name the opener; the job seeker's own panes name none", () => {
  const r = paneRecs(`%92 claude --name main; exec bash -l
%110 CLAUDE_PANE=1 CLAUDE_FROM=%109 bash -lc 'claude --name main-865 "issue 865"; exec bash -l'
%120 CLAUDE_PANE=1 NAVI_PARENT=%110 bash -lc '/s/issue-window.sh run 866 next-one opus'`);
  expect(r.map((x) => [x.pane, x.parent, x.via, x.what])).toEqual([
    ["%92", null, null, "main;"], ["%110", "%109", "CLAUDE_FROM", "main-865"], ["%120", "%110", "NAVI_PARENT", "866-next-one"]]);
});

test("the replay's family at a moment leaves out issues filed later and counts blockers closed by then", () => {
  const h: Hist[] = [
    { number: 2, title: "b", createdAt: T0, closedAt: T0 + 10, blockedBy: [], children: [] },
    { number: 3, title: "c", createdAt: T0, closedAt: null, blockedBy: [{ number: 2, closedAt: T0 + 10 }], children: [] },
    { number: 4, title: "d", createdAt: T0 + 50, closedAt: null, blockedBy: [], children: [] },
  ];
  expect(familyAt(h, T0 + 5).map((n) => [n.number, n.open, n.blockedBy.map((b) => b.open)])).toEqual([[2, true, []], [3, true, [true]]]);
  expect(familyAt(h, T0 + 60).map((n) => [n.number, n.open, n.blockedBy.map((b) => b.open)])).toEqual([[2, false, []], [3, true, [false]], [4, true, []]]);
});

test("a chat open whose prompt runs on past 'issue <n>' is still found and linked", () => {
  const cmd = `tmux new-window "CLAUDE_FROM=%1 NAVI_LAUNCH=ab bash -lc '/s/family-launch.sh claude --name main-891 \\"issue 891. Its body has a Scene\\"; exec bash -l'"`;
  expect(opensIn(cmd, 5)).toEqual([{ at: 5, issue: 891, kind: "chat", name: "main-891" }]);
  const parent = chat("P", `${W}/issue-873-x`, [bash(0, cmd.replace("(", ""))]);
  const kid = chat("K", "/home/joy/navigator", [typed(1, "issue 891. Its body has a Scene", "")]);
  const es = edges([parent.info, kid.info], new Map([["P", parent.text], ["K", kid.text]]));
  expect(es[0].child).toBe("K");
});

test("lint allows a build's own test chat and an issue filed in its chat just before; flags the rest", () => {
  const e = (issue: number, atMin: number) => ({ at: T0 + atMin * 60_000, parent: "P", parentName: "p", parentBuild: 870,
    open: { at: T0 + atMin * 60_000, issue, kind: "build" as const, name: "x" }, child: null, childName: null, sibling: true });
  const issues = new Map([
    [876, { number: 876, title: "", createdAt: T0, body: "<!-- relay-test-of=870 -->\n**Why**" }],
    [883, { number: 883, title: "", createdAt: T0, body: "(the job seeker, 2026-11-10, in #870's chat)" }],
    [884, { number: 884, title: "", createdAt: T0, body: "(the job seeker, in #870's chat)" }],
    [885, { number: 885, title: "", createdAt: T0, body: "<!-- relay-test-of=999 -->" }],
    [910, { number: 910, title: "Live run for #870: grandchild asks twice", createdAt: T0, body: "" }],
    [912, { number: 912, title: "Design", createdAt: T0 - 3_600_000, body: "It came up in #870's live run" }],
  ]);
  const es = [e(876, 300), e(883, 10), e(884, 45), e(885, 5), e(886, 5), e(910, 600), e(912, 5)];
  expect(allowed(es[0], issues.get(876))).toBe("test");
  expect(allowed(es[1], issues.get(883))).toBe("filed");
  expect(lint(es, T0, issues).map((x) => x.open.issue)).toEqual([884, 885, 886, 912]);
});

// A pane with no pane to name as its opener, opened by a background chat, is named by its launch record (#920).
const BG = (id: string) => (id === "abc123abc123" ? "tooling-chat" : null);
test("tmux records: a build opened by a background chat names that chat, not the job seeker (#920)", () => {
  const r = paneRecs(`%11 CLAUDE_PANE=1 NAVI_PARENT=none NAVI_LAUNCH=abc123abc123 bash -lc '/s/issue-window.sh run 918 orphan-subs'
%12 CLAUDE_PANE=1 NAVI_PARENT=none bash -lc '/s/issue-window.sh run 919 x'`, BG);
  expect(r.map((x) => [x.pane, x.parent, x.bg])).toEqual([["%11", null, "tooling-chat"], ["%12", null, null]]);
});

test("live panes: a build with no parent, or whose parent sits in another tab, is listed; a background parent and a parent beside are not (#920)", () => {
  const listing = `%1 $1 claude --name main
%2 $1 CLAUDE_PANE=1 NAVI_PARENT=%1 bash -lc '/s/issue-window.sh run 1 beside'
%3 $2 CLAUDE_PANE=1 NAVI_PARENT=%1 bash -lc '/s/issue-window.sh run 2 elsewhere'
%4 $2 CLAUDE_PANE=1 NAVI_PARENT=none bash -lc '/s/issue-window.sh run 3 unrecorded'
%5 $2 CLAUDE_PANE=1 NAVI_PARENT=none NAVI_LAUNCH=abc123abc123 bash -lc '/s/issue-window.sh run 4 background'
%6 $2 CLAUDE_PANE=1 NAVI_PARENT=none NAVI_LAUNCH=ffffffffffff bash -lc '/s/issue-window.sh run 5 lost-record'
%7 $2 CLAUDE_PANE=1 CLAUDE_FROM=%1 bash -lc 'claude --name side "issue 6"'
%8 $1 CLAUDE_PANE=1 CLAUDE_FROM=%1 bash -lc 'claude --name side2 "issue 7"'
%9 $2 claude --name mine
%10 $2 CLAUDE_PANE=1 NAVI_PARENT=none NAVI_LAUNCH=dae000dae000 bash -lc '/s/issue-window.sh run 8 daemon-parent'`;
  const BG2 = (id: string) => (id === "dae000dae000" ? "claude 379537" : BG(id));
  expect(paneProblems(listing, BG2, (id) => id !== "dae000dae000").map((x) => [x.pane, x.problem])).toEqual([
    ["%3", "its opener %1 is in another tab"],
    ["%4", "no opener recorded"],
    ["%6", "its launch record ffffffffffff is missing"],
    ["%7", "its opener %1 is in another tab"],
    ["%10", "its launch record dae000dae000 names a process with no session record"],
  ]);
});

test("live panes: a job chat in a tab of its own, away from its desk, is not listed (#1270 D4)", () => {
  const listing = `%1 $1 claude --name main
%2 $3 CLAUDE_PANE=1 NAVI_PARENT=%1 NAVI_LAUNCH=abc123abc123 bash -lc '/s/job-window.sh run 0b1c-uuid opus'`;
  expect(paneProblems(listing, BG)).toEqual([]);
  expect(paneRecs(listing).find((r) => r.pane === "%2")?.what).toBe("job");
});
