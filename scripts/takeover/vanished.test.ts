import { expect, test } from "bun:test";
import { changesIn, decisionsOf } from "./vanished.ts";

const body = (rows: string, tail = "") => `**Why**\n\nx\n\n**Decisions**\n\n| # | Decision | Who |\n|---|---|---|\n${rows}\n\n**Links**\n\n#1${tail}`;
const rec = (...versions: string[]) => ({
  number: 9, title: "t", createdAt: "2026-11-01T00:00:00Z", body: versions.at(-1)!,
  userContentEdits: { totalCount: versions.length, nodes: versions.map((diff, i) => ({ editedAt: `2026-11-0${i + 1}T00:00:00Z`, diff })) },
  comments: { totalCount: 0, nodes: [] },
});

test("the Decisions table's rows are read, the header and rule left out", () => {
  expect(decisionsOf(body("| 1 | use bun | joy |\n| 2 | no cap | joy |"))).toEqual([{ key: "1", text: "use bun" }, { key: "2", text: "no cap" }]);
  expect(decisionsOf("**Why**\n\nnone here")).toEqual([]);
});

test("a row gone with no word of why has vanished; one reworded keeps its number", () => {
  const c = changesIn(rec(body("| 1 | use bun | joy |\n| 2 | no cap | joy |"), body("| 1 | use bun 1.4 | joy |")));
  expect(c.map((x) => [x.key, x.fate])).toEqual([["1", "reworded"], ["2", "vanished"]]);
});

test("a row gone where the new body says Reverses is reversed", () => {
  const c = changesIn(rec(body("| 1 | cap of 5 | joy |"), body("| 2 | no cap | joy |", "\n\nReverses #526: cap of 5")));
  expect(c.map((x) => x.fate)).toEqual(["reversed"]);
});
