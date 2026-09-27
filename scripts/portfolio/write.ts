// A write session on portfolio/portfolio.db: back up, open, and record the job
// seeker's words in write_context so every change the history triggers log
// carries them. withWrite runs the work in one transaction, refuses a Claim
// limit pattern that doesn't compile, and always closes the session, so the
// words never linger onto later, unrelated writes:
//
//   withWrite("<the job seeker's reply, verbatim>", (db) => {
//     db.query("INSERT INTO ...").run(...);
//   });
import { Database } from "bun:sqlite";
import { copyFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export const DEFAULT_ROOT = process.env.PORTFOLIO_ROOT ?? join(import.meta.dir, "..", "..");
const MAX_BACKUPS = 20;

export function dbPath(root = DEFAULT_ROOT): string {
  return join(root, "portfolio", "portfolio.db");
}

export function backupPortfolio(root = DEFAULT_ROOT): string {
  const dir = join(root, "data", "backups");
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, `portfolio-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
  copyFileSync(dbPath(root), dest);
  const backups = readdirSync(dir)
    .filter((f) => f.startsWith("portfolio-") && f.endsWith(".db"))
    .map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const stale of backups.slice(MAX_BACKUPS)) unlinkSync(join(dir, stale.f));
  return dest;
}

export function verifyTwoFileRule(root = DEFAULT_ROOT): void {
  const entries = readdirSync(join(root, "portfolio")).sort();
  if (entries.join(",") !== "portfolio.db,portfolio.md") {
    throw new Error(`portfolio/ must hold exactly portfolio.db and portfolio.md; found: ${entries.join(", ")}`);
  }
}

export function openForWrite(reply: string, root = DEFAULT_ROOT): Database {
  if (!reply.trim()) throw new Error("a write session needs the job seeker's words that drove it");
  backupPortfolio(root);
  const db = new Database(dbPath(root));
  db.exec("PRAGMA journal_mode = DELETE;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.query("INSERT INTO write_context (id, reply_text) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET reply_text = excluded.reply_text").run(reply);
  return db;
}

export function closeWrite(db: Database, root = DEFAULT_ROOT): void {
  try {
    db.exec("DELETE FROM write_context");
  } finally {
    db.close();
  }
  verifyTwoFileRule(root);
}

// How resume/verify.ts matches a Claim limit's pattern: a JavaScript regex,
// case-insensitive, so no inline flags like (?i). Throws if it doesn't compile.
export function claimLimitRegex(pattern: string): RegExp {
  return new RegExp(pattern, "i");
}

// A pattern that doesn't compile would be skipped at verify time, so refuse it
// at save time instead. Checks every row: the table is small, and a bad row
// written outside a session surfaces on the next one.
function checkClaimLimitPatterns(db: Database): void {
  const rows = db.query("SELECT id, pattern FROM claim_limit WHERE pattern IS NOT NULL").all() as { id: number; pattern: string }[];
  for (const { id, pattern } of rows) {
    try {
      claimLimitRegex(pattern);
    } catch (e) {
      throw new Error(`Claim limit ${id}'s pattern is not a valid case-insensitive JavaScript regex: ${pattern} (${(e as Error).message})`);
    }
  }
}

// Opens a session, runs work in one transaction (any throw rolls it all back),
// checks Claim limit patterns before commit, and closes the session whether or
// not work throws.
export function withWrite<T>(reply: string, work: (db: Database) => T, root = DEFAULT_ROOT): T {
  const db = openForWrite(reply, root);
  try {
    return db.transaction(() => {
      const result = work(db);
      checkClaimLimitPatterns(db);
      return result;
    })();
  } finally {
    closeWrite(db, root);
  }
}
