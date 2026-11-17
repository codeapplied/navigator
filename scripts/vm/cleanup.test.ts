import { test, expect, afterAll, beforeEach, describe } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { key, plan, render, rowsOf, runTicked, start, keysOf, type Row } from "./cleanup";
import type { Cleared } from "./clear";

const SCRIPT = join(import.meta.dir, "cleanup.ts");

const row = (name: string, verdict: Row["verdict"], more: Partial<Row> = {}): Row =>
  ({ repo: "/r/navigator", where: "navigator", name, branch: name, worktree: null, verdict, reasons: [`why ${name}`], ignored: [], ...more });
const rows = () => [row("a-safe", "safe"), row("b-look", "needs a look", { worktree: "/r/navigator/.claude/worktrees/b-look", ignored: ["scratch/"] }), row("c-blocked", "blocked")];
const plain = (ls: string[]) => ls.map((l) => l.replace(/\x1b\[[0-9;]*m/g, ""));

describe("the page's keys (#1002, #1000's screen kept by #998 D6)", () => {
  test("rows grouped by verdict, safe first; main is never a row", () => {
    const listed = [
      { repo: "/r/navigator", branch: "main", main: true, worktree: "/r/navigator", ignored: [], verdict: "blocked", reasons: [] },
      { repo: "/r/navigator", branch: "z", main: false, worktree: null, ignored: [], verdict: "blocked", reasons: [] },
      { repo: "/r/.claude", branch: "y", main: false, worktree: null, ignored: [], verdict: "safe", reasons: [] },
      { repo: "/r/navigator", branch: "x", main: false, worktree: null, ignored: [], verdict: "needs a look", reasons: [] },
    ] as never;
    expect(rowsOf(listed).map((r) => `${r.name} ${r.where}`)).toEqual(["y ~/.claude", "x navigator", "z navigator"]);
  });

  test("space ticks, a blocked row can't be ticked and says why", () => {
    const s = start(rows());
    key(s, "space");
    key(s, "down");
    key(s, "space");
    key(s, "down");
    key(s, "space");
    expect([...s.ticked]).toEqual([0, 1]);
    expect(s.note).toBe("can't tick c-blocked: why c-blocked");
    key(s, "up");
    key(s, "space");
    expect([...s.ticked]).toEqual([0]);
  });

  test("Enter shows the dry run only with rows ticked; y runs only from it; Esc goes back, then closes", () => {
    const s = start(rows());
    expect(key(s, "enter")).toBe(null);
    expect(s.note).toBe("tick rows with space first");
    expect(key(s, "y")).toBe(null);
    expect(s.screen).toBe("list");
    key(s, "space");
    key(s, "enter");
    expect(s.screen).toBe("dry");
    expect(key(s, "y")).toBe("run");
    expect(key(s, "esc")).toBe(null);
    expect(s.screen).toBe("list");
    expect(key(s, "esc")).toBe("close");
  });

  test("the dry run says what each row's clear does; a 👀 worktree's git-ignored files are copied aside first", () => {
    const p = plan(rows()[1]);
    expect(p.some((l) => l.startsWith("checks again right before"))).toBe(true);
    expect(p).toContain("copies its git-ignored files aside first: scratch/");
    expect(p.some((l) => l.startsWith("removes the folder"))).toBe(true);
    expect(p.at(-2)).toContain("GitHub's copy, if any, stays");
    expect(plan(rows()[0]).some((l) => l.startsWith("removes the folder"))).toBe(false);
  });

  test("y clears the ticked rows in order and stops at the first one kept; a 👀 row goes with the look-ok", () => {
    const s = start([row("a", "safe"), row("b", "needs a look"), row("c", "safe"), row("d", "safe")]);
    for (const i of [0, 1, 2, 3]) s.ticked.add(i);
    const calls: string[] = [];
    const fake = (_r: string, b: string, o: { lookOk?: boolean } = {}): Cleared => {
      calls.push(`${b}${o.lookOk ? " look-ok" : ""}`);
      return b === "c" ? { ok: false, verdict: "blocked", reasons: ["1 commit(s) only on this VM"], lines: [] } : { ok: true, verdict: "safe", reasons: [], lines: [`cleared ${b}`] };
    };
    const done = runTicked(s, fake as never);
    expect(calls).toEqual(["a", "b look-ok", "c"]);
    expect(done.map((d) => `${d.name} ${d.ok}`)).toEqual(["a true", "b true", "c false", "1 more false"]);
    expect(done[2].lines.at(-1)).toBe("kept (blocked): 1 commit(s) only on this VM");
    expect(s.screen).toBe("run");
    expect(s.ticked.size).toBe(0);
  });

  test("a screen is exactly its height: title and keys fixed, the selected row's reason under the list", () => {
    const many = Array.from({ length: 30 }, (_, i) => row(`b${String(i).padStart(2, "0")}`, "safe"));
    const s = start(many);
    for (let i = 0; i < 20; i++) key(s, "down");
    const f = plain(render(s, 80, 15));
    expect(f.length).toBe(15);
    expect(f[0]).toStartWith("🧹 clean-up · 30 worktrees and branches");
    expect(f.at(-1)).toBe("↑↓ move · space tick · Enter dry run · a ask a chat · u undo list · Esc map");
    expect(f.at(-2)).toBe("✅ b20 (branch, navigator): why b20");
    expect(f.some((l) => l.includes("more above"))).toBe(true);
    expect(f.some((l) => l.includes("b20"))).toBe(true);
  });

  test("keys typed fast are split, arrows kept whole", () => {
    expect(keysOf(" \x1b[Bj\r")).toEqual(["space", "down", "j", "enter"]);
  });
});

// ---- end to end on real git: a bare repo stands in for GitHub (and gh-app's mirror) ----

const dir = mkdtempSync(join(tmpdir(), "navigator-cleanup-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const home = join(dir, "home");
const repo = join(home, "navigator");
const mirrors = join(dir, "mirrors");
const gh = join(mirrors, "navigator.git");
const bundles = join(dir, "bundles");
const prs = join(dir, "prs.json");
const bin = join(dir, "bin");
mkdirSync(bin, { recursive: true });
writeFileSync(join(bin, "gh-app"), "#!/bin/bash\nexit 0\n");
chmodSync(join(bin, "gh-app"), 0o755);
const ENV = {
  PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: home, NAVI_CLEAR_REPOS: repo, NAVI_CLEAR_DIR: bundles,
  NAVI_CLEAR_MIRRORS: mirrors, NAVI_CLEAR_PRS: prs, NAVI_CLEAR_WT: join(home, "claude-wt"), NAVI_WT_SESSIONS: join(home, "sessions"),
  GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t",
};
const sh = (cwd: string, ...a: string[]) => Bun.spawnSync(a, { cwd, env: ENV, stdout: "pipe", stderr: "pipe" });
const g = (cwd: string, ...a: string[]) => sh(cwd, "git", ...a);
const page = (...keys: string[]) => sh(home, "bun", SCRIPT, "print", "--size", "140x30", ...keys).stdout.toString();
const has = (b: string) => g(repo, "rev-parse", "--verify", "-q", `refs/heads/${b}`).exitCode === 0;
const wtOf = (b: string) => join(repo, ".claude/worktrees", b);
const commit = (cwd: string, m: string) => { writeFileSync(join(cwd, m), m); g(cwd, "add", "-A"); g(cwd, "commit", "-q", "-m", m); };

beforeEach(() => {
  for (const p of [home, mirrors, bundles]) rmSync(p, { recursive: true, force: true });
  mkdirSync(repo, { recursive: true });
  mkdirSync(join(home, "sessions"), { recursive: true });
  writeFileSync(prs, "[]");
  g(dir, "init", "-q", "--bare", "-b", "main", gh);
  g(repo, "init", "-q", "-b", "main");
  commit(repo, "start");
  g(repo, "push", "-q", gh, "main");
  g(repo, "fetch", "-q", gh, "+refs/heads/*:refs/remotes/origin/*");
});

test("the page lists each leftover with its verdict; space Enter y clears a safe worktree; the blocked one stays", () => {
  g(repo, "worktree", "add", "-q", "-b", "issue-40-done", wtOf("issue-40-done"), "origin/main");
  commit(wtOf("issue-40-done"), "work");
  g(repo, "push", "-q", gh, "issue-40-done");
  g(repo, "branch", "issue-41-local", "main");
  g(repo, "checkout", "-q", "issue-41-local");
  commit(repo, "only here");
  g(repo, "checkout", "-q", "main");

  const first = page();
  expect(first).toContain("🧹 clean-up · 2 worktrees and branches, both repos · ✅ 1 👀 0 ⛔ 1");
  expect(first).toMatch(/\[ \] ✅ issue-40-done +worktree +navigator/);
  expect(first).toMatch(/\[-\] ⛔ issue-41-local +branch +navigator/);

  const after = page("space", "enter", "y");
  expect(after).toContain("✅ issue-40-done");
  expect(after).toContain("GitHub's copy, if any, stays");
  expect(existsSync(wtOf("issue-40-done"))).toBe(false);
  expect(has("issue-40-done")).toBe(false);
  expect(has("issue-41-local")).toBe(true);
  expect(readFileSync(join(bundles, "clear.log"), "utf8")).toContain("issue-40-done");
});

test("u lists the clears from the log; y restores the selected one from its bundle", () => {
  g(repo, "worktree", "add", "-q", "-b", "issue-42-undo", wtOf("issue-42-undo"), "origin/main");
  commit(wtOf("issue-42-undo"), "work");
  g(repo, "push", "-q", gh, "issue-42-undo");
  const tip = g(repo, "rev-parse", "issue-42-undo").stdout.toString().trim();
  page("space", "enter", "y");
  expect(has("issue-42-undo")).toBe(false);

  const list = page("u");
  expect(list).toContain("Recent clears, newest first");
  expect(list).toMatch(/🧹 \d{4}-\d\d-\d\d \d\d:\d\d +issue-42-undo +worktree +navigator/);
  expect(list).toContain("undo: git -C");

  const back = page("u", "y");
  expect(back).toContain("✅ restore issue-42-undo");
  expect(g(repo, "rev-parse", "issue-42-undo").stdout.toString().trim()).toBe(tip);
  expect(existsSync(wtOf("issue-42-undo"))).toBe(true);
  expect(page("u")).toMatch(/↩ .*issue-42-undo.*restored/);
});

test("ticks are dropped when the rows are read again, so a restore never moves a tick onto another row", () => {
  g(repo, "branch", "issue-43-a", "main");
  g(repo, "branch", "issue-44-b", "main");
  page("space", "enter", "y"); // clears issue-43-a
  // tick issue-44-b, then restore issue-43-a from the undo list: the rows shift, the tick must not
  const after = page("space", "u", "y", "esc");
  expect(has("issue-43-a")).toBe(true);
  expect(after).toContain("· 0 ticked");
  expect(after).not.toContain("[x]");
});

test("nothing left over: the page says so, and u still opens the log", () => {
  expect(page()).toContain("nothing left over");
  expect(page("u")).toContain("nothing cleared yet");
});
