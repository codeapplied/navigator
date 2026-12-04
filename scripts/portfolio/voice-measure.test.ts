import { describe, expect, test } from "bun:test";
import { HEDGES, burrowsDelta, maxRelativeShift, measure, referenceWords, splitChunks, splitSentences } from "./voice-measure";

describe("splitSentences", () => {
  test("splits on . ! ? and newlines, drops empties", () => {
    expect(splitSentences("One two. Three! Four?\nFive")).toEqual(["One two.", "Three!", "Four?", "Five"]);
  });
  test("keeps an ellipsis inside a run as a break", () => {
    expect(splitSentences("Well... fine.").length).toBe(2);
  });
});

describe("measure", () => {
  test("sentence length, openers, paragraphs", () => {
    const m = measure(["I run it. I fix it fast.\n\nThen I ship."]);
    expect(m.sentences).toBe(3);
    expect(m.words).toBe(10);
    expect(m.meanSentenceWords).toBe(3.33);
    expect(m.medianSentenceWords).toBe(3);
    expect(m.paragraphs).toBe(2);
    expect(m.openers[0]).toEqual({ word: "i", share: 0.67 });
  });
  test("hedges and punctuation per 100 words", () => {
    const m = measure(["Maybe it works, maybe not; I think so — really?"]);
    expect(m.hedgesPer100).toBeGreaterThan(0);
    expect(m.punctPer100.comma).toBeGreaterThan(0);
    expect(m.punctPer100.semicolon).toBeGreaterThan(0);
    expect(m.punctPer100.dash).toBeGreaterThan(0);
    expect(m.punctPer100.question).toBeGreaterThan(0);
  });
  test("empty input gives zeros, no NaN", () => {
    const m = measure([]);
    expect(m.words).toBe(0);
    expect(m.meanSentenceWords).toBe(0);
    expect(m.hedgesPer100).toBe(0);
  });
  test("card markers are not counted as sentences or openers", () => {
    const m = measure(["21a. its available online. 21d. agree 22. agree"]);
    expect(m.openers.map((o) => o.word)).not.toContain("21a");
    expect(m.openers.every((o) => !/^\d/.test(o.word))).toBe(true);
    expect(m.words).toBe(5);
  });
  test("a bracketed [Reply to ...] header is not the job seeker's text", () => {
    const m = measure(["[Reply to draft Facts 1-13, chunk 37]  confirm all"]);
    expect(m.words).toBe(2);
  });
  test("hedge list is lowercase", () => {
    expect(HEDGES.every((h) => h === h.toLowerCase())).toBe(true);
  });
});

describe("splitChunks", () => {
  const rows = [
    { id: 1, raw_text: "Plain typed words here.", provenance: "own_words" },
    { id: 2, raw_text: "1. agree with card one", provenance: "own_words" },
    { id: 3, raw_text: "Dictated note text.", provenance: "own_words" },
    { id: 4, raw_text: "Who wrote this?", provenance: "unknown" },
    { id: 5, raw_text: "Confirmed mine.", provenance: "unknown" },
    { id: 6, raw_text: "Transcribed by Claude.", provenance: "own_words" },
  ];
  const s = splitChunks(rows, { spoken: [3], excluded: [6], confirmed: [5] });
  test("written, spoken", () => {
    expect(s.written.map((c) => c.id)).toEqual([1, 5]);
    expect(s.spoken.map((c) => c.id)).toEqual([3]);
  });
  test("held with reasons", () => {
    expect(s.held.map((h) => h.chunk.id)).toEqual([2, 4, 6]);
    expect(s.held[1].reason).toContain("unknown");
  });
  test("confirming a card-numbered chunk lets it in", () => {
    const t = splitChunks(rows, { spoken: [], excluded: [], confirmed: [2] });
    expect(t.written.map((c) => c.id)).toContain(2);
  });
});

describe("maxRelativeShift", () => {
  test("same numbers shift 0; a 20% change shows", () => {
    const a = measure(["One two three. Four five six."]);
    expect(maxRelativeShift(a, a)).toBe(0);
    const b = { ...a, meanSentenceWords: a.meanSentenceWords * 1.2 };
    expect(maxRelativeShift(a, b)).toBeCloseTo(0.2, 5);
  });
});

describe("measureDb groups", () => {
  test("writtenLong and writtenShort partition written by length", async () => {
    const { Database } = await import("bun:sqlite");
    const { measureDb, LONG_CHARS } = await import("./voice-measure");
    const db = new Database(":memory:");
    db.run("CREATE TABLE chunk (id INTEGER PRIMARY KEY, raw_text TEXT, provenance TEXT)");
    db.run("INSERT INTO chunk VALUES (1, 'Short reply here.', 'own_words')");
    db.run("INSERT INTO chunk VALUES (2, ?, 'own_words')", ["Long note sentence. ".repeat(Math.ceil(LONG_CHARS / 20) + 1)]);
    const r = measureDb(db, { spoken: [], excluded: [], confirmed: [] });
    expect(r.writtenShort.chunks).toEqual([1]);
    expect(r.writtenLong.chunks).toEqual([2]);
    expect(r.written.chunks).toEqual([1, 2]);
  });
});

describe("burrowsDelta (#1107 D3)", () => {
  const pool = {
    real: "i ship it and i fix it fast. i test it and i ship it again",
    near: "i ship it fast and i fix it. i test it then i ship it",
    far: "the committee shall convene to deliberate upon the matter at length",
  };
  test("a text is closer to a near copy than to a different register", () => {
    const d = burrowsDelta(pool, "real", 8);
    expect(d.near).toBeLessThan(d.far);
  });
  test("a text has distance 0 to itself", () => {
    expect(burrowsDelta({ ...pool, copy: pool.real }, "real", 8).copy).toBe(0);
  });
  test("reference words come from the pool: the top N by pooled count", () => {
    expect(referenceWords(pool, 3).length).toBe(3);
    expect(referenceWords(pool, 3)).toContain("i");
  });
  test("fewer than 2 texts or no words gives an empty result, no NaN", () => {
    expect(burrowsDelta({ real: "a b" }, "real", 5)).toEqual({});
    expect(Object.values(burrowsDelta({ real: "", x: "" }, "real", 5)).every((v) => !Number.isNaN(v))).toBe(true);
  });
});
