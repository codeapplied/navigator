// Brings the real portfolio.db up to schema.ts, additively and idempotently:
// adds missing columns, rebuilds row_history if its action list predates
// automatic history, creates every table/view/trigger schema.ts defines that
// the db lacks, and (re)installs the history triggers. Backs up first. Prints
// "nothing to migrate" and writes nothing when the db is already current.
//
// init.ts refuses to run against an existing file, so this is the only way a
// later schema.ts change reaches the committed db.
//
// Run: bun scripts/portfolio/migrate.ts
import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import { schemaStatements } from "./schema";
import { historyTriggersCurrent, installHistoryTriggers } from "./history";
import { DEFAULT_ROOT, dbPath, backupPortfolio } from "./write";

// Columns schema.ts gained after the real db was created. Each definition
// must match the column's own definition inside schema.ts's CREATE TABLE.
const COLUMN_ADDITIONS = [
  { table: "chunk", column: "artifact_id", definition: "INTEGER REFERENCES artifact(id)" },
  { table: "chunk", column: "provenance", definition: "TEXT NOT NULL DEFAULT 'unknown' CHECK (provenance IN ('unknown','own_words','assistant_writeup','document'))" },
  { table: "fact", column: "kind", definition: "TEXT CHECK (kind IS NULL OR kind IN ('action','outcome','recognition','scope','credential'))" },
  { table: "fact_number", column: "basis_note", definition: "TEXT" },
  { table: "skill", column: "kind", definition: "TEXT NOT NULL DEFAULT 'skill' CHECK (kind IN ('skill','tool'))" },
];

const path = dbPath(DEFAULT_ROOT);
if (!existsSync(path)) throw new Error(`${path} does not exist -- run init.ts first`);

const db = new Database(path);
db.exec("PRAGMA journal_mode = DELETE;");
db.exec("PRAGMA foreign_keys = ON;");

const hasColumn = (table: string, column: string) =>
  (db.query(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === column);
const existingNames = new Set((db.query("SELECT name FROM sqlite_master").all() as { name: string }[]).map((r) => r.name));
const rowHistorySql = (db.query("SELECT sql FROM sqlite_master WHERE name = 'row_history'").get() as { sql: string } | null)?.sql ?? "";

const missingColumns = COLUMN_ADDITIONS.filter((c) => !hasColumn(c.table, c.column));
const staleRowHistory = rowHistorySql !== "" && !rowHistorySql.includes("'insert'");
const missingStatements = schemaStatements().filter((s) => !existingNames.has(s.name));

if (!missingColumns.length && !staleRowHistory && !missingStatements.length && historyTriggersCurrent(db)) {
  console.log("nothing to migrate -- portfolio.db already matches schema.ts.");
  db.close();
  process.exit(0);
}

backupPortfolio(DEFAULT_ROOT);
db.transaction(() => {
  for (const c of missingColumns) {
    db.exec(`ALTER TABLE ${c.table} ADD COLUMN ${c.column} ${c.definition}`);
    console.log(`added column ${c.table}.${c.column}`);
  }
  if (staleRowHistory) {
    for (const r of db.query("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'hist\\_%' ESCAPE '\\'").all() as { name: string }[]) {
      db.exec(`DROP TRIGGER ${r.name}`);
    }
    const definition = schemaStatements().find((s) => s.name === "row_history")!.sql.replace("CREATE TABLE row_history", "CREATE TABLE row_history_v2");
    db.exec(definition);
    db.exec("INSERT INTO row_history_v2 SELECT * FROM row_history");
    db.exec("DROP TABLE row_history");
    db.exec("ALTER TABLE row_history_v2 RENAME TO row_history");
    console.log("rebuilt row_history for automatic insert/update/delete entries");
  }
  for (const s of missingStatements) {
    db.exec(s.sql);
    console.log(`created ${s.name}`);
  }
  if (installHistoryTriggers(db)) console.log("installed history triggers");
})();
db.close();
