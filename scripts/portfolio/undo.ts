// Reverses one recorded change (a row_history insert/update/delete entry).
// The undo is itself a write, so the history triggers record it too.
//
// Run: bun scripts/portfolio/undo.ts <row_history id> "<the job seeker's words asking for it>"
import type { Database } from "bun:sqlite";
import { openForWrite, closeWrite } from "./write";

export function undo(db: Database, historyId: number): void {
  const h = db.query("SELECT * FROM row_history WHERE id = ?").get(historyId) as any;
  if (!h) throw new Error(`no row_history entry ${historyId}`);
  const table: string = h.table_name;
  if (!/^\w+$/.test(table)) throw new Error(`row_history ${historyId} names an unsafe table: ${table}`);

  if (h.action === "insert") {
    db.query(`DELETE FROM ${table} WHERE rowid = ?`).run(h.row_id);
  } else if (h.action === "update") {
    const before = JSON.parse(h.before_json);
    const after = JSON.parse(h.after_json);
    // Only what changed -- re-setting an unchanged raw_text would trip chunk_immutable.
    const cols = Object.keys(before).filter((c) => before[c] !== after[c]);
    if (!cols.length) return;
    db.query(`UPDATE ${table} SET ${cols.map((c) => `"${c}" = ?`).join(", ")} WHERE rowid = ?`).run(...cols.map((c) => before[c]), h.row_id);
  } else if (h.action === "delete") {
    const before = JSON.parse(h.before_json);
    const cols = Object.keys(before);
    db.query(`INSERT INTO ${table} (rowid, ${cols.map((c) => `"${c}"`).join(", ")}) VALUES (?, ${cols.map(() => "?").join(", ")})`)
      .run(h.row_id, ...cols.map((c) => before[c]));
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
  const db = openForWrite(reply);
  try {
    db.transaction(() => undo(db, Number(id)))();
  } finally {
    closeWrite(db);
  }
  console.log(`undid row_history ${id}`);
}
