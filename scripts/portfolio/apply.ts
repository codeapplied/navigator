// The only way anything writes to portfolio/portfolio.db.
//
// Input: one JSON reply file -- { reply: string, ops: Op[] }. reply is the
// user's words, verbatim, carried onto every row_history entry this file
// produces. Every op runs inside one transaction: any failure rolls back
// everything the file would have done.
//
// Run:  bun scripts/portfolio/apply.ts <reply.json>              apply for real
//       bun scripts/portfolio/apply.ts <reply.json> --dry-run    print the report, write nothing
//
// Op shapes:
//   { op: "add_chunk", ref?: string, experience_id: number, raw_text: string }
//   { op: "add_row", ref?: string, table: string, values: Record<string, unknown> }
//   { op: "confirm", table: "fact"|"context"|"claim_limit"|"attribute", id: RefOrId, readback_id: RefOrId }
//   { op: "edit", table: string, id: RefOrId, kind?: "narrow"|"widen"|"contradict", changes: Record<string, unknown> }
//   { op: "drop", table: string, id: RefOrId }                          -- tables with an id column
//   { op: "drop", table: string, keys: Record<string, RefOrId> }        -- composite-key join tables (COMPOSITE_KEY_TABLES below)
//
// A RefOrId is either a literal row id (number), or { "$ref": "<ref>" } pointing at
// an earlier add_chunk/add_row op in the SAME file that set that ref. Refs let one
// reply create a chunk, several Facts, their numbers and evidence, and confirm them,
// all in one file -- exactly how the 21 bespoke prototype scripts worked, but as data
// instead of one hand-written script per reply.
//
// narrow applies a change in place, even to an already-confirmed row -- and, on a
// confirmable table, re-touches status in the SET clause so the BEFORE UPDATE OF status
// gate still re-fires and re-validates the row (a narrow edit can otherwise push
// ownership/happened_precision back to something the gate would have blocked, e.g.
// 'unknown', while status stays 'confirmed'). widen and contradict apply the change AND
// push status back to 'unconfirmed', hiding the row from the builder views until it's
// reconfirmed. Only fact/context/claim_limit/attribute carry a status column, so kind is
// required for edits on those four tables and ignored (logged as edit_narrow) on every
// other table.
//
// drop is refused if the row has live dependents (checked via fact_dependents) unless
// this SAME file's ops also edit or drop every one of them. context_fact, claim_limit_fact,
// framing_fact, skill_fact and attribute_evidence have no id column of their own -- clearing
// one of those as a dependent uses the keys form, identified by both foreign keys together
// (an attribute can have more than one evidence row; only the one citing the fact actually
// being dropped should go).
import { Database } from "bun:sqlite";
import { mkdirSync, copyFileSync, readdirSync, statSync, unlinkSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Overridable so the test suite can point this at a disposable temp directory
// instead of the real repo. Unset in normal use.
const ROOT = process.env.PORTFOLIO_APPLY_ROOT ?? join(import.meta.dir, "..", "..");
const DB_PATH = join(ROOT, "portfolio", "portfolio.db");
const BACKUP_DIR = join(ROOT, "data", "backups");
const MAX_BACKUPS = 20;

const CONFIRMABLE_TABLES = new Set(["fact", "context", "claim_limit", "attribute"]);
const KNOWN_TABLES = new Set([
  "experience", "chunk", "readback", "fact", "fact_source", "fact_number",
  "context", "context_source", "context_fact", "competency", "attribute",
  "attribute_evidence", "claim_limit", "claim_limit_fact", "claim_limit_source",
  "skill", "skill_fact", "framing", "framing_fact", "open_question",
]);

// Join tables fact_dependents (schema.ts) cites that have no id column of
// their own -- a drop needs both foreign keys together, not a single id, to
// identify the one row that ties THIS other-side row to THIS fact (an
// attribute can have several evidence rows; a framing can cite a fact at
// more than one position).
const COMPOSITE_KEY_TABLES: Record<string, { otherCol: string; factCol: string }> = {
  context_fact: { otherCol: "context_id", factCol: "fact_id" },
  claim_limit_fact: { otherCol: "claim_limit_id", factCol: "fact_id" },
  framing_fact: { otherCol: "framing_id", factCol: "fact_id" },
  skill_fact: { otherCol: "skill_id", factCol: "fact_id" },
  attribute_evidence: { otherCol: "attribute_id", factCol: "fact_id" },
};

// competency has no id column either (its PK is name, not a composite of two
// foreign keys), so add_row's RETURNING id path doesn't apply to it -- same
// no-ref, no-RETURNING handling as the composite-key tables above.
const NO_ID_TABLES = new Set<string>([...Object.keys(COMPOSITE_KEY_TABLES), "competency"]);

type RefOrId = number | { $ref: string };
type Op =
  | { op: "add_chunk"; ref?: string; experience_id: RefOrId; raw_text: string }
  | { op: "add_row"; ref?: string; table: string; values: Record<string, unknown> }
  | { op: "confirm"; table: string; id: RefOrId; readback_id: RefOrId }
  | { op: "edit"; table: string; id: RefOrId; kind?: "narrow" | "widen" | "contradict"; changes: Record<string, unknown> }
  | { op: "drop"; table: string; id: RefOrId; keys?: undefined }
  | { op: "drop"; table: string; id?: undefined; keys: Record<string, RefOrId> };

interface ReplyFile {
  reply: string;
  ops: Op[];
}

function usage(): never {
  console.error("Usage: bun scripts/portfolio/apply.ts <reply.json> [--dry-run]");
  process.exit(2);
}

const args = process.argv.slice(2);
const replyPath = args.find((a) => !a.startsWith("--"));
const dryRun = args.includes("--dry-run");
if (!replyPath) usage();

const file: ReplyFile = JSON.parse(readFileSync(replyPath, "utf8"));
if (!file.reply || !Array.isArray(file.ops)) {
  throw new Error("reply file must be { reply: string, ops: Op[] }");
}

function assertKnownTable(table: string): void {
  if (!KNOWN_TABLES.has(table)) throw new Error(`unknown table: ${table}`);
}

// Column names come verbatim from the reply file's JSON keys and get spliced
// into the generated SQL's column list / SET clause -- checked against the
// table's real columns (table is already a KNOWN_TABLES member by the time
// this runs, so interpolating it into PRAGMA table_info is safe) rather than
// a hand-maintained list, so it can't drift from schema.ts.
function assertKnownColumns(table: string, cols: string[]): void {
  const known = new Set((db.query(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((r) => r.name));
  for (const c of cols) {
    if (!known.has(c)) throw new Error(`unknown column on ${table}: ${c}`);
  }
}

function backupBeforeWrite(): void {
  mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dest = join(BACKUP_DIR, `portfolio-${stamp}.db`);
  copyFileSync(DB_PATH, dest);

  const backups = readdirSync(BACKUP_DIR)
    .filter((f) => f.startsWith("portfolio-") && f.endsWith(".db"))
    .map((f) => ({ f, t: statSync(join(BACKUP_DIR, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const stale of backups.slice(MAX_BACKUPS)) unlinkSync(join(BACKUP_DIR, stale.f));
}

// Rows targeted by this reply's own edit/drop ops -- a fact drop's dependents-check
// treats any dependent handled by another op in the SAME file as satisfied.
function handledSet(ops: Op[]): Set<string> {
  const s = new Set<string>();
  for (const op of ops) {
    if (op.op === "edit" || op.op === "drop") {
      if (typeof op.id === "number") s.add(`${op.table}:${op.id}`);
    }
    if (op.op === "drop" && op.keys) {
      const composite = COMPOSITE_KEY_TABLES[op.table];
      const otherId = composite ? op.keys[composite.otherCol] : undefined;
      if (typeof otherId === "number") s.add(`${op.table}:${otherId}`);
    }
  }
  return s;
}

function resolveValue(v: unknown, refs: Map<string, number>): unknown {
  if (v && typeof v === "object" && "$ref" in (v as any)) {
    const name = (v as any).$ref;
    const id = refs.get(name);
    if (id === undefined) throw new Error(`unresolved $ref: ${name}`);
    return id;
  }
  return v;
}

function resolveId(v: RefOrId, refs: Map<string, number>): number {
  return resolveValue(v, refs) as number;
}

const db = new Database(DB_PATH);
db.exec("PRAGMA journal_mode = DELETE;");
db.exec("PRAGMA foreign_keys = ON;");

const refs = new Map<string, number>();
const handled = handledSet(file.ops);
const report: string[] = [];

function getRow(table: string, id: number): Record<string, unknown> | null {
  return (db.query(`SELECT * FROM ${table} WHERE id = ?`).get(id) as any) ?? null;
}

function recordHistory(table: string, id: number, action: string, before: unknown, after: unknown): void {
  db.query(
    `INSERT INTO row_history (table_name, row_id, action, before_json, after_json, reply_text) VALUES (?,?,?,?,?,?)`
  ).run(table, id, action, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null, file.reply);
}

function runAddChunk(op: Extract<Op, { op: "add_chunk" }>): void {
  const experienceId = resolveId(op.experience_id, refs);
  const result = db
    .query(`INSERT INTO chunk (experience_id, raw_text) VALUES (?, ?) RETURNING id`)
    .get(experienceId, op.raw_text) as any;
  if (op.ref) refs.set(op.ref, result.id);
  report.push(`added chunk ${result.id}`);
}

function runAddRow(op: Extract<Op, { op: "add_row" }>): void {
  assertKnownTable(op.table);
  const cols = Object.keys(op.values);
  if (!cols.length) throw new Error(`add_row on ${op.table}: no values given`);
  assertKnownColumns(op.table, cols);
  const resolved = cols.map((c) => resolveValue(op.values[c], refs));
  const placeholders = cols.map(() => "?").join(",");

  // NO_ID_TABLES have no id column (issue #33) -- RETURNING id would fail on
  // them, and there's no id to hand back for a ref either.
  if (NO_ID_TABLES.has(op.table)) {
    if (op.ref) throw new Error(`add_row on ${op.table}: has no id column, so ref is not supported`);
    db.query(`INSERT INTO ${op.table} (${cols.join(",")}) VALUES (${placeholders})`).run(...resolved);
    report.push(`added ${op.table}`);
    return;
  }

  const result = db
    .query(`INSERT INTO ${op.table} (${cols.join(",")}) VALUES (${placeholders}) RETURNING id`)
    .get(...resolved) as any;
  if (op.ref) refs.set(op.ref, result.id);
  report.push(`added ${op.table} ${result.id}`);
}

function runConfirm(op: Extract<Op, { op: "confirm" }>): void {
  if (!CONFIRMABLE_TABLES.has(op.table)) throw new Error(`confirm: ${op.table} has no status column`);
  const id = resolveId(op.id, refs);
  const readbackId = resolveId(op.readback_id, refs);
  db.query(`UPDATE ${op.table} SET status='confirmed', readback_id=? WHERE id=?`).run(readbackId, id);
  report.push(`confirmed ${op.table} ${id}`);
}

function runEdit(op: Extract<Op, { op: "edit" }>): void {
  assertKnownTable(op.table);
  const id = resolveId(op.id, refs);
  const before = getRow(op.table, id);
  if (!before) throw new Error(`edit: no ${op.table} row ${id}`);

  const isConfirmable = CONFIRMABLE_TABLES.has(op.table);
  if (isConfirmable && !op.kind) throw new Error(`edit on ${op.table} needs kind: narrow/widen/contradict`);

  const cols = Object.keys(op.changes);
  assertKnownColumns(op.table, cols);
  const resolved = cols.map((c) => resolveValue(op.changes[c], refs));
  const setClause = cols.map((c) => `${c} = ?`).join(", ");

  if (isConfirmable && op.kind !== "narrow") {
    db.query(`UPDATE ${op.table} SET ${setClause}, status='unconfirmed' WHERE id = ?`).run(...resolved, id);
  } else if (isConfirmable) {
    // Re-touch status (to its own current value) so a narrow edit still fires
    // the table's BEFORE UPDATE OF status gate -- otherwise a narrow edit
    // could push ownership/happened_precision back to 'unknown' on an
    // already-confirmed row without the gate ever re-checking it.
    db.query(`UPDATE ${op.table} SET ${setClause}, status = status WHERE id = ?`).run(...resolved, id);
  } else {
    db.query(`UPDATE ${op.table} SET ${setClause} WHERE id = ?`).run(...resolved, id);
  }

  const after = getRow(op.table, id);
  const action = `edit_${op.kind ?? "narrow"}` as const;
  recordHistory(op.table, id, action, before, after);
  report.push(`${action} on ${op.table} ${id}`);
}

// A row's own *_source rows aren't dependents to satisfy -- they're what
// constitutes the row (its citations), not something built on top of it from
// elsewhere, so a drop cleans them up automatically.
const OWN_SOURCE_TABLES: Record<string, { table: string; column: string }> = {
  fact: { table: "fact_source", column: "fact_id" },
  context: { table: "context_source", column: "context_id" },
  claim_limit: { table: "claim_limit_source", column: "claim_limit_id" },
};

// Deletes by both foreign keys together (COMPOSITE_KEY_TABLES), for a join
// table with no id column of its own.
function runDropComposite(op: Extract<Op, { op: "drop" }>, composite: { otherCol: string; factCol: string }): void {
  const otherId = resolveId(op.keys![composite.otherCol] as RefOrId, refs);
  const factId = resolveId(op.keys![composite.factCol] as RefOrId, refs);
  const before = db.query(`SELECT * FROM ${op.table} WHERE ${composite.otherCol} = ? AND ${composite.factCol} = ?`).all(otherId, factId);
  if (!before.length) throw new Error(`drop: no ${op.table} row matching ${composite.otherCol}=${otherId}, ${composite.factCol}=${factId}`);
  db.query(`DELETE FROM ${op.table} WHERE ${composite.otherCol} = ? AND ${composite.factCol} = ?`).run(otherId, factId);
  recordHistory(op.table, otherId, "drop", before, null);
  report.push(`dropped ${op.table} (${composite.otherCol}=${otherId}, ${composite.factCol}=${factId})`);
}

function runDrop(op: Extract<Op, { op: "drop" }>): void {
  assertKnownTable(op.table);
  const composite = COMPOSITE_KEY_TABLES[op.table];
  if (composite) {
    if (!op.keys) throw new Error(`drop on ${op.table} needs keys (no id column): { ${composite.otherCol}, ${composite.factCol} }`);
    return runDropComposite(op, composite);
  }
  if (op.id === undefined) throw new Error(`drop on ${op.table} needs id`);
  const id = resolveId(op.id, refs);
  const before = getRow(op.table, id);
  if (!before) throw new Error(`drop: no ${op.table} row ${id}`);

  if (op.table === "fact") {
    const deps = db.query(`SELECT dependent_table, dependent_id FROM fact_dependents WHERE fact_id = ?`).all(id) as any[];
    const unhandled = deps.filter((d) => !handled.has(`${d.dependent_table}:${d.dependent_id}`));
    if (unhandled.length) {
      const list = unhandled.map((d) => `${d.dependent_table}#${d.dependent_id}`).join(", ");
      throw new Error(`drop fact ${id} refused: still depended on by ${list} (edit or drop them in the same reply first)`);
    }
  }

  const own = OWN_SOURCE_TABLES[op.table];
  if (own) db.query(`DELETE FROM ${own.table} WHERE ${own.column} = ?`).run(id);

  db.query(`DELETE FROM ${op.table} WHERE id = ?`).run(id);
  recordHistory(op.table, id, "drop", before, null);
  report.push(`dropped ${op.table} ${id}`);
}

function runOp(op: Op): void {
  switch (op.op) {
    case "add_chunk": return runAddChunk(op);
    case "add_row": return runAddRow(op);
    case "confirm": return runConfirm(op);
    case "edit": return runEdit(op);
    case "drop": return runDrop(op);
  }
}

function verifyTwoFileRule(): void {
  const dir = join(ROOT, "portfolio");
  const entries = readdirSync(dir).sort();
  const expected = ["portfolio.db", "portfolio.md"];
  if (entries.join(",") !== expected.join(",")) {
    throw new Error(`portfolio/ must hold exactly portfolio.db and portfolio.md; found: ${entries.join(", ")}`);
  }
}

if (!dryRun) backupBeforeWrite();

db.exec("BEGIN");
try {
  for (const op of file.ops) runOp(op);
  if (dryRun) {
    db.exec("ROLLBACK");
    console.log(report.join("\n"));
    console.log("\nDRY RUN. Nothing written.");
  } else {
    db.exec("COMMIT");
    console.log(report.join("\n"));
    console.log(`\napplied ${file.ops.length} op(s).`);
    // Checked after COMMIT (the rollback-journal file is only gone once the
    // transaction actually ends -- checking earlier would always see it and
    // fail the count). Its own try/catch, separate from the one below: the
    // write already happened and is permanent, so a failure here must never
    // claim a rollback that didn't occur (issue #33) -- a caller reading
    // "FAILED, rolled back" after a real commit would wrongly retry (and
    // double-apply) or wrongly give up believing nothing was written.
    try {
      verifyTwoFileRule();
    } catch (e: any) {
      console.error(`WARNING: applied ${file.ops.length} op(s) successfully, but ${e.message}`);
      process.exit(1);
    }
  }
} catch (e: any) {
  db.exec("ROLLBACK");
  console.error(`FAILED, rolled back: ${e.message}`);
  process.exit(1);
} finally {
  db.close();
}
