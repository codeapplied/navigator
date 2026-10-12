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
