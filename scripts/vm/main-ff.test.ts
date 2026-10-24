import { test, expect, afterAll, beforeEach } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// main-ff.sh (#480): the main folder's main catches up with origin/main, or says plainly why it didn't.

const SCRIPT = join(import.meta.dir, "main-ff.sh");
const dir = mkdtempSync(join(tmpdir(), "navigator-main-ff-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const root = join(dir, "navigator");

const env = { PATH: "/usr/bin:/bin", HOME: dir, MAIN_FF_ROOT: root, GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
const git = (...a: string[]) => {
  const p = Bun.spawnSync(["git", "-C", root, ...a], { env, stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`git ${a.join(" ")}: ${p.stderr}`);
  return p.stdout.toString().trim();
};
function run() {
  const p = Bun.spawnSync(["bash", SCRIPT], { env, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString().trim() };
}
// A commit on GitHub's main: made on a side branch and pointed to by origin/main, the main folder's main left behind.
function upstream(file: string, text: string) {
  git("checkout", "-q", "-b", "tmp", "origin/main");
  writeFileSync(join(root, file), text);
  git("add", file);
  git("commit", "-qm", `change ${file}`);
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  git("checkout", "-q", "main");
  git("branch", "-qD", "tmp");
}

beforeEach(() => {
  rmSync(root, { recursive: true, force: true });
  Bun.spawnSync(["mkdir", "-p", root]);
  git("init", "-q", "-b", "main");
  writeFileSync(join(root, "a.txt"), "one");
  git("add", "a.txt");
  git("commit", "-qm", "start");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
});

test("fast-forwards a main folder that is behind, and says how far", () => {
  upstream("b.txt", "two");
  upstream("c.txt", "three");
  const r = run();
  expect(r.code).toBe(0);
  expect(r.out).toMatch(/^main-ff: main folder fast-forwarded 2 commits to [0-9a-f]+$/);
  expect(git("rev-parse", "HEAD")).toBe(git("rev-parse", "origin/main"));
});

test("a current main folder is left alone and says so", () => {
  const r = run();
  expect(r.code).toBe(0);
  expect(r.out).toBe("main-ff: the main folder is current");
});

test("another branch is left as it is, naming the branch", () => {
  git("checkout", "-q", "-b", "other");
  upstream("b.txt", "two");
  const before = git("rev-parse", "HEAD");
  git("checkout", "-q", "other");
  const r = run();
  expect(r.code).toBe(0);
  expect(r.out).toContain("on 'other', not main: left as it is");
  expect(git("rev-parse", "HEAD")).toBe(before);
});

test("unsaved changes to a tracked file stop it; an untracked file does not", () => {
  upstream("b.txt", "two");
  writeFileSync(join(root, "a.txt"), "edited");
  expect(run().out).toContain("unsaved changes: left as it is");
  expect(git("rev-parse", "HEAD")).not.toBe(git("rev-parse", "origin/main"));
  git("checkout", "--", "a.txt");
  writeFileSync(join(root, "notes.txt"), "mine");
  expect(run().out).toContain("fast-forwarded 1 commits");
});

test("an untracked file in the way, and a diverged main, are said plainly and change nothing", () => {
  upstream("b.txt", "two");
  writeFileSync(join(root, "b.txt"), "in the way");
  const behind = git("rev-parse", "HEAD");
  expect(run().out).toContain("can't fast-forward");
  expect(git("rev-parse", "HEAD")).toBe(behind);
  rmSync(join(root, "b.txt"));
  writeFileSync(join(root, "d.txt"), "local");
  git("add", "d.txt");
  git("commit", "-qm", "local only");
  expect(run().out).toContain("can't fast-forward");
});

test("a main folder ahead of origin/main is left as it is", () => {
  writeFileSync(join(root, "d.txt"), "local");
  git("add", "d.txt");
  git("commit", "-qm", "local only");
  expect(run().out).toContain("ahead of origin/main: left as it is");
});

test("a folder that is not a git folder never fails the caller", () => {
  const p = Bun.spawnSync(["bash", SCRIPT], { env: { ...env, MAIN_FF_ROOT: join(dir, "nowhere") }, stdout: "pipe" });
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString()).toContain("not a git folder");
});
