import { test, expect, beforeAll, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { barText, claimOf, isRemovable, menuArgs, menuLines, panesIn, parseWorktrees, shownName, size, type Row } from "./worktrees";

// The pure parts first, then the command against throwaway repos, claims, sessions, a stub gh-app
// and real tmux on two private servers, never the job seeker's: "user" holds the panes, "outer"
// holds the client attached to it, so the menu can be read back and pressed (#547).
const SCRIPT = join(import.meta.dir, "worktrees.ts");
const MB = 1024 ** 2;

const row = (o: Partial<Row>): Row => ({
  name: "issue-1", path: "/x/issue-1-a", branch: "issue-1-a", issue: 1, issueState: "open", merged: true,
  unsaved: false, panes: [], claim: null, bytes: 11 * MB, removable: false, ...o,
});

test("worktree list: the main folder and folders already gone left out, a detached one kept", () => {
  const p = [
    "worktree /r\nHEAD aaa\nbranch refs/heads/main",
    "worktree /r/.claude/worktrees/issue-429-x\nHEAD bbb\ndetached",
    "worktree /r/.claude/worktrees/issue-9-gone\nHEAD ccc\nbranch refs/heads/issue-9-gone\nprunable gitdir file points to non-existent location",
    "worktree /home/j/claude-wt/issue-320-fewer\nHEAD ddd\nbranch refs/heads/issue-320-fewer",
  ].join("\n\n") + "\n";
  expect(parseWorktrees(p)).toEqual([
    { path: "/r/.claude/worktrees/issue-429-x", branch: "" },
    { path: "/home/j/claude-wt/issue-320-fewer", branch: "issue-320-fewer" },
  ]);
});

test("names: issue-<n> from the folder, claude-wt/ for ~/claude-wt, the folder when it names no issue", () => {
  expect(shownName("/h/navigator/.claude/worktrees/issue-524-helper-model")).toBe("issue-524");
  expect(shownName("/h/claude-wt/issue-320-fewer-boxes")).toBe("claude-wt/issue-320");
  expect(shownName("/h/claude-wt/scratchpad")).toBe("claude-wt/scratchpad");
  expect(shownName("/h/claude-wt/issue-x")).toBe("claude-wt/issue-x");
});

test("removable: issue closed (or no issue and merged), nothing unsaved, nothing off main", () => {
  expect(isRemovable(row({ issueState: "closed" }))).toBe(true);
  expect(isRemovable(row({ issueState: "open" }))).toBe(false);
  expect(isRemovable(row({ issueState: null }))).toBe(false); // not known yet
  expect(isRemovable(row({ issueState: "closed", unsaved: true }))).toBe(false);
  expect(isRemovable(row({ issueState: "closed", merged: false }))).toBe(false);
  expect(isRemovable(row({ issue: null, issueState: null }))).toBe(true);
  expect(isRemovable(row({ issue: null, issueState: null, merged: false }))).toBe(false);
});

test("panes: inside the worktree counts, issue-52 never matches issue-524", () => {
  const panes = [
    { id: "%1", where: "0:1.0", dir: "/w/issue-524-a" },
    { id: "%2", where: "0:1.1", dir: "/w/issue-52-b/sub" },
    { id: "%3", where: "6:0.0", dir: "/w/issue-52-b" },
  ];
  expect(panesIn("/w/issue-52-b", panes)).toEqual([{ id: "%2", where: "0:1.1" }, { id: "%3", where: "6:0.0" }]);
  expect(panesIn("/w/issue-52", panes)).toEqual([]);
});

test("claims: live while its session runs, gone after, none when unclaimed", () => {
  const claims = { "issue-1-a": { session: "s1" }, "issue-2-b": { session: "s2" } };
  const live = new Set(["s1"]);
  expect(claimOf("issue-1-a", claims, live)).toBe("live");
  expect(claimOf("issue-2-b", claims, live)).toBe("gone");
  expect(claimOf("issue-3-c", claims, live)).toBe(null);
});

test("sizes: MB under a GB, at least 1 MB, … before the first measure", () => {
  expect(size(241.4 * MB)).toBe("241 MB");
  expect(size(1000)).toBe("1 MB");
  expect(size(2.25 * 1024 * MB)).toBe("2.3 GB");
  expect(size(null)).toBe("…");
});

test("bar: hidden when none, two names biggest first, then +n, # kept literal", () => {
  expect(barText([row({})])).toBe("");
  const rm = (name: string, mb: number) => row({ name, bytes: mb * MB, removable: true });
  expect(barText([rm("a", 1), rm("issue-429", 242), rm("b", 5), rm("c", 2)])).toBe("🧹 removable: issue-429 (242 MB), b (5 MB), +2 ");
  expect(barText([rm("x#y", 3)])).toBe("🧹 removable: x##y (3 MB) ");
});

test("menu: columns line up, a pane row jumps there, a row with no pane is dimmed", () => {
  const rows = [
    row({ name: "issue-524", panes: [{ id: "%77", where: "6:0.1" }], claim: "live" }),
    row({ name: "claude-wt/issue-320", issue: 320, issueState: "closed", removable: true, bytes: MB, unsaved: false }),
  ];
  const lines = menuLines(rows);
  expect(lines[0]).toBe("🌿 issue-524            #1 open      pane 6:0.1  🔒 live    11 MB");
  expect(lines[1]).toBe("🌿 claude-wt/issue-320  #320 closed  no pane                1 MB   🧹");
  const a = menuArgs(rows, "/dev/pts/3");
  expect(a.slice(0, 3)).toEqual(["display-menu", "-c", "/dev/pts/3"]);
  const i = a.indexOf(lines[0].replace(/#/g, "##"));
  expect(a[i + 1]).toBe("1");
  expect(a[i + 2]).toBe("switch-client -c /dev/pts/3 -t %77 ; select-window -t %77 ; select-pane -t %77");
  expect(a).toContain(`-${lines[1].replace(/#/g, "##")}`);
  expect(a).toContain("-Enter: go to its pane     Esc: close");
});

// ---- the command, end to end ----

const root = realpathSync(mkdtempSync(join(tmpdir(), "t547-")));
const nav = join(root, "navigator");
const dot = join(root, "dotclaude");
const wtDir = join(nav, ".claude", "worktrees");
const cwt = join(root, "claude-wt");
const cache = join(root, "cache");
const sessions = join(root, "sessions");
const tag = `t547-${process.pid}`;
const env: Record<string, string | undefined> = {
  ...process.env, GIT_CONFIG_GLOBAL: "/dev/null",
  NAVI_WT_REPOS: `${nav}:${dot}`, NAVI_WT_CLAIMS: join(root, "claims.json"), NAVI_WT_SESSIONS: sessions,
  NAVI_WT_CACHE: cache, NAVI_WT_GH: join(root, "gh-app"), NAVI_WT_TMUX_SOCKET: `${tag}-user`,
};
delete env.TMUX;
delete env.TMUX_PANE;

const run = (cmd: string[], cwd = root) => Bun.spawnSync(cmd, { cwd, env, stdout: "pipe", stderr: "pipe" }).stdout.toString().trim();
const git = (cwd: string, ...a: string[]) => run(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...a], cwd);
const wt = (...a: string[]) => run(["bun", SCRIPT, ...a]);
const tmux = (sock: string, ...a: string[]) => run(["tmux", "-L", sock, "-f", "/dev/null", ...a]);
const T = (...a: string[]) => tmux(`${tag}-user`, ...a);
const O = (...a: string[]) => tmux(`${tag}-outer`, ...a);

beforeAll(() => {
  for (const [repo, base] of [[nav, wtDir], [dot, cwt]]) {
    mkdirSync(repo, { recursive: true });
    git(repo, "init", "-q", "-b", "main");
    git(repo, "commit", "-q", "--allow-empty", "-m", "start");
    git(repo, "update-ref", "refs/remotes/origin/main", "main");
    mkdirSync(base, { recursive: true });
  }
  for (const n of ["issue-1-done", "issue-2-unsaved", "issue-3-dead-claim", "issue-4-live-claim"]) git(nav, "worktree", "add", "-q", "-b", n, join(wtDir, n));
  writeFileSync(join(wtDir, "issue-2-unsaved", "draft.txt"), "x");
  git(dot, "worktree", "add", "-q", "-b", "scratchpad", join(cwt, "scratchpad"));
  git(dot, "worktree", "add", "-q", "-b", "feature", join(cwt, "feature"));
  git(join(cwt, "feature"), "commit", "-q", "--allow-empty", "-m", "off main");
  writeFileSync(join(root, "claims.json"), JSON.stringify({
    "issue-3-dead-claim": { session: "dead" }, "issue-4-live-claim": { session: "alive" },
  }));
  mkdirSync(sessions);
  writeFileSync(join(sessions, "1.json"), JSON.stringify({ pid: 2 ** 30, sessionId: "dead" }));
  writeFileSync(join(sessions, "2.json"), JSON.stringify({ pid: process.pid, sessionId: "alive" }));
  writeFileSync(join(root, "gh-app"), `#!/bin/sh\necho '[{"number":1,"state":"CLOSED"},{"number":2,"state":"CLOSED"},{"number":3,"state":"OPEN"},{"number":4,"state":"OPEN"}]'\n`, { mode: 0o755 });
  T("new-session", "-d", "-s", "u", "-x", "200", "-y", "40", "-c", nav, "bash --norc");
  T("new-window", "-d", "-c", join(wtDir, "issue-1-done"), "bash --norc");
});
afterAll(() => {
  const sockets = [T("display", "-p", "#{socket_path}"), O("display", "-p", "#{socket_path}")];
  T("kill-server");
  O("kill-server");
  for (const s of sockets) if (s) rmSync(s, { force: true });
  rmSync(root, { recursive: true, force: true });
});

test("before the first refresh: the bar is empty, rows say ? and …", () => {
  expect(wt("bar")).toBe("");
  expect(wt("list")).toContain("#1 ?");
  Bun.sleepSync(1500); // the bar started a refresh in the background
});

test("after a refresh: removable, unsaved, dead claim, live claim, no pane, issue-less ~/claude-wt", () => {
  wt("refresh");
  const lines = wt("list").split("\n");
  const line = (name: string) => lines.find((l) => l.startsWith(`🌿 ${name} `)) ?? "";
  expect(line("issue-1")).toMatch(/#1 closed\s+pane u:1\.0 .*MB\s+🧹$/);
  expect(line("issue-2")).toContain("● unsaved");
  expect(line("issue-2")).not.toContain("🧹");
  expect(line("issue-3")).toContain("🔓 claim gone");
  expect(line("issue-4")).toContain("🔒 live");
  expect(line("issue-4")).toContain("no pane");
  expect(line("claude-wt/scratchpad")).toMatch(/merged\s+no pane .*🧹$/);
  expect(line("claude-wt/feature")).toContain("not merged");
  expect(line("claude-wt/feature")).not.toContain("🧹");
  expect(wt("bar")).toMatch(/^🧹 removable: (issue-1|claude-wt\/scratchpad) \(\d+ MB\), (issue-1|claude-wt\/scratchpad) \(\d+ MB\)$/);
}, 15000);

test("Ctrl+b W: the menu opens in under half a second, and its key jumps to the pane", () => {
  O("new-session", "-d", "-x", "200", "-y", "40", `env -u TMUX tmux -L ${tag}-user attach -t u`);
  Bun.sleepSync(800);
  const client = T("list-clients", "-F", "#{client_name}");
  expect(T("display", "-p", "#{window_index}")).toBe("0");
  const t0 = performance.now();
  wt("menu", client);
  const ms = performance.now() - t0;
  console.log(`menu opened in ${Math.round(ms)} ms`);
  expect(ms).toBeLessThan(500);
  Bun.sleepSync(500);
  const screen = O("capture-pane", "-p");
  expect(screen).toContain("Worktrees (Ctrl+b W)");
  expect(screen).toContain("issue-1");
  expect(screen).toContain("Enter: go to its pane");
  O("send-keys", "Enter"); // the first row is picked when the menu opens
  Bun.sleepSync(500);
  expect(T("display", "-p", "-t", "u", "#{window_index}")).toBe("1");
  expect(O("capture-pane", "-p")).not.toContain("Worktrees (Ctrl+b W)");

  T("select-window", "-t", "u:0");
  wt("menu", client);
  Bun.sleepSync(500);
  O("send-keys", "1");
  Bun.sleepSync(500);
  expect(T("display", "-p", "-t", "u", "#{window_index}")).toBe("1");
}, 15000);
