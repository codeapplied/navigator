import { test, expect } from "bun:test";
import { plan } from "./issue-order.ts";

const apply = (current: number[], moves: ReturnType<typeof plan>) => {
  const o = [...current];
  for (const m of moves) {
    o.splice(o.indexOf(m.n), 1);
    o.splice(m.after !== null ? o.indexOf(m.after) + 1 : o.indexOf(m.before!), 0, m.n);
  }
  return o;
};

test("puts the listed sub-issues first, in order; the rest keep theirs after", () => {
  const cur = [831, 832, 833, 839, 840, 383, 855];
  const want = [855, 383, 839];
  const m = plan(cur, want);
  expect(apply(cur, m)).toEqual([855, 383, 839, 831, 832, 833, 840]);
  expect(m[0]).toEqual({ n: 855, after: null, before: 831 });
  expect(m[1]).toEqual({ n: 383, after: 855, before: null });
});

test("no moves when the order is already right; only the out-of-place ones move", () => {
  expect(plan([1, 2, 3], [1, 2])).toEqual([]);
  expect(plan([1, 3, 2], [1, 2])).toEqual([{ n: 2, after: 1, before: null }]);
});
