import { test, expect } from "bun:test";
import { findLoops, describe as say, type Edge } from "./issue-loops";

const b = (from: number, to: number): Edge => ({ from, to, kind: "blocked-by" });
const s = (from: number, to: number): Edge => ({ from, to, kind: "sub-issue" });

test("the 765 → 812 → 816 → 765 shape is found, through a sub-issue link", () => {
  const loops = findLoops([b(765, 812), s(812, 816), b(816, 765)]);
  expect(loops).toHaveLength(1);
  expect(say(loops[0]!)).toBe("#765 is blocked by #812, #812 has sub-issue #816, #816 is blocked by #765");
});

test("a plain blocked-by loop is found; a chain and a diamond are not", () => {
  expect(findLoops([b(1, 2), b(2, 1)])).toHaveLength(1);
  expect(findLoops([b(1, 2), b(2, 3)])).toEqual([]);
  expect(findLoops([b(1, 2), b(1, 3), b(2, 4), b(3, 4), s(4, 5)])).toEqual([]);
});
