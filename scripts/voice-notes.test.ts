import { expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { addSpoken, openedAndEditedOnlyByJobSeeker, parseNotes, replyFor, saveNotes } from "./voice-notes";

const body = `### Topic

A job or project I did

### Note 1

So um I think we shipped it weekly, you know?

### Note 2

_No response_

### Note 3

Second one, with a line
break.

### Note 4

_No response_

### Note 5

_No response_`;

test("parseNotes keeps the words verbatim and skips empty notes", () => {
  expect(parseNotes(body)).toEqual(["So um I think we shipped it weekly, you know?", "Second one, with a line\nbreak."]);
});

test("saveNotes saves own_words chunks and holds a secret-shaped note", () => {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE chunk (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id INTEGER NOT NULL, raw_text TEXT NOT NULL, provenance TEXT NOT NULL DEFAULT 'unknown')");
  const key = "ghp_" + "a".repeat(36);
  const r = saveNotes(db, ["first note", `token ${key}`, "third note"], 1);
  expect(r.saved).toEqual([1, 2]);
  expect(r.duplicates).toEqual([]);
  expect(r.held).toEqual([{ note: 2, kinds: ["GitHub token"] }]);
  const rows = db.query("SELECT raw_text, provenance, experience_id FROM chunk").all();
  expect(rows).toEqual([
    { raw_text: "first note", provenance: "own_words", experience_id: 1 },
    { raw_text: "third note", provenance: "own_words", experience_id: 1 },
  ]);
});

test("addSpoken adds ids once, sorted, and keeps the other keys", () => {
  const out = JSON.parse(addSpoken('{"spoken":[5],"excluded":[9],"confirmed":[1]}', [3, 5, 7]));
  expect(out).toEqual({ spoken: [3, 5, 7], excluded: [9], confirmed: [1, 3, 5, 7] });
});

test("replyFor withholds a secret-shaped note from the write reply", () => {
  const key = "ghp_" + "a".repeat(36);
  const r = replyFor("9", ["fine note", `token ${key}`]);
  expect(r).toContain("fine note");
  expect(r).not.toContain(key);
});

test("only an issue the job seeker opened and edited, with full history, is trusted", () => {
  const ok = { author: { login: "codeapplied" }, userContentEdits: { pageInfo: { hasNextPage: false }, nodes: [{ editor: { login: "codeapplied" } }] } };
  expect(openedAndEditedOnlyByJobSeeker(ok)).toBe(true);
  expect(openedAndEditedOnlyByJobSeeker({ ...ok, author: { login: "someone" } })).toBe(false);
  expect(openedAndEditedOnlyByJobSeeker({ ...ok, userContentEdits: { ...ok.userContentEdits, nodes: [{ editor: { login: "other" } }] } })).toBe(false);
  expect(openedAndEditedOnlyByJobSeeker({ ...ok, userContentEdits: { ...ok.userContentEdits, pageInfo: { hasNextPage: true } } })).toBe(false);
  expect(openedAndEditedOnlyByJobSeeker(null)).toBe(false);
});

test("saveNotes skips a note already saved, so a re-run counts nothing twice", () => {
  const db = new Database(":memory:");
  db.exec("CREATE TABLE chunk (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id INTEGER NOT NULL, raw_text TEXT NOT NULL, provenance TEXT NOT NULL DEFAULT 'unknown')");
  saveNotes(db, ["3 of us shipped it weekly"], 1);
  const again = saveNotes(db, ["3 of us shipped it weekly", "a new one"], 1);
  expect(again.saved).toEqual([2]);
  expect(again.duplicates).toEqual([1]);
  expect(db.query("SELECT count(*) AS n FROM chunk").get()).toEqual({ n: 2 });
});
