// The family check (#890): every pane's strip, as pane-where.sh draws it, against the pane's launch
// record. It reads the record itself (NAVI_PARENT=<pane> or CLAUDE_FROM=<pane> in the start command)
// and the drawn chip as text, so a slip in family-look.ts's walk shows as a mismatch here.
//
// Each pane opened by a live pane must show: a chip, its opener's shape, a different (darker) chip
// colour than its opener's, and "← <opener's name>". Two families on screen must differ in shape,
// unless one is the grey overflow ○.
//
// Run: bun scripts/vm/family-check.ts      one row per pane; exit 1 on any mismatch
// Tests: bun test scripts/vm/family-check.test.ts

import { join } from "node:path";

const WHERE = process.env.PANE_WHERE ?? join(import.meta.dir, "pane-where.sh");

export interface Chip { bg: string; shape: string; who: string; from: string | null }
// " #[bg=#00507d,fg=#ffffff,bold] ◆ ##7 build #[default] ← main · 🌿 …"
export function readChip(strip: string): Chip | null {
  const m = strip.match(/#\[bg=(#[0-9a-f]{6}),fg=#[0-9a-f]{6},bold\] (\S+) (##\d+|main)(?: \w+)? #\[default\](?: ← (##\d+|main|%\d+ closed))?/i);
  if (!m) return null;
  const un = (s: string) => s.replaceAll("##", "#");
  return { bg: m[1].toLowerCase(), shape: m[2], who: un(m[3]), from: m[4] ? un(m[4]) : null };
}

export interface Row { pane: string; record: string | null; chip: Chip | null; problems: string[] }
export function check(panes: { pane: string; command: string; strip: string }[]): Row[] {
  const chips = new Map(panes.map((p) => [p.pane, readChip(p.strip)]));
  const rows = panes.map((p): Row => {
    const record = p.command.match(/\b(?:NAVI_PARENT|CLAUDE_FROM)=(%\d+)/)?.[1] ?? null;
    const chip = chips.get(p.pane)!;
    const problems: string[] = [];
    if (record && chips.has(record)) {
      const up = chips.get(record);
      if (!chip) problems.push(`opened by ${record} but shows no chip`);
      else if (!up) problems.push(`its opener ${record} shows no chip`);
      else {
        if (chip.shape !== up.shape) problems.push(`shape ${chip.shape}, its opener ${record} shows ${up.shape}`);
        if (chip.bg === up.bg && chip.shape !== "○") problems.push(`same chip colour ${chip.bg} as its opener: no depth`);
        if (chip.from !== up.who) problems.push(`says ← ${chip.from ?? "nothing"}, its opener ${record} is ${up.who}`);
      }
    } else if (record && chip && chip.from !== `${record} closed`) problems.push(`its opener ${record} is closed, the strip says ← ${chip.from ?? "nothing"}`);
    return { pane: p.pane, record, chip, problems };
  });
  // Roots: chips with no live opener. Different roots, different shapes.
  const roots = rows.filter((r) => r.chip && !(r.record && chips.has(r.record)));
  const seen = new Map<string, string>();
  for (const r of roots) {
    const s = r.chip!.shape;
    if (s !== "○" && seen.has(s)) r.problems.push(`shape ${s} is also ${seen.get(s)}'s family`);
    seen.set(s, r.pane);
  }
  return rows;
}

if (import.meta.main) {
  const out = Bun.spawnSync(["tmux", "list-panes", "-a", "-F", "#{pane_id}\t#{pane_current_path}\t#{pane_start_command}"], { stdout: "pipe" }).stdout.toString();
  const panes = out.trim().split("\n").filter(Boolean).map((l) => {
    const [pane, dir, ...c] = l.split("\t");
    const strip = Bun.spawnSync(["bash", WHERE, dir, pane], { stdout: "pipe" }).stdout.toString();
    return { pane, command: c.join("\t"), strip };
  });
  const rows = check(panes);
  console.log("| Pane | Launch record | Chip | Check |\n|---|---|---|---|");
  for (const r of rows) {
    const chip = r.chip ? `${r.chip.shape} ${r.chip.who}${r.chip.from ? ` ← ${r.chip.from}` : ""} (${r.chip.bg})` : "none";
    console.log(`| ${r.pane} | ${r.record ?? "none"} | ${chip} | ${r.problems.length ? "❌ " + r.problems.join("; ") : "✅"} |`);
  }
  process.exit(rows.some((r) => r.problems.length) ? 1 : 0);
}
