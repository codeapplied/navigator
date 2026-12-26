// The tests a change touches (#1326 D20), run by `ship open` before it pushes.
// A changed `x.test.ts` is itself a test; a changed `dir/x.ext` (or the extensionless `dir/x`) runs `dir/x.test.ts`
// when that file exists. A change touching no test runs none and passes: the gate refuses red, it does not
// demand coverage. Prints the tests it ran; exits with `bun test`'s code.
//
// Run: bun scripts/vm/ship-tests.ts <changed file>...   (SHIP_TESTS_RUN overrides `bun test`, for the ship test)

import { existsSync } from "node:fs";

// A change to a writing rule runs the writing eval (#1334 D22): the rule files and the eval cases.
const WRITING_RULES = /^(\.claude\/skills\/yaarjoy-navi-write\/[^/]+\.md|portfolio\/voice\.md|docs\/writing-eval\/cases\.json)$/;
const WRITING_EVAL_TEST = "scripts/writing-eval.test.ts";

export function testsFor(files: string[], exists: (p: string) => boolean = existsSync): string[] {
  const out = new Set<string>();
  for (const f of files) {
    if (WRITING_RULES.test(f) && exists(WRITING_EVAL_TEST)) out.add(WRITING_EVAL_TEST);
    if (/\.test\.[jt]sx?$/.test(f)) { if (exists(f)) out.add(f); continue; }
    const sibling = f.replace(/\.[^./]+$/, "") + ".test.ts";
    if (exists(sibling)) out.add(sibling);
  }
  return [...out].sort();
}

if (import.meta.main) {
  const tests = testsFor(Bun.argv.slice(2));
  if (tests.length === 0) {
    console.log("ship-tests: no test touches this change");
    process.exit(0);
  }
  console.log(`ship-tests: running ${tests.join(" ")}`);
  const run = (process.env.SHIP_TESTS_RUN ?? "bun test").split(" ");
  const p = Bun.spawnSync([...run, ...tests], { stdout: "inherit", stderr: "inherit" });
  process.exit(p.exitCode ?? 1);
}
