import { test, expect, describe } from "bun:test";
import { COLS, EXPECT, Fake, ROWS, fakeGrid, fakeRow } from "./family-grid.ts";

describe("the family grid, fake records (#942)", () => {
  for (const row of ROWS) {
    test(`${row}: every cell is the expected verdict`, () => {
      const bad = fakeRow(row).filter((c) => !c.pass);
      expect(bad.map((c) => `${c.row}/${c.col} want ${c.want} got ${c.got}: ${c.note}`)).toEqual([]);
    });
  }
  test("the grid has a cell for every row and column", () => {
    expect(fakeGrid().length).toBe(ROWS.length * COLS.length);
    for (const r of ROWS) expect(Object.keys(EXPECT[r])).toEqual([...COLS]);
  });
});

describe("adopt (claude --bg child)", () => {
  function setup() {
    const f = new Fake();
    f.chat("%1", 100, "bash -l", "opener");
    f.chat("%5", 500, "bash -l", "other");
    f.paneless(200, "bg", { kind: "bg", entrypoint: "cli", jobId: "job1" });
    return f;
  }
  test("only the launch's own parent adopts, and once", () => {
    const f = setup();
    try {
      const id = f.fam(100, ["launch"]).out;
      const wrong = f.fam(500, ["adopt", id, "job1"]);
      expect(wrong.code).toBe(2);
      expect(wrong.err).toContain("names another chat as its parent");
      expect(f.fam(100, ["adopt", id, "job1", "--issue", "7"]).code).toBe(0);
      expect(f.fam(100, ["adopt", id, "job1"]).code).toBe(2);
    } finally { f.done(); }
  });
  test("an unknown job id is refused", () => {
    const f = setup();
    try {
      const id = f.fam(100, ["launch"]).out;
      const r = f.fam(100, ["adopt", id, "nojob"]);
      expect(r.code).toBe(2);
      expect(r.err).toContain("no running background chat has job id nojob");
    } finally { f.done(); }
  });
  test("a chat that is not the parent is refused the adopted child, and exit runs claude stop", () => {
    const f = setup();
    try {
      const id = f.fam(100, ["launch"]).out;
      f.fam(100, ["adopt", id, "job1", "--issue", "7"]);
      expect(f.fam(500, ["check", "bg", "message"]).code).toBe(2);
      const r = f.fam(100, ["exit", "bg"]);
      expect(r.code).toBe(0);
      expect(r.out).toContain("stopped bg");
    } finally { f.done(); }
  });
  test("a busy adopted child is refused exit", () => {
    const f = setup();
    try {
      const id = f.fam(100, ["launch"]).out;
      f.fam(100, ["adopt", id, "job1", "--issue", "7"]);
      f.paneless(200, "bg", { kind: "bg", entrypoint: "cli", jobId: "job1", status: "busy" });
      // paneless() writes status idle first; rewrite as busy
      const { writeFileSync } = require("node:fs");
      writeFileSync(`${f.sess}/200.json`, JSON.stringify({ pid: 200, procStart: "2000", status: "busy", name: "bg", sessionId: "s-200", kind: "bg", jobId: "job1" }));
      expect(f.fam(100, ["check", "bg", "exit"]).out).toContain("busy");
    } finally { f.done(); }
  });
});
