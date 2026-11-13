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
//      bun scripts/vm/family-look.ts tree                            live panes: family, shape, label, state
//      bun scripts/vm/family-look.ts chip <pane>                     that pane's chip, as a tmux format (pane-where.sh)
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
];
// Okabe-Ito's others, under 3:1 on white: listed by the contrast command only.
export const UNDER: Hue[] = [
  { name: "orange", hex: "#E69F00", shape: "★" },
  { name: "sky blue", hex: "#56B4E9", shape: "✚" },
  { name: "yellow", hex: "#F0E442", shape: "✦" },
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

// A lighter shade of a hue, mixed toward white (the demo's first try at variant B).
export const shade = (h: string, toWhite: number) => hex(rgb(h).map((v) => v + (255 - v) * toWhite) as RGB);

// The chip (variant B, the job seeker's pick, Q-890-1): the family's colour, darker for each generation
// down. Mixed toward black, not white, so every shade keeps at least the base colour's contrast on the
// white background (#890 Done when: 3:1).
export const DEPTH = [0, 0.3, 0.5, 0.65, 0.75];
export const depth = (h: string, generation: number) =>
  hex(rgb(h).map((v) => v * (1 - DEPTH[Math.min(generation, DEPTH.length) - 1])) as RGB);
// Black or white text, whichever reads better on the chip.
export const ink = (bg: string) => (contrast(rgb(bg), [0, 0, 0]) >= contrast(rgb(bg), [255, 255, 255]) ? "#000000" : "#ffffff");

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

// chats: the panes a running Claude chat sits in. Given, only those and panes with a launch record get a
// look, so a plain shell, or the demo tab, takes no family colour; so do the panes they opened.
// A family keeps its colour while its root pane is open: prev maps root pane → palette slot, the slots of
// closed roots free up, and a new root takes the lowest free slot (by pane number when several are new).
export function assign(roots: string[], prev: Record<string, number> = {}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of roots) if (prev[r] !== undefined && prev[r] < PALETTE.length) out[r] = prev[r];
  const used = new Set(Object.values(out));
  for (const r of [...roots].sort((a, b) => num(a) - num(b))) {
    if (out[r] !== undefined) continue;
    let i = 0;
    while (used.has(i)) i++;
    out[r] = i < PALETTE.length ? i : -1;
    if (i < PALETTE.length) used.add(i);
  }
  return out;
}

export function looks(all: PaneIn[], chats?: Set<string>, prev?: Record<string, number>): Look[] {
  // An opener counts too, chat or not, so its child's arrow can show its chip.
  const openers = new Set(all.map((p) => opener(p.command)).filter(Boolean));
  const panes = chats ? all.filter((p) => chats.has(p.pane) || opener(p.command) || openers.has(p.pane)) : all;
  const by = new Map(all.map((p) => [p.pane, p]));
  const up = (p: string) => { const o = opener(by.get(p)!.command); return o && by.has(o) && o !== p ? o : null; };
  const rootOf = (p: string) => {
    const seen = new Set<string>();
    let cur = p;
    for (let u = up(cur); u && !seen.has(u); u = up(cur)) { seen.add(cur); cur = u; }
    return { root: cur, generation: seen.size + 1 };
  };
  const roots = [...new Set(panes.map((p) => rootOf(p.pane).root))];
  const slot = assign(roots, prev);
  const who = (p: PaneIn) => { const n = issueOf(p); return n ? `#${n}` : "main"; };
  return panes.map((p) => {
    const { root, generation } = rootOf(p.pane);
    const parent = up(p.pane);
    const named = opener(p.command);
    const family = slot[root];
    const hue = family < 0 ? OVERFLOW : PALETTE[family];
    const role = generation === 1 && !named ? "main" : "build";
    const from = parent ? ` ← ${who(by.get(parent)!)}` : named ? ` ← ${named} closed` : "";
    return {
      pane: p.pane, parent, gone: parent ? null : named, root, generation, family, hue,
      issue: issueOf(p), who: who(p), label: `${hue.shape} ${who(p) === "main" ? "main" : `${who(p)} ${role}`}${from}`,
    };
  });
}

// --- state, from files on this machine only (the strip redraws every 5 s) -------
export type State = "crashed" | "waiting" | "done" | null;
export const STATE_WORDS: Record<Exclude<State, null>, string> = { crashed: "✖ crashed", waiting: "⏳ waiting on you", done: "✓ done" };
export interface StateFacts {
  crashed: Set<number>;          // ~/.cache/issue-window/crashed-<n> (issue-window.sh run, #873)
  waiting: Set<string>;          // ~/.cache/claude-waiting/<pane number> (claude-waiting.sh, #253)
  closed: Set<number>;           // issues closed, from the bar's cache (worktrees.ts, issues.json)
  merged: Set<number>;           // issues whose issue-<n>-* branch has a merged PR (prs.json)
}
export function stateOf(l: Look, f: StateFacts): State {
  if (l.issue !== null && l.generation > 1 && f.crashed.has(l.issue)) return "crashed";
  if (f.waiting.has(l.pane.slice(1))) return "waiting";
  if (l.issue !== null && l.generation > 1 && (f.closed.has(l.issue) || f.merged.has(l.issue))) return "done";
  return null;
}

// The chip's tmux format: "◆ #890 build" on the family's shade, then "← " and the opener's own chip
// ("◆ #848", its shade), so the eye matches the two chips instead of reading numbers (Q-890-4, after a
// stopwatch of 56, 49 and 14 s), then the state in words. An opener whose pane closed: "← %3 closed".
const e = (t: string) => t.replaceAll("#", "##");
const patch = (l: Look, text: string) => {
  const bg = depth(l.hue.hex, l.generation);
  return `#[bg=${bg},fg=${ink(bg)},bold] ${e(text)} #[default]`;
};
export function chip(l: Look, s: State, up?: Look): string {
  const head = l.label.split(" ← ")[0];
  const from = up ? ` ← ${patch(up, `${up.hue.shape} ${up.who}`)}` : l.gone ? e(` ← ${l.gone} closed`) : "";
  return `${patch(l, head)}${from}${s ? e(`  ${STATE_WORDS[s]}`) : ""}`;
}

const HOME = process.env.HOME ?? "/home/joy";
const listDir = (d: string) => { try { return require("node:fs").readdirSync(d) as string[]; } catch { return []; } };
const readJson = (f: string) => { try { return JSON.parse(require("node:fs").readFileSync(f, "utf8")); } catch { return {}; } };
export function factsHere(): StateFacts {
  const win = process.env.ISSUE_WINDOW_STATE ?? `${HOME}/.cache/issue-window`;
  const wt = process.env.NAVI_WT_CACHE ?? `${HOME}/.cache/navi-worktrees`;
  const states: Record<string, string> = readJson(`${wt}/issues.json`).states ?? {};
  const prs: Record<string, { state?: string }> = readJson(`${wt}/prs.json`).prs ?? {};
  const merged = new Set<number>();
  for (const [k, v] of Object.entries(prs)) {
    const n = k.match(/\tissue-(\d+)-/)?.[1];
    if (n && v.state === "merged") merged.add(Number(n));
  }
  return {
    crashed: new Set(listDir(win).flatMap((f) => f.match(/^crashed-(\d+)$/) ? [Number(f.slice(8))] : [])),
    waiting: new Set(listDir(process.env.CLAUDE_WAITING_DIR ?? `${HOME}/.cache/claude-waiting`)),
    closed: new Set(Object.entries(states).filter(([, v]) => v === "CLOSED").map(([k]) => Number(k))),
    merged,
  };
}

// The panes a running chat sits in: Claude Code's own record of each chat (~/.claude/sessions/<pid>.json,
// its tmux field "<session>:@<window>.%<pane>"), kept only while that process runs.
export function chatsHere(): Set<string> {
  const dir = process.env.FAMILY_SESSIONS ?? `${HOME}/.claude/sessions`;
  const proc = process.env.FAMILY_PROC ?? "/proc";
  const fs = require("node:fs");
  const out = new Set<string>();
  for (const f of listDir(dir)) {
    if (!/^\d+\.json$/.test(f)) continue;
    const j = readJson(`${dir}/${f}`);
    const pane = typeof j.tmux === "string" ? j.tmux.match(/\.(%\d+)$/)?.[1] : undefined;
    if (pane && fs.existsSync(`${proc}/${j.pid}`)) out.add(pane);
  }
  return out;
}

// The slots last handed out, so a family keeps its colour across redraws (~/.cache/claude-family/colours.json).
const SLOTS = process.env.FAMILY_COLOURS ?? `${HOME}/.cache/claude-family/colours.json`;
export function looksHere(): Look[] {
  const fs = require("node:fs");
  const prev: Record<string, number> = readJson(SLOTS);
  const ls = looks(panesHere(), chatsHere(), prev);
  const now = Object.fromEntries(ls.filter((l) => l.generation === 1 || l.pane === l.root).map((l) => [l.root, l.family]));
  if (JSON.stringify(now) !== JSON.stringify(prev)) {
    try { fs.mkdirSync(require("node:path").dirname(SLOTS), { recursive: true }); fs.writeFileSync(`${SLOTS}.${process.pid}`, JSON.stringify(now)); fs.renameSync(`${SLOTS}.${process.pid}`, SLOTS); } catch {}
  }
  return ls;
}

export function panesHere(): PaneIn[] {
  const out = Bun.spawnSync(["tmux", "list-panes", "-a", "-F", "#{pane_id}\t#{@line}\t#{session_name}\t#{pane_start_command}"], { stdout: "pipe" }).stdout.toString();
  return out.trim().split("\n").filter(Boolean).map((l) => {
    const [pane, line, tab, ...c] = l.split("\t");
    return { pane, line: Number(line) || null, tab, command: c.join("\t") };
  });
}

// --- run ------------------------------------------------------------------------
if (import.meta.main) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "contrast") {
    const bg = rgb(arg ?? "#FFFFFF");
    // tmux draws full colour since #890 (RGB); the 256 column shows a terminal without it.
    console.log(`| Colour | Generation | Hex | Contrast | 3:1 | Without RGB (256) |\n|---|---|---|---|---|---|`);
    const row = (h: Hue, g: number | string, x: string) => {
      const d = to256(rgb(x)), e = contrast(rgb(x), bg);
      console.log(`| ${h.shape} ${h.name} | ${g} | ${x} | ${e.toFixed(2)} | ${e >= 3 ? "✅" : "❌"} | colour${d.n}, ${contrast(d.c, bg).toFixed(2)} |`);
    };
    for (const h of [...PALETTE, OVERFLOW]) DEPTH.forEach((_, i) => row(h, i + 1, depth(h.hex, i + 1)));
    for (const h of [...UNDER, ...STRIP]) row(h, "not used", h.hex);
  } else if (cmd === "tree") {
    const f = factsHere();
    for (const l of looksHere()) console.log(`${l.pane}\t${l.hue.name}\tgen ${l.generation}\t${l.label}\t${stateOf(l, f) ?? ""}`);
  } else if (cmd === "chip") {
    const ls = looksHere();
    const l = ls.find((x) => x.pane === arg);
    if (l) process.stdout.write(chip(l, stateOf(l, factsHere()), ls.find((x) => x.pane === l.parent)));
  } else {
    console.error("usage: family-look.ts contrast [<background hex>] | tree | chip <pane>");
    process.exit(2);
  }
}
