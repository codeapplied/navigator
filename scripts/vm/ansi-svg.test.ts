import { test, expect } from "bun:test";
import { parse, svg } from "./ansi-svg.ts";

test("a wide character takes 2 columns, so what follows stays in its column", () => {
  const out = svg(parse("🌿x\nab"));
  expect(out).toContain('width="21.6"'); // 3 columns of 7.2
  expect(out).toMatch(/<text x="14.4" y="11.5" fill="#000000">x<\/text>/);
});

test("full colour by default, rounded to 256 when asked, simulated when asked", () => {
  const line = "\x1b[48;2;0;114;178m \x1b[0m";
  expect(svg(parse(line, true))).toContain('fill="#0072b2"');
  expect(svg(parse(line, false))).toContain('fill="#005faf"');
  expect(svg(parse(line, true), "deutan")).not.toContain('fill="#0072b2"');
});
