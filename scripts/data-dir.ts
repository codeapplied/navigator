// Where the live databases sit (ADR 0009): one shared folder outside the repo,
// so every session and worktree reads and writes the same copy, and git never
// has to merge two copies of a database. NAVIGATOR_DATA overrides it; tests
// point it at a temp folder.
import { Database } from "bun:sqlite";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { basename } from "node:path";
import { join } from "node:path";

export const DATA_DIR = process.env.NAVIGATOR_DATA ?? "/home/joy/navigator-data";
export const NAVIGATOR_DB = join(DATA_DIR, "navigator.db");
export const PORTFOLIO_DB = join(DATA_DIR, "portfolio.db");
export const FREELANCE_DB = join(DATA_DIR, "freelance.db");

// Another session may be writing: wait this long for its write to finish
// instead of failing with "database is locked".
export const BUSY_TIMEOUT_MS = 5000;

export function openDb(path: string, options?: { readonly?: boolean; create?: boolean }): Database {
  const db = options ? new Database(path, options) : new Database(path);
  db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
  return db;
}

// Schema changes reach the live databases before the code that uses them is
// merged (ADR 0009), so a migration may only add: every table and column, and
// every row, that existed before must still exist after. Take a snapshot
// before migrating and check it inside the same transaction, so a migration
// that drops anything rolls back.
export type SchemaSnapshot = Record<string, { columns: string[]; rows: number }>;

export function schemaSnapshot(db: Database): SchemaSnapshot {
  const out: SchemaSnapshot = {};
  const tables = db.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
  for (const { name } of tables) {
    const columns = (db.query(`PRAGMA table_info("${name}")`).all() as { name: string }[]).map((c) => c.name);
    const rows = (db.query(`SELECT COUNT(*) AS n FROM "${name}"`).get() as { n: number }).n;
    out[name] = { columns, rows };
  }
  return out;
}

export function assertNothingRemoved(before: SchemaSnapshot, db: Database): void {
  const after = schemaSnapshot(db);
  const lost: string[] = [];
  for (const [table, b] of Object.entries(before)) {
    const a = after[table];
    if (!a) { lost.push(`table ${table}`); continue; }
    for (const c of b.columns) if (!a.columns.includes(c)) lost.push(`column ${table}.${c}`);
    if (a.rows < b.rows) lost.push(`${b.rows - a.rows} row(s) of ${table}`);
  }
  if (lost.length) throw new Error(`a migration may only add; it removed ${lost.join(", ")}`);
}

// Drafts (#774): one folder per issue or Job under the data folder, so a chat
// ending or a worktree being removed cannot delete them, and two chats never
// share a name. NAVIGATOR_DRAFTS overrides the root; bun test points it at a
// temp folder (test-setup.ts) so no test touches the live Drafts.
export const DRAFTS_DIR = process.env.NAVIGATOR_DRAFTS ?? join(DATA_DIR, "drafts");

const DRAFT_TARGET = /^(issue|job)-\d+$/;

/** `issue-<n>` for a chat working an issue, `job-<application id>` for a Job's Documents. */
export function draftTarget(kind: "issue" | "job", id: number | string): string {
  const target = `${kind}-${id}`;
  if (!DRAFT_TARGET.test(target)) throw new Error(`a Drafts folder is issue-<n> or job-<application id>; got ${target}`);
  return target;
}

/** The folder one issue's or Job's Drafts live in. */
export function draftsFolder(target: string, root = DRAFTS_DIR): string {
  if (!DRAFT_TARGET.test(target)) throw new Error(`a Drafts folder is issue-<n> or job-<application id>; got ${target}`);
  return join(root, target);
}

/**
 * Removes one Draft after finalize or send: its own files (`<name>.*`), the
 * Resume outcomes file once nothing else is left beside it, and the folder once
 * it is empty. Other unsent Drafts in the folder stay. The data repo's history
 * keeps what was removed (data-snapshot.ts).
 */
export function removeDraft(folder: string, name: string): void {
  if (!existsSync(folder)) return;
  const stem = name.replace(/\.[^.]+$/, "");
  for (const f of readdirSync(folder)) if (f.replace(/\.[^.]+$/, "") === stem && !f.endsWith(".outcomes.json")) rmSync(`${folder}/${f}`, { force: true });
  tidyDraftsFolder(folder);
}

/**
 * Removes a Drafts folder holding nothing but outcomes files. A Job's
 * Suggestion answers (suggestions.outcomes.json, #1010) keep it: the review
 * page reads them back, so a send must not reset the job seeker's answers.
 */
export function tidyDraftsFolder(folder: string): void {
  if (existsSync(folder) && readdirSync(folder).every((f) => f.endsWith(".outcomes.json") && f !== "suggestions.outcomes.json")) rmSync(folder, { recursive: true, force: true });
}

/** removeDraft() for a send: the Draft is named by the Document's file, or by `draft` when its name differs. */
export function removeSentDraft(target: string, name: string | null | undefined, root = DRAFTS_DIR): void {
  if (name) removeDraft(draftsFolder(target, root), basename(name));
}

/** The target a chat works on, read from its worktree's folder name (`issue-<n>-<slug>`); null elsewhere. */
export function draftTargetOfCwd(cwd = process.cwd()): string | null {
  const m = /\/\.claude\/worktrees\/issue-(\d+)-/.exec(cwd);
  return m ? `issue-${m[1]}` : null;
}
