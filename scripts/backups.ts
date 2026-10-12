// Backs a database up to <data folder>/backups/ before a write or migration,
// as <prefix>-<UTC ISO, ":" and "." as "-">.db, and keeps only the newest
// MAX_BACKUPS for that prefix, so backups/ never grows without bound. Each
// prefix (portfolio, navigator, freelance) rotates on its own.
// The copy is VACUUM INTO, not a file copy: other sessions may be writing the
// live database, and a file copied mid-write can be corrupt (sqlite.org,
// "How To Corrupt An SQLite Database File", 1.2).
import { mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { DATA_DIR, openDb } from "./data-dir";

export const MAX_BACKUPS = 20;

export function backupDb(src: string, prefix: string, dir = DATA_DIR): string {
  const backups = join(dir, "backups");
  mkdirSync(backups, { recursive: true });
  const dest = join(backups, `${prefix}-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
  const db = openDb(src, { readonly: true });
  try {
    db.query("VACUUM INTO ?").run(dest);
  } finally {
    db.close();
  }
  const kept = readdirSync(backups)
    .filter((f) => f.startsWith(`${prefix}-`) && f.endsWith(".db"))
    .map((f) => ({ f, t: statSync(join(backups, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const stale of kept.slice(MAX_BACKUPS)) unlinkSync(join(backups, stale.f));
  return dest;
}
