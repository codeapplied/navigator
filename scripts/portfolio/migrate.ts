// Brings the real portfolio.db up to schema.ts, additively and idempotently:
// adds missing columns, rebuilds row_history if its action list predates
// automatic history, creates every table/view/trigger schema.ts defines that
// the db lacks, replaces any view/trigger whose definition has drifted, and
// (re)installs the history triggers. Backs up first. Prints "nothing to
// migrate" and writes nothing when the db is already current. Exits non-zero,
// writing nothing, when schema.ts has a column COLUMN_ADDITIONS doesn't cover.
//
// init.ts refuses to run against an existing file, so this is the only way a
// later schema.ts change reaches the committed db.
//
// Run: bun scripts/portfolio/migrate.ts
import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import { SCHEMA_SQL, schemaStatements } from "./schema";
import { historyTriggersCurrent, installHistoryTriggers } from "./history";
import { dbPath, backupPortfolio } from "./write";
import { assertNothingRemoved, openDb, schemaSnapshot } from "../data-dir";

// Columns schema.ts gained after the real db was created. Each definition
// must match the column's own definition inside schema.ts's CREATE TABLE.
const COLUMN_ADDITIONS = [
  { table: "chunk", column: "artifact_id", definition: "INTEGER REFERENCES artifact(id)" },
  { table: "chunk", column: "provenance", definition: "TEXT NOT NULL DEFAULT 'unknown' CHECK (provenance IN ('unknown','own_words','assistant_writeup','document'))" },
  { table: "fact", column: "kind", definition: "TEXT CHECK (kind IS NULL OR kind IN ('action','outcome','recognition','scope','credential'))" },
  { table: "fact", column: "inferred_note", definition: "TEXT" },
  { table: "fact_number", column: "basis_note", definition: "TEXT" },
  { table: "fact_number", column: "fx_low", definition: "REAL" },
  { table: "fact_number", column: "fx_high", definition: "REAL" },
  { table: "fact_number", column: "fx_source", definition: "TEXT" },
  { table: "skill", column: "kind", definition: "TEXT NOT NULL DEFAULT 'skill' CHECK (kind IN ('skill','tool'))" },
  { table: "artifact", column: "sha256", definition: "TEXT" },
  { table: "skill", column: "profile_skill_id", definition: "INTEGER REFERENCES profile_skill(id)" },
  { table: "profile_skill", column: "trade_skill", definition: "TEXT" },
  { table: "esco_entry", column: "transversal_group", definition: "TEXT CHECK (transversal_group IS NULL OR transversal_group IN ('thinking','social interaction','attitudes and values','application of knowledge'))" },
  { table: "attribute_evidence", column: "ability", definition: "TEXT CHECK (ability IS NULL OR ability IN ('persuasion','leading','learning_from_experience'))" },
  { table: "attribute_evidence", column: "level", definition: "REAL CHECK (level IS NULL OR level BETWEEN 0 AND 7)" },
  { table: "attribute_evidence", column: "level_reason", definition: "TEXT" },
  { table: "attribute_evidence", column: "approved", definition: "INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0,1))" },
  { table: "line_evidence", column: "ownership", definition: "TEXT NOT NULL DEFAULT 'unknown' CHECK (ownership IN ('unknown','solo','collaborated','contributed'))" },
  { table: "viewpoint", column: "stance", definition: "TEXT CHECK (stance IS NULL OR stance IN ('saw','believe','quoting'))" },
  { table: "viewpoint", column: "speaker_party_id", definition: "INTEGER REFERENCES party(id)" },
  { table: "viewpoint", column: "source_artifact_id", definition: "INTEGER REFERENCES artifact(id)" },
  { table: "viewpoint", column: "endorsement", definition: "TEXT CHECK (endorsement IS NULL OR endorsement IN ('agree','partly','curious','reject'))" },
  { table: "viewpoint_source", column: "locator", definition: "TEXT" },
];

const path = dbPath();
if (!existsSync(path)) throw new Error(`${path} does not exist -- run init.ts first`);

const db = openDb(path);
db.exec("PRAGMA journal_mode = DELETE;");
db.exec("PRAGMA foreign_keys = ON;");

const hasColumn = (table: string, column: string) =>
  (db.query(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === column);
const existingNames = new Set((db.query("SELECT name FROM sqlite_master").all() as { name: string }[]).map((r) => r.name));
const rowHistorySql = (db.query("SELECT sql FROM sqlite_master WHERE name = 'row_history'").get() as { sql: string } | null)?.sql ?? "";

// A table the db lacks altogether is created whole from schema.ts below, new columns included.
const missingColumns = COLUMN_ADDITIONS.filter((c) => existingNames.has(c.table) && !hasColumn(c.table, c.column));
const staleRowHistory = rowHistorySql !== "" && !rowHistorySql.includes("'insert'");
const missingStatements = schemaStatements().filter((s) => !existingNames.has(s.name));

// schema.ts built fresh, to compare the real db against.
const reference = new Database(":memory:");
reference.exec(SCHEMA_SQL);
const columnsOf = (d: Database, table: string) => (d.query(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);

// A column schema.ts has that the real db lacks, with no COLUMN_ADDITIONS
// entry to add it, would otherwise pass silently as "nothing to migrate".
const covered = new Set(COLUMN_ADDITIONS.map((c) => `${c.table}.${c.column}`));
const uncovered = (reference.query("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[])
  .filter((t) => existingNames.has(t.name))
  .flatMap((t) => columnsOf(reference, t.name).filter((c) => !columnsOf(db, t.name).includes(c)).map((c) => `${t.name}.${c}`))
  .filter((tc) => !covered.has(tc));
if (uncovered.length) {
  console.error(`schema.ts has column(s) with no migration: ${uncovered.join(", ")} -- add them to COLUMN_ADDITIONS in migrate.ts`);
  db.close();
  process.exit(1);
}

// Views and triggers can't be altered, only replaced -- replace any whose
// definition has drifted from schema.ts (whitespace and a trailing ';' ignored).
const normalize = (sql: string) => sql.replace(/;\s*$/, "").replace(/\s+/g, " ").trim();
const realSql = new Map((db.query("SELECT name, type, sql FROM sqlite_master WHERE type IN ('view','trigger')").all() as { name: string; type: string; sql: string }[])
  .map((r) => [r.name, r]));
const driftedStatements = schemaStatements().filter((s) => {
  const real = realSql.get(s.name);
  return real !== undefined && normalize(real.sql) !== normalize(s.sql);
});
reference.close();

if (!missingColumns.length && !staleRowHistory && !missingStatements.length && !driftedStatements.length && historyTriggersCurrent(db)) {
  console.log("nothing to migrate -- portfolio.db already matches schema.ts.");
  db.close();
  process.exit(0);
}

backupPortfolio();
const before = schemaSnapshot(db);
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
  for (const s of driftedStatements) {
    db.exec(`DROP ${realSql.get(s.name)!.type.toUpperCase()} ${s.name}`);
    db.exec(s.sql);
    console.log(`replaced ${s.name}`);
  }
  if (installHistoryTriggers(db)) console.log("installed history triggers");
  assertNothingRemoved(before, db);
})();
db.close();
