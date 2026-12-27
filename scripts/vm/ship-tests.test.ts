import { test, expect } from "bun:test";
import { testsFor } from "./ship-tests";

const has = (...ps: string[]) => (p: string) => ps.includes(p);

test("a changed test file is itself a test", () => {
  expect(testsFor(["scripts/vm/ship.test.ts"], has("scripts/vm/ship.test.ts"))).toEqual(["scripts/vm/ship.test.ts"]);
});

test("a changed file runs its sibling test, with or without an extension", () => {
  const exists = has("scripts/vm/ship.test.ts", "scripts/open-boxes.test.ts");
  expect(testsFor(["scripts/vm/ship", "scripts/open-boxes.ts"], exists)).toEqual(["scripts/open-boxes.test.ts", "scripts/vm/ship.test.ts"]);
});

test("a change touching no test runs none; a deleted test is not run", () => {
  expect(testsFor(["docs/agents/github.md", "scripts/x.ts"], has())).toEqual([]);
  expect(testsFor(["scripts/gone.test.ts"], has())).toEqual([]);
});

test("a writing rule change runs the writing eval (#1334 D22)", () => {
  const has = (p: string) => p === "scripts/writing-eval.test.ts";
  expect(testsFor(["portfolio/voice.md"], has)).toEqual(["scripts/writing-eval.test.ts"]);
  expect(testsFor([".claude/skills/yaarjoy-navi-write/wording.md", "docs/writing-eval/cases.json"], has)).toEqual(["scripts/writing-eval.test.ts"]);
  expect(testsFor(["docs/agents/github.md"], has)).toEqual([]);
});
