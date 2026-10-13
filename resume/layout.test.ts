// Tests for resume/layout.ts. layoutFindings() is checked on synthetic pages
// drawn at 1 px per pt; the last test renders a real compiled Resume.
import { test, expect, afterAll } from "bun:test";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { layoutFindings, verifyLayout, type Gray } from "./layout";
import { compile, FIXTURE } from "./build";
import { needsTectonic } from "./needs-tectonic";

const SCRATCH = join(tmpdir(), "navigator-layout-test");
afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));

const W = 612, H = 792;
function page(): Gray {
  return { width: W, height: H, pxPerPt: 1, pixels: new Uint8Array(W * H).fill(255) };
}
function fill(img: Gray, y0: number, y1: number, x0: number, x1: number, v: number) {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) img.pixels[y * W + x] = v;
}
const bar = (img: Gray, y: number, x0 = 36, x1 = 576) => fill(img, y, y + 11, x0, x1, 217);
const rule = (img: Gray, y: number, x0 = 36, x1 = 576) => fill(img, y, y + 1, x0, x1, 0);
// A line of text: dark, but well short of a full-width rule.
const text = (img: Gray, y: number) => fill(img, y, y + 7, 40, 300, 0);

// Two Sections: bar, text, rule 4pt under the text, then the next bar.
function wellLaidOut(): Gray {
  const img = page();
  bar(img, 60);
  text(img, 75);
  rule(img, 86);
  bar(img, 91);
  text(img, 106);
  rule(img, 117);
  return img;
}

test("bars and rules on the margins, with a tight gap above each rule, raise nothing", () => {
  expect(layoutFindings(wellLaidOut())).toEqual([]);
});

test("a grey bar or rule off the page margins is a layout-edge finding", () => {
  const img = wellLaidOut();
  bar(img, 91, 36, 587);
  rule(img, 117, 30, 576);
  expect(layoutFindings(img)).toEqual([
    { check: "layout-edge", where: "grey bar 2", message: "runs 36pt to 587pt; the margins are at 36pt and 576pt" },
    { check: "layout-edge", where: "Section rule 2", message: "runs 30pt to 576pt; the margins are at 36pt and 576pt" },
  ]);
});

test("a blank line's height above a Section rule is a layout-gap finding", () => {
  const img = page();
  bar(img, 60);
  text(img, 75);
  rule(img, 97);
  expect(layoutFindings(img)).toEqual([
    { check: "layout-gap", where: "Section rule 1", message: "15pt of blank space above it (at most 10pt): a line box is likely set where a rule-height box belongs" },
  ]);
});

needsTectonic("a compiled Resume has every bar and rule on the margins and no blank line above a rule", () => {
  const result = compile(FIXTURE, SCRATCH, "layout");
  expect(verifyLayout(result.pdfPath)).toEqual([]);
});
