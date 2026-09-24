// Reverses one recorded change (a row_history insert/update/delete entry).
// The undo is itself a write, so the history triggers record it too.
//
// It refuses when the row has changed since that entry -- undoing an old
// change would otherwise silently overwrite the later ones. Undo the newer
// entries first, newest to oldest.
//
// Run: bun scripts/portfolio/undo.ts <row_history id> "<the job seeker's words asking for it>"
import type { Database } from "bun:sqlite";
import { withWrite } from "./write";

// True when the table's rowid is its own INTEGER PRIMARY KEY column (so a
// deleted row can be put back under the same id). Tables without one, like
// the join tables, reuse rowids, so a restored row gets a fresh one.
function rowidIsKey(db: Database, table: string): boolean {
  const pk = (db.query(`PRAGMA table_info(${table})`).all() as { pk: number; type: string }[]).filter((c) => c.pk > 0);
  return pk.length === 1 && pk[0].type.toUpperCase() === "INTEGER";
}

export function undo(db: Database, historyId: number): void {
  const h = db.query("SELECT * FROM row_history WHERE id = ?").get(historyId) as any;
  if (!h) throw new Error(`no row_history entry ${historyId}`);
  const table: string = h.table_name;
  if (!/^\w+$/.test(table)) throw new Error(`row_history ${historyId} names an unsafe table: ${table}`);

  const current = db.query(`SELECT * FROM ${table} WHERE rowid = ?`).get(h.row_id) as Record<string, unknown> | null;
  const matches = (snapshot: Record<string, unknown>, cols: string[]) => current !== null && cols.every((c) => current[c] === snapshot[c]);
  const changedSince = () =>
    new Error(`${table} row ${h.row_id} has changed since row_history ${historyId}; undo the later entries for it first, newest to oldest`);

  if (h.action === "insert") {
    const after = JSON.parse(h.after_json);
    if (!matches(after, Object.keys(after))) throw changedSince();
    db.query(`DELETE FROM ${table} WHERE rowid = ?`).run(h.row_id);
  } else if (h.action === "update") {
    const before = JSON.parse(h.before_json);
    const after = JSON.parse(h.after_json);
    // Only what changed -- re-setting an unchanged raw_text would trip chunk_immutable.
    const cols = Object.keys(before).filter((c) => before[c] !== after[c]);
    if (!cols.length) return;
    if (!matches(after, cols)) throw changedSince();
    db.query(`UPDATE ${table} SET ${cols.map((c) => `"${c}" = ?`).join(", ")} WHERE rowid = ?`).run(...cols.map((c) => before[c]), h.row_id);
  } else if (h.action === "delete") {
    const before = JSON.parse(h.before_json);
    const cols = Object.keys(before);
    const values = cols.map((c) => before[c]);
    if (rowidIsKey(db, table)) {
      if (current !== null) throw changedSince();
      db.query(`INSERT INTO ${table} (rowid, ${cols.map((c) => `"${c}"`).join(", ")}) VALUES (?, ${cols.map(() => "?").join(", ")})`).run(h.row_id, ...values);
    } else {
      db.query(`INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`).run(...values);
    }
  } else {
    throw new Error(`row_history ${historyId} is a legacy '${h.action}' entry from apply.ts; restore it by hand from its before_json`);
  }
}

if (import.meta.main) {
  const [id, reply] = process.argv.slice(2);
  if (!id || !reply) {
    console.error('Usage: bun scripts/portfolio/undo.ts <row_history id> "<the job seeker\'s words>"');
    process.exit(2);
  }
  withWrite(reply, (db) => undo(db, Number(id)));
  console.log(`undid row_history ${id}`);
}
