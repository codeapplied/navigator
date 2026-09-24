// A write session on portfolio/portfolio.db: back up, open, and record the job
// seeker's words in write_context so every change the history triggers log
// carries them. withWrite runs the work in one transaction and always closes
// the session, so the words never linger onto later, unrelated writes:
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

// Opens a session, runs work in one transaction (any throw rolls it all back),
// and closes the session whether or not work throws.
export function withWrite<T>(reply: string, work: (db: Database) => T, root = DEFAULT_ROOT): T {
  const db = openForWrite(reply, root);
  try {
    return db.transaction(() => work(db))();
  } finally {
    closeWrite(db, root);
  }
}
