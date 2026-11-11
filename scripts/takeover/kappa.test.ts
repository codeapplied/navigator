import { expect, test } from "bun:test";
import { kappa } from "./kappa.ts";

test("full agreement is 1", () => {
  expect(kappa(["a", "b", "c"], ["a", "b", "c"]).kappa).toBe(1);
});

test("a textbook case: 20 yes-yes, 5 yes-no, 10 no-yes, 15 no-no gives 0.4", () => {
  const a = [...Array(25).fill("y"), ...Array(25).fill("n")];
  const b = [...Array(20).fill("y"), ...Array(5).fill("n"), ...Array(10).fill("y"), ...Array(15).fill("n")];
  const r = kappa(a, b);
  expect(r.agree).toBeCloseTo(0.7);
  expect(r.kappa).toBeCloseTo(0.4);
});

test("unequal lists are refused", () => {
  expect(() => kappa(["a"], [])).toThrow();
});
