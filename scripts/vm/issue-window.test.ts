import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = join(import.meta.dir, "issue-window.sh");
const dir = mkdtempSync(join(tmpdir(), "navigator-issue-window-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const root = join(dir, "repo");
const bin = join(dir, "bin");
const log = join(dir, "calls.log");
const wt = join(root, ".claude/worktrees/issue-7-demo");

// Fake tmux logs each call; list-clients answers from $dir/clients, list-panes from $dir/panes,
// split-window prints the new pane %9. claude-pane-place.sh has its own tests on real tmux.
// Fake claude logs its folder and prompt, and writes $dir/claude-writes into the worktree if present.
const fake = (body: string) => `#!/bin/bash\n${body}\n`;
mkdirSync(bin, { recursive: true });
writeFileSync(join(bin, "tmux"), fake(`echo "tmux $*" >> "${log}"
case "$1" in
  list-clients) cat "${dir}/clients" ;;
  list-panes) cat "${dir}/panes" ;;
  split-window) echo %9 ;;
esac`));
writeFileSync(join(bin, "claude"), fake(`echo "claude cwd=$PWD prompt=$*" >> "${log}"
[ -e "${dir}/claude-writes" ] && cp "${dir}/claude-writes" "$PWD/unsaved.txt"
exit 0`));
chmodSync(join(bin, "tmux"), 0o755);
chmodSync(join(bin, "claude"), 0o755);

const git = (...a: string[]) => Bun.spawnSync(["git", "-C", root, ...a], { stderr: "pipe" });

function run(...args: string[]) {
  const p = Bun.spawnSync(["bash", SCRIPT, ...args], {
    env: { PATH: `${bin}:/usr/bin:/bin`, HOME: dir, ISSUE_WINDOW_ROOT: root,
      GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t",
      GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" },
    stdin: "ignore", stdout: "pipe", stderr: "pipe",
  });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
}
const calls = () => (existsSync(log) ? readFileSync(log, "utf8") : "");

beforeEach(() => {
  rmSync(root, { recursive: true, force: true });
  rmSync(log, { force: true });
  rmSync(join(dir, "claude-writes"), { force: true });
  mkdirSync(root, { recursive: true });
  for (const a of [["init", "-q", "-b", "main"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "start"],
    ["update-ref", "refs/remotes/origin/main", "HEAD"]]) git(...a);
  writeFileSync(join(dir, "clients"), "100 %1\n200 %4\n");
  writeFileSync(join(dir, "panes"), "%4 \n");
});

test("open makes the worktree from origin/main with no upstream, splits the job seeker's pane without moving their cursor", () => {
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  expect(existsSync(wt)).toBe(true);
  expect(git("-C", wt, "rev-parse", "--abbrev-ref", "HEAD").stdout.toString().trim()).toBe("issue-7-demo");
  expect(git("rev-parse", "--abbrev-ref", "issue-7-demo@{upstream}").exitCode).not.toBe(0);
  const c = calls();
  expect(c).toContain(`tmux split-window -d -h -P -F #{pane_id} -t %4 -c ${wt} CLAUDE_PANE=1 bash -lc '${SCRIPT} run 7 demo'`);
  expect(c).not.toContain("new-window");
  expect(c).not.toContain("select-");
  expect(r.out).toContain("issue-7 opened in pane %9, beside pane %4");
});

test("open again reuses the worktree and an open pane, leaving the screen as it is", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "panes"), `%4 \n%9 CLAUDE_PANE=1 bash -lc '${SCRIPT} run 7 demo'\n`);
  rmSync(log);
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  expect(r.out).toContain("reusing it");
  expect(r.out).toContain("already open in pane %9");
  expect(calls()).not.toContain("split-window");
});

test("open refuses a bad number or slug, and no attached client", () => {
  expect(run("open", "x", "demo").code).toBe(2);
  expect(run("open", "7", "Bad Slug").code).toBe(2);
  expect(run("open", "7", "a;rm").code).toBe(2);
  writeFileSync(join(dir, "clients"), "");
  expect(run("open", "7", "demo").err).toContain("no tmux client attached");
});

test("run starts Claude inside the worktree, then removes it when nothing is unsaved; the branch stays", () => {
  run("open", "7", "demo");
  const r = run("run", "7", "demo");
  expect(r.code).toBe(0);
  expect(calls()).toContain(`claude cwd=${wt} prompt=issue 7`);
  expect(existsSync(wt)).toBe(false);
  expect(git("rev-parse", "--verify", "issue-7-demo").exitCode).toBe(0);
});

test("run keeps the worktree and says what is unsaved", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-writes"), "draft\n");
  // 'exec bash -l' would wait for typing; stdin is closed, so it exits at once.
  const r = run("run", "7", "demo");
  expect(existsSync(wt)).toBe(true);
  expect(r.out).toContain("kept, not saved into git yet");
  expect(r.out).toContain("unsaved.txt");
});
