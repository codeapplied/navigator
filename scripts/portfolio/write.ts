// A write session on the live portfolio.db (ADR 0009): back up, open, and
// record the job seeker's words in write_context so every change the history
// triggers log carries them. withWrite runs the work in one transaction,
// refuses a Claim limit pattern that doesn't compile, and always closes the
// session, so the words never linger onto later, unrelated writes:
//
//   withWrite("<the job seeker's reply, verbatim>", (db) => {
//     db.query("INSERT INTO ...").run(...);
//   });
//
// `dir` is the data folder holding portfolio.db and backups/ (scripts/data-dir.ts).
import { Database } from "bun:sqlite";
import { join } from "node:path";
import { backupDb } from "../backups";
import { DATA_DIR, openDb } from "../data-dir";

export const REPO_ROOT = join(import.meta.dir, "..", "..");

export function dbPath(dir = DATA_DIR): string {
  return join(dir, "portfolio.db");
}

export function backupPortfolio(dir = DATA_DIR): string {
  return backupDb(dbPath(dir), "portfolio", dir);
}

export function openForWrite(reply: string, dir = DATA_DIR): Database {
  if (!reply.trim()) throw new Error("a write session needs the job seeker's words that drove it");
  backupPortfolio(dir);
  const db = openDb(dbPath(dir));
  db.exec("PRAGMA journal_mode = DELETE;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.query("INSERT INTO write_context (id, reply_text) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET reply_text = excluded.reply_text").run(reply);
  return db;
}

export function closeWrite(db: Database): void {
  try {
    db.exec("DELETE FROM write_context");
  } finally {
    db.close();
  }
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
export function withWrite<T>(reply: string, work: (db: Database) => T, dir = DATA_DIR): T {
  const db = openForWrite(reply, dir);
  try {
    return db.transaction(() => {
      const result = work(db);
      checkClaimLimitPatterns(db);
      return result;
    })();
  } finally {
    closeWrite(db);
  }
}
