// Tests for scripts/data-dir.ts: two sessions writing one live database at
// once, and the migrations-only-add check (ADR 0009).
import { afterAll, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertNothingRemoved, draftTarget, draftTargetOfCwd, draftsFolder, openDb, removeDraft, removeSentDraft, schemaSnapshot } from "./data-dir";

const dir = mkdtempSync(join(tmpdir(), "navigator-data-dir-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const DATA_DIR_TS = join(import.meta.dir, "data-dir.ts");

test("two sessions writing at the same moment both land: the second waits instead of failing", async () => {
  const path = join(dir, "two-writers.db");
  const setup = new Database(path);
  setup.exec("PRAGMA journal_mode = DELETE; CREATE TABLE t (who TEXT)");
  setup.close();
  // Session A holds a write transaction for 700 ms; session B starts writing
  // 200 ms in, while A still holds the lock.
  const writer = (who: string, delayMs: number, holdMs: number) => `
    import { openDb } from ${JSON.stringify(DATA_DIR_TS)};
    await Bun.sleep(${delayMs});
    const db = openDb(${JSON.stringify(path)});
    db.exec("BEGIN IMMEDIATE");
    db.query("INSERT INTO t VALUES (?)").run(${JSON.stringify(who)});
    await Bun.sleep(${holdMs});
    db.exec("COMMIT");
    db.close();`;
  const run = (code: string) => Bun.spawn(["bun", "-e", code], { stderr: "pipe" });
  const a = run(writer("A", 0, 700));
  const b = run(writer("B", 200, 0));
  const [ea, eb] = await Promise.all([a.exited, b.exited]);
  expect(await new Response(b.stderr).text()).toBe("");
  expect([ea, eb]).toEqual([0, 0]);
  const check = new Database(path, { readonly: true });
  expect((check.query("SELECT who FROM t ORDER BY who").all() as { who: string }[]).map((r) => r.who)).toEqual(["A", "B"]);
  check.close();
});

test("openDb sets the lock wait", () => {
  const db = openDb(join(dir, "timeout.db"));
  expect((db.query("PRAGMA busy_timeout").get() as { timeout: number }).timeout).toBe(5000);
  db.close();
});

const sample = () => {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE a (x, y); INSERT INTO a VALUES (1, 2), (3, 4); CREATE TABLE b (z)");
  return db;
};

test("a migration that only adds passes", () => {
  const db = sample();
  const before = schemaSnapshot(db);
  db.exec("ALTER TABLE a ADD COLUMN w; CREATE TABLE c (q); INSERT INTO a VALUES (5, 6, 7)");
  expect(() => assertNothingRemoved(before, db)).not.toThrow();
});

test("a migration that drops a table, a column or rows is refused, naming what it removed", () => {
  const db = sample();
  const before = schemaSnapshot(db);
  db.exec("DROP TABLE b; ALTER TABLE a DROP COLUMN y; DELETE FROM a WHERE x = 1");
  expect(() => assertNothingRemoved(before, db)).toThrow(/may only add; it removed column a\.y, 1 row\(s\) of a, table b/);
});

test("a table rebuilt with every column and row kept passes", () => {
  const db = sample();
  const before = schemaSnapshot(db);
  db.exec("CREATE TABLE a_new (x, y, extra); INSERT INTO a_new (x, y) SELECT x, y FROM a; DROP TABLE a; ALTER TABLE a_new RENAME TO a");
  expect(() => assertNothingRemoved(before, db)).not.toThrow();
});

test("a Drafts folder is issue-<n> or job-<id> under the Drafts root, and nothing else", () => {
  expect(draftsFolder(draftTarget("issue", 774), "/r")).toBe("/r/issue-774");
  expect(draftsFolder(draftTarget("job", "10"), "/r")).toBe("/r/job-10");
  for (const bad of ["", "..", "issue-", "issue-7/../x", "drafts", "job-1x"]) expect(() => draftsFolder(bad, "/r")).toThrow(/issue-<n> or job-/);
  expect(() => draftTarget("job", "../x")).toThrow(/issue-<n> or job-/);
});

test("removeDraft takes one Draft's files and leaves the other unsent Drafts", () => {
  const root = join(dir, "drafts-root");
  const folder = join(root, "job-1");
  mkdirSync(folder, { recursive: true });
  for (const f of ["q1.json", "q1.pdf", "q2.json", "r.outcomes.json"]) writeFileSync(join(folder, f), "{}");
  removeDraft(folder, "q1.md");
  expect(readdirSync(folder).sort()).toEqual(["q2.json", "r.outcomes.json"]);
  removeDraft(folder, "q2.json");
  expect(existsSync(folder)).toBe(false);
  removeDraft(folder, "q2.json");
});

test("removeSentDraft names the target's folder, and does nothing for a Document with no file", () => {
  const root = join(dir, "drafts-root-2");
  mkdirSync(join(root, "job-3"), { recursive: true });
  writeFileSync(join(root, "job-3", "a.json"), "{}");
  removeSentDraft("job-3", null, root);
  expect(existsSync(join(root, "job-3", "a.json"))).toBe(true);
  removeSentDraft("job-3", "data/documents/a.md", root);
  expect(existsSync(join(root, "job-3"))).toBe(false);
});

test("a chat in an issue's worktree reads its Drafts target from the folder name", () => {
  expect(draftTargetOfCwd("/home/joy/navigator/.claude/worktrees/issue-774-drafts-data-folder")).toBe("issue-774");
  expect(draftTargetOfCwd("/home/joy/navigator/.claude/worktrees/issue-774-x/resume")).toBe("issue-774");
  expect(draftTargetOfCwd("/home/joy/navigator")).toBeNull();
});

test("a Job's Suggestion answers keep its Drafts folder after the last Draft is sent (#1010)", () => {
  const root = mkdtempSync(join(tmpdir(), "drafts-sugg-"));
  const folder = join(root, "job-30");
  mkdirSync(folder);
  writeFileSync(join(folder, "Resume-I-draft.json"), "{}");
  writeFileSync(join(folder, "suggestions.outcomes.json"), "{}");
  removeDraft(folder, "Resume-I-draft.json");
  expect(readdirSync(folder)).toEqual(["suggestions.outcomes.json"]);
  rmSync(root, { recursive: true, force: true });
});
