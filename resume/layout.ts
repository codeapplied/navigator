// Measures a compiled Resume's page, so a template bug shows up as a finding
// instead of being caught by eye. Two checks, each a failure seen in a real
// build (2026-09-27):
// - layout-edge: every grey Section bar and closing rule spans the page
//   margins exactly (template.tex: letterpaper, margin=0.5in). A bar once ran
//   11.25pt past the right margin.
// - layout-gap: no blank line's height above a Section's closing rule. A rule
//   set as a text line once left ~15pt above it against 4pt below.
//
// The page is rendered to grayscale by Poppler's pdftoppm (installed beside
// pdftotext, which build.ts's readPdf already uses). Report-only, like verify.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Finding } from "./verify";

export interface Gray {
  width: number;
  height: number;
  pxPerPt: number;
  pixels: Uint8Array; // one byte per pixel, row-major, 0 = black
}

const MARGIN_PT = 36; // 0.5in
const EDGE_TOLERANCE_PT = 0.5;
const MAX_GAP_ABOVE_RULE_PT = 10;
const MIN_BAR_HEIGHT_PT = 4; // shorter grey runs are anti-aliased text, not a bar

const isGrey = (v: number) => v > 190 && v < 235; // the bar fill, 217
const isDark = (v: number) => v < 120;
const isBlank = (v: number) => v > 250;

type Band = { kind: "bar" | "rule"; top: number; bottom: number; left: number; right: number };

function bands(img: Gray): Band[] {
  const { width: w, height: h, pixels } = img;
  const out: Band[] = [];
  for (let y = 0; y < h; y++) {
    let grey = 0, dark = 0, gl = -1, gr = -1, dl = -1, dr = -1;
    for (let x = 0; x < w; x++) {
      const v = pixels[y * w + x];
      if (isGrey(v)) { grey++; if (gl < 0) gl = x; gr = x; }
      else if (isDark(v)) { dark++; if (dl < 0) dl = x; dr = x; }
    }
    // A bar row is mostly grey (its heading text is dark); a rule row is almost all dark.
    const row: Band | null =
      dark > w * 0.75 ? { kind: "rule", top: y, bottom: y, left: dl, right: dr + 1 }
      : grey > w * 0.5 ? { kind: "bar", top: y, bottom: y, left: gl, right: gr + 1 }
      : null;
    if (!row) continue;
    const last = out[out.length - 1];
    if (last && last.kind === row.kind && last.bottom === y - 1) {
      last.bottom = y;
      last.left = Math.min(last.left, row.left);
      last.right = Math.max(last.right, row.right);
    } else out.push(row);
  }
  return out.filter((b) => b.kind === "rule" || (b.bottom - b.top + 1) / img.pxPerPt >= MIN_BAR_HEIGHT_PT);
}

const fmt = (px: number, img: Gray) => `${+(px / img.pxPerPt).toFixed(2)}pt`;

export function layoutFindings(img: Gray): Finding[] {
  const findings: Finding[] = [];
  const found = bands(img);
  const right = img.width / img.pxPerPt - MARGIN_PT;
  const count = { bar: 0, rule: 0 };
  for (const b of found) {
    const where = b.kind === "bar" ? `grey bar ${++count.bar}` : `Section rule ${++count.rule}`;
    const l = b.left / img.pxPerPt, r = b.right / img.pxPerPt;
    if (Math.abs(l - MARGIN_PT) > EDGE_TOLERANCE_PT || Math.abs(r - right) > EDGE_TOLERANCE_PT) {
      findings.push({ check: "layout-edge", where, message: `runs ${fmt(b.left, img)} to ${fmt(b.right, img)}; the margins are at ${MARGIN_PT}pt and ${right}pt` });
    }
    if (b.kind === "rule") {
      let y = b.top - 1;
      while (y >= 0 && img.pixels.subarray(y * img.width, (y + 1) * img.width).every(isBlank)) y--;
      const gap = (b.top - y - 1) / img.pxPerPt;
      if (y >= 0 && gap > MAX_GAP_ABOVE_RULE_PT) {
        findings.push({ check: "layout-gap", where, message: `${+gap.toFixed(2)}pt of blank space above it (at most ${MAX_GAP_ABOVE_RULE_PT}pt): a line box is likely set where a rule-height box belongs` });
      }
    }
  }
  return findings;
}

// Renders page 1 at 288 dpi (4 px per pt) as a binary PGM and reads it.
export function renderGray(pdfPath: string): Gray {
  const dir = mkdtempSync(join(tmpdir(), "resume-layout-"));
  try {
    const r = Bun.spawnSync(["pdftoppm", "-f", "1", "-l", "1", "-r", "288", "-gray", "-singlefile", pdfPath, join(dir, "page")]);
    if (r.exitCode !== 0) throw new Error(`pdftoppm failed:\n${r.stderr.toString()}`);
    const buf = readFileSync(join(dir, "page.pgm"));
    // Header: "P5", width, height, maxval, each followed by whitespace.
    const fields: string[] = [];
    let i = 0;
    while (fields.length < 4) {
      let s = "";
      while (!/\s/.test(String.fromCharCode(buf[i]))) s += String.fromCharCode(buf[i++]);
      i++;
      if (s) fields.push(s);
    }
    if (fields[0] !== "P5" || fields[3] !== "255") throw new Error(`unexpected PGM header: ${fields.join(" ")}`);
    const width = Number(fields[1]), height = Number(fields[2]);
    return { width, height, pxPerPt: 4, pixels: new Uint8Array(buf.buffer, buf.byteOffset + i, width * height) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function verifyLayout(pdfPath: string): Finding[] {
  return layoutFindings(renderGray(pdfPath));
}
