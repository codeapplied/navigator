import { test, expect } from "bun:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { add, entries, line } from "./decision-log";

const file = () => join(mkdtempSync(join(tmpdir(), "decision-log-test-")), "decision-log.md");
const at = new Date("2026-11-07T09:00:00Z");

test("a line holds the IST time, the chat, what was decided and its undo, on one line", () => {
  expect(line({ at, chat: "e9e6c500-f976-476d", what: "closed #12:\nsettled by #20", undo: "reopen #12" }))
    .toBe("- 2026-11-07 14:30 IST · chat e9e6c500 · closed #12: settled by #20 · undo: reopen #12\n");
});

test("the first add writes the header; later adds append", () => {
  const f = file();
  add({ at, chat: "a", what: "posted the plan comment on #30", undo: "delete the comment" }, f);
  add({ at: new Date(at.getTime() + 60_000), chat: "b", what: "started #31's build", undo: "say stop" }, f);
  const text = readFileSync(f, "utf8");
  expect(text.startsWith("# Decision log\n")).toBe(true);
  expect(entries(text)).toHaveLength(2);
  expect(entries(text, Date.parse("2026-11-07T09:00:30Z"))).toEqual(["- 2026-11-07 14:31 IST · chat b · started #31's build · undo: say stop"]);
});

test("an entry with no undo is refused", () => {
  expect(() => add({ at, chat: "a", what: "closed #12", undo: " " }, file())).toThrow(/undo/);
});
