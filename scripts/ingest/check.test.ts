import { Database } from "bun:sqlite";
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkAgainstPortfolio, containment, findMatches, lineDiff, shingles, textFilesIn } from "./check";

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "ingest-check-")); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const put = (name: string, text: string) => { const p = join(dir, name); writeFileSync(p, text); return p; };
const PROSE = "the quick brown fox jumps over the lazy dog while the cat sleeps by the warm fire tonight";

describe("shingles and containment", () => {
  test("5-word shingles, case and punctuation ignored", () => {
    expect(shingles("One two, THREE four five six").size).toBe(2);
    expect(shingles("a b").size).toBe(1);
    expect(shingles("").size).toBe(0);
  });
  test("a copy scores 1, unrelated text 0", () => {
    expect(containment(PROSE, PROSE)).toBe(1);
    expect(containment(PROSE, "nothing in common here at all, just other words entirely different")).toBe(0);
  });
  test("directional: a short note inside a long one", () => {
    const long = `${PROSE} and then a great many further words follow to make this note much longer than before`;
    expect(containment(PROSE, long)).toBe(1);
    expect(containment(long, PROSE)).toBeLessThan(1);
  });
});

describe("findMatches", () => {
  test("same bytes, CRLF or LF, is a match at 1", () => {
    const a = put("a.md", "line one\nline two\n");
    put("b.md", "line one\r\nline two\r\n");
    const m = findMatches(a, textFilesIn(dir));
    expect(m).toHaveLength(1);
    expect(m[0].sameBytes).toBe(true);
  });
  test("a header-only difference stops at 0.5 or more", () => {
    const a = put("a.md", `# one header\n${PROSE}\n`);
    put("b.md", `# another header line\n${PROSE}\n`);
    const m = findMatches(a, textFilesIn(dir));
    expect(m).toHaveLength(1);
    expect(m[0].sameBytes).toBe(false);
    expect(m[0].containment).toBeGreaterThanOrEqual(0.5);
  });
  test("unrelated notes and the file itself are skipped", () => {
    const a = put("a.md", PROSE);
    put("b.md", "completely different material about unrelated gardening, soil and seed trays in spring");
    expect(findMatches(a, textFilesIn(dir))).toEqual([]);
  });
});

test("textFilesIn reads sub-folders only when deep", () => {
  const dir = mkdtempSync(join(tmpdir(), "check-deep-"));
  try {
    mkdirSync(join(dir, "ref-a"));
    writeFileSync(join(dir, "top.md"), "x");
    writeFileSync(join(dir, "ref-a", "text.md"), "y");
    expect(textFilesIn(dir).map((p) => p.slice(dir.length + 1))).toEqual(["top.md"]);
    expect(textFilesIn(dir, true).map((p) => p.slice(dir.length + 1))).toEqual(["ref-a/text.md", "top.md"]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("lineDiff lists lines each side lacks", () => {
  expect(lineDiff("x\ny\n", "y\nz\n")).toEqual({ onlyInA: ["x"], onlyInB: ["z"] });
});

describe("checkAgainstPortfolio", () => {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE experience (org TEXT, title TEXT)");
  db.exec("INSERT INTO experience VALUES ('Acme Ltd', 'Associate')");
  test("flags an employer named without the stored title", () => {
    expect(checkAgainstPortfolio("Worked at Acme Ltd as Trainee.", db)).toHaveLength(1);
  });
  test("passes when the stored title is there, or the employer is not named", () => {
    expect(checkAgainstPortfolio("Acme Ltd, Associate", db)).toEqual([]);
    expect(checkAgainstPortfolio("Nothing about employers", db)).toEqual([]);
  });
});
