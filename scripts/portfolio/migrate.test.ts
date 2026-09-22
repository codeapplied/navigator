// Tests for migrate.ts (issue #34): spawns the real script against a
// disposable temp directory (via PORTFOLIO_APPLY_ROOT), same pattern as
// apply.test.ts.
import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";

const MIGRATE_TS = join(import.meta.dir, "migrate.ts");
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "portfolio-migrate-test-"));
  mkdirSync(join(root, "portfolio"));
  mkdirSync(join(root, "data"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

function run(): { exitCode: number; stdout: string; stderr: string } {
  const r = Bun.spawnSync(["bun", MIGRATE_TS], { env: { ...process.env, PORTFOLIO_APPLY_ROOT: root } });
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
  const dbPath = join(root, "portfolio", "portfolio.db");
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

  const backups = require("node:fs").readdirSync(join(root, "data", "backups"));
  expect(backups.length).toBe(1);
});

test("is a no-op, and doesn't touch the db or write a backup, when nothing is missing", () => {
  const dbPath = join(root, "portfolio", "portfolio.db");
  const db = new Database(dbPath);
  db.exec(SCHEMA_SQL); // current schema.ts -- already has both views
  db.exec(COMPETENCY_SEED_SQL);
  db.close();

  const result = run();
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("nothing to migrate");
  expect(require("node:fs").existsSync(join(root, "data", "backups"))).toBe(false);
});

test("running it twice on a stale db is idempotent", () => {
  const dbPath = join(root, "portfolio", "portfolio.db");
  const db = new Database(dbPath);
  db.exec(stripPostIssue29Views(SCHEMA_SQL));
  db.exec(COMPETENCY_SEED_SQL);
  db.close();

  expect(run().exitCode).toBe(0);
  const second = run();
  expect(second.exitCode).toBe(0);
  expect(second.stdout).toContain("nothing to migrate");
});
