import { test, expect, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addNote, mergeNotes, istNow, cell } from "./note";

// #1299: worker notes. Rows land on disk one at a time; merge counts exact duplicates and stops on a file it doesn't know.
const dir = mkdtempSync(join(tmpdir(), "navigator-note-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const job = (n: string) => { const d = join(dir, n); mkdirSync(d, { recursive: true }); return d; };

test("istNow reads the clock in IST", () => {
  expect(istNow(new Date("2026-12-25T09:12:00Z"))).toBe("2026-12-25 14:42");
});

test("a cell keeps one line and escapes bars", () => {
  expect(cell("a | b\nc")).toBe("a \\| b c");
});

test("add creates the file with a header, numbers rows, keeps pipes", () => {
  const d = job("a");
  const f = addNote(d, "people", "worker", "key not found | hunter", { cause: "wrong path", suggestion: "name the path on the card" }, new Date("2026-12-25T02:38:00Z"));
  addNote(d, "people", "job-seeker", "📝 the label is cut off at 51 columns");
  const t = readFileSync(f, "utf8");
  expect(t).toContain("| N1 | 2026-12-25 08:08 | worker | key not found \\| hunter | wrong path | name the path on the card |  |");
  expect(t).toContain("| N2 |");
  expect(t).toContain("job seeker 📝 | 📝 the label is cut off at 51 columns");
});

test("add refuses a bad piece, an empty note, a missing folder", () => {
  const d = job("b");
  expect(() => addNote(d, "../x", "worker", "x")).toThrow();
  expect(() => addNote(d, "people", "worker", "  ")).toThrow();
  expect(() => addNote(join(dir, "none"), "people", "worker", "x")).toThrow();
});

test("add refuses a file that is not a notes file", () => {
  const d = job("c");
  mkdirSync(join(d, "notes"));
  writeFileSync(join(d, "notes", "people.md"), "hello\n");
  expect(() => addNote(d, "people", "worker", "x")).toThrow(/not a notes file/);
});

test("merge counts the same words across files and keeps the pieces", () => {
  const d = job("d");
  addNote(d, "people", "worker", "Hunter key not found", { cause: "path" }, new Date("2026-12-25T02:38:00Z"));
  addNote(d, "dossier", "worker", "hunter  KEY not found", {}, new Date("2026-12-25T02:40:00Z"));
  addNote(d, "dossier", "worker", "Posting date was wrong", {}, new Date("2026-12-25T02:41:00Z"));
  addNote(d, "people", "job-seeker", "Hunter key not found");
  const r = mergeNotes(d);
  expect(r.notes).toBe(4);
  expect(r.rows).toBe(3); // the job seeker's line is its own row, not joined to a worker's
  const t = readFileSync(r.file, "utf8");
  expect(t).toContain("seen 2× (people/N1, dossier/N1)");
  expect(t).toContain("| people, dossier |");
  expect(t).toContain("once");
});

test("merge stops on a file it does not recognise", () => {
  const d = job("e");
  mkdirSync(join(d, "notes"));
  writeFileSync(join(d, "notes", "x.md"), "free text\n");
  expect(() => mergeNotes(d)).toThrow(/x.md is not a notes file/);
});

test("merge with no notes writes an empty table", () => {
  const d = job("f");
  expect(mergeNotes(d).rows).toBe(0);
});

test("CLI add then merge", () => {
  const d = job("g");
  const run = (...a: string[]) => Bun.spawnSync(["bun", join(import.meta.dir, "note.ts"), ...a], { stdout: "pipe", stderr: "pipe" });
  const a = run("add", d, "fit-check", "worker", "one", "--cause", "c");
  expect(a.exitCode).toBe(0);
  expect(run("add", d, "fit-check", "worker", "x", "--bogus", "1").exitCode).toBe(1);
  const m = run("merge", d);
  expect(m.exitCode).toBe(0);
  expect(m.stdout.toString()).toContain("merged 1 note(s) into 1 row(s)");
});
