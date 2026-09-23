// Applies any table/view/trigger schema.ts's SCHEMA_SQL defines that the real
// portfolio.db is missing -- additive only, idempotent, safe to re-run.
//
// Exists because init.ts refuses to run against an existing file: once
// portfolio.db is created, nothing else brings it back in sync with a later
// schema.ts change. Fixes issue #34's finding -- portfolio.db was created
// before schema.ts added builder_experience and builder_attribute_evidence
// (issue #29) -- and is meant to absorb the next one too, not just this pair.
//
// Each name below is checked against sqlite_master; if present, it's left
// alone (this never alters or drops anything that already exists, only adds
// what's missing). Its CREATE statement is extracted from schema.ts's own
// SCHEMA_SQL by name, not retyped here, so it can't drift out of sync with
// the single source of truth.
//
// Run: bun scripts/portfolio/migrate.ts
import { Database } from "bun:sqlite";
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { SCHEMA_SQL } from "./schema";

const ROOT = process.env.PORTFOLIO_APPLY_ROOT ?? join(import.meta.dir, "..", "..");
const DB_PATH = join(ROOT, "portfolio", "portfolio.db");
const BACKUP_DIR = join(ROOT, "data", "backups");
const MAX_BACKUPS = 20;

// Add a name here whenever schema.ts gains a table/view/trigger and a real
// db might already exist without it.
const TRACKED_NAMES = ["builder_experience", "builder_attribute_evidence", "builder_fact_experience"];

// Non-greedy up to the first ';' -- correct for a CREATE VIEW/TABLE (one
// statement, one terminating semicolon), but would truncate a CREATE TRIGGER
// early (its BEGIN...END body has semicolons of its own). Fine for
// TRACKED_NAMES today (views only); a tracked trigger would need this
// extended to match through its closing "END;" instead.
function extractStatement(name: string): string {
  const m = SCHEMA_SQL.match(new RegExp(`CREATE (?:TABLE|VIEW|TRIGGER) ${name}\\b[\\s\\S]*?;`, "m"));
  if (!m) throw new Error(`${name} is in TRACKED_NAMES but no CREATE statement for it was found in schema.ts's SCHEMA_SQL`);
  return m[0];
}

if (!existsSync(DB_PATH)) throw new Error(`${DB_PATH} does not exist -- run init.ts first`);

const db = new Database(DB_PATH);
const existing = new Set((db.query("SELECT name FROM sqlite_master").all() as { name: string }[]).map((r) => r.name));
const missing = TRACKED_NAMES.filter((name) => !existing.has(name));

if (!missing.length) {
  console.log("nothing to migrate -- portfolio.db already has every name in TRACKED_NAMES.");
  db.close();
} else {
  mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  copyFileSync(DB_PATH, join(BACKUP_DIR, `portfolio-${stamp}.db`));
  const backups = readdirSync(BACKUP_DIR)
    .filter((f) => f.startsWith("portfolio-") && f.endsWith(".db"))
    .map((f) => ({ f, t: statSync(join(BACKUP_DIR, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const stale of backups.slice(MAX_BACKUPS)) unlinkSync(join(BACKUP_DIR, stale.f));

  for (const name of missing) {
    db.exec(extractStatement(name));
    console.log(`created ${name}`);
  }
  db.close();
  console.log(`migrated ${missing.length} object(s).`);
}
