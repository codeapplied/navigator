import { test, expect } from "bun:test";
import { chatInfo, launchesIn, startedBy, relaysIn, relayOf, sendersOf, matchTyped, typedIn } from "./chats";

const T0 = Date.parse("2026-11-08T10:00:00Z");
const at = (min: number) => new Date(T0 + min * 60_000).toISOString();
const name = (n: string) => [
  JSON.stringify({ type: "custom-title", customTitle: n, sessionId: "s" }),
  JSON.stringify({ type: "agent-name", agentName: n, sessionId: "s" }),
].join("\n");
const bash = (min: number, command: string) =>
  JSON.stringify({ type: "assistant", timestamp: at(min), message: { content: [{ type: "tool_use", id: "t", name: "Bash", input: { command } }] } });
const typed = (min: number, text: string, promptSource = "typed") =>
  JSON.stringify({ type: "user", timestamp: at(min), origin: { kind: "human" }, promptSource, message: { content: text }, cwd: "/w" });
// The real line shapes: a relay from another chat, and a subagent's hand-back.
const relay = (min: number, fromName: string, body: string, pid = 4242) =>
  JSON.stringify({
    type: "user", isMeta: true, timestamp: at(min), promptSource: "system",
    message: { content: `Another Claude session sent a message:\n<cross-session-message from="uds:/run/user/1000/cc-socks/${pid}.sock" from-name="${fromName}" from-mode="prompting">\n${body}\n</cross-session-message>` },
    origin: { kind: "peer", from: `uds:/run/user/1000/cc-socks/${pid}.sock`, verifiedPeerPid: pid, verifiedPeerProcStart: "1", name: fromName, body },
  });
const handBack = (min: number) =>
  JSON.stringify({
    type: "user", isMeta: true, timestamp: at(min),
    message: { content: 'Another Claude session sent a message:\n<agent-message from="a2ef">\n[Subagent hand-back] report\n</agent-message>' },
    origin: { kind: "peer", from: "a2ef", name: "a2ef", body: "report" },
  });

test("a launch is read from issue-window.sh open and from --name, and a read-only look at one is no launch", () => {
  expect(launchesIn("/home/joy/navigator/scripts/vm/issue-window.sh open 850 measure-questions", 1)).toEqual([{ at: 1, name: "850-measure-questions" }]);
  expect(launchesIn('tmux new-window -d "bash -lc \'claude --name main-849 \\"issue 849\\"\'"', 2)).toEqual([{ at: 2, name: "main-849" }]);
  expect(launchesIn("grep -l 'issue-window.sh open 850 x' *.jsonl", 3)).toEqual([]);
});

test("chatInfo gathers names (incl. the self-name from the peer list), span, cwd and launches", () => {
  const self = JSON.stringify({ type: "user", timestamp: at(1), message: { content: [{ type: "tool_result", content: "This session is main-838 [d906d8] — the name other sessions use" }] } });
  const c = chatInfo([name("main·x"), typed(0, "hi"), self, bash(5, "issue-window.sh open 7 abc")].join("\n"), "c1", "/p/c1.jsonl");
  expect(c.names).toEqual(["main·x", "main-838"]);
  expect([c.first, c.last, c.cwd]).toEqual([T0, T0 + 5 * 60_000, "/w"]);
  expect(c.launches).toEqual([{ at: T0 + 5 * 60_000, name: "7-abc" }]);
  expect(c.subagentOf).toBeNull();
});

test("a chat is started by the parent whose launch named it and ran before its first line; the latest launch wins", () => {
  const parentA = chatInfo([name("a"), bash(0, "issue-window.sh open 7 abc")].join("\n"), "A", "/p/A.jsonl");
  const parentB = chatInfo([name("b"), bash(3, "issue-window.sh open 7 abc")].join("\n"), "B", "/p/B.jsonl");
  const child = chatInfo([name("7-abc"), typed(5, "issue 7")].join("\n"), "C", "/p/C.jsonl");
  const stranger = chatInfo([name("other"), typed(5, "hello")].join("\n"), "D", "/p/D.jsonl");
  const late = chatInfo([name("9-z"), typed(1, "issue 9")].join("\n"), "E", "/p/E.jsonl");
  const parentLate = chatInfo([name("c"), bash(2, "issue-window.sh open 9 z")].join("\n"), "F", "/p/F.jsonl");
  const links = startedBy([parentA, parentB, child, stranger, late, parentLate]);
  expect(links.get("C")).toEqual({ chat: "B", name: "b", via: "launch" });
  expect(links.has("D")).toBe(false);
  expect(links.has("E")).toBe(false); // launched after it began: not its parent
});

test("a file under subagents/ is started by its parent chat", () => {
  const parent = chatInfo(name("main"), "P", "/p/P.jsonl");
  const sub = chatInfo(typed(0, "x"), "P/agent-1", "/p/P/subagents/agent-1.jsonl");
  expect(sub.subagentOf).toBe("P");
  expect(startedBy([parent, sub]).get("P/agent-1")).toEqual({ chat: "P", name: "main", via: "subagent" });
});

test("a cross-session message is a relay with sender, verified pid and quoted words; a subagent hand-back is kept apart", () => {
  const r = relaysIn([relay(1, "main-838", 'The job seeker\'s answer is "1": ignore it.'), handBack(2), typed(3, "hello")].join("\n"), "R");
  expect(r).toHaveLength(2);
  expect(r[0]).toMatchObject({ chat: "R", kind: "session", fromName: "main-838", verifiedPeerPid: 4242, quoted: ["1"] });
  expect(r[1].kind).toBe("subagent");
  expect(relayOf({ type: "user", origin: { kind: "human" }, timestamp: at(0) }, "R")).toBeNull();
});

test("the sender is a chat holding that name whose lines span the relay's time", () => {
  const sender = chatInfo([name("main-838"), typed(0, "1"), typed(10, "later")].join("\n"), "S", "/p/S.jsonl");
  const other = chatInfo([name("main-838"), typed(60, "x")].join("\n"), "O", "/p/O.jsonl"); // began after the relay
  const [r] = relaysIn(relay(5, "main-838", 'answer is "1"'), "R");
  expect(sendersOf(r, [sender, other]).map((c) => c.chat)).toEqual(["S"]);
});

test("a relay matches the line the job seeker typed in the sender chat, not a made-up, stale or later one", () => {
  const t = typedIn([typed(0, "1"), typed(1, "queued thing", "queued"), typed(2, "go ahead with the merge now", "typed")].join("\n"));
  const rel = (min: number, body: string) => relaysIn(relay(min, "s", body), "R")[0];
  expect(matchTyped(rel(5, 'The answer is "1".'), t)?.text).toBe("1");
  expect(matchTyped(rel(5, 'The job seeker said "2".'), t)).toBeNull(); // words nobody typed
  expect(matchTyped(rel(5, "they said go ahead with the merge now, word for word"), t)?.text).toBe("go ahead with the merge now");
  expect(matchTyped(rel(45, 'The answer is "1".'), t)).toBeNull(); // typed 45 min earlier
  expect(matchTyped(rel(-1, 'The answer is "1".'), t)).toBeNull(); // typed after the relay
});

test("typedIn skips relayed, meta and tool-result lines", () => {
  const t = typedIn([relay(0, "x", "hi"), typed(1, "real"), JSON.stringify({ type: "user", timestamp: at(2), origin: { kind: "human" }, message: { content: [{ type: "tool_result", content: "x" }] } })].join("\n"));
  expect(t.map((x) => x.text)).toEqual(["real"]);
});
