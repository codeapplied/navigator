// The delete core (#1001, #998): the one place a leftover worktree or local branch is cleared, in navigator
// and ~/.claude (its worktrees in ~/claude-wt). issue-window.sh's /exit and its sweep call it, and the Work
// map's clean-up page does, and restores from its log (cleanup.ts, #1002). Each item gets a verdict first;
// only the delete step deletes, and it checks again right before acting.
//
//   bun clear.ts verdict <repo dir> <branch> [--owner <n>]       the verdict and its reasons; changes nothing
//   bun clear.ts list [--owner <n>]                              every local branch and worktree of both repos
//                                                                with its verdict, as JSON lines; changes nothing
//   bun clear.ts clear <repo dir> <branch> [--owner <n>] [--look-ok]
//                                                                fetch, verdict again, bundle and verify, copy
//                                                                git-ignored files aside (--look-ok only), remove
//                                                                the worktree, delete the local branch, log it.
//                                                                Exit 0 cleared, 1 kept (the reason printed), 2 refused
//   bun clear.ts sweep [--owner <n>]                             clear every "safe" local branch with no worktree,
//                                                                both repos (#434's merged sweep, widened by #519 D8),
//                                                                and every "safe" worktree whose PR merged (#1394)
//   bun clear.ts clears                                          the clear log, newest first, as JSON lines
//   bun clear.ts restore <when>                                  put the clear logged at <when> back (#1002)
//
// --owner <n>: the chat clearing it works on issue #n, so an open PR claiming #n is its own claim, not another
// chat's (/exit of an unfinished issue leaves its draft PR open as the claim, #938, and still clears the VM copy,
// #519). --look-ok: the job seeker looked and said yes to a "needs a look" row (the clean-up page only).
//
// Clearing deletes the VM copy only: GitHub's branch, if any, stays (#998 D6). Undo: every clear writes a git
// bundle (a one-file backup of the branch's commits off main) under ~/branch-bundles/<date IST>/ and a line in
// ~/branch-bundles/clear.log naming the undo command.
//
// Every outside path is an env override, so the tests never touch the real repos, GitHub or chats:
// NAVI_CLEAR_REPOS (repo dirs, ":"-joined), NAVI_CLEAR_DIR (bundles and log), NAVI_CLEAR_MIRRORS (the gh-app
// mirrors), NAVI_CLEAR_PRS (a JSON file of open PRs, instead of GitHub), NAVI_CLEAR_WT (~/claude-wt),
// NAVI_WT_SESSIONS (live chats, worktrees.ts).
// Tests: bun test scripts/vm/clear.test.ts

import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { TMUX, inside, liveClaimOn, sessions } from "./worktrees";

const HOME = process.env.HOME ?? "/home/joy";
const env = process.env;
export const REPOS = (env.NAVI_CLEAR_REPOS ?? `${HOME}/navigator:${HOME}/.claude`).split(":").filter(Boolean);
export const DIR = env.NAVI_CLEAR_DIR ?? join(HOME, "branch-bundles");
const MIRRORS = env.NAVI_CLEAR_MIRRORS ?? "/var/lib/navi-keys/mirrors";
const CLAUDE_WT = env.NAVI_CLEAR_WT ?? join(HOME, "claude-wt");

export type Verdict = "safe" | "needs a look" | "blocked";

// What the verdict reads about one local branch (and its worktree, when one holds it).
export interface Facts {
  branch: string;
  main: boolean; // the repo's main branch, or a worktree that is the repo's main folder
  worktree: string | null;
  issue: number | null; // from an issue-<n>- name
  unsaved: string[]; // changed or new files git would commit (git status), in the worktree
  ignored: string[]; // git-ignored files and folders, top level, node_modules/ and .venv/ left out
  onlyHere: number; // commits on no GitHub branch and not in main, even by patch
  offMain: number; // commits not in main, even by patch (GitHub may hold them on the branch)
  chat: string | null; // a live Claude chat started in the worktree
  guard?: boolean; // the work guard's claim on the worktree is held by a running chat
  claim: { pr: number; issue: number | null } | null; // an open PR on this branch
  prsUnknown?: boolean; // GitHub's open PRs couldn't be read
}

// The rules (#1001; drafted in #1000's prototype and kept by #998 D6), first match wins:
//
//  blocked       the repo's main branch or folder: never cleared
//  blocked       a live chat is in the worktree, or the work guard's claim on it is live: someone is working there
//  blocked       open PRs couldn't be read: a claim can't be ruled out, so nothing is cleared (fails safe)
//  blocked       an open PR on the branch claims an issue other than the owner's (#938): another chat holds it
//  blocked       files not committed (git status lists them): only on this VM
//  blocked       commits only on this VM: not in GitHub's same-named branch (ancestry, so a branch behind
//                GitHub's is held), and not in GitHub's main, even as the same change in another commit
//                (`git cherry`). A squash of several commits matches none of them one by one, so it lands
//                here: fails safe. Two empty commits always match each other under `git cherry`
//  needs a look  git-ignored files (scratch/, .lavish/, .env), which no commit or push saves (#924, #998 D4);
//                node_modules/ and .venv/ are rebuildable and don't count (issue-window.sh's ignored_files)
//  needs a look  no issue in its name and commits off main: nothing says the work is done. A branch whose
//                every commit is in main (by ancestry or patch) has nothing to look at
//  safe          everything else: nothing unsaved, every commit on GitHub, no live chat or other chat's claim
export function verdict(f: Facts, owner: number | null = null): { verdict: Verdict; reasons: string[] } {
  const blocked: string[] = [];
  if (f.main) blocked.push("the repo's main: never cleared");
  if (f.chat !== null) blocked.push(`a live chat is in it (${f.chat || "unnamed"})`);
  if (f.guard) blocked.push("the work guard's claim on it is live: a running chat holds it");
  if (f.prsUnknown) blocked.push("GitHub's open PRs couldn't be read, so a claim can't be ruled out");
  if (f.claim && !(owner !== null && (f.claim.issue === owner || f.issue === owner))) blocked.push(`open PR #${f.claim.pr} holds its claim`);
  if (f.unsaved.length) blocked.push(`${f.unsaved.length} file(s) not committed: ${f.unsaved.slice(0, 3).join(", ")}${f.unsaved.length > 3 ? ", …" : ""}`);
  if (f.onlyHere > 0) blocked.push(`${f.onlyHere} commit(s) only on this VM`);
  if (blocked.length) return { verdict: "blocked", reasons: blocked };
  const look: string[] = [];
  if (f.ignored.length) look.push(`git-ignored files that no commit saves: ${f.ignored.join(" ")}`);
  if (f.issue === null && f.offMain > 0) look.push(`no issue in its name, and ${f.offMain} commit(s) not in main: nothing says the work is done`);
  if (look.length) return { verdict: "needs a look", reasons: look };
  return { verdict: "safe", reasons: ["nothing unsaved, every commit on GitHub, no live chat or other claim"] };
}

// ---- reading the facts ----

function git(dir: string, ...a: string[]) {
  const p = Bun.spawnSync(["git", "-C", dir, ...a], { stdout: "pipe", stderr: "pipe" });
  return { ok: p.exitCode === 0, out: p.stdout.toString(), err: p.stderr.toString().trim() };
}
const real = (p: string) => { try { return realpathSync(p); } catch { return p; } };

export const issueOf = (branch: string) => {
  const m = /^issue-(\d+)(?:-|$)/.exec(branch);
  return m ? Number(m[1]) : null;
};

// The GitHub repo and gh-app clone name: ~/.claude is claude-config, any other folder navigator.
export const cloneOf = (repo: string) => (real(repo) === real(join(HOME, ".claude")) ? "claude-config" : "navigator");

// `git worktree list --porcelain`: every worktree with its branch, the main folder first.
export function worktreesOf(repo: string): { path: string; branch: string; main: boolean }[] {
  const r = git(repo, "worktree", "list", "--porcelain");
  if (!r.ok) return [];
  return r.out.trim().split(/\n\n+/).filter(Boolean).map((b, i) => {
    const lines = b.split("\n");
    return {
      path: real(lines.find((l) => l.startsWith("worktree "))?.slice(9) ?? ""),
      branch: (lines.find((l) => l.startsWith("branch "))?.slice(7) ?? "").replace(/^refs\/heads\//, ""),
      main: i === 0,
    };
  });
}

// Git-ignored files in a worktree, rebuildable ones left out, each shown as its outermost folder that holds no
// tracked file ("dir/"), or as itself when it sits beside tracked files. Not cut to the top level: #1394's
// leftovers read ".claude/", which told the job seeker nothing and copied the whole tracked .claude/ aside.
// null when git can't list them: factsOf turns that into a block, never into "nothing ignored".
export function ignoredIn(wt: string): string[] | null {
  const r = git(wt, "ls-files", "-z", "--others", "--ignored", "--exclude-standard");
  const t = git(wt, "ls-files", "-z");
  if (!r.ok || !t.ok) return null;
  const trackedDirs = new Set<string>([""]);
  for (const f of t.out.split("\0").filter(Boolean)) for (let i = f.indexOf("/"); i >= 0; i = f.indexOf("/", i + 1)) trackedDirs.add(f.slice(0, i));
  const shown = r.out.split("\0").filter(Boolean).filter((f) => !/(^|\/)(node_modules|\.venv)\//.test(f)).map((f) => {
    for (let i = f.indexOf("/"); i >= 0; i = f.indexOf("/", i + 1)) if (!trackedDirs.has(f.slice(0, i))) return f.slice(0, i) + "/";
    return f;
  });
  return [...new Set(shown)].sort();
}

// Commits of the branch not in main, even by patch (offMain), and of those, the ones on no GitHub branch of
// the same name (onlyHere). Anything git can't answer counts as only here.
export function commitsOf(repo: string, branch: string): { offMain: number; onlyHere: number } {
  const held = git(repo, "rev-parse", "--verify", "-q", `refs/remotes/origin/${branch}`).ok;
  const all = git(repo, "rev-list", `refs/heads/${branch}`, "^refs/remotes/origin/main");
  const notHeld = held ? git(repo, "rev-list", `refs/heads/${branch}`, "^refs/remotes/origin/main", `^refs/remotes/origin/${branch}`) : all;
  const ch = git(repo, "cherry", "refs/remotes/origin/main", `refs/heads/${branch}`);
  if (!all.ok || !notHeld.ok || !ch.ok) return { offMain: Infinity, onlyHere: Infinity };
  const inMain = new Set(ch.out.split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2)));
  const count = (r: { out: string }) => r.out.split("\n").filter((s) => s && !inMain.has(s)).length;
  return { offMain: count(all), onlyHere: count(notHeld) };
}

export interface OpenPr { number: number; headRefName: string; closingIssuesReferences?: { number: number }[] }
// The repo's open PRs on GitHub, null when they can't be read.
export function openPrs(repo: string): OpenPr[] | null {
  if (env.NAVI_CLEAR_PRS) { try { return JSON.parse(readFileSync(env.NAVI_CLEAR_PRS, "utf8")); } catch { return null; } }
  const p = Bun.spawnSync(["gh-app", "gh", "pr", "list", "--repo", `codeapplied/${cloneOf(repo)}`, "--state", "open", "--limit", "500",
    "--json", "number,headRefName,closingIssuesReferences"], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) return null;
  try { return JSON.parse(p.stdout.toString()); } catch { return null; }
}

// The head branches of the repo's merged PRs (the newest 300), null when they can't be read.
export function mergedHeads(repo: string): Set<string> | null {
  let rows: { headRefName: string }[];
  if (env.NAVI_CLEAR_MERGED) { try { rows = JSON.parse(readFileSync(env.NAVI_CLEAR_MERGED, "utf8")); } catch { return null; } }
  else {
    const p = Bun.spawnSync(["gh-app", "gh", "pr", "list", "--repo", `codeapplied/${cloneOf(repo)}`, "--state", "merged", "--limit", "300",
      "--json", "headRefName"], { stdout: "pipe", stderr: "pipe" });
    if (p.exitCode !== 0) return null;
    try { rows = JSON.parse(p.stdout.toString()); } catch { return null; }
  }
  return new Set(rows.map((r) => r.headRefName));
}

// The folder of every tmux pane, a shell or an editor included; null when tmux can't be read.
// NAVI_CLEAR_PANES (a file, one folder a line) stands in for tmux in the tests.
export function paneDirs(): string[] | null {
  if (env.NAVI_CLEAR_PANES) { try { return readFileSync(env.NAVI_CLEAR_PANES, "utf8").split("\n").filter(Boolean).map(real); } catch { return null; } }
  const p = Bun.spawnSync([...TMUX, "list-panes", "-a", "-F", "#{pane_current_path}"], { stdout: "pipe", stderr: "pipe" });
  return p.exitCode === 0 ? p.stdout.toString().split("\n").filter(Boolean).map(real) : null;
}

// What the sweep clears (#434, #519 D8, widened by #1394 box 2): a safe branch with no worktree; and a safe
// worktree whose PR merged, so a chat that ended without /exit (a crash, a killed pane) leaves no folder behind.
// A worktree is cleared only when all hold: a merged PR has its branch name, its tip is inside origin/main (a
// fresh folder on a reused name is not), and no tmux pane sits in it (a shell or editor left there). Anything
// unread (panes, merged PRs) keeps it.
export function sweepable(f: Facts, o: { merged: Set<string> | null; panes: string[] | null; inMain: boolean }, owner: number | null = null): boolean {
  if (verdict(f, owner).verdict !== "safe") return false;
  if (!f.worktree) return true;
  const wt = f.worktree;
  return f.offMain === 0 && o.inMain && !!o.merged?.has(f.branch) && o.panes !== null && !o.panes.some((d) => inside(d, wt));
}

// Refresh refs/remotes/origin/* from GitHub with prune, the way issue-window.sh's fetch_origin does: a stale
// origin/<branch> GitHub already deleted would count as held.
export function fetchOrigin(repo: string): boolean {
  const clone = cloneOf(repo);
  Bun.spawnSync(["gh-app", "git", "fetch", clone, "origin"], { stdout: "ignore", stderr: "ignore" });
  return git(repo, "fetch", "-q", "--prune", join(MIRRORS, `${clone}.git`), "+refs/heads/*:refs/remotes/origin/*").ok;
}

export function factsOf(repo: string, branch: string, prs: OpenPr[] | null): Facts {
  const wt = worktreesOf(repo).find((w) => w.branch === branch) ?? null;
  const st = wt ? git(wt.path, "status", "--porcelain", "-uall") : { ok: true, out: "" };
  const pr = prs?.find((p) => p.headRefName === branch) ?? null;
  const chat = wt ? sessions().find((s) => s.cwd && inside(s.cwd, wt.path)) ?? null : null;
  const ignored = wt ? ignoredIn(wt.path) : [];
  const unsaved = st.ok ? st.out.split("\n").filter(Boolean).map((l) => l.slice(3)) : ["(git status failed)"];
  if (ignored === null) unsaved.push("(git-ignored files couldn't be read)");
  return {
    branch,
    main: branch === "main" || !!wt?.main,
    worktree: wt?.path ?? null,
    issue: issueOf(branch),
    unsaved,
    ignored: ignored ?? [],
    ...commitsOf(repo, branch),
    chat: chat ? chat.name : null,
    guard: wt ? liveClaimOn(wt.path) : false,
    claim: pr ? { pr: pr.number, issue: pr.closingIssuesReferences?.[0]?.number ?? issueOf(pr.headRefName) } : null,
    prsUnknown: prs === null,
  };
}

// ---- the delete step ----

const istDay = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const safeName = (s: string) => s.replace(/[^A-Za-z0-9._-]/g, "_");
// Shell-quoted, for the undo line a person pastes: a branch name may hold $ ; & ` and the like.
const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

// A worktree this step may remove: inside the repo's .claude/worktrees or ~/claude-wt, never the main folder.
export function removableHome(repo: string, wt: string): boolean {
  const p = real(wt);
  return [join(real(repo), ".claude/worktrees"), real(CLAUDE_WT)].some((root) => p.startsWith(root + "/") && dirname(p) === root);
}

export interface Cleared { ok: boolean; verdict: Verdict; reasons: string[]; lines: string[] }

export function clear(repoDir: string, branch: string, o: { owner?: number | null; lookOk?: boolean; fetch?: boolean } = {}): Cleared {
  const repo = real(repoDir);
  const kept = (v: Verdict, reasons: string[], lines: string[] = []): Cleared => ({ ok: false, verdict: v, reasons, lines });
  if (!git(repo, "check-ref-format", "--branch", branch).ok || branch.startsWith("-")) return kept("blocked", [`not a branch name: ${branch}`]);
  if (o.fetch !== false && !fetchOrigin(repo)) return kept("blocked", ["GitHub's branches couldn't be refreshed, so what GitHub holds isn't known"]);
  const sha = git(repo, "rev-parse", "--verify", "-q", `refs/heads/${branch}`);
  if (!sha.ok) return kept("blocked", [`no local branch ${branch}`]);
  const tip = sha.out.trim();
  // checked again right here, after the fetch, before anything is touched
  const f = factsOf(repo, branch, openPrs(repo));
  const v = verdict(f, o.owner ?? null);
  if (v.verdict === "blocked" || (v.verdict === "needs a look" && !o.lookOk)) return kept(v.verdict, v.reasons);
  if (f.worktree && !removableHome(repo, f.worktree)) return kept("blocked", [`worktree ${f.worktree} is outside .claude/worktrees and ~/claude-wt`]);

  const lines: string[] = [];
  const day = join(DIR, istDay());
  mkdirSync(day, { recursive: true });
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
  const base = join(day, `${cloneOf(repo)}-${safeName(branch)}-${stamp}`);
  let bundle: string | null = null;
  let undo: string;
  const off = git(repo, "rev-list", "--count", `refs/heads/${branch}`, "^refs/remotes/origin/main").out.trim();
  if (off !== "0") {
    // a thin bundle: only the commits off main; main itself is on GitHub
    bundle = `${base}.bundle`;
    const made = git(repo, "bundle", "create", bundle, `refs/heads/${branch}`, "^refs/remotes/origin/main");
    if (!made.ok) return kept(v.verdict, [`bundle not written: ${made.err}`]);
    const ok = git(repo, "bundle", "verify", "-q", bundle);
    if (!ok.ok) return kept(v.verdict, [`bundle didn't verify: ${ok.err}`]);
    undo = `git -C ${q(repo)} fetch ${q(bundle)} ${q(`refs/heads/${branch}:refs/heads/${branch}`)}`;
    lines.push(`bundle ${bundle} written and verified`);
  } else {
    undo = `git -C ${q(repo)} branch ${q(branch)} ${tip}`; // every commit is in main: the name alone is lost
  }
  let ignoredCopy: string | null = null;
  if (f.worktree && f.ignored.length) {
    ignoredCopy = `${base}-ignored`;
    for (const n of f.ignored) cpSync(join(f.worktree, n.replace(/\/$/, "")), join(ignoredCopy, n.replace(/\/$/, "")), { recursive: true, verbatimSymlinks: true });
    lines.push(`git-ignored files copied to ${ignoredCopy}`);
  }
  if (f.worktree) {
    undo += ` && git -C ${q(repo)} worktree add ${q(f.worktree)} ${q(branch)}` + (ignoredCopy ? ` && cp -a ${q(ignoredCopy + "/.")} ${q(f.worktree + "/")}` : "");
    const rm = git(repo, "worktree", "remove", ...(ignoredCopy ? ["--force"] : []), f.worktree);
    if (!rm.ok) return kept(v.verdict, [`worktree not removed: ${rm.err}`], lines);
    lines.push(`worktree ${f.worktree} removed`);
  }
  // refuses when the branch moved since the verdict
  const del = git(repo, "update-ref", "-d", `refs/heads/${branch}`, tip);
  if (!del.ok) return kept(v.verdict, [`branch not deleted: ${del.err}`], lines);
  lines.push(`local branch ${branch} deleted (${tip.slice(0, 7)}); GitHub's copy, if any, stays`);
  appendFileSync(join(DIR, "clear.log"), JSON.stringify({
    when: new Date().toISOString(), repo, branch, tip, worktree: f.worktree, verdict: v.verdict, reasons: v.reasons,
    bundle, ignored: ignoredCopy, undo,
  }) + "\n");
  lines.push(`undo: ${undo}`);
  return { ok: true, verdict: v.verdict, reasons: v.reasons, lines };
}

// ---- undo: the clear log read back, and one clear restored ----

export interface ClearEntry {
  when: string; repo: string; branch: string; tip: string; worktree: string | null; verdict: Verdict; reasons: string[];
  bundle: string | null; ignored: string | null; undo: string; restored?: string; // restored: when it was put back
}

// Every clear in the log, newest first, each marked with when it was restored, if it was.
export function clears(): ClearEntry[] {
  let text = "";
  try { text = readFileSync(join(DIR, "clear.log"), "utf8"); } catch { return []; }
  const all = text.split("\n").filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  const back = new Map(all.filter((e) => e.restoredOf).map((e) => [`${e.repo}\0${e.branch}\0${e.restoredOf}`, e.when as string]));
  return all.filter((e) => !e.restoredOf && e.branch && e.tip)
    .map((e) => ({ ...e, restored: back.get(`${e.repo}\0${e.branch}\0${e.when}`) }))
    .reverse();
}

// Puts one clear back from its log entry's fields (never by running the logged undo line): the branch from
// its bundle (or at its tip, when every commit was in main), then its worktree, then the git-ignored files
// copied aside. Refuses when the branch (at another commit) or the folder exists again, so nothing is
// written over. A branch already back at the logged tip is a restore that stopped half-way: it goes on from
// there.
export function restore(e: ClearEntry): { ok: boolean; lines: string[] } {
  const no = (why: string, lines: string[] = []) => ({ ok: false, lines: [...lines, why] });
  if (e.restored) return no(`${e.branch} was already restored ${e.restored}`);
  if (!git(e.repo, "check-ref-format", "--branch", e.branch).ok || e.branch.startsWith("-")) return no(`not a branch name: ${e.branch}`);
  const now = git(e.repo, "rev-parse", "--verify", "-q", `refs/heads/${e.branch}`);
  const halfWay = now.ok && now.out.trim() === e.tip;
  if (now.ok && !halfWay) return no(`a branch ${e.branch} exists again; nothing restored`);
  if (e.worktree && existsSync(e.worktree)) return no(`${e.worktree} exists again; nothing restored`);
  const lines: string[] = [];
  if (halfWay) lines.push(`branch ${e.branch} already back at ${e.tip.slice(0, 7)}: going on from there`);
  else if (e.bundle) {
    if (!existsSync(e.bundle)) return no(`bundle ${e.bundle} is missing`);
    const f = git(e.repo, "fetch", "-q", e.bundle, `refs/heads/${e.branch}:refs/heads/${e.branch}`);
    if (!f.ok) return no(`branch not restored from ${e.bundle}: ${f.err}`);
  } else {
    const b = git(e.repo, "branch", e.branch, e.tip);
    if (!b.ok) return no(`branch not restored at ${e.tip.slice(0, 7)}: ${b.err}`);
  }
  const tip = git(e.repo, "rev-parse", `refs/heads/${e.branch}`).out.trim();
  if (tip !== e.tip) return no(`branch ${e.branch} came back at ${tip.slice(0, 7)}, not ${e.tip.slice(0, 7)}; left as it is`, lines);
  lines.push(`branch ${e.branch} restored (${tip.slice(0, 7)})`);
  if (e.worktree) {
    const w = git(e.repo, "worktree", "add", "-q", e.worktree, e.branch);
    if (!w.ok) return no(`worktree not added: ${w.err}`, lines);
    lines.push(`worktree ${e.worktree} added`);
    if (e.ignored) {
      if (!existsSync(e.ignored)) return no(`git-ignored files' copy ${e.ignored} is missing`, lines);
      cpSync(e.ignored, e.worktree, { recursive: true, verbatimSymlinks: true });
      lines.push(`git-ignored files copied back from ${e.ignored}`);
    }
  }
  appendFileSync(join(DIR, "clear.log"), JSON.stringify({ when: new Date().toISOString(), repo: e.repo, branch: e.branch, restoredOf: e.when }) + "\n");
  return { ok: true, lines };
}

// Every local branch of every repo with its verdict: the rows the clean-up page lists (#1002).
export function list(owner: number | null = null) {
  return REPOS.filter((r) => existsSync(join(r, ".git"))).flatMap((repo) => {
    const prs = openPrs(repo);
    return git(repo, "for-each-ref", "--format=%(refname:short)", "refs/heads").out.split("\n").filter(Boolean).map((b) => {
      const f = factsOf(repo, b, prs);
      return { repo: real(repo), ...f, ...verdict(f, owner) };
    }).concat(worktreesOf(repo).filter((w) => !w.main && !w.branch).map((w) => ({
      // a worktree on no branch (detached) can't go through the delete step: shown so every leftover is seen
      repo: real(repo), branch: "", main: false, worktree: w.path, issue: issueOf(basename(w.path)), unsaved: [], ignored: [], onlyHere: 0, offMain: 0,
      chat: null, claim: null, verdict: "blocked" as Verdict, reasons: ["on no branch (detached HEAD): look at it by hand"],
    })));
  });
}

// ---- command line ----

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2);
  const flag = (n: string) => { const i = rest.indexOf(n); return i < 0 ? null : rest.splice(i, 2)[1] ?? ""; };
  const ownerArg = flag("--owner");
  const owner = ownerArg === null ? null : /^\d+$/.test(ownerArg) ? Number(ownerArg) : NaN;
  const lookOk = rest.includes("--look-ok") ? (rest.splice(rest.indexOf("--look-ok"), 1), true) : false;
  const say = (s: string) => console.log(`clear: ${s}`);
  if (Number.isNaN(owner)) { console.error("clear: --owner takes an issue number"); process.exit(2); }
  if (cmd === "verdict" && rest.length === 2) {
    const [repo, b] = rest;
    fetchOrigin(repo);
    const v = verdict(factsOf(real(repo), b, openPrs(repo)), owner);
    say(`${b}: ${v.verdict}: ${v.reasons.join("; ")}`);
  } else if (cmd === "list" && !rest.length) {
    for (const r of REPOS) fetchOrigin(r);
    for (const row of list(owner)) console.log(JSON.stringify(row));
  } else if (cmd === "clear" && rest.length === 2) {
    const r = clear(rest[0], rest[1], { owner, lookOk });
    for (const l of r.lines) say(l);
    if (!r.ok) { say(`${rest[1]} kept (${r.verdict}): ${r.reasons.join("; ")}`); process.exit(1); }
  } else if (cmd === "sweep" && !rest.length) {
    for (const repo of REPOS.filter((r) => existsSync(join(r, ".git")))) {
      if (!fetchOrigin(repo)) { say(`${basename(repo)}: GitHub's branches couldn't be refreshed; nothing swept`); continue; }
      const prs = openPrs(repo);
      const merged = mergedHeads(repo);
      const panes = paneDirs();
      if (panes === null) say(`${basename(repo)}: tmux panes couldn't be read, so no worktree is swept this time (branches still are)`);
      for (const b of git(repo, "for-each-ref", "--format=%(refname:short)", "refs/heads").out.split("\n").filter(Boolean)) {
        const f = factsOf(real(repo), b, prs);
        const inMain = git(repo, "merge-base", "--is-ancestor", `refs/heads/${b}`, "refs/remotes/origin/main").ok;
        if (!sweepable(f, { merged, panes, inMain }, owner)) continue;
        const r = clear(repo, b, { owner, fetch: false });
        if (r.ok) say(`${f.worktree ? `worktree ${basename(f.worktree)} and branch` : "branch"} ${b} cleared (${basename(repo)}): ${r.lines.at(-1)}`);
      }
    }
  } else if (cmd === "clears" && !rest.length) {
    for (const e of clears()) console.log(JSON.stringify(e));
  } else if (cmd === "restore" && rest.length === 1) {
    const e = clears().find((x) => x.when === rest[0]);
    if (!e) { say(`no clear logged at ${rest[0]}`); process.exit(2); }
    const r = restore(e);
    for (const l of r.lines) say(l);
    if (!r.ok) process.exit(1);
  } else {
    console.error("usage: clear.ts verdict|clear <repo dir> <branch> [--owner <n>] [--look-ok] · list · sweep [--owner <n>] · clears · restore <when>");
    process.exit(2);
  }
}
