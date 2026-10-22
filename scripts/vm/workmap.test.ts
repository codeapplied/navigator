import { test, expect, beforeAll, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fit, frame, rowOf } from "./workmap";
import type { Row } from "./worktrees";

// The Work map (#521) against throwaway repos, sessions, waiting markers, a stub gh-app and real
// tmux on two private servers, never the job seeker's: "user" holds the panes, "outer" holds the
// client attached to it, so the pop-up can be read back and pressed.
const SCRIPT = join(import.meta.dir, "workmap.ts");
const WT = join(import.meta.dir, "worktrees.ts");

test("a folder's worktree is the deepest holding it, so a worktree wins over its main folder", () => {
  const r = (path: string) => ({ path }) as Row;
  const rows = [r("/n"), r("/n/.claude/worktrees/issue-52-a"), r("/n/.claude/worktrees/issue-524-b")];
  expect(rowOf("/n/.claude/worktrees/issue-524-b/src", rows)?.path).toBe("/n/.claude/worktrees/issue-524-b");
  expect(rowOf("/n/docs", rows)?.path).toBe("/n");
  expect(rowOf("/tmp", rows)).toBe(null);
});

test("a frame: title and clock, the selected line in reverse video, cut lines end in …, the keys last", () => {
  const ls = [{ text: "a".repeat(50), target: "%1", key: "1" }, { text: "b", target: "%2", key: "2" }];
  const f = frame(ls, "worktree", 1, 40, 8);
  expect(f[0]).toMatch(/^Work map ─ by worktree ─ \[Tab\] by tab +\d\d:\d\d$/);
  expect(f[2]).toBe(fit("a".repeat(50), 40));
  expect(f[2].endsWith("…")).toBe(true);
  expect(f[3].startsWith("\x1b[7mb")).toBe(true);
  expect(f.at(-1)).toBe("↑↓ move   Enter jump   Tab switch view   Esc close");
  expect(f.length).toBe(8);
});

// ---- the command, end to end ----

const root = realpathSync(mkdtempSync(join(tmpdir(), "t521-")));
const nav = join(root, "navigator");
const dot = join(root, "dotclaude");
const wtDir = join(nav, ".claude", "worktrees");
const cwt = join(root, "claude-wt");
const sessions = join(root, "sessions");
const waiting = join(root, "waiting");
const tag = `t521-${process.pid}`;
const env: Record<string, string | undefined> = {
  ...process.env, GIT_CONFIG_GLOBAL: "/dev/null",
  NAVI_WT_REPOS: `${nav}:${dot}`, NAVI_WT_CLAIMS: join(root, "claims.json"), NAVI_WT_SESSIONS: sessions,
  NAVI_WT_CACHE: join(root, "cache"), NAVI_WT_GH: join(root, "gh-app"), NAVI_WT_TMUX_SOCKET: `${tag}-user`,
  NAVI_WT_WAITING: waiting,
};
delete env.TMUX;
delete env.TMUX_PANE;

const run = (cmd: string[], cwd = root) => Bun.spawnSync(cmd, { cwd, env, stdout: "pipe", stderr: "pipe" }).stdout.toString().trim();
const git = (cwd: string, ...a: string[]) => run(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...a], cwd);
const tmux = (sock: string, ...a: string[]) => run(["tmux", "-L", sock, "-f", "/dev/null", ...a]);
const T = (...a: string[]) => tmux(`${tag}-user`, ...a);
const O = (...a: string[]) => tmux(`${tag}-outer`, ...a);
const map = (view = "") => run(["bun", SCRIPT, "print", ...(view ? [view] : [])]);
const session = (file: string, s: object) => writeFileSync(join(sessions, `${file}.json`), JSON.stringify({ pid: process.pid, ...s }));
const panes: Record<string, string> = {};

beforeAll(() => {
  for (const [repo, base] of [[nav, wtDir], [dot, cwt]]) {
    mkdirSync(repo, { recursive: true });
    git(repo, "init", "-q", "-b", "main");
    git(repo, "commit", "-q", "--allow-empty", "-m", "start");
    git(repo, "update-ref", "refs/remotes/origin/main", "main");
    mkdirSync(base, { recursive: true });
  }
  for (const n of ["issue-10-two-chats", "issue-11-background", "issue-12-shell"]) git(nav, "worktree", "add", "-q", "-b", n, join(wtDir, n));
  for (const n of ["live", "old"]) git(dot, "worktree", "add", "-q", "-b", n, join(cwt, n));
  writeFileSync(join(root, "claims.json"), "{}");
  writeFileSync(join(root, "gh-app"), `#!/bin/sh\necho '[{"number":10,"state":"OPEN"},{"number":11,"state":"OPEN"},{"number":12,"state":"CLOSED"}]'\n`, { mode: 0o755 });

  // tab "u": window 0 in a folder outside every repo, window 1 the two chats of issue-10 side by
  // side, window 2 a plain shell in issue-12; tab "v" a chat in the main folder
  T("new-session", "-d", "-s", "u", "-x", "200", "-y", "40", "-c", root, "bash --norc");
  T("new-window", "-d", "-n", "two", "-c", join(wtDir, "issue-10-two-chats"), "bash --norc");
  T("split-window", "-d", "-h", "-t", "u:1", "-c", join(wtDir, "issue-10-two-chats"), "bash --norc");
  T("new-window", "-d", "-n", "sh", "-c", join(wtDir, "issue-12-shell"), "bash --norc");
  T("new-session", "-d", "-s", "v", "-x", "200", "-y", "40", "-c", nav, "bash --norc");
  for (const [name, t] of [["a", "u:1.0"], ["b", "u:1.1"], ["sh", "u:2.0"], ["main", "v:0.0"], ["out", "u:0.0"]]) panes[name] = T("display", "-p", "-t", t, "#{pane_id}");
  T("select-pane", "-t", panes.a, "-T", "✳ Chat A");
  T("select-pane", "-t", panes.b, "-T", "✳ Chat B");
  T("select-pane", "-t", panes.main, "-T", "✳ Main chat");

  mkdirSync(sessions);
  session("1", { sessionId: "sa", name: "a-1", cwd: join(wtDir, "issue-10-two-chats"), tmux: `u:@1.${panes.a}` });
  session("2", { sessionId: "sb", name: "b-1", cwd: join(wtDir, "issue-10-two-chats"), tmux: `u:@1.${panes.b}` });
  session("3", { sessionId: "sbg", name: "bg-chat", cwd: join(wtDir, "issue-11-background") }); // a background chat: no pane
  session("4", { sessionId: "slive", name: "dot-chat", cwd: join(cwt, "live"), tmux: "x:@9.%999" }); // its pane is gone
  session("5", { sessionId: "smain", name: "main-1", cwd: nav, tmux: `v:@2.${panes.main}` });
  session("6", { sessionId: "sdead", name: "dead", cwd: join(cwt, "old"), pid: 2 ** 30 }); // its process ended
  mkdirSync(waiting);
  writeFileSync(join(waiting, panes.b.slice(1)), "1792600000");
  run(["bun", WT, "refresh"]);
  // a client, as a VS Code tab, shows tab u; v runs hidden
  O("new-session", "-d", "-x", "200", "-y", "50", `env -u TMUX tmux -L ${tag}-user attach -t u`);
  Bun.sleepSync(800);
}, 20000);

afterAll(() => {
  const sockets = [T("display", "-p", "#{socket_path}"), O("display", "-p", "#{socket_path}")];
  T("kill-server");
  O("kill-server");
  for (const s of sockets) if (s) rmSync(s, { force: true });
  rmSync(root, { recursive: true, force: true });
});

const lineOf = (text: string, has: string) => text.split("\n").find((l) => l.includes(has)) ?? "";

test("by worktree: two chats in one, a background chat, a plain shell, main folders, other folders", () => {
  const m = map();
  const ls = m.split("\n");
  const at = (has: string) => ls.findIndex((l) => l.includes(has));
  // the two chats of issue-10 sit under it, one waiting on you, one working
  expect(ls[at("🌿 issue-10 ")]).toContain("#10 open");
  expect(ls[at("🌿 issue-10 ") + 1]).toMatch(/├ tab u › win 1 "two" › pane u:1\.0 +✳ Chat A +✏️ working$/);
  expect(ls[at("🌿 issue-10 ") + 2]).toMatch(/└ tab u › win 1 "two" › pane u:1\.1 +✳ Chat B +⏳ you$/);
  // the background chat: under its worktree with no pane, and in the ☁ line
  expect(ls[at("🌿 issue-11 ") + 1]).toMatch(/└ ☁ bg-chat +no pane$/);
  expect(lineOf(m, "☁ chats with no pane:")).toBe("☁ chats with no pane: bg-chat (issue-11), dot-chat (claude-wt/live)");
  // a plain shell is no chat
  expect(lineOf(m, "🌿 issue-12 ")).toContain("#12 closed");
  expect(lineOf(m, "🌿 issue-12 ")).toContain("no chat");
  expect(ls[at("🌿 issue-12 ") + 1]).toMatch(/└ tab u › win 2 "sh" › pane u:2\.0 +shell$/);
  expect(lineOf(m, "🏠 navigator")).toContain("main");
  expect(ls[at("🏠 navigator") + 1]).toMatch(/└ 🙈 session v › win 0 "bash" › pane v:0\.0 +✳ Main chat +✏️ working$/);
  expect(lineOf(m, "🏠 dotclaude")).toContain("no chat");
  expect(ls[at("📁 other folders") + 1]).toContain(`pane u:0.0`);
});

test("🧹: a worktree with a live chat never, in the map, the list and the bar; one whose chat ended, yes", () => {
  const m = map();
  expect(lineOf(m, "🌿 claude-wt/live ")).not.toContain("🧹"); // merged, no issue, no claim: only the chat keeps it
  expect(lineOf(m, "🌿 claude-wt/old ")).toContain("🧹");
  expect(lineOf(m, "🌿 claude-wt/old ")).toContain("no chat");
  expect(lineOf(m, "🌿 issue-12 ")).toContain("🧹"); // closed, a shell is no chat
  expect(lineOf(run(["bun", WT, "list"]), "claude-wt/live ")).not.toContain("🧹");
  expect(run(["bun", WT, "bar"])).not.toContain("claude-wt/live");
  expect(run(["bun", WT, "bar"])).toContain("claude-wt/old");
});

test("by tab: tab › window › pane with its worktree; hidden sessions apart; worktrees with no chat and ☁ chats too", () => {
  const m = map("tab");
  const ls = m.split("\n");
  expect(ls[0]).toBe("▣ tab u · on screen");
  const h = ls.indexOf("🙈 hidden: no tab shows these; Enter shows one in this tab");
  expect(h).toBeGreaterThan(0);
  expect(ls[h + 1]).toMatch(/^ ▣ session v · since \w{3} \d{1,2} \w{3}$/);
  expect(lineOf(m, "pane u:1.1")).toMatch(/win 1 "two" › pane u:1\.1 +🌿 issue-10 +✳ Chat B +⏳ you$/);
  expect(lineOf(m, "pane v:0.0")).toContain("🏠 navigator");
  expect(lineOf(m, "pane u:0.0")).toContain("📁 other folder");
  expect(lineOf(m, "worktrees with no chat")).toBe("🌿 worktrees with no chat: issue-12 🧹, claude-wt/old 🧹");
  expect(lineOf(m, "☁ chats with no pane:")).toContain("bg-chat (issue-11)");
});

test("Ctrl+b W: the pop-up draws in under half a second; ↓ Tab Enter jump to the pane; Esc closes", () => {
  const client = T("list-clients", "-F", "#{client_name}");
  expect(T("display", "-p", "-t", "u", "#{window_index}")).toBe("0");
  const screen = () => O("capture-pane", "-p");
  const until = (ok: (s: string) => boolean, ms = 3000) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) { if (ok(screen())) return performance.now() - t0; Bun.sleepSync(20); }
    return Infinity;
  };

  const t0 = performance.now();
  run(["bun", SCRIPT, "open", client]);
  const ms = (performance.now() - t0) + until((s) => s.includes("Work map ─ by worktree") && s.includes("issue-10"));
  console.log(`pop-up drawn in ${Math.round(ms)} ms`);
  expect(ms).toBeLessThan(500);
  expect(screen()).toContain("✳ Chat B");

  // Tab: by tab, "tab u" selected; ↓↓↓ passes window 0 and Chat A to Chat B
  O("send-keys", "Tab");
  expect(until((s) => s.includes("Work map ─ by tab"))).toBeLessThan(3000);
  for (let i = 0; i < 3; i++) { O("send-keys", "Down"); Bun.sleepSync(100); }
  Bun.sleepSync(200);
  O("send-keys", "Enter");
  expect(until((s) => !s.includes("Work map ─"))).toBeLessThan(3000);
  Bun.sleepSync(200);
  expect(T("display", "-p", "-t", "u", "#{window_index}")).toBe("1");
  expect(T("display", "-p", "-t", "u:1", "#{pane_id}")).toBe(panes.b);

  run(["bun", SCRIPT, "open", client]);
  expect(until((s) => s.includes("Work map ─"))).toBeLessThan(3000);
  O("send-keys", "Escape");
  expect(until((s) => !s.includes("Work map ─"))).toBeLessThan(3000);
  expect(T("display", "-p", "-t", "u", "#{window_index}")).toBe("1");
}, 20000);
