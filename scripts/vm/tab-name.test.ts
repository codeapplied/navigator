import { test, expect } from "bun:test";
import { join } from "node:path";
import { freeName, holdsBuild, tabName, titleOf, topicOf, workOf } from "./tab-name";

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
  expect(T("list-sessions", "-F", "#{session_name}")).toBe("main·fix-upwork-login"); // no build pane of 514 left: stale (#658)
});

test("a system notice is no first ask", () => {
  const p = T("new-session", "-d", "-s", "main·200", "-c", "/tmp", "-P", "-F", "#{pane_id}", "sleep 30");
  sync(p, "<task-notification>done</task-notification>");
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("main·200");
  sync(p, "write the weekly report");
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("main·write-weekly-report");
});

// #589: a manual rename stores the topic; a chat begun before the hooks is named from its saved chat.
import { firstAskOf } from "./tab-name";
import { writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";

const transcript = () => {
  const f = join(mkdtempSync(join(tmpdir(), "t589-")), "chat.jsonl");
  const u = (content: unknown, extra = {}) => JSON.stringify({ type: "user", message: { role: "user", content }, ...extra });
  writeFileSync(f, [
    u("<task-notification>done</task-notification>"),
    u([{ type: "tool_result", content: "x" }]),
    u("meta text", { isMeta: true }),
    u("tidy the upwork proposals"),
    u("later ask"),
  ].join("\n"));
  return f;
};

test("the first real ask of a saved chat skips notices, tool results and meta lines", () => {
  expect(firstAskOf(transcript())).toBe("tidy the upwork proposals");
  expect(firstAskOf("/nonexistent")).toBe("");
});

test("a tab with a placeholder name takes its topic from the saved chat when the ask is a notice", () => {
  const p = T("new-session", "-d", "-s", "main·chat-9", "-c", "/tmp", "-P", "-F", "#{pane_id}", "sleep 30");
  const run = Bun.spawnSync(["bun", join(import.meta.dir, "tab-name.ts"), "sync"], {
    env: { ...env, TMUX: `${T("display", "-p", "#{socket_path}")},${T("display", "-p", "#{pid}")},0`, TMUX_PANE: p, CLAUDE_WAITING_DIR: "/nonexistent" },
    stdin: new TextEncoder().encode(JSON.stringify({ prompt: "<task-notification>x</task-notification>", transcript_path: transcript() })), stderr: "pipe",
  });
  expect(run.exitCode).toBe(0);
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("main·tidy-upwork-proposals");
});

test("pin stores the topic, so unpinning keeps the manual name and no hook run overwrites it", () => {
  const p = T("new-session", "-d", "-s", "main·300", "-c", "/tmp", "-P", "-F", "#{pane_id}", "sleep 30");
  const path = T("display", "-p", "#{socket_path}"), pid = T("display", "-p", "#{pid}");
  const pe = { ...env, TMUX: `${path},${pid},0`, TMUX_PANE: p, CLAUDE_WAITING_DIR: "/nonexistent" };
  const tn = join(import.meta.dir, "tab-name.ts");
  Bun.spawnSync(["bun", tn, "pin", "tabs-panes-band"], { env: pe });
  Bun.spawnSync(["bun", tn, "unpin"], { env: pe });
  sync(p, "<task-notification>x</task-notification>");
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("main·tabs-panes-band");
});

test("the slug command gives a top issue's title as two words (#593)", () => {
  const p = Bun.spawnSync(["bun", join(import.meta.dir, "tab-name.ts"), "slug", "Work tabs: one tab per line of work"], { stdout: "pipe" });
  expect(p.stdout.toString()).toBe("work-tabs");
});

// #658: a tab whose line has no build pane left drops the issue name; a /clear resets the topic.
test("holdsBuild: a build pane of the line, or of a sub-issue under it, holds the tab", () => {
  const cmds = ["bash", "x/issue-window.sh run 600 slug opus", "claude"];
  const top = (n: number) => (n === 600 ? 380 : n);
  expect(holdsBuild(cmds, 600, top)).toBe(true);
  expect(holdsBuild(cmds, 380, top)).toBe(true);
  expect(holdsBuild(cmds, 385, top)).toBe(false);
  expect(holdsBuild(["bash"], 385, top)).toBe(false);
  expect(holdsBuild(cmds, 385, () => null)).toBe(true); // GitHub can't answer: never rename on a guess
});

test("a stale line is no line: a chat on no issue names the tab, a chat on an issue takes it", () => {
  const stale = { name: "380-retire-skills", line: 380, pin: "", topic: "fix-login", stale: true };
  expect(tabName(stale, { issue: null, slug: "" }, "x")).toBe("main·fix-login");
  expect(tabName(stale, { issue: 658, slug: "tab-name" }, "x")).toBe("658-tab-name");
  expect(tabName({ ...stale, stale: false }, { issue: null, slug: "" }, "x")).toBeNull();
  expect(tabName({ ...stale, pin: "mine" }, { issue: null, slug: "" }, "x")).toBe("mine");
});

test("sync: a tab keeps its issue name while a build pane of its line is open, drops it when not", () => {
  const p = T("new-session", "-d", "-s", "380-retire-skills", "-c", "/tmp", "-P", "-F", "#{pane_id}", "sleep 30");
  const sid = T("display", "-p", "-t", p, "#{session_id}");
  T("set-option", "-t", sid, "@line", "380");
  T("split-window", "-d", "-t", p, "-c", "/tmp", "sleep 30 # issue-window.sh run 380 retire ");
  sync(p, "write the weekly report");
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("380-retire-skills");
  T("kill-pane", "-a", "-t", p);
  sync(p, "write the weekly report");
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("main·write-weekly-report");
  expect(T("show-options", "-v", "-t", sid, "@line")).toBe("");
});

test("start with source clear resets the topic, so the next ask names the tab", () => {
  const p = T("new-session", "-d", "-s", "main·old-topic", "-c", "/tmp", "-P", "-F", "#{pane_id}", "sleep 30");
  const sid = T("display", "-p", "-t", p, "#{session_id}");
  T("set-option", "-t", sid, "@topic", "old-topic");
  const pe = { ...env, TMUX: `${T("display", "-p", "#{socket_path}")},${T("display", "-p", "#{pid}")},0`, TMUX_PANE: p, CLAUDE_WAITING_DIR: "/nonexistent" };
  Bun.spawnSync(["bun", join(import.meta.dir, "tab-name.ts"), "start"], { env: pe, stdin: new TextEncoder().encode(JSON.stringify({ source: "clear" })) });
  expect(T("show-options", "-v", "-t", sid, "@topic")).toBe("");
  sync(p, "plan the new feature");
  expect(T("list-sessions", "-F", "#{session_name}")).toContain("main·plan-new-feature");
});

// A given name is never overwritten (2026-12-25): --name / -n on the chat's Claude, or nameSource "user" in its record.
test("givenName: --name, -n or a user-set name keeps the chat's own title; a nameless chat gets the tab's", async () => {
  const { givenName } = await import("./tab-name.ts");
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const d = mkdtempSync(join(tmpdir(), "t-given-"));
  const proc = join(d, "proc"), sess = join(d, "sessions");
  mkdirSync(sess, { recursive: true });
  const ps = (pid: number, comm: string, ppid: number, args: string[]) => {
    mkdirSync(join(proc, String(pid)), { recursive: true });
    writeFileSync(join(proc, String(pid), "comm"), comm + "\n");
    writeFileSync(join(proc, String(pid), "stat"), `${pid} (${comm}) S ${ppid} 0 0`);
    writeFileSync(join(proc, String(pid), "cmdline"), args.join("\0") + "\0");
  };
  process.env.TAB_NAME_PROC = proc;
  process.env.TAB_NAME_SESSIONS = sess;
  try {
    ps(10, "claude", 1, ["claude", "--name", "👥 Adopt·people", "--model", "sonnet"]); ps(11, "bash", 10, ["bash", "-c", "hook"]);
    ps(20, "claude", 1, ["claude", "-n", "x"]); ps(21, "sh", 20, ["sh"]);
    ps(30, "claude", 1, ["claude", "--model", "opus"]); ps(31, "sh", 30, ["sh"]);
    ps(40, "claude", 1, ["claude", "--resume", "abc"]); ps(41, "sh", 40, ["sh"]);
    writeFileSync(join(sess, "40.json"), JSON.stringify({ name: "my rename", nameSource: "user" }));
    ps(50, "claude", 1, ["claude", "--model", "opus", "write a note named --name later"]); ps(51, "sh", 50, ["sh"]);
    expect(givenName(11)).toBe(true);
    expect(givenName(21)).toBe(true);
    expect(givenName(31)).toBe(false);
    expect(givenName(41)).toBe(true);
    expect(givenName(51)).toBe(false);
    ps(60, "2.1.352", 1, ["/home/joy/.local/share/claude/versions/2.1.352", "--name", "v"]); ps(61, "sh", 60, ["sh"]);
    expect(givenName(61)).toBe(true);
    expect(givenName(999)).toBe(false);
  } finally {
    delete process.env.TAB_NAME_PROC; delete process.env.TAB_NAME_SESSIONS;
    rmSync(d, { recursive: true, force: true });
  }
});

test("a shared tab keeps its asker's name: an issue chat split in beside the desk renames nothing (PR #1308, Q15)", () => {
  const repo = require("node:fs").mkdtempSync(join(require("node:os").tmpdir(), "t1308-"));
  Bun.spawnSync(["git", "init", "-q", "-b", "issue-514-work-tabs", repo]);
  const desk = T("new-session", "-d", "-s", "main·200", "-c", "/tmp", "-P", "-F", "#{pane_id}", "sleep 30");
  sync(desk, "find jobs for me");
  const named = T("display", "-p", "-t", desk, "#{session_name}");
  expect(named).toBe("main·find-jobs");
  const build = T("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", desk, "-c", repo, "sleep 30");
  sync(build, "start the issue");
  expect(T("display", "-p", "-t", desk, "#{session_name}")).toBe(named);
  // once the desk is gone, the chat left in the tab owns it and names it
  T("kill-pane", "-t", desk);
  sync(build, "go on");
  expect(T("display", "-p", "-t", build, "#{session_name}")).toBe("514-work-tabs");
  require("node:fs").rmSync(repo, { recursive: true, force: true });
});
