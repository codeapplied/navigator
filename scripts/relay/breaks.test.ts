import { expect, test } from "bun:test";
import { BREAKS, runBreaks } from "./breaks.ts";

// The break script itself: a break that changes nothing, one that doesn't load and one whose text is missing
// must each be reported missed, never caught. The real breaks run in `bun scripts/relay/breaks.ts`.
test("reports a break the tests miss, and never counts a broken load or a missing text as caught", () => {
  const out = runBreaks(import.meta.dir, [
    { name: "comment only", find: "// The plan fingerprint", replace: "// The fingerprint" },
    { name: "does not load", find: "const lf =", replace: "const lf = =" },
    { name: "text not there", find: "nowhere-in-check.ts", replace: "x" },
  ]);
  expect(out.map((r) => [r.name, r.caught, r.why?.split(":")[0]])).toEqual([
    ["comment only", false, "every test still passes"],
    ["does not load", false, "the broken copy does not load"],
    ["text not there", false, "its text is found 0 times in check.ts, not once"],
  ]);
}, 180_000);

test("about 10 breaks, each named and changing something", () => {
  expect(BREAKS.length).toBeGreaterThanOrEqual(10);
  for (const b of BREAKS) expect(b.find).not.toBe(b.replace);
  expect(new Set(BREAKS.map((b) => b.name)).size).toBe(BREAKS.length);
});
