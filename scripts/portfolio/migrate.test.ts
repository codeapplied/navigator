// Tests for migrate.ts (issue #34): spawns the real script against a
// disposable temp directory (via NAVIGATOR_DATA), same pattern as
// apply.test.ts.
import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, createSchema, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers } from "./history";

const MIGRATE_TS = join(import.meta.dir, "migrate.ts");
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "portfolio-migrate-test-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function run(): { exitCode: number; stdout: string; stderr: string } {
  const r = Bun.spawnSync(["bun", MIGRATE_TS], { env: { ...process.env, NAVIGATOR_DATA: root } });
  return { exitCode: r.exitCode, stdout: r.stdout.toString(), stderr: r.stderr.toString() };
}

function names(dbPath: string): Set<string> {
  const db = new Database(dbPath, { readonly: true });
  try {
    return new Set((db.query("SELECT name FROM sqlite_master").all() as { name: string }[]).map((r) => r.name));
  } finally {
    db.close();
  }
}

// Schema as it stood before issue #29 added builder_experience and
// builder_attribute_evidence -- reproduces the real committed portfolio.db's
// drift without depending on it.
function stripPostIssue29Views(sql: string): string {
  return sql
    .replace(/CREATE VIEW builder_experience[\s\S]*?;\n/, "")
    .replace(/CREATE VIEW builder_attribute_evidence[\s\S]*?;\n/, "");
}

test("adds the missing views to a db created before they existed, and backs up first", () => {
  const dbPath = join(root, "portfolio.db");
  const db = new Database(dbPath);
  db.exec(stripPostIssue29Views(SCHEMA_SQL));
  db.exec(COMPETENCY_SEED_SQL);
  db.close();
  expect(names(dbPath).has("builder_experience")).toBe(false);

  const result = run();
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("created builder_experience");
  expect(result.stdout).toContain("created builder_attribute_evidence");
  expect(names(dbPath).has("builder_experience")).toBe(true);
  expect(names(dbPath).has("builder_attribute_evidence")).toBe(true);

  const backups = require("node:fs").readdirSync(join(root, "backups"));
  expect(backups.length).toBe(1);
});

test("is a no-op, and doesn't touch the db or write a backup, when nothing is missing", () => {
  const dbPath = join(root, "portfolio.db");
  const db = new Database(dbPath);
  createSchema(db); // current schema.ts -- already has both views
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  db.close();

  const result = run();
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("nothing to migrate");
  expect(require("node:fs").existsSync(join(root, "backups"))).toBe(false);
});

test("running it twice on a stale db is idempotent", () => {
  const dbPath = join(root, "portfolio.db");
  const db = new Database(dbPath);
  db.exec(stripPostIssue29Views(SCHEMA_SQL));
  db.exec(COMPETENCY_SEED_SQL);
  db.close();

  expect(run().exitCode).toBe(0);
  const second = run();
  expect(second.exitCode).toBe(0);
  expect(second.stdout).toContain("nothing to migrate");
});

function v1DbWithData(dbPath: string): void {
  const db = new Database(dbPath);
  db.exec(readFileSync(join(import.meta.dir, "fixtures", "schema-v1.sql"), "utf8"));
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Co','T')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision) VALUES ('s','solo','within_experience')");
  db.exec("UPDATE fact SET status='confirmed', readback_id=1 WHERE id=1");
  db.exec("INSERT INTO row_history (table_name, row_id, action, before_json, after_json, reply_text) VALUES ('fact', 1, 'edit_narrow', '{}', '{}', 'old reply')");
  db.close();
}

test("brings a v1 db up to schema v2 without losing confirmed rows or legacy history", () => {
  const dbPath = join(root, "portfolio.db");
  v1DbWithData(dbPath);

  const result = run();
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("added column chunk.provenance");
  expect(result.stdout).toContain("rebuilt row_history");
  expect(result.stdout).toContain("created artifact");
  expect(result.stdout).toContain("installed history triggers");

  const db = new Database(dbPath);
  try {
    expect((db.query("SELECT status FROM fact WHERE id = 1").get() as any).status).toBe("confirmed");
    expect((db.query("SELECT provenance FROM chunk WHERE id = 1").get() as any).provenance).toBe("unknown");
    expect((db.query("SELECT reply_text FROM row_history WHERE id = 1").get() as any).reply_text).toBe("old reply");
    db.exec("INSERT INTO tag (name) VALUES ('ev')");
    const newest = db.query("SELECT id, action FROM row_history ORDER BY id DESC LIMIT 1").get() as any;
    expect(newest.action).toBe("insert");
    expect(newest.id).toBeGreaterThan(1);
  } finally {
    db.close();
  }

  expect(run().stdout).toContain("nothing to migrate");
});

test("replaces a view whose definition drifted from schema.ts", () => {
  const dbPath = join(root, "portfolio.db");
  const db = new Database(dbPath);
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  db.exec("DROP VIEW builder_artifact");
  db.exec("CREATE VIEW builder_artifact AS SELECT * FROM artifact");
  db.close();

  const result = run();
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("replaced builder_artifact");
  expect(run().stdout).toContain("nothing to migrate");
});

test("adds viewpoint's stance, speaker and source to a db made before #1076, keeping confirmed rows with no stance", () => {
  const dbPath = join(root, "portfolio.db");
  const db = new Database(dbPath);
  db.exec(
    SCHEMA_SQL.replace(
      "  readback_id INTEGER REFERENCES readback(id),\n  stance TEXT CHECK (stance IS NULL OR stance IN ('saw','believe','quoting')),\n  speaker_party_id INTEGER REFERENCES party(id),\n  source_artifact_id INTEGER REFERENCES artifact(id),\n  endorsement TEXT CHECK (endorsement IS NULL OR endorsement IN ('agree','partly','curious','reject'))\n);",
      "  readback_id INTEGER REFERENCES readback(id)\n);",
    ).replace(/CREATE TRIGGER viewpoint_(quoting|endorsement)_gate_\w+[\s\S]*?END;\n/g, ""),
  );
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('job','Test Co','Tester','2026-01')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'w')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-27T00:00:00Z')");
  db.exec("INSERT INTO viewpoint (statement, status, readback_id) VALUES ('old view', 'confirmed', 1)");
  expect(db.query("PRAGMA table_info(viewpoint)").all().some((c: any) => c.name === "stance")).toBe(false);
  db.close();

  const result = run();
  expect(result.stderr).toBe("");
  expect(result.exitCode).toBe(0);
  for (const c of ["stance", "speaker_party_id", "source_artifact_id"]) expect(result.stdout).toContain(`added column viewpoint.${c}`);
  expect(result.stdout).toContain("created viewpoint_quoting_gate_insert");
  const after = new Database(dbPath);
  expect(after.query("SELECT statement, status, stance FROM builder_viewpoint").all()).toEqual([{ statement: "old view", status: "confirmed", stance: null }]);
  expect(() => after.exec("INSERT INTO viewpoint (statement, stance) VALUES ('q', 'quoting')")).toThrow("quoting needs a speaker and a source");
  after.close();
  expect(run().stdout).toContain("nothing to migrate");
});

test("adds viewpoint.endorsement and viewpoint_source.locator to a db made before #1104, keeping rows with both empty", () => {
  const dbPath = join(root, "portfolio.db");
  const db = new Database(dbPath);
  db.exec(
    SCHEMA_SQL.replace(
      "  source_artifact_id INTEGER REFERENCES artifact(id),\n  endorsement TEXT CHECK (endorsement IS NULL OR endorsement IN ('agree','partly','curious','reject'))\n);",
      "  source_artifact_id INTEGER REFERENCES artifact(id)\n);",
    )
      .replace("  quote TEXT NOT NULL,\n  locator TEXT\n);", "  quote TEXT NOT NULL\n);")
      .replace(/CREATE TRIGGER viewpoint_endorsement_gate_\w+[\s\S]*?END;\n/g, ""),
  );
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('job','Test Co','Tester','2026-01')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'w')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-27T00:00:00Z')");
  db.exec("INSERT INTO viewpoint (statement, status, readback_id) VALUES ('old view', 'confirmed', 1)");
  db.exec("INSERT INTO viewpoint_source (viewpoint_id, chunk_id, quote) VALUES (1, 1, 'q')");
  expect(db.query("PRAGMA table_info(viewpoint)").all().some((c: any) => c.name === "endorsement")).toBe(false);
  db.close();

  const result = run();
  expect(result.stderr).toBe("");
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("added column viewpoint.endorsement");
  expect(result.stdout).toContain("added column viewpoint_source.locator");
  expect(result.stdout).toContain("created viewpoint_endorsement_gate_insert");
  const after = new Database(dbPath);
  expect(after.query("SELECT statement, endorsement FROM builder_viewpoint").all()).toEqual([{ statement: "old view", endorsement: null }]);
  expect(after.query("SELECT quote, locator FROM viewpoint_source").all()).toEqual([{ quote: "q", locator: null }]);
  expect(() => after.exec("INSERT INTO viewpoint (statement, endorsement) VALUES ('x', 'agree')")).toThrow("endorsement needs a confirmed read-back");
  after.close();
  expect(run().stdout).toContain("nothing to migrate");
});

test("fails loudly on a schema.ts column it has no migration for", () => {
  const dbPath = join(root, "portfolio.db");
  const db = new Database(dbPath);
  db.exec(SCHEMA_SQL.replace("  note TEXT,\n  UNIQUE (kind, name)", "  UNIQUE (kind, name)"));
  db.exec(COMPETENCY_SEED_SQL);
  db.close();

  const result = run();
  expect(result.exitCode).not.toBe(0);
  expect(result.stderr).toContain("party.note");
  expect(require("node:fs").existsSync(join(root, "backups"))).toBe(false);
});
