// The PR reviewers' only shell command (#1382, restored from #1379's companion wrapper, PR #1377): fixed read
// actions on the PR's checkout, every argument checked, every option refused, so the three review agents can read
// and never write. guard.ts, a PreToolUse hook in each agent file, refuses every other Bash command.
//
//   read.sh <repo> files                    the files the PR changes
//   read.sh <repo> diff [<path>]            the PR's diff, whole or for one file
//   read.sh <repo> show <rev> [<path>]      a commit (message and patch), or a file as it stood at <rev>
//   read.sh <repo> log <path> [<n>]         the last n commits (default 15) that touched a file
//   read.sh <repo> trace <path> <start>,<end>   scripts/trace.ts on those lines at the PR head
//   read.sh <repo> grep <word> [<word>...]   lines at the PR head holding those words as one phrase (fixed text,
//                                           any case), at most 200; this setup has no Grep tool for the agents
//   read.sh <repo> facts <id>[,<id>...]     the Portfolio Facts' statements, read-only
//
// <repo> is `here` (the navigator checkout this file sits in), `claude-wt/<branch>` (a claude-config worktree
// under ~/claude-wt) or `live-claude` (the live ~/.claude, to find a rule stated elsewhere). The PR is HEAD; its base is `git merge-base origin/main HEAD`, worked out here, so no word
// the agent sends sets it. The reviewers' own files come from the branch under review (Claude Code loads agents
// from the session's checkout), so this fence stops a review from writing, not a PR from changing its reviewer.
// Tests: bun test scripts/review

import { Database } from "bun:sqlite";
import { realpathSync } from "node:fs";
import { join } from "node:path";

export const HERE = join(import.meta.dir, "../..");
const CLAUDE_WT = process.env.REVIEW_CLAUDE_WT ?? "/home/joy/claude-wt";
const LIVE_CLAUDE = process.env.REVIEW_LIVE_CLAUDE ?? "/home/joy/.claude";
const PORTFOLIO = process.env.REVIEW_PORTFOLIO ?? "/home/joy/navigator-data/portfolio.db";

const REV = /^(HEAD|[0-9a-f]{7,40})(~\d{1,3}|\^)?$/;
const RANGE = /^\d{1,6},\d{1,6}$/;
const IDS = /^\d{1,7}(,\d{1,7}){0,49}$/;
const BRANCH = /^[a-z0-9][a-z0-9._-]{0,80}$/;

export function checkPath(p: string | undefined): string {
  if (!p) throw new Error("a path is needed");
  if (p.startsWith("-") || p.startsWith("/") || p.includes("\0") || p.split("/").includes("..") || /[:*?[\]\\]/.test(p))
    throw new Error(`refused path: ${p} (a path inside the checkout, no options)`);
  return p;
}

export function checkRev(r: string | undefined): string {
  if (!r || !REV.test(r)) throw new Error(`refused revision: ${r ?? "(none)"} (HEAD or a commit hash)`);
  return r;
}

// The checkout a <repo> word names: this one, or a claude-config worktree by its branch folder.
export function repoOf(word: string | undefined, here = HERE, claudeWt = CLAUDE_WT): string {
  if (word === "here") return here;
  if (word === "live-claude") return LIVE_CLAUDE;
  const m = word?.match(/^claude-wt\/(.+)$/);
  if (m && BRANCH.test(m[1]) && !m[1].includes("..")) return join(claudeWt, m[1]);
  throw new Error(`refused repo: ${word ?? "(none)"} (here, claude-wt/<branch> or live-claude)`);
}

// The git command each action runs. Options are fixed here; no word the agent sends becomes an option.
export function gitArgs(action: string, args: string[], base: string): string[] {
  const safe = ["--no-pager", "-c", "core.pager=cat", "-c", "diff.external=", "-c", "core.fsmonitor=false"];
  const noDrivers = ["--no-ext-diff", "--no-textconv"];
  switch (action) {
    case "files":
      if (args.length) throw new Error("files takes no arguments");
      return [...safe, "diff", ...noDrivers, "--name-only", base, "HEAD"];
    case "diff":
      if (args.length > 1) throw new Error("diff takes at most one path");
      return [...safe, "diff", ...noDrivers, base, "HEAD", ...(args.length ? ["--", checkPath(args[0])] : [])];
    case "show": {
      if (!args.length || args.length > 2) throw new Error("show takes a revision and an optional path");
      const rev = checkRev(args[0]);
      return args.length === 2 ? [...safe, "show", `${rev}:${checkPath(args[1])}`] : [...safe, "show", ...noDrivers, "--stat", "--patch", rev];
    }
    case "grep": {
      const phrase = args.join(" ");
      if (!args.length || phrase.length > 120 || /[\0\n]/.test(phrase)) throw new Error("grep takes one to a few words, at most 120 characters");
      return [...safe, "grep", "-n", "-I", "-i", "-F", "--no-color", "-e", phrase, "HEAD", "--"];
    }
    case "log": {
      if (!args.length || args.length > 2) throw new Error("log takes a path and an optional count");
      const n = args[1] ?? "15";
      if (!/^\d{1,3}$/.test(n)) throw new Error(`refused count: ${n}`);
      return [...safe, "log", `-n${n}`, "--format=%h %ad %s%n%b", "--date=short", "HEAD", "--", checkPath(args[0])];
    }
  }
  throw new Error(`unknown action: ${action} (files, diff, show, log, grep, trace, facts)`);
}

// Every git this wrapper starts, trace.ts's included, inherits this: no bare repository found by discovery, so a
// bare repo committed inside a reviewed branch can't lend git its config (a core.fsmonitor command, #1379), and no
// fsmonitor at all.
export function safeEnv(): Record<string, string> {
  return {
    PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: process.env.HOME ?? "/home/joy",
    GIT_CONFIG_COUNT: "2", GIT_CONFIG_KEY_0: "safe.bareRepository", GIT_CONFIG_VALUE_0: "explicit",
    GIT_CONFIG_KEY_1: "core.fsmonitor", GIT_CONFIG_VALUE_1: "false",
  };
}

// The file, resolved through any symlink, must sit inside the checkout.
export function inside(repo: string, path: string): string {
  const full = join(repo, checkPath(path));
  let real: string;
  try { real = realpathSync(full); } catch { throw new Error(`no such file at the PR head: ${path}`); }
  if (!real.startsWith(realpathSync(repo) + "/")) throw new Error(`refused path: ${path} (it leads outside the checkout)`);
  return real;
}

// Every command this wrapper starts goes through here, with safeEnv. spawn is swappable so a test can see the env.
export let spawn = (cmd: string[], cwd: string, env: Record<string, string>) => Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe", env });
export function setSpawn(s: typeof spawn) { spawn = s; }

function run(cmd: string[], cwd: string): string {
  const r = spawn(cmd, cwd, safeEnv());
  if (r.exitCode !== 0) throw new Error(r.stderr.toString().trim().slice(0, 400) || `${cmd[0]} exited ${r.exitCode}`);
  return r.stdout.toString();
}

// The commit the PR starts from. A checkout with no origin/main stops loudly: a diff against a guess is no review.
export function baseOf(repo: string): string {
  const base = run(["git", "-C", repo, "merge-base", "origin/main", "HEAD"], repo).trim();
  if (!REV.test(base)) throw new Error(`no merge base with origin/main in ${repo}`);
  return base;
}

export function facts(ids: string, file = PORTFOLIO): string {
  if (!IDS.test(ids)) throw new Error(`refused fact ids: ${ids} (numbers, comma-separated)`);
  const db = new Database(file, { readonly: true });
  try {
    const list = ids.split(",").map(Number);
    const rows = db.query(`SELECT id, status, statement FROM fact WHERE id IN (${list.map(() => "?").join(",")})`).all(...list) as { id: number; status: string; statement: string }[];
    return (rows.map((r) => `${r.id} [${r.status}] ${r.statement}`).join("\n") || "no such facts") + "\n";
  } finally { db.close(); }
}

export function main(argv: string[], opts: { here?: string; claudeWt?: string } = {}): string {
  const [word, action, ...args] = argv;
  const repo = repoOf(word, opts.here ?? HERE, opts.claudeWt ?? CLAUDE_WT);
  if (action === "facts") { if (args.length !== 1) throw new Error("facts takes one comma-separated list"); return facts(args[0]); }
  if (action === "trace") {
    if (args.length !== 2 || !RANGE.test(args[1])) throw new Error("trace takes a path and <start>,<end>");
    return run(["bun", "--no-env-file", join(HERE, "scripts/trace.ts"), inside(repo, args[0]), args[1]], HERE);
  }
  gitArgs(action ?? "", args, "0000000"); // checks every argument before any git runs
  if (action === "grep") {
    const r = spawn(["git", "-C", repo, ...gitArgs("grep", args, "0000000")], repo, safeEnv());
    if (r.exitCode === 1) return "no match\n"; // git grep exits 1 when nothing matches
    if (r.exitCode !== 0) throw new Error(r.stderr.toString().trim().slice(0, 400) || `git grep exited ${r.exitCode}`);
    const lines = r.stdout.toString().split("\n").filter(Boolean);
    return lines.slice(0, 200).join("\n") + (lines.length > 200 ? `\n... ${lines.length - 200} more lines: use a longer phrase\n` : "\n");
  }
  return run(["git", "-C", repo, ...gitArgs(action ?? "", args, baseOf(repo))], repo);
}

if (import.meta.main) {
  try { process.stdout.write(main(process.argv.slice(2))); }
  catch (e) { console.error(`read.sh: ${(e as Error).message}`); process.exit(2); }
}
