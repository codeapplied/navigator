import { test, expect } from "bun:test";
import { eventsIn, judge, kindOf } from "./family-replay.ts";

// A saved chat: one Bash tool call and its result, or one reply text, per line.
const call = (id: string, command: string, at: string) =>
  JSON.stringify({ type: "assistant", timestamp: at, message: { content: [{ type: "tool_use", id, name: "Bash", input: { command } }] } });
const result = (id: string, text: string) =>
  JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content: text }] } });
const say = (text: string, at: string) => JSON.stringify({ type: "assistant", timestamp: at, message: { content: [{ type: "text", text }] } });

const chat = [
  call("a", "/home/joy/navigator/scripts/vm/issue-window.sh open 12 demo", "2026-11-01T10:00:00Z"),
  result("a", "issue-12 opened in pane %5 (u:0.1), in tab x\nslug: demo"),
  call("b", "tmux send-keys -t %5 '/exit' Enter", "2026-11-01T11:00:00Z"),
  call("c", "tmux send-keys -t %8 '/exit' Enter", "2026-11-01T11:01:00Z"),
  call("d", "tmux send-keys -t %5 '/clear' Enter", "2026-11-01T11:02:00Z"),
  say("Type `/exit` in the issue-12 pane to close it.", "2026-11-01T11:03:00Z"),
  say("Type `/exit` in the issue-12 pane to close it.", "2026-11-01T11:10:00Z"),
  say("Type `reopen 12` in the issue-12 pane.", "2026-11-01T11:12:00Z"),
  say("Type `y` in the right-hand pane.", "2026-11-01T11:13:00Z"),
].join("\n");

test("finds typed keys and asks, linking a pane to the launch that printed it", () => {
  const ev = eventsIn(chat, "main/x");
  expect(ev.map((e) => `${e.what} ${e.keys} ${e.rel} ${e.issue}`)).toEqual([
    "typed /exit own child 12",
    "typed /exit other null",
    "typed /clear own child 12",
    "asked /exit own child 12", // the repeat 7 min later counts once
    "asked reopen 12 own child 12",
    "asked y other null",
  ]);
});

test("judges each by the matrix: /exit only after the change map, work words by SendMessage", () => {
  const ev = eventsIn(chat, "main/x");
  const before = (_: number) => Date.parse("2026-11-01T11:02:30Z");
  expect(ev.map((e) => judge(e, before).ok)).toEqual([false, false, false, true, true, false]);
  expect(judge(ev[0], before).line).toContain("#12 has no change map yet");
  expect(judge(ev[1], before).line).toContain("no launch record links the two");
  expect(kindOf("reopen 871")).toBe("message");
  expect(kindOf("y")).toBe("keys");
});
