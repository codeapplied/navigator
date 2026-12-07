import { test, expect, afterAll, beforeEach, describe } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const SCRIPT = join(import.meta.dir, "issue-window.sh");
const dir = mkdtempSync(join(tmpdir(), "navigator-issue-window-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const root = join(dir, "repo");
const bin = join(dir, "bin");
const log = join(dir, "calls.log");
const wt = join(root, ".claude/worktrees/issue-7-demo");
// A bare repo stands in for GitHub and gh-app's mirror: the fake push really pushes there, so the delete core
// (clear.ts, #1001) reads what GitHub holds after its fetch.
const mirrors = join(dir, "mirrors");
const ghRepo = join(mirrors, "navigator.git");

// Fake tmux logs each call; list-clients answers from $dir/clients, list-panes from $dir/panes,
// pane %77 is gone, any other pane answers its own id; split-window and new-session print the new pane %9, has-session says yes when $dir/tab-exists is there, display-message gives pane %N the address u:0.N.
// claude-pane-place.sh has its own tests on real tmux.
// Fake claude logs its folder and prompt, and writes $dir/claude-writes into the worktree if present.
// It exits with the first line of $dir/claude-codes (each call takes one line), else 0.
const fake = (body: string) => `#!/bin/bash\n${body}\n`;
mkdirSync(bin, { recursive: true });
writeFileSync(join(bin, "tmux"), fake(`echo "tmux $*" >> "${log}"
case "$1" in
  list-clients) cat "${dir}/clients" ;;
  list-panes) cat "${dir}/panes" ;;
  split-window|new-session) echo %9 ;;
  has-session) [ -e "${dir}/tab-exists" ] ;;
  list-sessions) [ -e "${dir}/tab-exists" ] && printf '$3\\t514\\t514-work-tabs\\n' ;;
  display-message) case "$*" in *@line*) cat "${dir}/opener" ;; *'#{pane_id}'*) [ "$4" = %77 ] || echo "$4" ;; *'#{session_name}') echo "opener-tab" ;; *) echo "u:0.\${4#%}" ;; esac ;;
esac`));
writeFileSync(join(bin, "claude"), fake(`echo "claude cwd=$PWD prompt=$*" >> "${log}"
[ -e "${dir}/claude-writes" ] && cp "${dir}/claude-writes" "$PWD/unsaved.txt"
[ -s "${dir}/rewrite-target" ] && printf 'echo REWRITTEN; exit 9\\n' > "$(cat "${dir}/rewrite-target")"
c=0
if [ -s "${dir}/claude-codes" ]; then c=$(head -1 "${dir}/claude-codes"); sed -i 1d "${dir}/claude-codes"; fi
exit "$c"`));
// Fake gh-app answers the PR lookup with the first line of $dir/pr (each call takes one line, the
// last one stays), or fails when there is none; the change map lookup answers the count in $dir/map, else 0.
writeFileSync(join(bin, "gh-app"), fake(`echo "gh-app $*" >> "${log}"
if [ "$1 $2" = "git push" ]; then c=$(cat "${dir}/push-code" 2>/dev/null || echo 0); [ "$c" = 0 ] && git -C "${root}" push -q "${ghRepo}" "$5"; exit "$c"; fi
if [ "$1" = git ]; then exit 0; fi
if [ "$2 $3" = "pr create" ]; then exit 0; fi
if [ "$2 $3" = "issue comment" ]; then exit 0; fi
if [ "$2 $3" = "issue view" ] && [ "$6" = title ]; then cat "${dir}/title" 2>/dev/null; exit 0; fi
if [ "$2 $3" = "issue view" ]; then cat "${dir}/map" 2>/dev/null || echo 0; exit 0; fi
[ -s "${dir}/pr" ] || exit 1
head -1 "${dir}/pr"
[ "$(wc -l < "${dir}/pr")" -gt 1 ] && sed -i 1d "${dir}/pr"
exit 0`));
chmodSync(join(bin, "tmux"), 0o755);
chmodSync(join(bin, "claude"), 0o755);
chmodSync(join(bin, "gh-app"), 0o755);
// Fake relay/wait.ts --once: each call prints the next line of $dir/answered (the last one stays), else nothing.
writeFileSync(join(bin, "answers"), fake(`echo "answers $*" >> "${log}"
[ -s "${dir}/answered" ] || exit 0
head -1 "${dir}/answered"
[ "$(wc -l < "${dir}/answered")" -gt 1 ] && sed -i 1d "${dir}/answered"
exit 0`));
chmodSync(join(bin, "answers"), 0o755);
// Fake ship (#938): logs the claim and answers a PR number, or fails as $dir/ship-fail says.
writeFileSync(join(bin, "ship"), fake(`echo "ship cwd=$PWD $*" >> "${log}"
if [ -s "${dir}/ship-fail" ]; then cat "${dir}/ship-fail"; exit 1; fi
echo "ship: #$2 claimed by draft PR #943"; echo 943`));
chmodSync(join(bin, "ship"), 0o755);
const waitingDir = join(dir, "waiting");

let extraEnv: Record<string, string> = {};
const git = (...a: string[]) => Bun.spawnSync(["git", "-C", root, ...a], { stderr: "pipe" });

function run(...args: string[]) { return runWith(undefined, ...args); }
// keys: what the job seeker types into the pane; none closes stdin, so a read or a shell ends at once.
function runWith(keys: string | undefined, ...args: string[]) {
  const p = Bun.spawnSync(["bash", SCRIPT, ...args], {
    env: { PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: dir, ISSUE_WINDOW_ROOT: root,
      FAMILY_PROC: join(dir, "no-proc"), ISSUE_WATCH_EVERY: "0", ISSUE_WINDOW_LINE: "514", ISSUE_WATCH_ANSWERS: join(bin, "answers"), ISSUE_WINDOW_SHIP: join(bin, "ship"),
      NAVI_CLEAR_REPOS: root, NAVI_CLEAR_MIRRORS: mirrors, NAVI_CLEAR_PRS: join(dir, "open-prs.json"), NAVI_CLEAR_DIR: join(dir, "bundles"), ...extraEnv, NAVI_TABS_DIR: join(dir, "tabs"), CLAUDE_WAITING_DIR: waitingDir,
      GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t",
      GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" },
    stdin: keys === undefined ? "ignore" : Buffer.from(keys), stdout: "pipe", stderr: "pipe",
  });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
}
// Claude keeps a folder's chats under ~/.claude/projects/<the path, every other character a "-">.
const chats = join(dir, ".claude/projects", wt.replace(/[^A-Za-z0-9]/g, "-"));
const calls = () => (existsSync(log) ? readFileSync(log, "utf8") : "");

beforeEach(() => {
  rmSync(root, { recursive: true, force: true });
  rmSync(log, { force: true });
  rmSync(join(dir, "claude-writes"), { force: true });
  rmSync(join(dir, "claude-codes"), { force: true });
  rmSync(join(dir, ".claude"), { recursive: true, force: true });
  rmSync(join(dir, ".cache"), { recursive: true, force: true });
  rmSync(join(dir, "pr"), { force: true });
  rmSync(join(dir, "rewrite-target"), { force: true });
  rmSync(join(dir, "map"), { force: true });
  rmSync(join(dir, "push-code"), { force: true });
  rmSync(join(dir, "tab-exists"), { force: true });
  rmSync(join(dir, "opener"), { force: true });
  rmSync(join(dir, "ship-fail"), { force: true });
  extraEnv = {};
  rmSync(waitingDir, { recursive: true, force: true });
  mkdirSync(root, { recursive: true });
  for (const a of [["init", "-q", "-b", "main"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "start"],
    ["update-ref", "refs/remotes/origin/main", "HEAD"]]) git(...a);
  rmSync(mirrors, { recursive: true, force: true });
  rmSync(join(dir, "bundles"), { recursive: true, force: true });
  Bun.spawnSync(["git", "init", "-q", "--bare", "-b", "main", ghRepo]);
  git("push", "-q", ghRepo, "main");
  writeFileSync(join(dir, "open-prs.json"), "[]");
  writeFileSync(join(dir, "clients"), "100 %1\n200 %4\n");
  writeFileSync(join(dir, "panes"), "%4 \n");
});

test("open makes the worktree from origin/main with no upstream and a background tab for a new line of work (#520)", () => {
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  expect(existsSync(wt)).toBe(true);
  expect(git("-C", wt, "rev-parse", "--abbrev-ref", "HEAD").stdout.toString().trim()).toBe("issue-7-demo");
  expect(git("rev-parse", "--abbrev-ref", "issue-7-demo@{upstream}").exitCode).not.toBe(0);
  const c = calls();
  expect(c).toContain(`tmux new-session -d -P -F #{pane_id} -s line-514 -n chat -c ${wt} CLAUDE_PANE=1 NAVI_PARENT=none bash -lc '${SCRIPT} run 7 demo sonnet'`);
  expect(c).not.toContain("split-window");
  expect(c).not.toContain("select-");
  expect(r.out).toContain("issue-7 opened in pane %9 (u:0.9), in tab line-514 (line of work #514), on Sonnet");
});

test("open claims the issue first, from the main folder: ship open with the slug (#938)", () => {
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  expect(r.out).toContain("claim: draft PR #943");
  const c = calls();
  const ship = c.indexOf(`ship cwd=${root} open 7 --slug demo\n`);
  expect(ship).toBeGreaterThan(-1);
  expect(ship).toBeLessThan(c.indexOf("tmux new-session"));
});

test("open refuses, making no worktree, when another branch holds the claim (#938, #213)", () => {
  writeFileSync(join(dir, "ship-fail"), "ship: check the claims\nship: FAILED at claim: #7 is claimed by PR #60 on issue-7-other\n");
  const r = run("open", "7", "demo");
  expect(r.code).toBe(2);
  expect(r.err).toContain("no claim on #7: ship: FAILED at claim: #7 is claimed by PR #60 on issue-7-other");
  expect(existsSync(wt)).toBe(false);
  expect(calls()).not.toMatch(/tmux (new-session|split-window)/);
});

test("open adds a build of a line already in its tab as a pane there, not beside the job seeker's pane (#520)", () => {
  writeFileSync(join(dir, "tab-exists"), "");
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  const c = calls();
  expect(c).toContain(`tmux split-window -d -h -P -F #{pane_id} -t $3: -c ${wt} CLAUDE_PANE=1 NAVI_PARENT=none bash -lc`);
  expect(c).not.toContain("-t %4");
  expect(c).not.toContain("new-session");
});

test("open starts from a pushed branch of the issue, whatever its slug (#579)", () => {
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "earlier chat");
  git("update-ref", "refs/remotes/origin/issue-7-earlier", "HEAD");
  const r = run("open", "7", "demo");
  const earlier = join(root, ".claude/worktrees/issue-7-earlier");
  expect(r.code).toBe(0);
  expect(r.out).toContain("made from its branch, on GitHub as origin/issue-7-earlier");
  expect(existsSync(earlier)).toBe(true);
  expect(existsSync(wt)).toBe(false);
  expect(git("-C", earlier, "log", "-1", "--format=%s").stdout.toString().trim()).toBe("earlier chat");
  expect(calls()).toContain("run 7 earlier sonnet'");
  expect(r.out).toContain("slug: earlier");
});

test("open refuses to pick between several pushed branches, and a slug that is not words (#579)", () => {
  git("update-ref", "refs/remotes/origin/issue-7-one", "HEAD");
  git("update-ref", "refs/remotes/origin/issue-7-two", "HEAD");
  const r = run("open", "7", "demo");
  expect(r.code).toBe(2);
  expect(r.err).toContain("several pushed branches");
  expect(run("open", "7", "two").code).toBe(0);
  git("update-ref", "-d", "refs/remotes/origin/issue-7-one");
  git("update-ref", "-d", "refs/remotes/origin/issue-7-two");
  git("update-ref", "refs/remotes/origin/issue-8-a$(x)", "HEAD");
  expect(run("open", "8", "demo").code).toBe(2);
});

test("open with opus starts the build chat on Opus and says so (#551)", () => {
  const r = run("open", "7", "demo", "opus");
  expect(r.code).toBe(0);
  expect(calls()).toContain(`bash -lc '${SCRIPT} run 7 demo opus'`);
  expect(r.out).toContain("in tab line-514 (line of work #514), on Opus");
});

test("open finds an open pane by its exact slug, with or without a model, not a longer slug", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "panes"), `%4 \n%8 CLAUDE_PANE=1 bash -lc '${SCRIPT} run 7 demo-two sonnet'\n`);
  rmSync(log);
  expect(run("open", "7", "demo").out).toContain("opened in pane %9");
  writeFileSync(join(dir, "panes"), `%4 \n%8 CLAUDE_PANE=1 bash -lc '${SCRIPT} run 7 demo'\n`);
  expect(run("open", "7", "demo").out).toContain("already open in pane %8");
});

test("open again reuses the worktree and an open pane, leaving the screen as it is", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "panes"), `%4 \n%9 CLAUDE_PANE=1 bash -lc '${SCRIPT} run 7 demo'\n`);
  rmSync(log);
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  expect(r.out).toContain("reusing it");
  expect(r.out).toContain("already open in pane %9 (u:0.9)");
  expect(calls()).not.toContain("split-window");
  expect(calls()).not.toContain("new-session");
});

test("open refuses a bad number or slug", () => {
  expect(run("open", "x", "demo").code).toBe(2);
  expect(run("open", "7", "Bad Slug").code).toBe(2);
  expect(run("open", "7", "a;rm").code).toBe(2);
  expect(run("open", "7", "demo", "haiku").err).toContain("model is opus or sonnet");
});

test("run starts Claude inside the worktree, then removes it and its merged branch (#519)", () => {
  run("open", "7", "demo");
  const r = run("run", "7", "demo");
  expect(r.code).toBe(0);
  expect(calls()).toContain(`claude cwd=${wt} prompt=--settings {"remoteControlAtStartup":false} --name 7-demo --model sonnet issue 7`);
  expect(existsSync(wt)).toBe(false);
  expect(git("rev-parse", "--verify", "issue-7-demo").exitCode).not.toBe(0);
  expect(calls()).not.toContain("pr create");
});

test("run with opus starts and resumes the chat on Opus", () => {
  run("open", "7", "demo", "opus");
  mkdirSync(chats, { recursive: true });
  writeFileSync(join(chats, "abc.jsonl"), "{}\n");
  writeFileSync(join(dir, "claude-codes"), "1\n0\n");
  runWith("r", "run", "7", "demo", "opus");
  expect(calls()).toContain(`claude cwd=${wt} prompt=--settings {"remoteControlAtStartup":false} --name 7-demo --model opus issue 7`);
  expect(calls()).toContain(`prompt=--settings {"remoteControlAtStartup":false} --model opus -c`);
});

test("run saves leftovers as a work-in-progress commit, pushes, opens a draft PR, then clears worktree and branch", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-writes"), "draft\n");
  const r = run("run", "7", "demo");
  expect(r.code).toBe(0);
  expect(existsSync(wt)).toBe(false);
  expect(git("rev-parse", "--verify", "issue-7-demo").exitCode).not.toBe(0);
  expect(r.out).toContain("saved as a work-in-progress commit");
  expect(calls()).toContain("gh-app git push navigator origin issue-7-demo");
  expect(calls()).toContain("pr create --repo codeapplied/navigator --draft --head issue-7-demo --base main");
  expect(calls()).toContain("Stopped at: WIP: chat ended with unsaved work (#7)");
});

test("run clears the branch the worktree holds when it was renamed after the worktree was made (#1126)", () => {
  run("open", "7", "demo");
  git("-C", wt, "branch", "-m", "issue-7-renamed");
  const r = run("run", "7", "demo");
  expect(r.code).toBe(0);
  expect(r.out).toContain("worktree holds branch issue-7-renamed, not issue-7-demo");
  expect(existsSync(wt)).toBe(false);
  expect(git("rev-parse", "--verify", "issue-7-renamed").exitCode).not.toBe(0);
});

test("run posts a Stopped at comment on the issue when the chat left none (#579)", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-writes"), "draft\n");
  run("run", "7", "demo");
  expect(calls()).toContain("gh-app gh issue comment 7 --repo codeapplied/navigator --body **Stopped at** (the chat ended without a note). Last commit: WIP: chat ended with unsaved work (#7). Branch: `issue-7-demo`");
});

test("run opens no second draft PR when one is open already", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-writes"), "draft\n");
  writeFileSync(join(dir, "pr"), "12\n");
  run("run", "7", "demo");
  expect(calls()).not.toContain("pr create");
});

test("run keeps the folder and says why when the push fails; nothing is lost", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-writes"), "draft\n");
  writeFileSync(join(dir, "push-code"), "1\n");
  const r = run("run", "7", "demo");
  expect(existsSync(wt)).toBe(true);
  expect(r.out).toContain("push failed");
  expect(git("rev-parse", "--verify", "issue-7-demo").exitCode).toBe(0);
});

test("run skips a file with a key or password shape: nothing committed, folder kept, file named", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-writes"), "password=hunter2hunter2\n");
  const r = run("run", "7", "demo");
  expect(existsSync(wt)).toBe(true);
  expect(r.out).toContain("possible keys or passwords in: unsaved.txt");
  expect(calls()).not.toContain("push");
  expect(git("-C", wt, "status", "--porcelain").stdout.toString()).toContain("unsaved.txt");
});

// #924 (D5, extends #519): git ignores scratch/, .lavish/, .env: `git status` never lists them and
// `worktree remove --force` deletes them, so /exit keeps the folder and names them.
test("run keeps the folder when git-ignored files exist, naming them; nothing is deleted", () => {
  run("open", "7", "demo");
  writeFileSync(join(wt, ".gitignore"), "scratch/\n.env\n");
  mkdirSync(join(wt, "scratch"), { recursive: true });
  writeFileSync(join(wt, "scratch/notes.txt"), "keep me\n");
  writeFileSync(join(wt, ".env"), "x=1\n");
  const r = run("run", "7", "demo");
  expect(existsSync(wt)).toBe(true);
  expect(existsSync(join(wt, "scratch/notes.txt"))).toBe(true);
  expect(r.out).toContain("worktree issue-7-demo kept");
  expect(r.out).toContain("git-ignored files");
  expect(r.out).toContain("scratch/");
  expect(r.out).toContain(".env");
  expect(git("rev-parse", "--verify", "issue-7-demo").exitCode).toBe(0);
});

test("run still removes the folder when the only ignored files are rebuildable node_modules/ and .venv/", () => {
  run("open", "7", "demo");
  writeFileSync(join(wt, ".gitignore"), "node_modules/\n.venv/\n");
  for (const d of ["node_modules/x", "tools/parse-check/.venv/y"]) { mkdirSync(join(wt, dirname(d)), { recursive: true }); writeFileSync(join(wt, d), "z\n"); }
  const r = run("run", "7", "demo");
  expect(r.out).toContain(`worktree ${wt} removed`);
  expect(existsSync(wt)).toBe(false);
});

test("run checks a file whose name has a space too", () => {
  run("open", "7", "demo");
  writeFileSync(join(wt, "my notes.txt"), "api_key=abcdefgh12345678\n");
  const r = run("run", "7", "demo");
  expect(existsSync(wt)).toBe(true);
  expect(r.out).toContain("possible keys or passwords in: my notes.txt");
});

test("run deletes other merged local branches, keeping unmerged ones and ones held by a worktree", () => {
  git("branch", "old-merged");
  git("branch", "held");
  git("worktree", "add", "-q", join(dir, "held-wt"), "held");
  git("checkout", "-q", "-b", "unmerged");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "more");
  git("checkout", "-q", "main");
  run("open", "7", "demo");
  const r = run("run", "7", "demo");
  expect(r.out).toContain("branch old-merged cleared");
  const has = (b: string) => git("rev-parse", "--verify", b).exitCode === 0;
  expect(has("old-merged")).toBe(false);
  expect(has("held")).toBe(true);
  expect(has("unmerged")).toBe(true);
  expect(has("main")).toBe(true);
});

test("run keeps the pane and worktree when Claude ends any way but /exit, and says how to get back", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-codes"), "1\n");
  const r = run("run", "7", "demo");
  expect(r.out).toContain("Claude ended unexpectedly (exit code 1)");
  expect(r.out).toContain("Press r to resume");
  expect(existsSync(wt)).toBe(true);
  expect(calls()).not.toContain("prompt=-c");
});

test("r resumes the newest chat in the folder; a later /exit then closes as usual", () => {
  run("open", "7", "demo");
  mkdirSync(chats, { recursive: true });
  writeFileSync(join(chats, "abc.jsonl"), "{}\n");
  writeFileSync(join(dir, "claude-codes"), "130\n137\n0\n");
  const r = runWith("rr", "run", "7", "demo");
  expect(r.out).toContain("exit code 130");
  expect(r.out).toContain("exit code 137");
  expect(calls().match(/prompt=--settings \{"remoteControlAtStartup":false\} --model sonnet -c/g)?.length).toBe(2);
  expect(existsSync(wt)).toBe(false);
});

test("another key after an unexpected end gives a shell, keeping the worktree", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-codes"), "1\n");
  const r = runWith("x", "run", "7", "demo");
  expect(calls()).not.toContain("prompt=-c");
  expect(existsSync(wt)).toBe(true);
  expect(r.out).not.toContain("removed");
});

test("r starts the chat again when none was saved to resume", () => {
  run("open", "7", "demo");
  writeFileSync(join(dir, "claude-codes"), "143\n0\n");
  runWith("r", "run", "7", "demo");
  expect(calls().match(/prompt=--settings \{"remoteControlAtStartup":false\} --name 7-demo --model sonnet issue 7/g)?.length).toBe(2);
  expect(calls()).not.toContain("prompt=-c");
  expect(existsSync(wt)).toBe(false);
});

describe("watch", () => {
  const buildPane = () => writeFileSync(join(dir, "panes"), `%4 \n%9 CLAUDE_PANE=1 bash -lc '${SCRIPT} run 7 demo sonnet'\n`);

  test("prints working while the build pane is open with no PR, looking the PR up by the issue's branch", () => {
    buildPane();
    const r = run("watch", "7", "demo");
    expect(r.code).toBe(0);
    expect(r.out).toBe("working\n");
    expect(calls()).toContain("gh-app gh pr list --repo codeapplied/navigator --head issue-7-demo --state all");
  });

  test("prints waiting on you when the build pane has the claude-waiting marker", () => {
    buildPane();
    mkdirSync(waitingDir, { recursive: true });
    writeFileSync(join(waitingDir, "9"), "1760000000\n");
    expect(run("watch", "7", "demo", "working").out).toBe("waiting on you\n");
  });

  test("prints check red on the PR, ahead of waiting", () => {
    buildPane();
    mkdirSync(waitingDir, { recursive: true });
    writeFileSync(join(waitingDir, "9"), "1760000000\n");
    writeFileSync(join(dir, "pr"), "OPEN 12 red\n");
    expect(run("watch", "7", "demo").out).toBe("check red on #12\n");
  });

  test("an answered Question prints answered, ahead of red and waiting, once (#869)", () => {
    buildPane();
    mkdirSync(waitingDir, { recursive: true });
    writeFileSync(join(waitingDir, "9"), "1760000000\n");
    writeFileSync(join(dir, "pr"), "OPEN 12 red\n");
    writeFileSync(join(dir, "answered"), "answered Q-7-2\n");
    expect(run("watch", "7", "demo", "working").out).toBe("answered Q-7-2\n");
    expect(calls()).toContain("answers 7 --once");
    // Re-armed with it as last: silent until the build spends it, then the next state.
    writeFileSync(join(dir, "answered"), "answered Q-7-2\nanswered Q-7-2\n\n");
    expect(run("watch", "7", "demo", "answered Q-7-2").out).toBe("check red on #12\n");
    expect(calls().match(/answers 7 --once/g)?.length).toBe(4);
  });

  test("by default the answer check runs relay/wait.ts --once through bun, every word its own (#869 review)", () => {
    buildPane();
    const stub = join(dir, "stub-bun");
    mkdirSync(stub, { recursive: true });
    writeFileSync(join(stub, "bun"), fake(`echo "bun $*" >> "${log}"; echo "answered Q-7-4"`));
    chmodSync(join(stub, "bun"), 0o755);
    extraEnv = { ISSUE_WATCH_ANSWERS: "", PATH: `${stub}:${bin}:/usr/bin:/bin` };
    expect(run("watch", "7", "demo", "working").out).toBe("answered Q-7-4\n");
    expect(calls()).toMatch(/^bun \S+\/scripts\/vm\/\.\.\/relay\/wait\.ts 7 --once$/m);
  });

  test("keeps watching while the state matches the last one, and prints the next change", () => {
    buildPane();
    writeFileSync(join(dir, "pr"), "OPEN 12 ok\nOPEN 12 ok\nOPEN 12 red\n");
    const r = run("watch", "7", "demo", "working");
    expect(r.out).toBe("check red on #12\n");
    expect(calls().match(/gh-app/g)?.length).toBe(3);
  });

  test("merged is a state, not an end: the build chat still posts the change map (#559)", () => {
    buildPane();
    writeFileSync(join(dir, "pr"), "MERGED 12 ok\n");
    const r = run("watch", "7", "demo", "working");
    expect(r.code).toBe(0);
    expect(r.out).toBe("merged #12\n");
    expect(calls()).toContain("gh-app gh issue view 7 --repo codeapplied/navigator --json comments");
  });

  test("after the merge, a waiting build chat is merged and waiting", () => {
    buildPane();
    mkdirSync(waitingDir, { recursive: true });
    writeFileSync(join(waitingDir, "9"), "waiting\n");
    writeFileSync(join(dir, "pr"), "MERGED 12 ok\n");
    expect(run("watch", "7", "demo", "merged #12").out).toBe("merged #12, waiting on you\n");
  });

  test("ends at done once a change map comment is on the issue, naming /exit", () => {
    buildPane();
    writeFileSync(join(dir, "pr"), "MERGED 12 ok\n");
    writeFileSync(join(dir, "map"), "1\n");
    expect(run("watch", "7", "demo", "merged #12").out).toBe("done: change map on #7; /exit in the issue-7 pane closes it\n");
  });

  test("after the merge, a closed pane ends the watch", () => {
    writeFileSync(join(dir, "pr"), "MERGED 12 ok\n");
    expect(run("watch", "7", "demo", "merged #12").out).toBe("pane closed\n");
  });

  test("a closed pane with no merge ends the watch", () => {
    writeFileSync(join(dir, "pr"), "OPEN 12 ok\n");
    expect(run("watch", "7", "demo", "working").out).toBe("pane closed, no merge\n");
  });

  test("refuses a fifth argument, and a last state on open or run", () => {
    expect(run("watch", "7", "demo", "a", "b").code).toBe(2);
    expect(run("open", "7", "demo", "working").code).toBe(2);
    expect(run("run", "7", "demo", "opus", "x").code).toBe(2);
  });

  // The failure kinds (#873), each planted: a crash, an idle chat, beside the killed pane and red check above.
  test("a build chat that ended any way but /exit is crashed, ahead of red and waiting", () => {
    buildPane();
    mkdirSync(join(dir, ".cache/issue-window"), { recursive: true });
    writeFileSync(join(dir, ".cache/issue-window/crashed-7"), "143\n");
    writeFileSync(join(dir, "pr"), "OPEN 12 red\n");
    expect(run("watch", "7", "demo", "working").out).toBe("crashed: Claude ended with exit code 143; r in the issue-7 pane resumes it\n");
  });

  test("a working chat that saved no line for 30 min is stuck; a fresh line is working", () => {
    buildPane();
    mkdirSync(chats, { recursive: true });
    const f = join(chats, "a.jsonl");
    writeFileSync(f, "{}\n");
    expect(run("watch", "7", "demo").out).toBe("working\n");
    const old = new Date(Date.now() - 31 * 60_000);
    utimesSync(f, old, old);
    const stuck = "stuck: no saved line in the issue-7 chat for 30+ min, not waiting on you";
    expect(run("watch", "7", "demo", "working").out).toBe(stuck + "\n");
    // Re-armed with it, the watch keeps watching and tells it once: the next change is a merge.
    writeFileSync(join(dir, "pr"), "OPEN 12 ok\nOPEN 12 ok\nMERGED 12 ok\n");
    expect(run("watch", "7", "demo", stuck).out).toBe("merged #12\n");
  });

  test("a chat whose last saved line is the usage-limit error is at the limit, not stuck (#887)", () => {
    buildPane();
    mkdirSync(chats, { recursive: true });
    const f = join(chats, "a.jsonl");
    // The reset as Claude Code words it, in IST: "2:30pm".
    const ist = (ms: number) => { const d = new Date(ms + 330 * 60_000); const h = d.getUTCHours(), m = d.getUTCMinutes(); return `${h % 12 || 12}:${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`; };
    const chat = (hitAt: number, resetAt: number) => {
      const hit = { type: "assistant", timestamp: new Date(hitAt).toISOString(), isApiErrorMessage: true, error: "rate_limit", message: { content: [{ type: "text", text: `You've hit your session limit · resets ${ist(resetAt)} (Asia/Kolkata)` }] } };
      writeFileSync(f, `{"type":"user","timestamp":"${new Date(hitAt - 60_000).toISOString()}","message":{"content":"go"}}\n${JSON.stringify(hit)}\n{"type":"last-prompt"}\n`);
      utimesSync(f, new Date(hitAt), new Date(hitAt));
    };
    const now = Date.now();
    chat(now - 45 * 60_000, now + 60 * 60_000);
    expect(run("watch", "7", "demo", "working").out).toBe(`limit: the issue-7 chat hit the usage limit, resets ${ist(now + 60 * 60_000)} (Asia/Kolkata); a build chat carries on by itself after it\n`);
    // Past the reset with no carry-on: stuck, naming the limit.
    chat(now - 3 * 3600_000, now - 60 * 60_000);
    expect(run("watch", "7", "demo", "working").out).toBe(`stuck: the issue-7 chat hit the usage limit and did not carry on after its ${ist(now - 60 * 60_000)} (Asia/Kolkata) reset, not waiting on you\n`);
    const old = new Date(now - 45 * 60_000);
    // A quoted limit line is not the error entry: still stuck.
    writeFileSync(f, `{"type":"assistant","message":{"content":[{"type":"text","text":"hit your session limit · resets 2:30pm"}]}}\n`);
    utimesSync(f, old, old);
    expect(run("watch", "7", "demo", "working").out).toStartWith("stuck: ");
  });

  test("paused at the limit while the signed-in account has room: the parent is told to resume it (#946)", () => {
    buildPane();
    mkdirSync(chats, { recursive: true });
    const f = join(chats, "a.jsonl");
    const now = Date.now();
    const hit = { type: "assistant", timestamp: new Date(now - 5 * 60_000).toISOString(), isApiErrorMessage: true, error: "rate_limit", message: { content: [{ type: "text", text: "You've hit your session limit · resets 11:59pm (Asia/Kolkata)" }] } };
    writeFileSync(f, JSON.stringify(hit) + "\n");
    // family.ts's dry run, faked: allowed names the account; refused leaves the old states.
    const fam = join(dir, "fake-family");
    writeFileSync(fam, `#!/bin/bash\necho "$*" >> "${dir}/family.log"\nif [ -f "${dir}/room" ]; then echo "allowed: the resume line into your own child, paused until 11:59pm (status idle); code.studio is at 40% of its 5-hour limit, under the 90% line · tree: t"; else echo "refused: no room"; exit 2; fi\n`);
    chmodSync(fam, 0o755);
    extraEnv = { ...extraEnv, ISSUE_WATCH_FAMILY: fam };
    writeFileSync(join(dir, "room"), "");
    const out = run("watch", "7", "demo", "working").out;
    expect(out).toStartWith("limit, room: the issue-7 chat waits out the usage limit (resets 11:59pm (Asia/Kolkata)) and code.studio has room; family.ts resume %");
    expect(readFileSync(join(dir, "family.log"), "utf8")).toMatch(/^check %\d+ resume$/m);
    // No room: a fresh limit hit reads as working until 30 min pass, as before.
    rmSync(join(dir, "room"));
    expect(run("watch", "7", "demo", "limit, room: earlier").out).toBe("working\n");
  });

  test("re-armed with crashed, the watch tells it once and waits for the next change", () => {
    buildPane();
    mkdirSync(join(dir, ".cache/issue-window"), { recursive: true });
    writeFileSync(join(dir, ".cache/issue-window/crashed-7"), "143\n");
    const crashed = "crashed: Claude ended with exit code 143; r in the issue-7 pane resumes it";
    writeFileSync(join(dir, "pr"), "OPEN 12 ok\nOPEN 12 ok\nMERGED 12 ok\n");
    expect(run("watch", "7", "demo", crashed).out).toBe("merged #12\n");
  });

  test("an idle chat that waits on the job seeker is waiting, not stuck", () => {
    buildPane();
    mkdirSync(chats, { recursive: true });
    const f = join(chats, "a.jsonl");
    writeFileSync(f, "{}\n");
    const old = new Date(Date.now() - 90 * 60_000);
    utimesSync(f, old, old);
    mkdirSync(waitingDir, { recursive: true });
    writeFileSync(join(waitingDir, "9"), "1\n");
    expect(run("watch", "7", "demo").out).toBe("waiting on you\n");
  });

  test("finds a build pane started before #551, with no model in its command", () => {
    writeFileSync(join(dir, "panes"), `%4 \n%9 CLAUDE_PANE=1 bash -lc '${SCRIPT} run 7 demo'\n`);
    expect(run("watch", "7", "demo").out).toBe("working\n");
  });
});

// The parent opens the next issue (#873).
describe("open --after", () => {
  test("stamps the opening chat's pane as NAVI_PARENT and splits beside that pane (#920)", () => {
    extraEnv = { TMUX_PANE: "%5" };
    writeFileSync(join(dir, "opener"), "$1|514|chat\n");
    writeFileSync(join(dir, "tab-exists"), "");
    expect(run("open", "7", "demo", "--after", "6").code).toBe(0);
    expect(calls()).toContain("-t %5 -c " + wt + " CLAUDE_PANE=1 NAVI_PARENT=%5 bash -lc");
  });

  test("run under a Claude chat, open writes the launch record and the pane carries its id (#883)", () => {
    // A fake /proc holding one Claude process (pid 4000, started at tick 77) that open runs under.
    const proc = join(dir, "proc"), sess = join(dir, "sessions");
    mkdirSync(join(proc, "4000"), { recursive: true });
    mkdirSync(sess, { recursive: true });
    writeFileSync(join(proc, "4000", "comm"), "claude\n");
    writeFileSync(join(proc, "4000", "stat"), ["4000 (claude) S 1", ...Array(17).fill(0), 77, 0].join(" ") + "\n");
    extraEnv = { TMUX_PANE: "%5", FAMILY_PROC: proc, FAMILY_SESSIONS: sess, FAMILY_SELF_PID: "4000" };
    writeFileSync(join(dir, "opener"), "$1|514|chat\n");
    writeFileSync(join(dir, "tab-exists"), "");
    expect(run("open", "7", "demo").code).toBe(0);
    const id = calls().match(/NAVI_PARENT=%5 NAVI_LAUNCH=([a-f0-9]{12}) bash -lc/)?.[1];
    expect(id).toBeDefined();
    const rec = JSON.parse(readFileSync(join(dir, ".cache/claude-family", `${id}.json`), "utf8"));
    expect(rec.parent).toEqual({ pane: "%5", pid: 4000, start: "77" });
    rmSync(proc, { recursive: true, force: true });
  });

  test("a second done report opens nothing: the next open after the same issue refuses and names the first", () => {
    expect(run("open", "7", "demo", "--after", "6").code).toBe(0);
    const again = run("open", "8", "other", "opus", "--after", "6");
    expect(again.code).toBe(2);
    expect(again.err).toContain("#7 was already opened after #6: nothing opened");
    expect(calls().match(/new-session|split-window/g)?.length).toBe(1);
    expect(existsSync(join(root, ".claude/worktrees/issue-8-other"))).toBe(false);
    const logged = readFileSync(join(dir, ".cache/issue-window/opens.log"), "utf8").trim().split("\n");
    expect(logged.length).toBe(1);
    expect(logged[0]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ after=#6 opened=#7 parent=none$/);
  });

  test("an open that fails gives the lock back", () => {
    git("update-ref", "refs/remotes/origin/issue-7-one", "HEAD");
    git("update-ref", "refs/remotes/origin/issue-7-two", "HEAD");
    expect(run("open", "7", "demo", "--after", "6").code).toBe(2);
    expect(existsSync(join(dir, ".cache/issue-window/after-6"))).toBe(false);
    expect(run("open", "7", "one", "--after", "6").code).toBe(0);
  });

  test("refuses --after with no number, and on watch", () => {
    expect(run("open", "7", "demo", "--after", "x").code).toBe(2);
    expect(run("watch", "7", "demo", "--after", "6").code).toBe(2);
  });
});

test("run marks a crash for the watch, and clears it on resume", () => {
  writeFileSync(join(dir, "claude-codes"), "143\n");
  run("open", "7", "demo");
  runWith("x", "run", "7", "demo");
  expect(readFileSync(join(dir, ".cache/issue-window/crashed-7"), "utf8")).toBe("143\n");
  // A shell taken in the crashed pane is the job seeker's: the reconciler must not restart it (#870).
  expect(existsSync(join(dir, ".cache/issue-window/shell-7"))).toBe(true);
  writeFileSync(join(dir, "claude-codes"), "143\n0\n");
  runWith("r", "run", "7", "demo");
  expect(existsSync(join(dir, ".cache/issue-window/crashed-7"))).toBe(false);
});

test("a sub-issue opening a new line names the tab <top n>-<top slug> from the top issue's title (#593)", () => {
  writeFileSync(join(dir, "title"), "Work tabs: one tab per line of work");
  const r = run("open", "7", "demo");
  rmSync(join(dir, "title"));
  expect(r.code).toBe(0);
  expect(calls()).toContain(`new-session -d -P -F #{pane_id} -s 514-work-tabs -n chat`);
  expect(r.out).toContain("in tab 514-work-tabs (line of work #514)");
});

test("a build opens beside the pane of the chat that opened it, in its window, tagging no tab (#920, reversing #595)", () => {
  writeFileSync(join(dir, "opener"), "$5||main-chat\n");
  extraEnv = { TMUX_PANE: "%4" };
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  const c = calls();
  expect(c).toContain(`tmux split-window -d -h -P -F #{pane_id} -t %4 -c ${wt} CLAUDE_PANE=1 NAVI_PARENT=%4 bash -lc`);
  expect(c).not.toContain("set-option");
  expect(c).not.toContain("new-session");
  expect(r.out).toContain("in tab opener-tab, beside its opener %4");
});

test("the opener's tab holding another line's build, or the line's tab existing elsewhere, change nothing (#920, reversing #614)", () => {
  writeFileSync(join(dir, "opener"), "$5|600|600-other\n");
  writeFileSync(join(dir, "tab-exists"), "");
  writeFileSync(join(dir, "panes"), `%4 \n%6 CLAUDE_PANE=1 bash -lc '${SCRIPT} run 600 other sonnet'\n`);
  extraEnv = { TMUX_PANE: "%4" };
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  const c = calls();
  expect(c).toContain(`tmux split-window -d -h -P -F #{pane_id} -t %4 -c ${wt} CLAUDE_PANE=1 NAVI_PARENT=%4 bash -lc`);
  expect(c).not.toContain("-t $3:");
  expect(c).not.toContain("new-session");
});

test("an opener whose pane is gone is treated as an opener with no pane: the line's tab (#920)", () => {
  extraEnv = { TMUX_PANE: "%77" };
  writeFileSync(join(dir, "tab-exists"), "");
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  expect(calls()).toContain("tmux split-window -d -h -P -F #{pane_id} -t $3:");
});

test("open fast-forwards the main folder to origin/main before it makes the worktree (#480)", () => {
  git("checkout", "-q", "-b", "tmp");
  writeFileSync(join(root, "new.txt"), "from GitHub");
  git("add", "new.txt");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "merged on GitHub");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  git("checkout", "-q", "main");
  git("branch", "-qD", "tmp");
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  expect(r.out).toContain("main-ff: main folder fast-forwarded 1 commits");
  expect(existsSync(join(root, "new.txt"))).toBe(true);
  expect(existsSync(join(wt, "new.txt"))).toBe(true);
});

test("open leaves a main folder on another branch alone, says so, and still opens the build (#480)", () => {
  git("checkout", "-q", "-b", "other");
  const r = run("open", "7", "demo");
  expect(r.code).toBe(0);
  expect(r.out).toContain("main-ff: the main folder is on 'other', not main: left as it is");
  expect(existsSync(wt)).toBe(true);
});

test("run finishes its exit step from the script it read, even if the file is rewritten mid-chat (#480)", () => {
  const copy = join(dir, "copy");
  mkdirSync(copy, { recursive: true });
  const script = join(copy, "issue-window.sh");
  writeFileSync(script, readFileSync(SCRIPT));
  // the delete core it calls sits beside it, as in scripts/vm
  for (const f of ["clear.ts", "worktrees.ts"]) writeFileSync(join(copy, f), readFileSync(join(import.meta.dir, f)));
  run("open", "7", "demo");
  writeFileSync(join(dir, "rewrite-target"), script);
  const p = Bun.spawnSync(["bash", script, "run", "7", "demo"], {
    env: { PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: dir, ISSUE_WINDOW_ROOT: root,
      NAVI_CLEAR_REPOS: root, NAVI_CLEAR_MIRRORS: mirrors, NAVI_CLEAR_PRS: join(dir, "open-prs.json"), NAVI_CLEAR_DIR: join(dir, "bundles"),
      GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" },
    stdin: "ignore", stdout: "pipe", stderr: "pipe",
  });
  expect(readFileSync(script, "utf8")).toContain("REWRITTEN");
  expect(p.stdout.toString()).not.toContain("REWRITTEN");
  expect(p.exitCode).toBe(0);
  expect(p.stdout.toString()).toContain(`worktree ${wt} removed`);
  expect(existsSync(wt)).toBe(false);
});
