import { test, expect } from "bun:test";
import { edges, familyAt, lint, opensIn, paneRecs, mermaid, type Hist } from "./pane-tree.ts";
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
