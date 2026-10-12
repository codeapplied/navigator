// Where the live databases sit (ADR 0009): one shared folder outside the repo,
// so every session and worktree reads and writes the same copy, and git never
// has to merge two copies of a database. NAVIGATOR_DATA overrides it; tests
// point it at a temp folder.
import { Database } from "bun:sqlite";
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
