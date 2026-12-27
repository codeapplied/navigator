// The review companion's only command (#1372, #1379): fixed read actions on the case checkout, every argument
// checked, every option refused, so the agent's Bash can read and never write. The runner sets the checkout and
// base in the environment; the agent can't change them, since its permission matches only commands that start
// with read.sh. Runs through read.sh, from this repo's own folder: never from the checkout, whose bunfig.toml or
// .env would run its own code.
//
//   read.sh files                    the files the PR changes
//   read.sh diff [<path>]            the PR's diff, whole or for one file
//   read.sh show <rev> [<path>]      a commit (message and patch), or a file as it stood at <rev>
//   read.sh log <path> [<n>]         the last n commits (default 15) that touched a file
//   read.sh trace <path> <start>,<end>   scripts/trace.ts on those lines at the PR head
//   read.sh facts <id>[,<id>...]     the Portfolio Facts' statements, read-only
// Tests: bun test scripts/review-companion

import { Database } from "bun:sqlite";
import { realpathSync } from "node:fs";
import { join } from "node:path";

const HERE = join(import.meta.dir, "../..");
const PORTFOLIO = process.env.COMPANION_PORTFOLIO ?? "/home/joy/navigator-data/portfolio.db";

const REV = /^(HEAD|[0-9a-f]{7,40})(~\d{1,3}|\^)?$/;
const RANGE = /^\d{1,6},\d{1,6}$/;
const IDS = /^\d{1,7}(,\d{1,7}){0,49}$/;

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
    case "log": {
      if (!args.length || args.length > 2) throw new Error("log takes a path and an optional count");
      const n = args[1] ?? "15";
      if (!/^\d{1,3}$/.test(n)) throw new Error(`refused count: ${n}`);
      return [...safe, "log", `-n${n}`, "--format=%h %ad %s%n%b", "--date=short", "HEAD", "--", checkPath(args[0])];
    }
  }
  throw new Error(`unknown action: ${action} (files, diff, show, log, trace, facts)`);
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

function run(cmd: string[], cwd: string): string {
  const r = Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe", env: safeEnv() });
  if (r.exitCode !== 0) throw new Error(r.stderr.toString().trim().slice(0, 400) || `${cmd[0]} exited ${r.exitCode}`);
  return r.stdout.toString();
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

export function main(argv: string[], env = process.env): string {
  const repo = env.COMPANION_REPO;
  const base = env.COMPANION_BASE;
  if (!repo || !base || !REV.test(base)) throw new Error("COMPANION_REPO and COMPANION_BASE are not set: the runner sets them");
  const [action, ...args] = argv;
  if (action === "facts") { if (args.length !== 1) throw new Error("facts takes one comma-separated list"); return facts(args[0]); }
  if (action === "trace") {
    if (args.length !== 2 || !RANGE.test(args[1])) throw new Error("trace takes a path and <start>,<end>");
    return run(["bun", "--no-env-file", join(HERE, "scripts/trace.ts"), inside(repo, args[0]), args[1]], HERE);
  }
  return run(["git", "-C", repo, ...gitArgs(action ?? "", args, base)], HERE);
}

if (import.meta.main) {
  try { process.stdout.write(main(process.argv.slice(2))); }
  catch (e) { console.error(`read.sh: ${(e as Error).message}`); process.exit(2); }
}
