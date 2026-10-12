import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { inboxStatus, inboxFiles, sha256File } from "./inbox-status";

let root: string;
let db: Database;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "inbox-status-test-"));
  mkdirSync(join(root, "inbox", "elocity"), { recursive: true });
  writeFileSync(join(root, "inbox", "story.md"), "a story");
  writeFileSync(join(root, "inbox", "elocity", "deck.pdf"), "pdf bytes");
  writeFileSync(join(root, "inbox", "elocity", "deck.pdf.txt"), "extracted");
  writeFileSync(join(root, "inbox", "elocity", "deck.pdf.provenance.json"), "{}");
  writeFileSync(join(root, "inbox", "experience.db"), "old db");
  db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
});

afterEach(() => {
  db.close();
  rmSync(root, { recursive: true, force: true });
});

test("lists source files only, skipping sidecars and the retired experience.db", () => {
  expect(inboxFiles(join(root, "inbox"), root).map((f) => f.path)).toEqual(["inbox/elocity/deck.pdf", "inbox/story.md"]);
});

test("a Work export folder offers only the files beside its export, not the export itself", () => {
  const wx = join(root, "inbox", "elocity", "workFiles");
  mkdirSync(join(wx, "export", "sp"), { recursive: true });
  mkdirSync(join(wx, "phase2"), { recursive: true });
  for (const f of ["work-export.md", "work-export.db", "phase1-run.log", "dryrun-report.txt", "export/sp/a.pdf", "phase2/drafts.md", "report.pdf"])
    writeFileSync(join(wx, f), "x");
  expect(inboxFiles(join(root, "inbox"), root).map((f) => f.path)).toEqual([
    "inbox/elocity/deck.pdf", "inbox/elocity/workFiles/report.pdf", "inbox/story.md"]);
});

test("a memory-prompts folder is never a source, beside an Experience or inside a Work export", () => {
  const wx = join(root, "inbox", "elocity", "workFiles");
  mkdirSync(join(root, "inbox", "elocity", "memory-prompts"), { recursive: true });
  mkdirSync(join(wx, "memory-prompts", "deals"), { recursive: true });
  for (const f of ["elocity/memory-prompts/stages.md", "elocity/workFiles/work-export.md", "elocity/workFiles/memory-prompts/deals/bottlenecks.md", "elocity/workFiles/report.pdf"])
    writeFileSync(join(root, "inbox", f), "x");
  expect(inboxFiles(join(root, "inbox"), root).map((f) => f.path)).toEqual([
    "inbox/elocity/deck.pdf", "inbox/elocity/workFiles/report.pdf", "inbox/story.md"]);
});

test("SQLite's -shm/-wal side-files and the .parked list are never sources", () => {
  for (const f of ["elocity/crm.db", "elocity/crm.db-shm", "elocity/crm.db-wal", ".parked"]) writeFileSync(join(root, "inbox", f), "x");
  expect(inboxFiles(join(root, "inbox"), root).map((f) => f.path)).toEqual([
    "inbox/elocity/crm.db", "inbox/elocity/deck.pdf", "inbox/story.md"]);
});

test("a file listed in .parked, or inside a listed folder, is parked with its issue until ingested", () => {
  mkdirSync(join(root, "inbox", "elocity", "fetch"), { recursive: true });
  writeFileSync(join(root, "inbox", "elocity", "fetch", "a.csv"), "x");
  writeFileSync(join(root, "inbox", ".parked"), "# on hold\n\ninbox/elocity/deck.pdf #88\r\ninbox/elocity/fetch/ #91\n");
  expect(inboxStatus(db, join(root, "inbox"), root).map((e) => [e.path, e.state, e.issue])).toEqual([
    ["inbox/elocity/deck.pdf", "parked", 88],
    ["inbox/elocity/fetch/a.csv", "parked", 91],
    ["inbox/story.md", "new", undefined],
  ]);
  db.query("INSERT INTO artifact (kind, title, location, sha256) VALUES ('file', 'deck', 'inbox/elocity/deck.pdf', ?)").run(sha256File(join(root, "inbox", "elocity", "deck.pdf")));
  expect(inboxStatus(db, join(root, "inbox"), root).map((e) => e.path)).toEqual(["inbox/elocity/fetch/a.csv", "inbox/story.md"]);
});

test("a .parked line without an issue number is an error, not a silent skip", () => {
  writeFileSync(join(root, "inbox", ".parked"), "inbox/story.md\n");
  expect(() => inboxStatus(db, join(root, "inbox"), root)).toThrow('"inbox/story.md" is not "<item> #<issue>"');
});

test("a file with no Artifact row is new", () => {
  expect(inboxStatus(db, join(root, "inbox"), root).map((e) => [e.path, e.state])).toEqual([
    ["inbox/elocity/deck.pdf", "new"],
    ["inbox/story.md", "new"],
  ]);
});

test("a file whose Artifact row holds its current hash is not listed", () => {
  const sha = sha256File(join(root, "inbox", "story.md"));
  db.query("INSERT INTO artifact (kind, title, location, sha256) VALUES ('file', 'story', 'inbox/story.md', ?)").run(sha);
  expect(inboxStatus(db, join(root, "inbox"), root).map((e) => e.path)).toEqual(["inbox/elocity/deck.pdf"]);
});

test("a file edited after it was ingested, or recorded with no hash, is changed", () => {
  db.query("INSERT INTO artifact (kind, title, location, sha256) VALUES ('file', 'story', 'inbox/story.md', 'stale')").run();
  db.query("INSERT INTO artifact (kind, title, location) VALUES ('file', 'deck', 'inbox/elocity/deck.pdf')").run();
  expect(inboxStatus(db, join(root, "inbox"), root).map((e) => [e.path, e.state])).toEqual([
    ["inbox/elocity/deck.pdf", "changed"],
    ["inbox/story.md", "changed"],
  ]);
});

test("a text file hashes the same with CRLF or LF line endings; a binary file hashes its exact bytes", () => {
  const p = (name: string) => join(root, "inbox", name);
  writeFileSync(p("crlf.md"), "line one\r\nline two\r\n");
  writeFileSync(p("lf.md"), "line one\nline two\n");
  expect(sha256File(p("crlf.md"))).toBe(sha256File(p("lf.md")));
  writeFileSync(p("crlf.pdf"), "line one\r\nline two\r\n");
  writeFileSync(p("lf.pdf"), "line one\nline two\n");
  expect(sha256File(p("crlf.pdf"))).not.toBe(sha256File(p("lf.pdf")));
});

test("a re-ingested file is current when any of its Artifact rows holds its hash, even an older row is stale", () => {
  const sha = sha256File(join(root, "inbox", "story.md"));
  db.query("INSERT INTO artifact (kind, title, location, sha256) VALUES ('file', 'story', 'inbox/story.md', 'stale')").run();
  db.query("INSERT INTO artifact (kind, title, location, sha256) VALUES ('file', 'story', 'inbox/story.md', ?)").run(sha);
  expect(inboxStatus(db, join(root, "inbox"), root).map((e) => e.path)).toEqual(["inbox/elocity/deck.pdf"]);
});
