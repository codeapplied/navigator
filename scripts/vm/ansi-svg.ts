// A picture of a tmux tab (#890): `tmux capture-pane -e` output drawn as an SVG, in full colour as tmux
// draws it with RGB on (tmux.conf, #890), or rounded to 256 with --256, and optionally as a colour-blind eye sees it
// (family-look.ts's Machado 2009 model). No install: plain text in, plain SVG out.
//
// Run: bun scripts/vm/ansi-svg.ts <capture.ansi> <out.svg> [protan|deutan|tritan] [--256]
//      --256 rounds each colour as tmux draws it without the RGB feature (before #890).
// Limit: ANSI colours 0-15 use VS Code's default light terminal colours; the job seeker's theme may differ.

import { readFileSync, writeFileSync } from "node:fs";
import { hex, rgb, simulate, to256, type RGB, type Vision } from "./family-look.ts";

const BASE = ["#000000", "#cd3131", "#00bc00", "#949800", "#0451a5", "#bc05bc", "#0598bc", "#555555",
  "#666666", "#cd3131", "#14ce14", "#b5ba00", "#0451a5", "#bc05bc", "#0598bc", "#a5a5a5"];
const FG: RGB = [0, 0, 0], BG: RGB = [255, 255, 255];

function xterm(n: number): RGB {
  if (n < 16) return rgb(BASE[n]);
  if (n >= 232) { const g = 8 + 10 * (n - 232); return [g, g, g]; }
  const l = [0, 95, 135, 175, 215, 255], i = n - 16;
  return [l[Math.floor(i / 36)], l[Math.floor(i / 6) % 6], l[i % 6]];
}

interface Cell { ch: string; fg: RGB | null; bg: RGB | null; bold: boolean; rev: boolean }
export function parse(text: string, exact = false): Cell[][] {
  const rows: Cell[][] = [];
  let fg: RGB | null = null, bg: RGB | null = null, bold = false, rev = false;
  const round = (c: RGB) => (exact ? c : to256(c).c);
  for (const line of text.replace(/\n$/, "").split("\n")) {
    const row: Cell[] = [];
    const re = /\x1b\[([0-9;:]*)m|([\s\S])/gu;
    for (const m of line.matchAll(re)) {
      if (m[2] !== undefined) { row.push({ ch: m[2], fg, bg, bold, rev }); continue; }
      const p = (m[1] || "0").split(/[;:]/).map(Number);
      for (let i = 0; i < p.length; i++) {
        const k = p[i];
        if (k === 0) { fg = bg = null; bold = rev = false; }
        else if (k === 1) bold = true;
        else if (k === 22) bold = false;
        else if (k === 7) rev = true;
        else if (k === 27) rev = false;
        else if (k >= 30 && k <= 37) fg = xterm(k - 30);
        else if (k >= 90 && k <= 97) fg = xterm(k - 82);
        else if (k >= 40 && k <= 47) bg = xterm(k - 40);
        else if (k >= 100 && k <= 107) bg = xterm(k - 92);
        else if (k === 39) fg = null;
        else if (k === 49) bg = null;
        else if ((k === 38 || k === 48) && p[i + 1] === 2) { const c = round([p[i + 2], p[i + 3], p[i + 4]]); k === 38 ? (fg = c) : (bg = c); i += 4; }
        else if ((k === 38 || k === 48) && p[i + 1] === 5) { const c = xterm(p[i + 2]); k === 38 ? (fg = c) : (bg = c); i += 2; }
      }
    }
    rows.push(row);
  }
  return rows;
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export function svg(rows: Cell[][], vision?: Vision): string {
  const W = 7.2, H = 15, see = (c: RGB) => hex(vision ? simulate(c, vision) : c);
  // A wide character (🏠 🌿 ⏳) fills 2 cells on screen but comes once in a capture.
  const cols = (r: Cell[]) => r.reduce((n, c) => n + Math.max(1, Bun.stringWidth(c.ch)), 0);
  const width = Math.max(...rows.map(cols)) * W;
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${rows.length * H}" font-family="DejaVu Sans Mono, Consolas, monospace" font-size="12">`,
    `<rect width="100%" height="100%" fill="${see(BG)}"/>`];
  rows.forEach((row, y) => {
    let x = 0;
    for (const c of row) {
      const w = Math.max(1, Bun.stringWidth(c.ch));
      const [f, b] = c.rev ? [c.bg ?? BG, c.fg ?? FG] : [c.fg ?? FG, c.bg];
      if (b) out.push(`<rect x="${x * W}" y="${y * H}" width="${w * W + 0.5}" height="${H}" fill="${see(b)}"/>`);
      if (c.ch.trim()) out.push(`<text x="${x * W}" y="${y * H + 11.5}" fill="${see(f)}"${c.bold ? ' font-weight="bold"' : ""}>${escape(c.ch)}</text>`);
      x += w;
    }
  });
  out.push("</svg>");
  return out.join("\n");
}

if (import.meta.main) {
  const a = process.argv.slice(2);
  const exact = !a.includes("--256");
  const [src, dst, v] = a.filter((x) => x !== "--256");
  if (!src || !dst || (v && !["protan", "deutan", "tritan"].includes(v))) {
    console.error("usage: ansi-svg.ts <capture.ansi> <out.svg> [protan|deutan|tritan] [--256]");
    process.exit(2);
  }
  writeFileSync(dst, svg(parse(readFileSync(src, "utf8"), exact), v as Vision | undefined));
  console.log(`wrote ${dst}`);
}
