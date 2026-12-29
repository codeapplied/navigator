import { test, expect, afterAll, beforeEach, describe } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { ignoredIn, verdict, type Facts } from "./clear";

const SCRIPT = join(import.meta.dir, "clear.ts");
const FIX = join(import.meta.dir, "clear-fixture");

const base: Facts = { branch: "issue-7-demo", main: false, worktree: null, issue: 7, unsaved: [], ignored: [], onlyHere: 0, offMain: 1, chat: null, claim: null };
const v = (f: Partial<Facts>, owner: number | null = null) => verdict({ ...base, ...f }, owner).verdict;

// The 7 ways leftovers were left (#998 Found so far), each as the facts the delete core reads live.
describe("the 7 endings A–G (#998)", () => {
  test("A: Azure stopped the VM mid-chat; nothing re-ran the clean-up", () => {
    // read live, the folder's own state decides: clean and on GitHub is safe; files the killed chat never committed block it
    expect(v({ worktree: "/w/issue-835-not-planned", issue: 835 })).toBe("safe");
    expect(v({ worktree: "/w/issue-835-not-planned", issue: 835, unsaved: ["notes.md"] })).toBe("blocked");
  });
  test("B: clean /exit, folder kept for git-ignored files (#924)", () => {
    expect(v({ worktree: "/w/issue-962-tooling-audit", issue: 962, ignored: [".lavish/"] })).toBe("needs a look");
  });
  test("C: ~/claude-wt worktree made by hand", () => {
    expect(v({ worktree: "/home/joy/claude-wt/issue-941-gh-project", issue: 941 })).toBe("safe");
  });
  test("D: branch on GitHub, unmerged, no worktree", () => {
    expect(v({ branch: "issue-808-review-report", issue: 808 })).toBe("safe");
    expect(v({ branch: "research-measuring-ability", issue: null })).toBe("needs a look");
    // no issue in its name but every commit in main: nothing to look at (#434's merged sweep)
    expect(v({ branch: "scratch-776-probe", issue: null, offMain: 0 })).toBe("safe");
  });
  test("E: merged as one combined commit (cherry -)", () => {
    expect(v({ branch: "issue-445-usage-row", issue: 445, onlyHere: 0 })).toBe("safe");
  });
  test("F: a ~/.claude branch", () => {
    expect(v({ branch: "issue-881-stop-check", issue: 881 })).toBe("safe");
  });
  test("G: before #519", () => {
    expect(v({ branch: "issue-301-fence-helper-text", issue: 301 })).toBe("safe");
  });
});

describe("blocked", () => {
  test("a commit only on this VM", () => expect(v({ onlyHere: 2 })).toBe("blocked"));
  test("a live chat", () => expect(v({ worktree: "/w/x", chat: "1001-delete-core" })).toBe("blocked"));
  test("the repo's main", () => expect(v({ branch: "main", main: true, issue: null })).toBe("blocked"));
  test("another chat's claim; the owner's own claim is no block (#938)", () => {
    expect(v({ claim: { pr: 999, issue: 998 }, branch: "issue-998-x", issue: 998 })).toBe("blocked");
    expect(v({ claim: { pr: 999, issue: 998 }, branch: "issue-998-x", issue: 998 }, 7)).toBe("blocked");
    expect(v({ claim: { pr: 943, issue: 7 } }, 7)).toBe("safe");
  });
  test("open PRs unreadable: fails safe", () => expect(v({ prsUnknown: true })).toBe("blocked"));
  test("blocked wins over needs a look, every reason listed", () => {
    const r = verdict({ ...base, onlyHere: 1, ignored: ["scratch/"], chat: "c" });
    expect(r.verdict).toBe("blocked");
    expect(r.reasons.length).toBe(2);
  });
});

// The 20 leftovers of 2026-11-16, from the raw git and GitHub output #1000's prototype saved (clear-fixture/).
// "Matches the hand calls" means: nothing the job seeker deleted is "blocked"; the rows they looked at before
// deleting (git-ignored files, D4) are "needs a look"; and the two rows that were live work are "blocked".
describe("replay of 2026-11-16", () => {
  const read = (f: string) => readFileSync(join(FIX, f), "utf8");
  type Rec = { kind: string; name: string; issue: number; ignored?: string[]; unsaved?: string };
  const record = (JSON.parse(read("record-2026-11-16.json")) as { rows: Rec[] }).rows;

  function liveFacts(file: string): Facts[] {
    const refs = new Map(read(`${file}.refs.txt`).trim().split("\n").map((l) => l.split("\t")).map(([r, sha]) => [r, sha]));
    const gh = new Map((JSON.parse(read(`${file}.branches.json`)) as { name: string; commit: { sha: string } }[]).map((b) => [b.name, b.commit.sha]));
    const plus = new Map<string, number>();
    let cur = "";
    for (const l of read(`${file}.cherry.txt`).split("\n")) {
      if (l.startsWith("## ")) plus.set((cur = l.slice(3)), 0);
      else if (l.startsWith("+ ")) plus.set(cur, plus.get(cur)! + 1);
    }
    return [...refs].filter(([r]) => r.startsWith("refs/heads/") && r !== "refs/heads/main").map(([r, sha]) => {
      const b = r.slice(11);
      const m = /^issue-(\d+)-/.exec(b);
      return { ...base, branch: b, issue: m ? Number(m[1]) : null, onlyHere: gh.get(b) === sha ? 0 : plus.get(b) ?? 0, offMain: plus.get(b) ?? 0 };
    });
  }
  const recordFacts = record.map((x): Facts => ({ ...base, branch: x.name, issue: x.issue, worktree: x.kind === "worktree" ? x.name : null, ignored: x.ignored ?? [] }));
  const all = [...recordFacts, ...liveFacts("navigator"), ...liveFacts("claude")];
  const got = Object.fromEntries(all.map((f) => [f.branch, verdict(f).verdict]));

  test("the 11 cleared by hand: none blocked; the 3 kept for git-ignored files need a look", () => {
    for (const x of record) expect(got[x.name]).toBe(x.ignored?.length ? "needs a look" : "safe");
    expect(record.filter((x) => got[x.name] === "needs a look").map((x) => x.issue)).toEqual([945, 962, 984]);
  });
  test("the 9 left on 17 Nov: none holds a commit only on this VM; the one with no issue in its name and work off main needs a look", () => {
    const live = ["issue-808-review-report", "issue-808-review-three-questions", "issue-835-not-planned", "issue-960-thinking-other-org",
      "research-measuring-ability", "scratch-776-probe", "issue-301-fence-helper-text", "issue-445-usage-row", "issue-995-stop-check-navi-url"];
    for (const b of live) expect(got[b]).not.toBe("blocked");
    expect(live.filter((b) => got[b] === "needs a look")).toEqual(["research-measuring-ability"]);
  });
  test("the live work beside them is blocked: #1000's chat and #998's claim", () => {
    expect(verdict({ ...base, branch: "issue-1000-cleanup-prototype", issue: 1000, worktree: "w", chat: "1000-cleanup-prototype" }).verdict).toBe("blocked");
    expect(verdict({ ...base, branch: "issue-998-workmap-cleanup", issue: 998, claim: { pr: 999, issue: 998 } }).verdict).toBe("blocked");
  });
});

// ---- the delete step on real git: a bare repo stands in for GitHub (and gh-app's mirror) ----

const dir = mkdtempSync(join(tmpdir(), "navigator-clear-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const home = join(dir, "home");
const repo = join(home, "navigator");
const mirrors = join(dir, "mirrors");
const gh = join(mirrors, "navigator.git");
const bundles = join(dir, "bundles");
const prs = join(dir, "prs.json");
const bin = join(dir, "bin");
mkdirSync(bin, { recursive: true });
writeFileSync(join(bin, "gh-app"), `#!/bin/bash\necho "gh-app $*" >> "${dir}/gh-app.log"\nexit 0\n`);
chmodSync(join(bin, "gh-app"), 0o755);

const ENV = {
  PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: home, NAVI_CLEAR_REPOS: repo, NAVI_CLEAR_DIR: bundles,
  NAVI_CLEAR_MIRRORS: mirrors, NAVI_CLEAR_PRS: prs, NAVI_CLEAR_MERGED: join(dir, "merged.json"), NAVI_CLEAR_PANES: join(dir, "panes.txt"), NAVI_CLEAR_WT: join(home, "claude-wt"), NAVI_WT_SESSIONS: join(home, "sessions"),
  NAVI_WT_CLAIMS: join(home, "claims.json"), GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t",
};
const sh = (cwd: string, ...a: string[]) => {
  const p = Bun.spawnSync(a, { cwd, env: ENV, stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};
const g = (cwd: string, ...a: string[]) => sh(cwd, "git", ...a);
const cli = (...a: string[]) => sh(home, "bun", SCRIPT, ...a);
const has = (b: string) => g(repo, "rev-parse", "--verify", "-q", `refs/heads/${b}`).code === 0;
const commit = (cwd: string, m: string, file = m) => { writeFileSync(join(cwd, file), m + "\n"); g(cwd, "add", "-A"); g(cwd, "commit", "-q", "-m", m); };
const wtOf = (b: string) => join(repo, ".claude/worktrees", b);
const addWt = (b: string) => g(repo, "worktree", "add", "-q", "-b", b, wtOf(b), "origin/main");
const logLines = () => (existsSync(join(bundles, "clear.log")) ? readFileSync(join(bundles, "clear.log"), "utf8").trim().split("\n").map((l) => JSON.parse(l)) : []);

beforeEach(() => {
  for (const p of [home, mirrors, bundles]) rmSync(p, { recursive: true, force: true });
  mkdirSync(repo, { recursive: true });
  mkdirSync(join(home, "sessions"), { recursive: true });
  writeFileSync(prs, "[]");
  writeFileSync(join(dir, "merged.json"), "[]");
  writeFileSync(join(dir, "panes.txt"), "");
  g(dir, "init", "-q", "--bare", "-b", "main", gh);
  g(repo, "init", "-q", "-b", "main");
  commit(repo, "start");
  g(repo, "push", "-q", gh, "main");
  g(repo, "fetch", "-q", gh, "+refs/heads/*:refs/remotes/origin/*");
});

test("a safe worktree: bundled and verified, removed, branch deleted, a log line with its undo", () => {
  addWt("issue-7-demo");
  commit(wtOf("issue-7-demo"), "work");
  g(repo, "push", "-q", gh, "issue-7-demo");
  const r = cli("clear", repo, "issue-7-demo");
  expect(r.code).toBe(0);
  expect(existsSync(wtOf("issue-7-demo"))).toBe(false);
  expect(has("issue-7-demo")).toBe(false);
  const [l] = logLines();
  expect(l.branch).toBe("issue-7-demo");
  expect(l.verdict).toBe("safe");
  expect(existsSync(l.bundle)).toBe(true);
  expect(g(repo, "bundle", "verify", "-q", l.bundle).code).toBe(0);
  expect(l.undo).toContain(`fetch '${l.bundle}' 'refs/heads/issue-7-demo:refs/heads/issue-7-demo'`);
  expect(r.out).toContain("GitHub's copy, if any, stays");
  // GitHub's branch is untouched
  expect(g(gh, "rev-parse", "--verify", "-q", "refs/heads/issue-7-demo").code).toBe(0);
});

test("a commit only on this VM: kept, nothing touched, no bundle", () => {
  addWt("issue-7-demo");
  commit(wtOf("issue-7-demo"), "only here");
  const r = cli("clear", repo, "issue-7-demo");
  expect(r.code).toBe(1);
  expect(r.out).toContain("kept (blocked): 1 commit(s) only on this VM");
  expect(existsSync(wtOf("issue-7-demo"))).toBe(true);
  expect(has("issue-7-demo")).toBe(true);
  expect(logLines()).toEqual([]);
});

test("GitHub deleted the branch since the last fetch: the fetch prunes it, so the commit counts as only here", () => {
  g(repo, "checkout", "-q", "-b", "issue-8-gone");
  commit(repo, "pushed once");
  g(repo, "checkout", "-q", "main");
  g(repo, "push", "-q", gh, "issue-8-gone");
  g(repo, "fetch", "-q", gh, "+refs/heads/*:refs/remotes/origin/*");
  g(gh, "branch", "-D", "issue-8-gone");
  const r = cli("clear", repo, "issue-8-gone");
  expect(r.code).toBe(1);
  expect(r.out).toContain("only on this VM");
  expect(has("issue-8-gone")).toBe(true);
});

test("a branch behind GitHub's same-named branch is held (ancestry, not the same tip)", () => {
  g(repo, "checkout", "-q", "-b", "issue-9-behind");
  commit(repo, "one");
  g(repo, "push", "-q", gh, "issue-9-behind");
  commit(repo, "two");
  g(repo, "push", "-q", gh, "issue-9-behind");
  g(repo, "reset", "-q", "--hard", "HEAD~1");
  g(repo, "checkout", "-q", "main");
  expect(cli("clear", repo, "issue-9-behind").code).toBe(0);
});

test("merged as one combined commit: the patch is in main by git cherry, so safe; a branch with nothing off main gets no bundle", () => {
  g(repo, "checkout", "-q", "-b", "issue-10-squashed");
  commit(repo, "the change", "f.txt");
  g(repo, "checkout", "-q", "main");
  writeFileSync(join(repo, "f.txt"), "the change\n");
  g(repo, "add", "-A"); g(repo, "commit", "-q", "-m", "squash of #10");
  g(repo, "branch", "issue-11-merged");
  g(repo, "push", "-q", gh, "main");
  expect(cli("clear", repo, "issue-10-squashed").code).toBe(0);
  expect(cli("clear", repo, "issue-11-merged").code).toBe(0);
  const [, l] = logLines();
  expect(l.bundle).toBeNull();
  expect(l.undo).toMatch(/branch 'issue-11-merged' [0-9a-f]{40}$/);
});

test("git-ignored files: kept without the job seeker's look; with --look-ok copied aside first, then cleared", () => {
  addWt("issue-12-ignored");
  const w = wtOf("issue-12-ignored");
  writeFileSync(join(w, ".gitignore"), "scratch/\nnode_modules/\n");
  g(w, "add", "-A"); g(w, "commit", "-q", "-m", "ignore");
  g(repo, "push", "-q", gh, "issue-12-ignored");
  mkdirSync(join(w, "scratch")); writeFileSync(join(w, "scratch/notes.txt"), "keep me\n");
  mkdirSync(join(w, "node_modules")); writeFileSync(join(w, "node_modules/x"), "z\n");
  const kept = cli("clear", repo, "issue-12-ignored");
  expect(kept.code).toBe(1);
  expect(kept.out).toContain("kept (needs a look): git-ignored files that no commit saves: scratch/");
  expect(kept.out).not.toContain("node_modules");
  const r = cli("clear", repo, "issue-12-ignored", "--look-ok");
  expect(r.code).toBe(0);
  expect(existsSync(w)).toBe(false);
  const [l] = logLines();
  expect(readFileSync(join(l.ignored, "scratch/notes.txt"), "utf8")).toBe("keep me\n");
  expect(l.undo).toContain(`cp -a '${l.ignored}/.' '${w}/'`);
});

test("only rebuildable node_modules/ ignored: safe, and the plain worktree remove takes it", () => {
  addWt("issue-13-nm");
  const w = wtOf("issue-13-nm");
  writeFileSync(join(w, ".gitignore"), "node_modules/\n");
  g(w, "add", "-A"); g(w, "commit", "-q", "-m", "ignore");
  g(repo, "push", "-q", gh, "issue-13-nm");
  mkdirSync(join(w, "node_modules")); writeFileSync(join(w, "node_modules/x"), "z\n");
  expect(cli("clear", repo, "issue-13-nm").code).toBe(0);
  expect(existsSync(w)).toBe(false);
});

test("uncommitted files block it", () => {
  addWt("issue-14-dirty");
  writeFileSync(join(wtOf("issue-14-dirty"), "draft.md"), "x\n");
  const r = cli("clear", repo, "issue-14-dirty");
  expect(r.code).toBe(1);
  expect(r.out).toContain("1 file(s) not committed: draft.md");
});

test("a live chat in the worktree blocks it", () => {
  addWt("issue-15-live");
  writeFileSync(join(home, "sessions", "1.json"), JSON.stringify({ pid: process.pid, sessionId: "s", name: "15-live", cwd: wtOf("issue-15-live") }));
  const r = cli("clear", repo, "issue-15-live");
  expect(r.code).toBe(1);
  expect(r.out).toContain("a live chat is in it (15-live)");
});

test("the work guard's live claim blocks it, even with the PR merged; a gone one does not (#1394)", () => {
  addWt("issue-18-guarded");
  writeFileSync(join(home, "sessions", "1.json"), JSON.stringify({ pid: process.pid, sessionId: "s-live", name: "elsewhere", cwd: repo }));
  writeFileSync(join(home, "claims.json"), JSON.stringify({ "issue-18-guarded": { session: "s-live" } }));
  expect(cli("clear", repo, "issue-18-guarded").out).toContain("the work guard's claim on it is live");
  expect(existsSync(wtOf("issue-18-guarded"))).toBe(true);
  writeFileSync(join(home, "claims.json"), JSON.stringify({ "issue-18-guarded": { session: "s-ended" } }));
  expect(cli("clear", repo, "issue-18-guarded").code).toBe(0);
});

test("git-ignored files that can't be read block it, never read as none (#1394)", () => {
  // the real path: git can't list the files in a folder that is no worktree, and ignoredIn says so with null
  const bare = mkdtempSync(join(tmpdir(), "navigator-clear-nogit-"));
  expect(ignoredIn(bare)).toBeNull();
  rmSync(bare, { recursive: true, force: true });
  expect(v({ worktree: "/w/x", unsaved: ["(git-ignored files couldn't be read)"] })).toBe("blocked");
  expect(v({ worktree: "/w/x", guard: true })).toBe("blocked");
});

test("through the delete core: a worktree whose git-ignored files git won't list is blocked, and stays (#1394)", () => {
  addWt("issue-19-unlisted");
  g(repo, "push", "-q", gh, "issue-19-unlisted");
  // a git that fails only when asked for the ignored files; git status and the rest still work
  const fake = join(dir, "fakegit");
  mkdirSync(fake, { recursive: true });
  const real = Bun.which("git", { PATH: "/usr/bin:/bin" })!;
  writeFileSync(join(fake, "git"), `#!/bin/bash\nfor a in "$@"; do [ "$a" = --ignored ] && { echo "fatal: index unreadable" >&2; exit 128; }; done\nexec ${real} "$@"\n`);
  chmodSync(join(fake, "git"), 0o755);
  const p = Bun.spawnSync(["bun", SCRIPT, "clear", repo, "issue-19-unlisted"], { cwd: home, env: { ...ENV, PATH: `${fake}:${ENV.PATH}` }, stdout: "pipe", stderr: "pipe" });
  expect(p.exitCode).toBe(1);
  expect(p.stdout.toString()).toContain("kept (blocked): 1 file(s) not committed: (git-ignored files couldn't be read)");
  expect(existsSync(wtOf("issue-19-unlisted"))).toBe(true);
});

test("sweep says so when tmux panes can't be read, and sweeps no worktree", () => {
  // a merged, clean worktree the sweep would clear if it could read the panes
  addWt("issue-27-merged");
  commit(wtOf("issue-27-merged"), "done");
  g(repo, "push", "-q", gh, "issue-27-merged");
  g(repo, "merge", "-q", "--no-ff", "-m", "Merge pull request #5", "issue-27-merged");
  g(repo, "push", "-q", gh, "main");
  writeFileSync(join(dir, "merged.json"), JSON.stringify([{ headRefName: "issue-27-merged" }]));
  const p = Bun.spawnSync(["bun", SCRIPT, "sweep"], { cwd: home, env: { ...ENV, NAVI_CLEAR_PANES: join(dir, "no-such-panes.txt") }, stdout: "pipe", stderr: "pipe" });
  expect(p.stdout.toString()).toContain("tmux panes couldn't be read, so no worktree is swept this time");
  expect(existsSync(wtOf("issue-27-merged"))).toBe(true);
});

test("an open PR claims it: blocked for others, cleared for its own issue's /exit (--owner)", () => {
  addWt("issue-16-claimed");
  writeFileSync(prs, JSON.stringify([{ number: 943, headRefName: "issue-16-claimed", closingIssuesReferences: [{ number: 16 }] }]));
  expect(cli("clear", repo, "issue-16-claimed").out).toContain("open PR #943 holds its claim");
  expect(cli("clear", repo, "issue-16-claimed", "--owner", "16").code).toBe(0);
});

test("refuses main, a bad name, and a worktree outside .claude/worktrees", () => {
  expect(cli("clear", repo, "main").out).toContain("the repo's main");
  expect(cli("clear", repo, "--force").code).toBe(1);
  expect(cli("clear", repo, "a..b").out).toContain("not a branch name");
  g(repo, "worktree", "add", "-q", "-b", "issue-17-odd", join(dir, "elsewhere"), "origin/main");
  const r = cli("clear", repo, "issue-17-odd");
  expect(r.out).toContain("outside .claude/worktrees and ~/claude-wt");
  expect(existsSync(join(dir, "elsewhere"))).toBe(true);
  g(repo, "worktree", "remove", "--force", join(dir, "elsewhere"));
});

test("sweep clears only safe branches with no worktree; needs-a-look, blocked and worktree-held stay", () => {
  g(repo, "branch", "issue-20-merged");
  g(repo, "branch", "old-merged");
  g(repo, "checkout", "-q", "-b", "no-issue-name");
  commit(repo, "research");
  g(repo, "push", "-q", gh, "no-issue-name");
  g(repo, "checkout", "-q", "-b", "issue-21-local", "main");
  commit(repo, "local only");
  g(repo, "checkout", "-q", "main");
  addWt("issue-22-held");
  const r = cli("sweep");
  expect(r.out).toContain("branch issue-20-merged cleared");
  expect(r.out).toContain("branch old-merged cleared");
  expect(has("issue-20-merged")).toBe(false);
  expect(has("old-merged")).toBe(false);
  for (const b of ["no-issue-name", "issue-21-local", "issue-22-held", "main"]) expect(has(b)).toBe(true);
});

test("sweep clears a safe worktree whose PR merged; a fresh one, or one holding git-ignored results, stays (#1394)", () => {
  addWt("issue-23-merged");
  commit(wtOf("issue-23-merged"), "done work");
  g(repo, "push", "-q", gh, "issue-23-merged");
  g(repo, "merge", "-q", "--no-ff", "-m", "Merge pull request #2 from issue-23-merged", "issue-23-merged");
  g(repo, "push", "-q", gh, "main");
  addWt("issue-24-fresh");
  // a fresh folder on a name a merged PR used before, holding only its empty claim commit: git cherry matches it to
  // main's own empty claim commit (offMain 0), so only "its tip is inside main" keeps it
  g(repo, "commit", "-q", "--allow-empty", "-m", "#24 claimed");
  g(repo, "push", "-q", gh, "main");
  addWt("issue-25-reused");
  g(wtOf("issue-25-reused"), "commit", "-q", "--allow-empty", "-m", "#25 claimed");
  g(repo, "push", "-q", gh, "issue-25-reused");
  // merged, but a shell pane sits in it
  addWt("issue-26-shell");
  commit(wtOf("issue-26-shell"), "shell work");
  g(repo, "push", "-q", gh, "issue-26-shell");
  g(repo, "merge", "-q", "--no-ff", "-m", "Merge pull request #4", "issue-26-shell");
  g(repo, "push", "-q", gh, "main");
  writeFileSync(join(dir, "panes.txt"), join(wtOf("issue-26-shell"), "sub") + "\n" + home + "\n");
  // the 2026-12-28 leftover, as it was: #1371's paid eval results, ignored by their own folder's `*`
  addWt("issue-1371-review-eval");
  const w = wtOf("issue-1371-review-eval");
  mkdirSync(join(w, ".claude/code-review/eval"), { recursive: true });
  commit(w, "eval set", ".claude/code-review/eval/cases.yaml");
  g(repo, "push", "-q", gh, "issue-1371-review-eval");
  g(repo, "merge", "-q", "--no-ff", "-m", "Merge pull request #3", "issue-1371-review-eval");
  g(repo, "push", "-q", gh, "main");
  const res = join(w, ".claude/code-review/eval/results");
  mkdirSync(join(res, "2026-12-27T12-05-48Z/failed"), { recursive: true });
  writeFileSync(join(res, ".gitignore"), "*\n");
  writeFileSync(join(res, "2026-12-27T12-05-48Z/aggregate-result.json"), '{"cases": 6, "cost_usd": 4.1}\n');
  mkdirSync(join(w, "scratch")); // empty: nothing to lose
  writeFileSync(join(dir, "merged.json"), JSON.stringify([{ headRefName: "issue-23-merged" }, { headRefName: "issue-1371-review-eval" }, { headRefName: "issue-25-reused" }, { headRefName: "issue-26-shell" }]));
  const r = sh(home, "bun", SCRIPT, "sweep");
  expect(r.code).toBe(0);
  expect(r.out).toContain("worktree issue-23-merged and branch issue-23-merged cleared");
  expect(existsSync(wtOf("issue-23-merged"))).toBe(false);
  expect(existsSync(wtOf("issue-24-fresh"))).toBe(true);
  expect(existsSync(wtOf("issue-25-reused"))).toBe(true);
  expect(existsSync(wtOf("issue-26-shell"))).toBe(true);
  expect(readFileSync(join(res, "2026-12-27T12-05-48Z/aggregate-result.json"), "utf8")).toContain("cost_usd");
  // its reason names the results folder itself, not ".claude/", and skips the empty scratch/
  expect(cli("verdict", repo, "issue-1371-review-eval").out)
    .toContain("needs a look: git-ignored files that no commit saves: .claude/code-review/eval/results/\n");
});

test("restore drill: a cleared branch comes back from its bundle in a throwaway clone of GitHub's main", () => {
  addWt("issue-30-drill");
  commit(wtOf("issue-30-drill"), "a");
  commit(wtOf("issue-30-drill"), "b");
  g(repo, "push", "-q", gh, "issue-30-drill");
  const tip = g(repo, "rev-parse", "issue-30-drill").out.trim();
  expect(cli("clear", repo, "issue-30-drill").code).toBe(0);
  g(gh, "branch", "-D", "issue-30-drill"); // even with GitHub's copy gone too
  const [l] = logLines();
  const clone = join(dir, "drill");
  rmSync(clone, { recursive: true, force: true });
  g(dir, "clone", "-q", gh, clone);
  const back = sh(clone, "bash", "-c", l.undo.replace(`git -C '${l.repo}' `, "git ").split(" && ")[0]);
  expect(back.code).toBe(0);
  expect(g(clone, "rev-parse", "issue-30-drill").out.trim()).toBe(tip);
  expect(g(clone, "log", "--format=%s", "issue-30-drill").out).toContain("b\na\nstart");
  expect(readdirSync(dirname(l.bundle)).some((f) => f.endsWith(".bundle"))).toBe(true);
});

// ---- undo (#1002): the clean-up page's u key reads the log back and restores one clear ----

test("restore puts a cleared worktree back: branch at its tip from the bundle, folder, git-ignored files; once only", () => {
  addWt("issue-31-undo");
  commit(wtOf("issue-31-undo"), "work");
  g(repo, "push", "-q", gh, "issue-31-undo");
  mkdirSync(join(wtOf("issue-31-undo"), "scratch"), { recursive: true });
  writeFileSync(join(wtOf("issue-31-undo"), "scratch", "note.txt"), "keep me\n");
  writeFileSync(join(wtOf("issue-31-undo"), ".gitignore"), "scratch/\n");
  g(wtOf("issue-31-undo"), "add", ".gitignore");
  g(wtOf("issue-31-undo"), "commit", "-q", "-m", "ignore scratch");
  g(repo, "push", "-q", gh, "issue-31-undo");
  const tip = g(repo, "rev-parse", "issue-31-undo").out.trim();
  expect(cli("clear", repo, "issue-31-undo", "--look-ok").code).toBe(0);
  expect(existsSync(wtOf("issue-31-undo"))).toBe(false);
  const [e] = JSON.parse(`[${cli("clears").out.trim().split("\n").join(",")}]`);
  expect(e.branch).toBe("issue-31-undo");
  expect(e.restored).toBeUndefined();
  const r = cli("restore", e.when);
  expect(r.code).toBe(0);
  expect(g(repo, "rev-parse", "issue-31-undo").out.trim()).toBe(tip);
  expect(readFileSync(join(wtOf("issue-31-undo"), "scratch", "note.txt"), "utf8")).toBe("keep me\n");
  expect(g(wtOf("issue-31-undo"), "status", "--porcelain").out).toBe("");
  // marked restored, and a second restore refuses
  expect(JSON.parse(cli("clears").out.trim().split("\n")[0]).restored).toBeTruthy();
  expect(cli("restore", e.when).code).toBe(1);
});

test("restore of a branch whose every commit was in main: no bundle, back at its tip", () => {
  g(repo, "branch", "issue-32-merged", "main");
  const tip = g(repo, "rev-parse", "main").out.trim();
  expect(cli("clear", repo, "issue-32-merged").code).toBe(0);
  const [e] = JSON.parse(`[${cli("clears").out.trim().split("\n").join(",")}]`);
  expect(e.bundle).toBe(null);
  expect(cli("restore", e.when).code).toBe(0);
  expect(g(repo, "rev-parse", "issue-32-merged").out.trim()).toBe(tip);
});

test("restore refuses when the branch exists again, and writes nothing over", () => {
  g(repo, "branch", "issue-33-again", "main");
  expect(cli("clear", repo, "issue-33-again").code).toBe(0);
  commit(repo, "later");
  g(repo, "branch", "issue-33-again", "main");
  const later = g(repo, "rev-parse", "issue-33-again").out.trim();
  const [e] = JSON.parse(`[${cli("clears").out.trim().split("\n").join(",")}]`);
  const r = cli("restore", e.when);
  expect(r.code).toBe(1);
  expect(r.out).toContain("exists again");
  expect(g(repo, "rev-parse", "issue-33-again").out.trim()).toBe(later);
});

test("list shows a worktree on no branch as blocked, so every leftover is seen", () => {
  g(repo, "worktree", "add", "-q", "--detach", wtOf("detached-one"), "main");
  const rows = cli("list").out.trim().split("\n").map((l) => JSON.parse(l));
  const d = rows.find((x) => x.worktree?.endsWith("detached-one"));
  expect(d.verdict).toBe("blocked");
  expect(d.reasons[0]).toContain("detached");
});

test("a restore that stopped half-way (branch back at its tip, folder not) goes on from there", () => {
  addWt("issue-34-half");
  commit(wtOf("issue-34-half"), "work");
  g(repo, "push", "-q", gh, "issue-34-half");
  const tip = g(repo, "rev-parse", "issue-34-half").out.trim();
  expect(cli("clear", repo, "issue-34-half").code).toBe(0);
  g(repo, "branch", "issue-34-half", tip); // the branch came back, the worktree add never ran
  const [e] = JSON.parse(`[${cli("clears").out.trim().split("\n").join(",")}]`);
  const r = cli("restore", e.when);
  expect(r.code).toBe(0);
  expect(r.out).toContain("going on from there");
  expect(existsSync(wtOf("issue-34-half"))).toBe(true);
});
