// End-to-end tests for scripts/portfolio/apply.ts: spawns the real script
// against a disposable temp directory (via PORTFOLIO_APPLY_ROOT), so these
// exercise the actual CLI, not a re-implementation of its logic.
import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";

const APPLY_TS = join(import.meta.dir, "apply.ts");
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "portfolio-apply-test-"));
  mkdirSync(join(root, "portfolio"));
  mkdirSync(join(root, "data"));
  const db = new Database(join(root, "portfolio", "portfolio.db"));
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('job','Test Co','Tester','2026-01')");
  db.close();
  writeFileSync(join(root, "portfolio", "portfolio.md"), "placeholder\n");
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

// Opens, runs, and closes -- a lingering open handle stops afterEach's rmSync
// from removing the temp directory on Windows.
function query<T>(fn: (db: Database) => T): T {
  const database = new Database(join(root, "portfolio", "portfolio.db"));
  try {
    return fn(database);
  } finally {
    database.close();
  }
}

function run(reply: object, extraArgs: string[] = []): { exitCode: number; stdout: string; stderr: string } {
  const replyPath = join(root, "reply.json");
  writeFileSync(replyPath, JSON.stringify(reply));
  const r = Bun.spawnSync(["bun", APPLY_TS, replyPath, ...extraArgs], {
    env: { ...process.env, PORTFOLIO_APPLY_ROOT: root },
  });
  return { exitCode: r.exitCode, stdout: r.stdout.toString(), stderr: r.stderr.toString() };
}

const ADD_CONFIRMED_FACT = {
  reply: "test: add a chunk and one confirmed fact",
  ops: [
    { op: "add_chunk", ref: "c1", experience_id: 1, raw_text: "words" },
    { op: "add_row", ref: "rb1", table: "readback", values: { chunk_id: { $ref: "c1" }, confirmed_at: "2026-09-20T00:00:00Z" } },
    { op: "add_row", ref: "f1", table: "fact", values: { statement: "did a thing", ownership: "solo", happened_on: "2026-09", happened_precision: "approx" } },
    { op: "add_row", table: "fact_source", values: { fact_id: { $ref: "f1" }, chunk_id: { $ref: "c1" }, quote: "words" } },
    { op: "confirm", table: "fact", id: { $ref: "f1" }, readback_id: { $ref: "rb1" } },
  ],
};

test("dry-run writes nothing and leaves the DB untouched", () => {
  const result = run(ADD_CONFIRMED_FACT, ["--dry-run"]);
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("DRY RUN");
  const rows = query((db) => db.query("select count(*) c from fact").get()) as any;
  expect(rows.c).toBe(0);
});

test("a confirmed fact reaches builder_fact, and a backup is written", () => {
  const result = run(ADD_CONFIRMED_FACT);
  expect(result.exitCode).toBe(0);
  const row = query((db) => db.query("select statement, status from builder_fact").get()) as any;
  expect(row.statement).toBe("did a thing");
  expect(row.status).toBe("confirmed");
  const backups = readdirSync(join(root, "data", "backups"));
  expect(backups.length).toBe(1);
});

test("backups are pruned to the last 20", () => {
  for (let i = 0; i < 22; i++) {
    const result = run({ reply: `noop ${i}`, ops: [{ op: "add_chunk", experience_id: 1, raw_text: `chunk ${i}` }] });
    expect(result.exitCode).toBe(0);
  }
  const backups = readdirSync(join(root, "data", "backups"));
  expect(backups.length).toBe(20);
});

test("narrow applies in place and keeps the fact confirmed", () => {
  run(ADD_CONFIRMED_FACT);
  const result = run({
    reply: "narrow it",
    ops: [{ op: "edit", table: "fact", id: 1, kind: "narrow", changes: { statement: "did a smaller thing" } }],
  });
  expect(result.exitCode).toBe(0);
  const row = query((db) => db.query("select statement, status from fact where id=1").get()) as any;
  expect(row.statement).toBe("did a smaller thing");
  expect(row.status).toBe("confirmed");
});

test("widen applies the change but hides the fact until reconfirmed", () => {
  run(ADD_CONFIRMED_FACT);
  const result = run({
    reply: "widen it",
    ops: [{ op: "edit", table: "fact", id: 1, kind: "widen", changes: { statement: "led a much bigger thing" } }],
  });
  expect(result.exitCode).toBe(0);
  const row = query((db) => db.query("select statement, status from fact where id=1").get()) as any;
  expect(row.statement).toBe("led a much bigger thing");
  expect(row.status).toBe("unconfirmed");
  const visible = query((db) => db.query("select * from builder_fact").all());
  expect(visible).toEqual([]);
});

test("edit on a confirmable table without kind is refused", () => {
  run(ADD_CONFIRMED_FACT);
  const result = run({
    reply: "forgot the kind",
    ops: [{ op: "edit", table: "fact", id: 1, changes: { statement: "x" } }],
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("needs kind");
});

test("drop is refused while a dependent (fact_number) is untouched", () => {
  run(ADD_CONFIRMED_FACT);
  run({ reply: "add a number", ops: [{ op: "add_row", table: "fact_number", values: { fact_id: 1, label: "n", value: 3, precision: "exact" } }] });
  const result = run({ reply: "drop without handling the number", ops: [{ op: "drop", table: "fact", id: 1 }] });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("refused");
  expect(query((db) => db.query("select count(*) c from fact").get()) as any).toEqual({ c: 1 });
});

test("drop succeeds once the dependent is also dropped in the same reply, and cleans up fact_source", () => {
  run(ADD_CONFIRMED_FACT);
  run({ reply: "add a number", ops: [{ op: "add_row", table: "fact_number", values: { fact_id: 1, label: "n", value: 3, precision: "exact" } }] });
  const result = run({
    reply: "drop both together",
    ops: [
      { op: "drop", table: "fact_number", id: 1 },
      { op: "drop", table: "fact", id: 1 },
    ],
  });
  expect(result.exitCode).toBe(0);
  expect(query((db) => db.query("select count(*) c from fact").get()) as any).toEqual({ c: 0 });
  expect(query((db) => db.query("select count(*) c from fact_source").get()) as any).toEqual({ c: 0 });
  const history = query((db) => db.query("select table_name, action from row_history order by id").all());
  expect(history).toEqual([
    { table_name: "fact_number", action: "drop" },
    { table_name: "fact", action: "drop" },
  ]);
});

test("a failed op rolls back the whole reply, including earlier successful ops in the same file", () => {
  const before = query((db) => db.query("select count(*) c from chunk").get()) as any;
  const result = run({
    reply: "second op fails",
    ops: [
      { op: "add_chunk", experience_id: 1, raw_text: "this one would succeed alone" },
      { op: "drop", table: "fact", id: 999 }, // no such row
    ],
  });
  expect(result.exitCode).toBe(1);
  const after = query((db) => db.query("select count(*) c from chunk").get()) as any;
  expect(after.c).toBe(before.c);
});

test("an unresolved $ref is refused", () => {
  const result = run({
    reply: "bad ref",
    ops: [{ op: "add_chunk", experience_id: { $ref: "nope" }, raw_text: "x" }],
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("unresolved $ref");
});

// ---------------- Fixes from issue #33 ----------------

test("a two-file-rule violation after a successful commit warns without claiming a rollback, and keeps the write", () => {
  writeFileSync(join(root, "portfolio", "stray.txt"), "oops");
  const result = run({ reply: "adds a chunk", ops: [{ op: "add_chunk", experience_id: 1, raw_text: "persisted despite the warning" }] });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("WARNING");
  expect(result.stderr).not.toContain("rolled back");
  expect(result.stdout).toContain("applied 1 op(s)");
  const row = query((db) => db.query("select count(*) c from chunk where raw_text = 'persisted despite the warning'").get()) as any;
  expect(row.c).toBe(1);
});

test("a narrow edit that would break a confirmed fact's invariants is refused -- the confirm gate re-fires", () => {
  run(ADD_CONFIRMED_FACT);
  const result = run({
    reply: "narrow, but tries to blank ownership",
    ops: [{ op: "edit", table: "fact", id: 1, kind: "narrow", changes: { ownership: "unknown" } }],
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("ownership still unknown");
  const row = query((db) => db.query("select ownership, status from fact where id=1").get()) as any;
  expect(row).toEqual({ ownership: "solo", status: "confirmed" });
});

test("drop is refused by a context_fact dependent, and succeeds once it's cleared via keys", () => {
  run(ADD_CONFIRMED_FACT);
  run({
    reply: "link a context row to the fact",
    ops: [
      { op: "add_row", ref: "ctx1", table: "context", values: { experience_id: 1, section: "result", body: "note", happened_precision: "within_experience" } },
      { op: "add_row", table: "context_fact", values: { context_id: { $ref: "ctx1" }, fact_id: 1 } },
    ],
  });
  const refused = run({ reply: "drop without handling context_fact", ops: [{ op: "drop", table: "fact", id: 1 }] });
  expect(refused.exitCode).toBe(1);
  expect(refused.stderr).toContain("context_fact");

  const contextId = (query((db) => db.query("select id from context").get()) as any).id;
  const ok = run({
    reply: "drop both together",
    ops: [
      { op: "drop", table: "context_fact", keys: { context_id: contextId, fact_id: 1 } },
      { op: "drop", table: "fact", id: 1 },
    ],
  });
  expect(ok.exitCode).toBe(0);
  expect(query((db) => db.query("select count(*) c from context_fact").get()) as any).toEqual({ c: 0 });
  expect(query((db) => db.query("select count(*) c from fact").get()) as any).toEqual({ c: 0 });
});

test("add_row on competency succeeds despite it having no id column (name is the PK)", () => {
  const result = run({
    reply: "extend the fixed competency list",
    ops: [{ op: "add_row", table: "competency", values: { name: "curiosity", meaning: "seeks out unfamiliar problems for their own sake" } }],
  });
  expect(result.exitCode).toBe(0);
  expect(query((db) => db.query("select meaning from competency where name = 'curiosity'").get()) as any).toEqual({
    meaning: "seeks out unfamiliar problems for their own sake",
  });
});

test("add_row on competency with a ref is refused, since there's no id to hand back", () => {
  const result = run({
    reply: "bad ref usage",
    ops: [{ op: "add_row", ref: "c1", table: "competency", values: { name: "curiosity", meaning: "x" } }],
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("ref is not supported");
});

test("add_row with an unknown column is refused instead of being spliced into the SQL", () => {
  const result = run({
    reply: "bad column",
    ops: [{ op: "add_row", table: "fact", values: { statement: "x", ownership: "solo", 'happened_on"); DROP TABLE fact;--': "2026" } }],
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("unknown column");
});

test("edit with an unknown column is refused instead of being spliced into the SQL", () => {
  run(ADD_CONFIRMED_FACT);
  const result = run({
    reply: "bad column edit",
    ops: [{ op: "edit", table: "fact", id: 1, kind: "narrow", changes: { 'statement = \'x\' WHERE 1=1; --': "evil" } }],
  });
  expect(result.exitCode).toBe(1);
  expect(result.stderr).toContain("unknown column");
});
