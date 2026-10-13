// Automatic history: one AFTER INSERT/UPDATE/DELETE trigger per table writes
// a full-row JSON snapshot into row_history, with the job seeker's words for
// the current write session (write_context, set by write.ts). Any write is
// recorded, whoever makes it -- undo.ts reverses a recorded change.
//
// The triggers are generated from each table's live columns, so after a
// column is added installHistoryTriggers() must run again (migrate.ts does).
import type { Database } from "bun:sqlite";

// row_history is the record itself; write_context is scratch state for one write session.
const UNRECORDED = new Set(["row_history", "write_context", "sqlite_sequence"]);
const HIST_TRIGGERS = "SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'hist\\_%' ESCAPE '\\'";

function recordedTables(db: Database): { table: string; columns: string[] }[] {
  const tables = db.query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as { name: string }[];
  return tables
    .filter((t) => !UNRECORDED.has(t.name))
    .map((t) => ({
      table: t.name,
      columns: (db.query(`PRAGMA table_info(${t.name})`).all() as { name: string }[]).map((c) => c.name),
    }));
}

function triggersFor(table: string, columns: string[]): [string, string][] {
  const snapshot = (row: "NEW" | "OLD") => `json_object(${columns.map((c) => `'${c}', ${row}."${c}"`).join(", ")})`;
  const record = (action: string, rowId: string, before: string, after: string) =>
    `INSERT INTO row_history (table_name, row_id, action, before_json, after_json, reply_text) ` +
    `VALUES ('${table}', ${rowId}, '${action}', ${before}, ${after}, (SELECT reply_text FROM write_context WHERE id = 1));`;
  return [
    [`hist_${table}_insert`, `CREATE TRIGGER hist_${table}_insert AFTER INSERT ON ${table} BEGIN ${record("insert", "NEW.rowid", "NULL", snapshot("NEW"))} END`],
    [`hist_${table}_update`, `CREATE TRIGGER hist_${table}_update AFTER UPDATE ON ${table} BEGIN ${record("update", "NEW.rowid", snapshot("OLD"), snapshot("NEW"))} END`],
    [`hist_${table}_delete`, `CREATE TRIGGER hist_${table}_delete AFTER DELETE ON ${table} BEGIN ${record("delete", "OLD.rowid", snapshot("OLD"), "NULL")} END`],
  ];
}

function expected(db: Database): Map<string, string> {
  return new Map(recordedTables(db).flatMap(({ table, columns }) => triggersFor(table, columns)));
}

export function historyTriggersCurrent(db: Database): boolean {
  const want = expected(db);
  const have = new Map((db.query(HIST_TRIGGERS).all() as { name: string; sql: string }[]).map((r) => [r.name, r.sql]));
  if (want.size !== have.size) return false;
  for (const [name, sql] of want) if (have.get(name) !== sql) return false;
  return true;
}

// One transaction: all triggers or none, and one disk sync instead of one per
// trigger (seconds on the VM's disk, #169).
export function installHistoryTriggers(db: Database): boolean {
  if (historyTriggersCurrent(db)) return false;
  db.transaction(() => {
    for (const r of db.query(HIST_TRIGGERS).all() as { name: string }[]) db.exec(`DROP TRIGGER ${r.name}`);
    for (const sql of expected(db).values()) db.exec(sql);
  })();
  return true;
}
