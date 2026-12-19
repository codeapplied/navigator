// Records a Read-back (the job seeker's reply, verbatim) and confirms the
// rows it settled. Each table's confirm gate still runs, so a row with an
// unresolved blocker throws -- call inside withWrite (one transaction) so a
// blocked row confirms nothing from its batch.
import type { Database } from "bun:sqlite";

export const CONFIRMABLE_TABLES = new Set(["fact", "context", "claim_limit", "attribute", "artifact", "experience_party", "viewpoint", "goal", "defence_card"]);

export function recordReadback(db: Database, chunkId: number, reply: string): number {
  const row = db.query(
    "INSERT INTO readback (chunk_id, user_reply, confirmed_at) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%SZ','now')) RETURNING id",
  ).get(chunkId, reply) as { id: number };
  return row.id;
}

export function confirmRows(db: Database, readbackId: number, rows: { table: string; id: number }[]): void {
  for (const r of rows) {
    if (!CONFIRMABLE_TABLES.has(r.table)) throw new Error(`${r.table} is not confirmable`);
    // Checked up front: bun's .changes also counts the row_history rows the history triggers write.
    if (!db.query(`SELECT 1 FROM ${r.table} WHERE id = ?`).get(r.id)) throw new Error(`${r.table} ${r.id} matches no row`);
    db.query(`UPDATE ${r.table} SET status = 'confirmed', readback_id = ? WHERE id = ?`).run(readbackId, r.id);
  }
}
