// The pane family by colour (#890): which chat opened which, readable at a glance. Each family (a chat
// the job seeker opened and every pane opened under it) gets one Okabe-Ito colour paired with a shape,
// and each pane a short label: `◆ #890 build ← #848`. Read from launch records only, as pane-tree.ts:
// a pane's start command names its opener, NAVI_PARENT=<pane> (issue-window.sh open, #873) or
// CLAUDE_FROM=<pane> (a chat pane, #615). Nothing a chat says about itself counts.
//
// Colour is never the only cue (#890 start check): the shape says the family too, and the label says
// the parent in words. Okabe & Ito's palette (2008, "Color Universal Design") is the one kept apart by
// the three common colour-blindnesses; 6 families at most, a 7th and later get the grey overflow ○.
//
// Run: bun scripts/vm/family-look.ts contrast [<background hex>]   every colour's contrast ratio,
//                                                                    exact and as tmux's 256 colours draw it
//      bun scripts/vm/family-look.ts tree                            live panes: family, shape, label
// Tests: bun test scripts/vm/family-look.test.ts

// --- the palette -----------------------------------------------------------------
// Ordered by contrast on a white background, the job seeker's terminal (cpptools_light_vs.json,
// editor.background #FFFFFF), so the first families get the clearest colours.
export interface Hue { name: string; hex: string; shape: string }
export const PALETTE: Hue[] = [
  { name: "blue", hex: "#0072B2", shape: "◆" },
  { name: "vermillion", hex: "#D55E00", shape: "▲" },
  { name: "bluish green", hex: "#009E73", shape: "●" },
  { name: "reddish purple", hex: "#CC79A7", shape: "■" },
  { name: "orange", hex: "#E69F00", shape: "★" },
  { name: "sky blue", hex: "#56B4E9", shape: "✚" },
];
export const OVERFLOW: Hue = { name: "grey", hex: "#767676", shape: "○" };
// Today's pane strip (pane-where.sh, #396), checked beside the palette.
export const STRIP: Hue[] = [
  { name: "main folder", hex: "#6cb6ff", shape: "🏠" },
  { name: "worktree", hex: "#a08850", shape: "🌿" },
  { name: "unsaved", hex: "#a06a5a", shape: "●" },
];

// --- colour arithmetic -----------------------------------------------------------
export type RGB = [number, number, number];
export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
export const hex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

// The colour tmux draws on a terminal without the RGB feature: the nearest of xterm's 256 (the 6×6×6
// cube or the 24 greys), as tmux's colour_find_rgb picks it.
const CUBE = [0, 95, 135, 175, 215, 255];
export function to256(c: RGB): { n: number; c: RGB } {
  const q = c.map((v) => CUBE.reduce((b, l, i) => (Math.abs(l - v) < Math.abs(CUBE[b] - v) ? i : b), 0));
  const cube = q.map((i) => CUBE[i]) as RGB;
  const gi = Math.max(0, Math.min(23, Math.round(((c[0] + c[1] + c[2]) / 3 - 8) / 10)));
  const g = 8 + 10 * gi;
  const d = (a: RGB) => a.reduce((s, v, i) => s + (v - c[i]) ** 2, 0);
  return d(cube) <= d([g, g, g]) ? { n: 16 + 36 * q[0] + 6 * q[1] + q[2], c: cube } : { n: 232 + gi, c: [g, g, g] };
}

// WCAG 2.2 relative luminance and contrast ratio; 3:1 is the floor for lines and shapes (1.4.11).
const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const luminance = (c: RGB) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
export function contrast(a: RGB, b: RGB): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

// Colour-blindness as Machado, Oliveira & Fernandes (2009) model it, severity 1.0: a 3×3 matrix on
// linear RGB. Tritan is rare (about 1 in 10,000); protan and deutan cover most of the 1 in 12 men.
export const CVD = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
} as const;
export type Vision = keyof typeof CVD;
const unlin = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
export function simulate(c: RGB, v: Vision): RGB {
  const l = c.map(lin);
  return CVD[v].map((row) => Math.max(0, Math.min(255, unlin(row[0] * l[0] + row[1] * l[1] + row[2] * l[2])))) as RGB;
}

// A lighter shade of a hue, mixed toward white: depth by shade (variant B).
export const shade = (h: string, toWhite: number) => hex(rgb(h).map((v) => v + (255 - v) * toWhite) as RGB);

// --- the family, from launch records ---------------------------------------------
export interface PaneIn { pane: string; command: string; line?: number | null; tab?: string }
export interface Look {
  pane: string;
  parent: string | null;   // the opener, when its pane is still open
  gone: string | null;     // the opener named in the record, when its pane has closed
  root: string;
  generation: number;      // 1 for a chat the job seeker opened
  family: number;          // 0-based, by the root's pane number; -1 past the palette
  hue: Hue;
  issue: number | null;
  who: string;             // "#890", or "main" for a chat on no issue
  label: string;           // "◆ #890 build ← #848"
}

const opener = (cmd: string) => cmd.match(/\b(?:NAVI_PARENT|CLAUDE_FROM)=(%\d+)/)?.[1] ?? null;
// The issue a pane works on, from its own start command: a build pane runs `issue-window.sh run <n>`,
// a chat pane `claude --name <name> "issue <n>"`; else the tab's line (its @line option, #520), else
// the tab's name (`main·issue-848`, tab-name.ts, #583).
export function issueOf(p: PaneIn): number | null {
  const m = p.command.match(/issue-window\.sh run (\d+)\b/) ?? p.command.match(/["']issue (\d+)\b/);
  if (m) return Number(m[1]);
  return p.line ?? (Number(p.tab?.match(/\bissue-(\d+)/)?.[1]) || null);
}
const num = (pane: string) => Number(pane.slice(1));

export function looks(panes: PaneIn[]): Look[] {
  const by = new Map(panes.map((p) => [p.pane, p]));
  const up = (p: string) => { const o = opener(by.get(p)!.command); return o && by.has(o) && o !== p ? o : null; };
  const rootOf = (p: string) => {
    const seen = new Set<string>();
    let cur = p;
    for (let u = up(cur); u && !seen.has(u); u = up(cur)) { seen.add(cur); cur = u; }
    return { root: cur, generation: seen.size + 1 };
  };
  const roots = [...new Set(panes.map((p) => rootOf(p.pane).root))].sort((a, b) => num(a) - num(b));
  const who = (p: PaneIn) => { const n = issueOf(p); return n ? `#${n}` : "main"; };
  return panes.map((p) => {
    const { root, generation } = rootOf(p.pane);
    const parent = up(p.pane);
    const named = opener(p.command);
    const family = roots.indexOf(root) < PALETTE.length ? roots.indexOf(root) : -1;
    const hue = family < 0 ? OVERFLOW : PALETTE[family];
    const role = generation === 1 && !named ? "main" : "build";
    const from = parent ? ` ← ${who(by.get(parent)!)}` : named ? ` ← ${named} closed` : "";
    return {
      pane: p.pane, parent, gone: parent ? null : named, root, generation, family, hue,
      issue: issueOf(p), who: who(p), label: `${hue.shape} ${who(p) === "main" ? "main" : `${who(p)} ${role}`}${from}`,
    };
  });
}

// --- run ------------------------------------------------------------------------
if (import.meta.main) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "contrast") {
    const bg = rgb(arg ?? "#FFFFFF");
    console.log(`| Colour | Hex | Drawn as (256) | Contrast exact | Contrast drawn | 3:1 |\n|---|---|---|---|---|---|`);
    for (const h of [...PALETTE, OVERFLOW, ...STRIP]) {
      const d = to256(rgb(h.hex));
      const [e, r] = [contrast(rgb(h.hex), bg), contrast(d.c, bg)];
      console.log(`| ${h.shape} ${h.name} | ${h.hex} | colour${d.n} ${hex(d.c)} | ${e.toFixed(2)} | ${r.toFixed(2)} | ${r >= 3 ? "✅" : "❌"} |`);
    }
  } else if (cmd === "tree") {
    const out = Bun.spawnSync(["tmux", "list-panes", "-a", "-F", "#{pane_id}\t#{@line}\t#{session_name}\t#{pane_start_command}"], { stdout: "pipe" }).stdout.toString();
    const panes = out.trim().split("\n").filter(Boolean).map((l) => {
      const [pane, line, tab, ...c] = l.split("\t");
      return { pane, line: Number(line) || null, tab, command: c.join("\t") };
    });
    for (const l of looks(panes)) console.log(`${l.pane}\t${l.hue.name}\t${l.label}`);
  } else {
    console.error("usage: family-look.ts contrast [<background hex>] | tree");
    process.exit(2);
  }
}
