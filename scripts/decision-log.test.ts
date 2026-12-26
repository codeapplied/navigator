import { test, expect } from "bun:test";
import { appendFileSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { add, demoted, digest, entries, line, parse, OVERRIDE_UNDO } from "./decision-log";

const file = () => join(mkdtempSync(join(tmpdir(), "decision-log-test-")), "decision-log.md");
const at = new Date("2026-11-07T09:00:00Z");

test("a line holds the IST time, the chat, what was decided and its undo, on one line", () => {
  expect(line({ at, chat: "e9e6c500-f976-476d", what: "closed #12:\nsettled by #20", undo: "reopen #12" }))
    .toBe("- 2026-11-07 14:30 IST · chat e9e6c500 · closed #12: settled by #20 · undo: reopen #12\n");
});

test("the first add writes the header; later adds append", () => {
  const f = file();
  add({ at, chat: "a", kind: "housekeeping", what: "posted the plan comment on #30", undo: "delete the comment" }, f);
  add({ at: new Date(at.getTime() + 60_000), chat: "b", kind: "start", what: "started #31's build", undo: "say stop" }, f);
  const text = readFileSync(f, "utf8");
  expect(text.startsWith("# Decision log\n")).toBe(true);
  expect(entries(text)).toHaveLength(2);
  expect(entries(text, Date.parse("2026-11-07T09:00:30Z"))).toEqual(["- 2026-11-07 14:31 IST · chat b · kind start · started #31's build · undo: say stop"]);
});

test("an entry with no undo is refused", () => {
  expect(() => add({ at, chat: "a", kind: "start", what: "closed #12", undo: " " }, file())).toThrow(/undo/);
});

test("a call names its row; an unknown row or an override with none is refused", () => {
  expect(line({ at, chat: "a", kind: "merge", what: "merged #905", undo: "revert" })).toBe("- 2026-11-07 14:30 IST · chat a · kind merge · merged #905 · undo: revert\n");
  expect(() => add({ at, chat: "a", kind: "nope", what: "x", undo: "y" }, file())).toThrow(/unknown kind/);
  expect(() => add({ at, chat: "a", what: "x", undo: "y" }, file())).toThrow(/names its kind/);
  expect(() => add({ at, chat: "a", override: true, what: "x", undo: "y" }, file())).toThrow(/names its kind/);
});

test("lines parse back, old ones with no row included", () => {
  expect(parse("- 2026-11-07 14:30 IST · chat a · kind merge · override: wanted a squash · undo: the job seeker's own call")).toMatchObject({ kind: "merge", override: true, what: "wanted a squash" });
  expect(parse("- 2026-11-07 14:30 IST · chat a · closed #12 · undo: reopen #12")).toMatchObject({ kind: null, override: false, what: "closed #12", undo: "reopen #12" });
});

test("a row overridden twice in 14 days moves to ask-me; once, or long ago, does not", () => {
  const f = file();
  const now = Date.parse("2026-11-20T00:00:00Z");
  const o = (when: string, kind: string) => add({ at: new Date(when), chat: "a", kind, what: "changed it", undo: OVERRIDE_UNDO, override: true }, f);
  o("2026-11-19T00:00:00Z", "merge"); o("2026-11-18T00:00:00Z", "merge");
  o("2026-11-19T00:00:00Z", "how");
  o("2026-10-01T00:00:00Z", "housekeeping"); o("2026-10-02T00:00:00Z", "housekeeping");
  expect(demoted(readFileSync(f, "utf8"), now)).toEqual(["merge"]);
});

test("the digest lists each call with its undo, the overrides, and the rows moved", () => {
  const f = file();
  add({ at, chat: "a", kind: "merge", what: "merged #905", undo: "revert PR #905" }, f);
  appendFileSync(f, "- 2026-11-07 14:30 IST · chat a · posted a comment · undo: delete it\n"); // a line from before D36: still read
  add({ at, chat: "b", kind: "merge", what: "wanted it held", undo: OVERRIDE_UNDO, override: true }, f);
  add({ at, chat: "b", kind: "merge", what: "wanted it held again", undo: OVERRIDE_UNDO, override: true }, f);
  const d = digest(readFileSync(f, "utf8"), 0, at.getTime()).join("\n");
  expect(d).toContain("| merge (Alone) | 1 | 2 |");
  expect(d).toContain("| merged #905 | revert PR #905 |");
  expect(d).toContain("| wanted it held again |");
  expect(d).toContain("Moved to ask-me (2+ overrides in 14 days): merge.");
  expect(digest("", 0)).toEqual(["No calls made without you in this window."]);
});

test("move <row> back: a restore clears the row's overrides; new ones count again", () => {
  const f = file();
  const now = Date.parse("2026-11-20T00:00:00Z");
  const o = (when: string) => add({ at: new Date(when), chat: "a", kind: "merge", what: "changed it", undo: OVERRIDE_UNDO, override: true }, f);
  o("2026-11-15T00:00:00Z"); o("2026-11-16T00:00:00Z");
  expect(demoted(readFileSync(f, "utf8"), now)).toEqual(["merge"]);
  add({ at: new Date("2026-11-17T00:00:00Z"), chat: "a", kind: "merge", what: "moved back", undo: OVERRIDE_UNDO, restore: true }, f);
  expect(demoted(readFileSync(f, "utf8"), now)).toEqual([]);
  o("2026-11-18T00:00:00Z");
  expect(demoted(readFileSync(f, "utf8"), now)).toEqual([]);
  o("2026-11-19T00:00:00Z");
  expect(demoted(readFileSync(f, "utf8"), now)).toEqual(["merge"]);
  expect(digest(readFileSync(f, "utf8"), 0, now).join("\n")).not.toContain("| moved back |");
});
