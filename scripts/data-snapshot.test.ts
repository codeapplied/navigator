// Tests for scripts/data-snapshot.ts on a temp data folder with a local bare
// remote: a change becomes one pushed commit, no change makes no commit, and
// the restore drill brings a deleted row back.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { restore, snapshot } from "./data-snapshot";

const base = mkdtempSync(join(tmpdir(), "navigator-snapshot-test-"));
const dir = join(base, "data");
const remote = join(base, "remote.git");
const git = (cwd: string, ...args: string[]) => {
  const r = Bun.spawnSync(["git", ...args], { cwd });
  if (r.exitCode !== 0) throw new Error(r.stderr.toString());
  return r.stdout.toString().trim();
};

beforeAll(() => {
  Bun.spawnSync(["git", "init", "-q", "--bare", remote]);
  Bun.spawnSync(["git", "init", "-q", dir]);
  git(dir, "config", "user.email", "t@t");
  git(dir, "config", "user.name", "t");
  writeFileSync(join(dir, ".gitignore"), "/*.db\n/backups/\n");
  git(dir, "add", ".gitignore");
  git(dir, "commit", "-qm", "init");
  git(dir, "remote", "add", "origin", remote);
  git(dir, "push", "-q", "origin", "HEAD");
  const db = new Database(join(dir, "navigator.db"));
  db.exec("CREATE TABLE applications (id INTEGER PRIMARY KEY, company TEXT); INSERT INTO applications (company) VALUES ('Acme'), ('Globex')");
  db.close();
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

test("a change becomes one commit on the remote, with a readable text copy", () => {
  const r = snapshot(dir, new Date("2026-10-12T03:00:00Z"));
  expect(r.changed).toEqual(["history/navigator.sql"]);
  expect(r.pushed).toBe(true);
  expect(git(remote, "log", "-1", "--format=%s")).toBe("Snapshot 2026-10-12 08:30 IST: navigator.sql");
  expect(git(remote, "show", "HEAD:history/navigator.sql")).toContain("INSERT INTO applications VALUES(2,'Globex');");
  expect(git(dir, "ls-files")).not.toContain("navigator.db");
});

test("no change makes no commit", () => {
  const head = git(dir, "rev-parse", "HEAD");
  expect(snapshot(dir).commit).toBe(null);
  expect(git(dir, "rev-parse", "HEAD")).toBe(head);
});

test("a commit whose push failed is pushed on the next snapshot", () => {
  const db = new Database(join(dir, "navigator.db"));
  db.exec("INSERT INTO applications (company) VALUES ('Initech')");
  db.close();
  git(dir, "remote", "set-url", "origin", join(base, "missing.git"));
  expect(() => snapshot(dir)).toThrow(/push/);
  git(dir, "remote", "set-url", "origin", remote);
  const r = snapshot(dir);
  expect(r.commit).toBe(null);
  expect(r.pushed).toBe(true);
  expect(git(remote, "show", "HEAD:history/navigator.sql")).toContain("'Initech'");
});

test("restore drill: a deleted row comes back from the history", () => {
  const db = new Database(join(dir, "navigator.db"));
  db.exec("DELETE FROM applications WHERE company = 'Globex'");
  db.close();
  const out = restore("navigator", dir);
  const back = new Database(out, { readonly: true });
  expect((back.query("SELECT company FROM applications ORDER BY id").all() as { company: string }[]).map((r) => r.company)).toEqual(["Acme", "Globex", "Initech"]);
  back.close();
  expect(existsSync(join(dir, "navigator.db"))).toBe(true);
});

test("restore refuses a name it doesn't know", () => {
  expect(() => restore("passwords", dir)).toThrow(/unknown database/);
});
