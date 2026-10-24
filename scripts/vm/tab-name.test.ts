import { test, expect } from "bun:test";
import { freeName, tabName, titleOf, topicOf, workOf } from "./tab-name";

test("a branch names its work; anything else is no issue", () => {
  expect(workOf("issue-583-work-names\n")).toEqual({ issue: 583, slug: "work-names" });
  expect(workOf("main")).toEqual({ issue: null, slug: "" });
  expect(workOf("")).toEqual({ issue: null, slug: "" });
});

test("the topic is the first meaningful words of the ask", () => {
  expect(topicOf("Please can you fix the Upwork login bug")).toBe("fix-upwork-login");
  expect(topicOf("?? ok")).toBe("");
});

test("a tab is named after its work", () => {
  const free = { name: "main·1", line: null, pin: "", topic: "" };
  expect(tabName(free, { issue: 514, slug: "work-tabs" }, "x")).toBe("514-work-tabs");
  expect(tabName(free, { issue: null, slug: "" }, "123152")).toBe("main·123152");
  expect(tabName({ ...free, topic: "fix-login" }, { issue: null, slug: "" }, "x")).toBe("main·fix-login");
});

test("a sub-issue's chat leaves its parent's tab name alone; a pin wins", () => {
  const line = { name: "514-work-tabs", line: 514, pin: "", topic: "" };
  expect(tabName(line, { issue: 583, slug: "work-names" }, "x")).toBeNull();
  expect(tabName(line, { issue: 514, slug: "work-tabs" }, "x")).toBe("514-work-tabs");
  expect(tabName(line, { issue: null, slug: "" }, "x")).toBeNull();
  expect(tabName({ ...line, pin: "my tab" }, { issue: 583, slug: "a" }, "x")).toBe("my tab");
});

test("the title shows #n, and ⏳ while waiting", () => {
  expect(titleOf("514-work-tabs", false)).toBe("#514 work-tabs");
  expect(titleOf("514-work-tabs", true)).toBe("⏳ #514 work-tabs");
  expect(titleOf("main·fix-login", false)).toBe("main·fix-login");
});

test("a taken name gets a number", () => {
  expect(freeName("a", ["b"])).toBe("a");
  expect(freeName("a", ["a", "a-2"])).toBe("a-3");
});

// Real tmux on a private server: sync renames the tab and window of the pane it runs in.
import { afterAll } from "bun:test";
import { join } from "node:path";
const sock = `t583-${process.pid}`;
const env = { ...process.env } as Record<string, string>;
delete env.TMUX; delete env.TMUX_PANE;
const T = (...a: string[]) => Bun.spawnSync(["tmux", "-L", sock, "-f", "/dev/null", ...a], { env, stdout: "pipe", stderr: "pipe" }).stdout.toString().trim();
afterAll(() => { T("kill-server"); });
const sync = (pane: string, prompt = "") => {
  const path = T("display", "-p", "#{socket_path}");
  const pid = T("display", "-p", "#{pid}");
  return Bun.spawnSync(["bun", join(import.meta.dir, "tab-name.ts"), "sync"], {
    env: { ...env, TMUX: `${path},${pid},0`, TMUX_PANE: pane, CLAUDE_WAITING_DIR: "/nonexistent" },
    stdin: new TextEncoder().encode(JSON.stringify({ prompt })), stderr: "pipe",
  });
};

test("sync names a chat on no issue from its first ask, once, and the window chat", () => {
  const p = T("new-session", "-d", "-s", "main·100", "-c", "/tmp", "-P", "-F", "#{pane_id}", "sleep 30");
  expect(sync(p, "fix the upwork login bug").exitCode).toBe(0);
  expect(T("list-sessions", "-F", "#{session_name}")).toBe("main·fix-upwork-login");
  expect(T("list-windows", "-F", "#{window_name}")).toBe("chat");
  sync(p, "something else entirely");
  expect(T("list-sessions", "-F", "#{session_name}")).toBe("main·fix-upwork-login");
});

test("a pinned name stays; a tab of a line keeps its name", () => {
  const sid = T("display", "-p", "-t", "main·fix-upwork-login:", "#{session_id}");
  const p = T("display", "-p", "-t", "main·fix-upwork-login:", "#{pane_id}");
  T("set-option", "-t", sid, "@pin", "my tab");
  sync(p, "other");
  expect(T("list-sessions", "-F", "#{session_name}")).toBe("my tab");
  T("set-option", "-u", "-t", sid, "@pin");
  T("set-option", "-t", sid, "@line", "514");
  sync(p);
  expect(T("list-sessions", "-F", "#{session_name}")).toBe("my tab");
});

test("a system notice is no first ask", () => {
  const p = T("new-session", "-d", "-s", "main·200", "-c", "/tmp", "-P", "-F", "#{pane_id}", "sleep 30");
  sync(p, "<task-notification>done</task-notification>");
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("main·200");
  sync(p, "write the weekly report");
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("main·write-weekly-report");
});
