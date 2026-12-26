import { test, expect, beforeAll, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ago, fit, frame, lines, looseBranches, rowOf, waitingSince } from "./workmap";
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
  const f = frame(ls, 1, 40, 8);
  expect(f[0]).toMatch(/^Work map ─ by VS Code tab +\d\d:\d\d$/);
  expect(f[2]).toBe(fit("a".repeat(50), 40));
  expect(f[2].endsWith("…")).toBe(true);
  expect(f[3].startsWith("\x1b[7mb")).toBe(true);
  expect(f.at(-1)).toBe("↑↓ move   Enter open (t this VS Code tab · n new · h beside · s swap)   c clean up   Esc close");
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
  // the clean-up page (c) reads through clear.ts: the same throwaway repos, a stub gh-app first on PATH, no GitHub
  NAVI_CLEAR_REPOS: `${nav}:${dot}`, NAVI_CLEAR_DIR: join(root, "bundles"), NAVI_CLEAR_MIRRORS: join(root, "mirrors"),
  NAVI_CLEAR_PRS: join(root, "prs.json"), NAVI_CLEAR_WT: cwt, PATH: `${root}:${process.env.PATH}`,
};
delete env.TMUX;
delete env.TMUX_PANE;

const run = (cmd: string[], cwd = root) => Bun.spawnSync(cmd, { cwd, env, stdout: "pipe", stderr: "pipe" }).stdout.toString().trim();
const git = (cwd: string, ...a: string[]) => run(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...a], cwd);
const tmux = (sock: string, ...a: string[]) => run(["tmux", "-L", sock, "-f", "/dev/null", ...a]);
const T = (...a: string[]) => tmux(`${tag}-user`, ...a);
const O = (...a: string[]) => tmux(`${tag}-outer`, ...a);
const map = () => run(["bun", SCRIPT, "print"]);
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
  writeFileSync(join(root, "prs.json"), "[]");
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

test("tabs: the tab on screen, then hidden sessions with their start day; each pane with its worktree and chat", () => {
  const m = map();
  const ls = m.split("\n");
  expect(ls[0]).toBe("▣ VS Code tab u · on screen");
  // window 0 in a folder outside every repo, a plain shell
  expect(ls[1]).toMatch(/^   ├ pane u:0\.0 %\d+ +📁 other folder +shell$/);
  // two chats in one worktree, one waiting on you, one working
  expect(ls[2]).toMatch(/^   ├ pane u:1\.0 %\d+ +🌿 issue-10 +✳ Chat A +✏️ working$/);
  expect(ls[3]).toMatch(/^   ├ pane u:1\.1 %\d+ +🌿 issue-10 +✳ Chat B +⏳ you$/);
  // each pane by both tmux names, its address then its pane ID (#563)
  expect(ls[2]).toContain(`pane u:1.0 ${panes.a} `);
  expect(ls[4]).toMatch(/^   └ pane u:2\.0 %\d+ +🌿 issue-12 +shell$/);
  expect(ls[5]).toBe("🙈 hidden: in no VS Code tab; Enter: where to open one");
  expect(ls[6]).toMatch(/^ ▣ tmux session v · since \w{3} \d{1,2} \w{3}$/);
  expect(ls[7]).toMatch(/^   └ pane v:0\.0 %\d+ +🏠 navigator +✳ Main chat +✏️ working$/);
  // a plain shell is no chat; a background chat and one whose pane closed are ☁, with their worktree
  expect(ls[8]).toBe("🌿 worktrees with no chat: issue-12 🧹, claude-wt/old 🧹");
  expect(ls[9]).toBe("🌱 branches with no worktree: none · c clean up");
  expect(ls[10]).toBe("☁ chats with no pane: bg-chat (issue-11), dot-chat (claude-wt/live)");
  expect(ls.length).toBe(11);
});

test("🧹: a worktree with a live chat never, in the map, the list and the bar; one whose chat ended, yes", () => {
  expect(lineOf(map(), "worktrees with no chat")).not.toContain("claude-wt/live"); // merged, no issue, no claim: only the chat keeps it
  expect(lineOf(run(["bun", WT, "list"]), "claude-wt/live ")).not.toContain("🧹");
  expect(lineOf(run(["bun", WT, "list"]), "claude-wt/old ")).toContain("🧹");
  expect(run(["bun", WT, "bar"])).not.toContain("claude-wt/live");
  expect(run(["bun", WT, "bar"])).toContain("claude-wt/old");
});

test("Ctrl+b W: the pop-up draws in under half a second; ↓ Enter opens the open menu, t jumps to the pane; Esc closes", () => {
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
  const ms = (performance.now() - t0) + until((s) => s.includes("Work map ─ by VS Code tab") && s.includes("issue-10"));
  console.log(`pop-up drawn in ${Math.round(ms)} ms`);
  expect(ms).toBeLessThan(500);
  expect(screen()).toContain("✳ Chat B");

  expect(screen()).not.toContain("Tab"); // one view, no Tab key
  // "tab u" selected; ↓↓↓ passes window 0 and Chat A to Chat B
  for (let i = 0; i < 3; i++) { O("send-keys", "Down"); Bun.sleepSync(100); }
  Bun.sleepSync(200);
  O("send-keys", "Enter");
  expect(until((s) => !s.includes("Work map ─"))).toBeLessThan(3000);
  // the open menu (open-menu.sh, PR #1308) draws once the pop-up has closed; t shows the pick in this tab
  expect(until((s) => s.includes("This VS Code tab") && s.includes("Swap places"))).toBeLessThan(3000);
  O("send-keys", "t");
  Bun.sleepSync(400);
  expect(T("display", "-p", "-t", "u", "#{window_index}")).toBe("1");
  expect(T("display", "-p", "-t", "u:1", "#{pane_id}")).toBe(panes.b);

  run(["bun", SCRIPT, "open", client]);
  expect(until((s) => s.includes("Work map ─"))).toBeLessThan(3000);
  O("send-keys", "Escape");
  expect(until((s) => !s.includes("Work map ─"))).toBeLessThan(3000);
  expect(T("display", "-p", "-t", "u", "#{window_index}")).toBe("1");
}, 20000);

test("💤 a hidden session with no Claude in it is listed, never closed; one on screen or with a chat is not (#519)", () => {
  const pane = (id: string, session: string, shown: boolean) => ({ pane: { id, where: `${session}:0.0`, session, shown, created: 1, dir: "/x", title: "" }, row: null, chat: null, status: "shell" });
  const chat = { id: "c", name: "", cwd: "/x", pane: "%3" };
  const ls = lines({ panes: [pane("%1", "a", true), pane("%2", "b", false), { ...pane("%3", "c", false), chat }], noPane: [], rows: [], ready: [] }).map((l) => l.text);
  expect(ls).toContain("💤 sessions nobody sees, no Claude running: b");
  expect(lines({ panes: [pane("%1", "a", true)], noPane: [], rows: [], ready: [] }).some((l) => l.text.startsWith("💤"))).toBe(false);
});

test("🆕 a notice shows under its tab in the Work map, in its own words; no crowd note (#520, PR #1308)", () => {
  const pane = (id: string, session: string, shown: boolean) => ({ pane: { id, where: `${session}:0.0`, session, shown, created: 1, dir: "/x", title: "" }, row: null, chat: null, status: "shell" });
  const ls = lines({
    panes: [pane("%1", "0", true), pane("%2", "line-514", false)], noPane: [], rows: [],
    ready: [{ session: "line-514", label: "#514 ready: Ctrl+b w", since: 1 }],
  }).map((l) => l.text);
  expect(ls).toContain("   🆕 #514 ready: Ctrl+b w");
  expect(ls.some((l) => l.includes("✂"))).toBe(false);
});

test("⏳ a hidden session whose every Claude waits on you is listed with its worktree and wait; one with a Claude working, a shell only, or on screen is not (#586)", () => {
  const home = { path: "/n", name: "navigator", main: true } as Row;
  const wt = { path: "/n/w", name: "issue-9", main: false } as Row;
  const pane = (id: string, session: string, shown: boolean, chat: boolean, status: string, row: Row | null, waitSince?: number) =>
    ({ pane: { id, where: `${session}:0.0`, session, shown, created: 1, dir: "/x", title: "" }, row, chat: chat ? { id, name: "", cwd: "/x", pane: id } : null, status, waitSince });
  const now = 1_000_000;
  const ls = lines({
    panes: [
      pane("%1", "on", true, true, "⏳ you", home, now - 60),
      pane("%2", "idle", false, true, "⏳ you", home, now - 7200),
      pane("%3", "two", false, true, "⏳ you", home, now - 9000),
      pane("%4", "two", false, true, "⏳ you", wt, now - 600),
      pane("%5", "busy", false, true, "⏳ you", home, now - 7200),
      pane("%6", "busy", false, true, "✏️ working", home),
      pane("%7", "sh", false, false, "shell", home),
    ], noPane: [], rows: [], ready: [],
  }, now).map((l) => l.text);
  expect(ls).toContain("⏳ sessions nobody sees, Claude idle: idle (🏠 navigator, 2 h), two (🏠 navigator, 🌿 issue-9, 10 min)");
});

test("⏳ no hidden session with an idle Claude: no line", () => {
  expect(lines({ panes: [], noPane: [], rows: [], ready: [] }).some((l) => l.text.startsWith("⏳"))).toBe(false);
});

test("how long: minutes under an hour, hours under two days, then days", () => {
  expect([30, 600, 7200, 200000].map((s) => ago(s))).toEqual(["<1 min", "10 min", "2 h", "2 d"]);
});

test("the waiting marker holds the epoch second the wait started", () => {
  const d = mkdtempSync(join(tmpdir(), "t586-"));
  writeFileSync(join(d, "12"), "1792600000\n");
  writeFileSync(join(d, "x"), "ignored");
  expect(waitingSince(d)).toEqual(new Map([["%12", 1792600000]]));
  rmSync(d, { recursive: true });
});

// ---- the clean-up page's way in (#1002) ----

test("🌱 lists local branches no worktree holds, both repos, main left out", () => {
  git(nav, "branch", "issue-13-loose", "main");
  git(dot, "branch", "issue-14-loose", "main");
  try {
    expect(lineOf(map(), "🌱")).toBe("🌱 branches with no worktree: issue-13-loose, issue-14-loose · c clean up");
    expect(looseBranches([nav, join(root, "no-such-repo")])).toEqual(["issue-13-loose"]);
  } finally {
    git(nav, "branch", "-D", "issue-13-loose");
    git(dot, "branch", "-D", "issue-14-loose");
  }
});

test("c in the pop-up opens the clean-up page over the map; Esc brings the map back, still live", () => {
  const client = T("list-clients", "-F", "#{client_name}");
  const screen = () => O("capture-pane", "-p");
  const until = (ok: (s: string) => boolean, ms = 8000) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) { if (ok(screen())) return performance.now() - t0; Bun.sleepSync(50); }
    return Infinity;
  };
  run(["bun", SCRIPT, "open", client]);
  expect(until((s) => s.includes("Work map ─"))).toBeLessThan(3000);
  O("send-keys", "c");
  expect(until((s) => s.includes("🧹 clean-up ·") && s.includes("Esc map"))).toBeLessThan(8000);
  // the map's 2 s redraw stays off while the page is up
  Bun.sleepSync(2500);
  expect(screen()).not.toContain("Work map ─");
  expect(screen()).toContain("issue-12-shell"); // a worktree with no chat, listed with its verdict
  O("send-keys", "Escape");
  expect(until((s) => s.includes("Work map ─") && s.includes("🌱 branches with no worktree"))).toBeLessThan(3000);
  O("send-keys", "Escape");
  expect(until((s) => !s.includes("Work map ─"))).toBeLessThan(3000);
}, 30000);
