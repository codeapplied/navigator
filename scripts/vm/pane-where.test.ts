import { test, expect, beforeAll, afterAll } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The helper on its own against a throwaway repo and worktree, then the strip drawn by real tmux on
// two private servers, never the job seeker's: "user" holds the panes, "outer" holds the client
// attached to it, so the drawn borders can be read back (#389).
const WHERE = join(import.meta.dir, "pane-where.sh");
const root = realpathSync(mkdtempSync(join(tmpdir(), "t389-")));
const repo = join(root, "repo");
const wt = join(root, "wt-one");
const plain = join(root, "plain#dir");
const evil = join(root, "x $(touch PWNED) ;touch PWNED2");
const tag = `t389-${process.pid}`;
const env: Record<string, string | undefined> = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" };
delete env.TMUX;
// The family chip (#890) reads only these, so the job seeker's own chats and caches never leak in.
for (const k of ["FAMILY_SESSIONS", "ISSUE_WINDOW_STATE", "NAVI_WT_CACHE", "CLAUDE_WAITING_DIR"]) env[k] = join(root, "empty-" + k);
env.FAMILY_COLOURS = join(root, "colours.json");
delete env.TMUX_PANE;

const run = (cmd: string[], cwd = root) => {
  const p = Bun.spawnSync(cmd, { cwd, env, stdout: "pipe", stderr: "pipe" });
  return p.stdout.toString().trim();
};
const git = (cwd: string, ...a: string[]) => run(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...a], cwd);
const where = (dir: string) => run(["bash", WHERE, dir]);
const tmux = (sock: string, ...a: string[]) => run(["tmux", "-L", sock, "-f", "/dev/null", ...a]);
const T = (...a: string[]) => tmux(`${tag}-user`, ...a);
const O = (...a: string[]) => tmux(`${tag}-outer`, ...a);

beforeAll(() => {
  run(["mkdir", "-p", repo, plain, evil]);
  git(repo, "init", "-q", "-b", "main");
  git(repo, "commit", "-q", "--allow-empty", "-m", "start");
  git(repo, "worktree", "add", "-q", "-b", "issue-1-thing", wt);
});
afterAll(() => {
  const sockets = [T("display", "-p", "#{socket_path}"), O("display", "-p", "#{socket_path}")];
  T("kill-server");
  O("kill-server");
  for (const s of sockets) if (s) rmSync(s, { force: true });
  rmSync(root, { recursive: true, force: true });
});

test("main folder: plain words, its name and branch", () => {
  const s = where(repo);
  expect(s).not.toContain("fg=#6cb6ff");
  expect(s).not.toContain("bg=");
  expect(s).toContain("🏠 main folder · repo · main");
  expect(s).not.toContain("unsaved");
});

test("a subfolder of a worktree: plain words, the worktree's name and branch", () => {
  run(["mkdir", "-p", join(wt, "sub")]);
  const s = where(join(wt, "sub"));
  expect(s).not.toContain("fg=#a08850");
  expect(s).toContain("🌿 worktree · wt-one · issue-1-thing");
});

test("a worktree whose branch has its own name shows the name once", () => {
  git(repo, "worktree", "add", "-q", "-b", "wt-two", join(root, "wt-two"));
  const s = where(join(root, "wt-two"));
  expect(s).toContain("🌿 worktree · wt-two#[default]");
});

test("uncommitted changes add ✱ unsaved", () => {
  writeFileSync(join(repo, "new.txt"), "x");
  expect(where(repo)).toContain("· ● unsaved");
  rmSync(join(repo, "new.txt"));
});

test("a detached checkout names its commit", () => {
  git(wt, "checkout", "-q", "--detach");
  expect(where(wt)).toMatch(/wt-one · detached at [0-9a-f]{7}/);
  git(wt, "checkout", "-q", "issue-1-thing");
});

test("outside git: the folder only, a # kept literal for tmux", () => {
  const s = where(plain);
  expect(s).toBe(`📁 ${plain.replace("#", "##")}`);
});

test("a repo's own fsmonitor command never runs", () => {
  git(repo, "config", "core.fsmonitor", `touch ${join(root, "FSMON")}`);
  writeFileSync(join(repo, "new.txt"), "x");
  expect(where(repo)).toContain("● unsaved");
  expect(existsSync(join(root, "FSMON"))).toBe(false);
  git(repo, "config", "--unset", "core.fsmonitor");
  rmSync(join(repo, "new.txt"));
});

test("a # in a repo's folder name stays literal", () => {
  const odd = join(root, "re#po");
  run(["mkdir", "-p", odd]);
  git(odd, "init", "-q", "-b", "main");
  expect(where(odd)).toContain("main folder · re##po ·");
});

test("tmux draws the strip on top of each pane and refreshes it", () => {
  T("new-session", "-d", "-s", "u", "-x", "160", "-y", "30", "-c", repo, "bash --norc");
  T("split-window", "-h", "-c", wt, "bash --norc");
  T("split-window", "-v", "-c", evil, "bash --norc");
  T("set-option", "-g", "status-interval", "1");
  T("set-option", "-g", "pane-border-status", "top");
  T("set-option", "-g", "pane-border-format", `#(bash ${WHERE} #{q:pane_current_path} #{pane_id})`);
  O("new-session", "-d", "-x", "160", "-y", "30", `env -u TMUX tmux -L ${tag}-user attach -t u`);
  Bun.sleepSync(2500);
  let top = O("capture-pane", "-p").split("\n")[0];
  expect(top).toContain("🏠 main folder · repo · main");
  expect(top).toContain("🌿 worktree · wt-one · issue-1-thing");
  expect(top).not.toContain("#[");
  expect(O("capture-pane", "-p")).toContain(`📁 ${evil} ─`);
  expect(existsSync(join(root, "PWNED")) || existsSync(join(root, "PWNED2"))).toBe(false);
  expect(existsSync(join(evil, "PWNED2"))).toBe(false);

  writeFileSync(join(wt, "new.txt"), "x");
  Bun.sleepSync(3500);
  top = O("capture-pane", "-p").split("\n")[0];
  expect(top).toContain("issue-1-thing · ● unsaved");
}, 15000);

test("a pane opened by another gets its family chip, and so does its opener; a bad pane id gets none", () => {
  T("new-session", "-d", "-s", "fam", "-x", "160", "-y", "30", "-c", repo, "bash --norc");
  const first = T("display", "-p", "-t", "fam:", "#{pane_id}");
  const child = T("split-window", "-h", "-P", "-F", "#{pane_id}", "-t", "fam:", "-c", wt, `NAVI_PARENT=${first} bash --norc -c ": issue-window.sh run 7 x; exec bash --norc"`);
  const tenv = { ...env, TMUX: T("display", "-p", "#{socket_path}") + ",0,0" };
  const at = (pane: string, dir: string) => Bun.spawnSync(["bash", WHERE, dir, pane], { env: tenv, stdout: "pipe" }).stdout.toString();
  const s = at(child, wt);
  expect(s).toContain("#[bg=#00507d,fg=#ffffff,bold] ◆ ##7 build #[default] ← #[bg=#0072b2,fg=#ffffff,bold] ◆ main #[default] · 🌿 worktree · wt-one");
  // The opener gets its chip too, chat or not, so the arrow's chip matches one on screen (Q-890-4).
  expect(at(first, repo)).toBe(" #[bg=#0072b2,fg=#ffffff,bold] ◆ main #[default] · 🏠 main folder · repo · main#[default] ");
  expect(at("not-a-pane;touch PWNED3", repo)).not.toContain("◆");
  expect(existsSync(join(root, "PWNED3"))).toBe(false);
});

// A job chat's border names its Job from the pane's @job option, a "#" doubled so tmux shows it as text (#1270 D7).
test("a job chat's pane names its Job, '#' escaped", () => {
  T("new-session", "-d", "-s", "job", "sleep 60");
  const pane = T("list-panes", "-t", "=job", "-F", "#{pane_id}");
  T("set-option", "-p", "-t", pane, "@job", "A#b·Designer");
  const sock = T("display", "-p", "#{socket_path}");
  const p = Bun.spawnSync(["bash", WHERE, plain, pane], { cwd: root, env: { ...env, TMUX: `${sock},0,0` }, stdout: "pipe" });
  expect(p.stdout.toString()).toContain("💼 A##b·Designer ·");
  T("kill-session", "-t", "=job");
});
