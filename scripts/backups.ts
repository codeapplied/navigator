// Backs a database up to data/backups/ before a write or migration, as
// <prefix>-<UTC ISO, ":" and "." as "-">.db, and keeps only the newest
// MAX_BACKUPS for that prefix, so data/backups/ never grows without bound.
// Each prefix (portfolio, navigator, freelance) rotates on its own.
import { copyFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export const MAX_BACKUPS = 20;

export function backupDb(src: string, prefix: string, root: string): string {
  const dir = join(root, "data", "backups");
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, `${prefix}-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
  copyFileSync(src, dest);
  const kept = readdirSync(dir)
    .filter((f) => f.startsWith(`${prefix}-`) && f.endsWith(".db"))
    .map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const stale of kept.slice(MAX_BACKUPS)) unlinkSync(join(dir, stale.f));
  return dest;
}
