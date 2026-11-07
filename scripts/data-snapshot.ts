// The live databases' history (ADR 0009). The data folder is its own git repo
// (private GitHub repo codeapplied/navigator-data): this writes a readable
// text copy of each database (sqlite3 .dump, one consistent read) to
// history/<name>.sql, and commits and pushes it when anything changed. The
// end-of-turn hook (~/.claude/hooks/data-snapshot.sh) runs it, so every turn
// that wrote a database leaves a commit on GitHub. drafts/ (Drafts, one folder
// per issue or Job, #774) is committed and pushed with it, so a Draft emptied
// after finalize or send stays in the repo's history.
//
// Run: bun scripts/data-snapshot.ts            snapshot now (no-op when nothing changed)
//      bun scripts/data-snapshot.ts restore <name>
//        rebuilds <name>.db from history/<name>.sql as <name>.restored.db in
//        the data folder; swapping it in is the job seeker's call.
import { existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA_DIR } from "./data-dir";

export const NAMES = ["navigator", "portfolio", "freelance"] as const;
// What a snapshot commits: the text copies, the Drafts, and the decision log (#822).
const TRACKED = ["history", "drafts", "decision-log.md"];

function run(cmd: string[], cwd: string, stdin?: string): string {
  const r = Bun.spawnSync(cmd, { cwd, stdin: stdin === undefined ? undefined : Buffer.from(stdin) });
  if (r.exitCode !== 0) throw new Error(`${cmd.join(" ")} failed: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}

export type SnapshotResult = { changed: string[]; commit: string | null; pushed: boolean };

/** Pushes `branch` of the data folder to origin. */
export type Pusher = (dir: string, branch: string) => void;

// The GitHub app pushes, so the VM holds no key to the history (#353).
const GH_APP = "/home/joy/.local/bin/gh-app";
export const pushWithApp: Pusher = (dir, branch) => {
  run([GH_APP, "git", "push", "navigator-data", "origin", branch], dir);
};

/** Dumps each database, commits history/ if it changed, and pushes when a remote exists. */
export function snapshot(dir = DATA_DIR, now = new Date(), push: Pusher = pushWithApp): SnapshotResult {
  if (!existsSync(join(dir, ".git"))) throw new Error(`${dir} is not a git repo: the history has nowhere to go`);
  mkdirSync(join(dir, "history"), { recursive: true });
  mkdirSync(join(dir, "drafts"), { recursive: true });
  for (const name of NAMES) {
    const db = join(dir, `${name}.db`);
    if (!existsSync(db)) continue;
    writeFileSync(join(dir, "history", `${name}.sql`), run(["sqlite3", "-readonly", db, ".dump"], dir));
  }
  const changed = run(["git", "status", "--porcelain", "--untracked-files=all", "--", ...TRACKED], dir).split("\n").filter(Boolean).map((l) => l.slice(3));
  let commit: string | null = null;
  if (changed.length) {
    // git add refuses a path that matches nothing: a log not yet written.
    run(["git", "add", "-A", "--", ...TRACKED.filter((p) => existsSync(join(dir, p)) || changed.includes(p))], dir);
    const ist = new Date(now.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
    run(["git", "commit", "-q", "-m", `Snapshot ${ist} IST: ${[...new Set(changed.map((f) => (f.startsWith("drafts/") ? "drafts" : f.replace(/^history\//, ""))))].join(", ")}`], dir);
    commit = run(["git", "rev-parse", "--short", "HEAD"], dir).trim();
  }
  // Push whenever a commit hasn't reached GitHub yet, including one an
  // earlier push failed on.
  const hasRemote = run(["git", "remote"], dir).trim().length > 0;
  const unpushed = hasRemote && Number(run(["git", "rev-list", "--count", "HEAD", "--not", "--remotes"], dir).trim()) > 0;
  if (unpushed) {
    // The app's push leaves origin/<branch> where it was, so it is moved to
    // the commit pushed here; otherwise every turn would count as unpushed.
    const branch = run(["git", "symbolic-ref", "--short", "HEAD"], dir).trim();
    const head = run(["git", "rev-parse", "HEAD"], dir).trim();
    push(dir, branch);
    run(["git", "update-ref", `refs/remotes/origin/${branch}`, head], dir);
  }
  return { changed, commit, pushed: unpushed };
}

/** Rebuilds a database from its text copy, beside the live one. */
export function restore(name: string, dir = DATA_DIR): string {
  if (!(NAMES as readonly string[]).includes(name)) throw new Error(`unknown database ${name}: one of ${NAMES.join(", ")}`);
  const sql = join(dir, "history", `${name}.sql`);
  if (!existsSync(sql)) throw new Error(`no history for ${name} at ${sql}`);
  const out = join(dir, `${name}.restored.db`);
  rmSync(out, { force: true });
  run(["sqlite3", out], dir, `.read ${sql}\n`);
  if (!statSync(out).size) throw new Error(`restore produced an empty ${out}`);
  return out;
}

if (import.meta.main) {
  const [cmd, name] = process.argv.slice(2);
  if (cmd === "restore") {
    console.log(`restored ${name} to ${restore(name)}`);
  } else {
    const r = snapshot();
    console.log(r.commit ? `data snapshot ${r.commit}: ${r.changed.join(", ")}${r.pushed ? ", pushed" : ", not pushed (no remote)"}` : "data snapshot: no change");
  }
}
