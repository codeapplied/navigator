// The ask-a-chat key (#1003, #998 D1's V3): `a` on a 👀 "needs a look" row of the clean-up page opens a Haiku
// chat in a pane beside the page, given a prepared brief of that row (its raw git and GitHub facts), so it
// can look inside the way the 2026-11-16 chat did: work live? open boxes on its issue? anything only here?
// The chat starts in plan mode (reads only until the job seeker's yes there) and ends its reply with a line
//   VERDICT: safe|keep|blocked — <reason>
// which the page reads back from the chat's saved transcript and shows on the row. The verdict is advice: it
// ticks nothing, and a clear still goes through the delete core (clear.ts) and its re-check (#998 D2).
//
// The chat starts in ~/.cache/cleanup-look/ (its brief in a folder of its own there), never in the row's
// worktree: a live chat there would turn the row ⛔ and hold the worktree. The worktree is given with --add-dir.
// Claude asks once whether to trust that folder, on the first look.
//
//   bun look.ts brief <repo dir> <branch>      print the brief a chat would get; changes nothing
//   bun look.ts verdicts                       every look and the verdict its chat gave, as JSON lines
//
// NAVI_LOOK_DIR moves the briefs and looks.jsonl, NAVI_LOOK_PROJECTS the transcripts' folder; the tests set
// both and pass their own runners, so `bun test` starts no chat, no tmux and no GitHub call.
// Tests: bun test scripts/vm/look.test.ts

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { cloneOf, factsOf, issueOf, openPrs, verdict } from "./clear";

const HOME = process.env.HOME ?? "/home/joy";
// read at each call, so a test (sharing one process with the others) can move them
export const lookDir = () => process.env.NAVI_LOOK_DIR ?? join(HOME, ".cache/cleanup-look");
const projects = () => process.env.NAVI_LOOK_PROJECTS ?? join(HOME, ".claude/projects");
const CLEAR_TS = join(import.meta.dir, "clear.ts");

export type Said = "safe" | "keep" | "blocked";
export interface Look { id: string; repo: string; branch: string; tip: string; session: string; when: string; dir: string }
export interface LookVerdict { said: Said | null; reason: string; stale: boolean; when: string }

// Runs a command and returns its output, "" when it fails; the tests pass their own.
export type Run = (cmd: string[], cwd?: string) => { ok: boolean; out: string };
export const run: Run = (cmd, cwd) => {
  const p = Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  return { ok: p.exitCode === 0, out: p.stdout.toString().trim() };
};

const cap = (t: string, n: number) => {
  const ls = t.split("\n");
  return ls.length > n ? [...ls.slice(0, n), `… ${ls.length - n} more lines`].join("\n") : t;
};
const block = (t: string) => "```\n" + (t || "(none)") + "\n```";

// ---- the brief ----

// Every fact the chat needs, so it barely needs a tool: the rules' verdict, the commits off main with their
// changes, what only this VM holds, and what GitHub says about its PRs and issues.
export function brief(repo: string, branch: string, sh: Run = run, prs = openPrs(repo)): string {
  const git = (...a: string[]) => sh(["git", "-C", repo, ...a]).out;
  const gh = (...a: string[]) => sh(["gh-app", "gh", ...a]);
  const clone = cloneOf(repo);
  const f = factsOf(repo, branch, prs);
  const v = verdict(f);
  const range = [`refs/heads/${branch}`, "^refs/remotes/origin/main"];
  const out: string[] = [];
  out.push(`# Look at ${branch} (${clone === "claude-config" ? "~/.claude" : "navigator"})`, "");
  out.push(`- repo folder: ${repo}`);
  out.push(`- worktree: ${f.worktree ?? "none (a branch only)"}`);
  out.push(`- tip: ${git("log", "-1", "--format=%h %cI %s", `refs/heads/${branch}`)}`);
  out.push(`- on GitHub: ${sh(["git", "-C", repo, "rev-parse", "--verify", "-q", `refs/remotes/origin/${branch}`]).ok ? `yes, origin/${branch} exists` : "no branch of this name on GitHub"}`);
  out.push(`- the rules' verdict: ${v.verdict}: ${v.reasons.join("; ")}`);
  out.push(`- commits not in main: ${f.offMain}; of those only on this VM: ${f.onlyHere}`, "");

  out.push("## Commits not in main (newest first; `+` not in main by patch, `-` same change already in main)", "");
  const cherry = new Map(git("cherry", "refs/remotes/origin/main", `refs/heads/${branch}`).split("\n").filter(Boolean).map((l) => [l.slice(2, 9), l[0]]));
  const log = git("log", "--format=%H %ad %s", "--date=short", ...range).split("\n").filter(Boolean)
    .map((l) => `${cherry.get(l.slice(0, 7)) ?? "?"} ${l.slice(0, 7)} ${l.slice(41)}`).join("\n");
  out.push(block(cap(log, 40)), "");
  out.push("## What those commits change, against main", "");
  out.push(block(cap(git("diff", "--stat", "refs/remotes/origin/main..." + `refs/heads/${branch}`), 40)), "");
  // a squash merge lands a branch's change in main under another commit, which `git cherry` can't see: each
  // file compared as it is now in both says whether main already holds it
  const files = git("diff", "--name-only", "refs/remotes/origin/main..." + `refs/heads/${branch}`).split("\n").filter(Boolean);
  const same = files.map((p) => {
    const inMain = sh(["git", "-C", repo, "cat-file", "-e", `refs/remotes/origin/main:${p}`]).ok;
    const inBranch = sh(["git", "-C", repo, "cat-file", "-e", `refs/heads/${branch}:${p}`]).ok;
    if (!inBranch) return `${inMain ? "still in main" : "gone from both"}: ${p} (the branch deletes it)`;
    if (!inMain) return `not in main: ${p}`;
    return `${sh(["git", "-C", repo, "diff", "--quiet", "refs/remotes/origin/main", `refs/heads/${branch}`, "--", p]).ok ? "identical in main" : "differs from main"}: ${p}`;
  });
  out.push("## Each of those files, as main holds it today", "", block(cap(same.join("\n"), 40)), "");

  if (f.worktree) {
    out.push("## In the worktree", "");
    out.push(`Not committed (git status):`, block(cap(f.unsaved.join("\n"), 30)), "");
    out.push(`Git-ignored, which no commit or push saves (size, name):`);
    out.push(block(f.ignored.map((n) => sh(["du", "-sh", join(f.worktree!, n)]).out.replace(f.worktree! + "/", "")).join("\n")));
    for (const n of f.ignored.filter((x) => x.endsWith("/"))) {
      out.push(`Files in ${n}:`, block(cap(sh(["find", join(f.worktree, n), "-type", "f", "-printf", "%TY-%Tm-%Td %s %P\\n"]).out, 20)));
    }
    out.push("");
  }

  out.push("## GitHub", "");
  const pr = gh("pr", "list", "--repo", `codeapplied/${clone}`, "--head", branch, "--state", "all", "--json", "number,title,state,mergedAt,url", "--jq", '.[] | "#\\(.number) \\(.state) \\(.mergedAt // "") \\(.title)"');
  out.push(`PRs from this branch, any state:`, block(pr.ok ? pr.out : "(GitHub couldn't be read)"), "");
  const issues = new Set<number>();
  const own = issueOf(branch);
  if (own) issues.add(own);
  for (const m of git("log", "--format=%s%n%b", ...range).matchAll(/#(\d{2,5})\b/g)) issues.add(Number(m[1]));
  for (const n of [...issues].slice(0, 6)) {
    const i = gh("issue", "view", String(n), "--repo", "codeapplied/navigator", "--json", "state,title,body", "--jq", '"\\(.state) \\(.title)\n\\(.body)"');
    if (!i.ok) { out.push(`Issue #${n}: couldn't be read`, ""); continue; }
    const [head, ...body] = i.out.split("\n");
    const open = body.filter((l) => /^\s*- \[ \]/.test(l) && !/~~/.test(l));
    out.push(`Issue #${n}: ${head}; open boxes: ${open.length}`, ...(open.length ? [block(cap(open.join("\n"), 10))] : []), "");
  }
  if (!own) {
    const words = branch.replace(/[-_/]+/g, " ");
    const s = gh("issue", "list", "--repo", "codeapplied/navigator", "--state", "all", "--search", words, "--limit", "5", "--json", "number,state,title", "--jq", '.[] | "#\\(.number) \\(.state) \\(.title)"');
    out.push(`Issues found by its name's words (${words}):`, block(s.ok ? s.out : "(GitHub couldn't be read)"), "");
  }
  return out.join("\n");
}

// What the chat is told, beside the brief.
export function prompt(briefPath: string, repo: string, branch: string, worktree: string | null): string {
  return [
    `You look at one leftover branch for the job seeker's clean-up page: ${branch} in ${repo}.`,
    `Read the brief first: ${briefPath}. It holds the git and GitHub facts; read inside ${worktree ?? "the repo"} only when the brief leaves something open.`,
    `Answer three things in plain words: is the work live (an open PR, an open issue still building it)? Are there open boxes on its issue? Is anything only here (commits on no GitHub branch and not in main, git-ignored files worth keeping)?`,
    `Clearing deletes this VM's copy only: GitHub's branch, if any, stays, and a git bundle of its commits is saved first, so a clear can be undone.`,
    `You change nothing. Clearing happens on the clean-up page, where the job seeker ticks the row. If they ask you here to clear it, the only way is, after their yes: bun ${CLEAR_TS} clear ${repo} ${branch} --look-ok`,
    `End every answer with one line, exactly: VERDICT: safe|keep|blocked — <one-line reason>`,
    `safe: clearing loses nothing (the work is merged, or there is nothing worth keeping). keep: work not done or worth keeping, leave it for now. blocked: someone is working on it, never clear.`,
  ].join("\n");
}

// ---- opening the chat ----

const key = (repo: string, branch: string) => `${repo}\0${branch}`;
const shq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

// Writes the brief and the look's record, then opens the chat: split beside `pane` (the page's own pane), or,
// from the Work map's pop-up, which no pane can sit beside, a new window holding the page, on this row, with
// the chat beside it. Returns the record, or why it didn't open.
export function ask(repo: string, branch: string, where: { pane?: string; client?: string }, sh: Run = run, made = brief(repo, branch, sh)): Look | string {
  const id = `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}-${basename(repo) === ".claude" ? "claude" : "navigator"}-${branch.replace(/[^A-Za-z0-9._-]/g, "_")}`;
  const dir = join(lookDir(), id);
  mkdirSync(dir, { recursive: true });
  const briefPath = join(dir, "brief.md");
  writeFileSync(briefPath, made);
  const session = crypto.randomUUID();
  const wt = factsOf(repo, branch, []).worktree;
  // the pane's shell may not have ~/.local/bin on PATH
  const bin = existsSync(join(HOME, ".local/bin/claude")) ? join(HOME, ".local/bin/claude") : "claude";
  const claude = ["CLAUDE_PANE=1", bin, "--model", "haiku", "--permission-mode", "plan", "--session-id", session,
    "--add-dir", repo, ...(wt ? ["--add-dir", wt] : []), "--append-system-prompt", prompt(briefPath, repo, branch, wt),
    `Look at ${branch}: read the brief and give your verdict.`].map((a, i) => (i === 0 ? a : shq(a))).join(" ");  let besidePane = where.pane;
  if (!besidePane) {
    const sess = sh(["tmux", "display", "-p", "-c", where.client ?? "", "#{session_id}"]);
    if (!sess.ok || !sess.out) return "no tmux client to open the chat on";
    const page = `${process.execPath} ${shq(join(import.meta.dir, "cleanup.ts"))} run --select ${shq(`${repo}:${branch}`)}`;
    const w = sh(["tmux", "new-window", "-P", "-F", "#{pane_id}", "-t", `${sess.out}:`, "-n", "clean-up", "-c", HOME, page]);
    if (!w.ok) return "the page's window didn't open";
    besidePane = w.out;
  }
  // every look starts in the one folder, so Claude's "trust this folder?" is asked on the first look only
  const c = sh(["tmux", "split-window", "-h", "-d", "-P", "-F", "#{pane_id}", "-t", besidePane, "-c", lookDir(), claude]);
  if (!c.ok) return "the chat's pane didn't open";
  const look: Look = { id, repo, branch, tip: sh(["git", "-C", repo, "rev-parse", `refs/heads/${branch}`]).out, session, when: new Date().toISOString(), dir };
  appendFileSync(join(lookDir(), "looks.jsonl"), JSON.stringify(look) + "\n");
  return look;
}

// ---- reading the verdict back ----

// a word followed by | or a reason in <...> is the template restated, not a verdict
export const VERDICT = /^\s*\**VERDICT:?\**\s*(safe|keep|blocked)(?![|\w])(?!.*<[^>]*>\s*$)\s*[—–:-]*\s*(.*)$/gim;

// The last VERDICT line the chat wrote, from its transcript (~/.claude/projects/<its folder>/<session>.jsonl).
export function saidIn(session: string): { said: Said; reason: string } | null {
  let path = "";
  try { path = readdirSync(projects()).map((d) => join(projects(), d, `${session}.jsonl`)).find((p) => existsSync(p)) ?? ""; } catch { return null; }
  if (!path) return null;
  let last: { said: Said; reason: string } | null = null;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line.includes("VERDICT")) continue;
    let e: { type?: string; message?: { content?: unknown } };
    try { e = JSON.parse(line); } catch { continue; }
    if (e.type !== "assistant" || !Array.isArray(e.message?.content)) continue;
    for (const part of e.message!.content as { type: string; text?: string }[]) {
      if (part.type !== "text" || !part.text) continue;
      for (const m of part.text.matchAll(VERDICT)) last = { said: m[1].toLowerCase() as Said, reason: m[2].trim() };
    }
  }
  return last;
}

export function looks(): Look[] {
  try {
    return readFileSync(join(lookDir(), "looks.jsonl"), "utf8").split("\n").filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  } catch { return []; }
}

// The newest look per row with what its chat said; stale once the branch moved since the look.
export function verdicts(tipOf: (repo: string, branch: string) => string = (r, b) => run(["git", "-C", r, "rev-parse", "-q", "--verify", `refs/heads/${b}`]).out): Map<string, LookVerdict> {
  const newest = new Map<string, Look>();
  for (const l of looks()) newest.set(key(l.repo, l.branch), l);
  const out = new Map<string, LookVerdict>();
  for (const [k, l] of newest) {
    const s = saidIn(l.session);
    out.set(k, { said: s?.said ?? null, reason: s?.reason ?? "the chat hasn't given its verdict yet", stale: tipOf(l.repo, l.branch) !== l.tip, when: l.when });
  }
  return out;
}
export const lookKey = key;

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "brief" && rest.length === 2) console.log(brief(rest[0], rest[1]));
  else if (cmd === "verdicts" && !rest.length) for (const [k, v] of verdicts()) console.log(JSON.stringify({ row: k.replace("\0", ":"), ...v }));
  else { console.error("usage: look.ts brief <repo dir> <branch> | verdicts"); process.exit(2); }
}
