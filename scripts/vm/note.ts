#!/usr/bin/env bun
// Worker notes (#1299, part of #1287 D11). Two exact steps, so no chat types a table by hand:
//   note.ts add <job folder> <piece> <worker|job-seeker> "<what>" [--cause ".."] [--suggestion ".."] [--evidence ".."]
//     appends one row to <job folder>/notes/<piece>.md, time read from the system clock (IST); the row is on disk the
//     moment the command ends, so a crash loses none (D1). `job-seeker` rows are the job seeker's 📝 lines, word for
//     word, never acted on (D2).
//   note.ts merge <job folder>
//     reads every notes/*.md, writes <job folder>/notes.md: one table, rows with the same words in "What happened"
//     counted "seen n×" (D4). Near-duplicates in other words are the lead's to join by hand.
// A notes file it does not recognise stops the merge (exit 1), naming the file: nothing is guessed.
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const HEAD = ["#", "When (IST)", "From", "What happened", "Cause", "Suggestion", "Evidence"];
const HEADER_LINE = `| ${HEAD.join(" | ")} |`;
const SEP_LINE = `|${HEAD.map(() => "---").join("|")}|`;
const FROM = { worker: "worker", "job-seeker": "job seeker 📝" } as const;

export function istNow(d = new Date()): string {
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(d);
  return p; // "2026-12-25 14:42"
}

// A cell holds one line and no table bars.
export function cell(s: string): string {
  return s.replace(/\r?\n+/g, " ").replace(/\|/g, "\\|").trim();
}

function splitRow(line: string): string[] {
  const body = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return body.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
}

export function addNote(
  jobDir: string, piece: string, from: keyof typeof FROM, what: string,
  opt: { cause?: string; suggestion?: string; evidence?: string } = {}, now = new Date(),
): string {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(piece)) throw new Error(`piece "${piece}" must be lowercase letters, digits and dashes`);
  if (!(from in FROM)) throw new Error(`from must be worker or job-seeker, got "${from}"`);
  if (!what.trim()) throw new Error("what happened is empty");
  if (!existsSync(jobDir)) throw new Error(`job folder not found: ${jobDir}`);
  const dir = join(jobDir, "notes");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${piece}.md`);
  let n = 1;
  if (existsSync(file)) {
    const text = readFileSync(file, "utf8");
    if (!text.includes(HEADER_LINE)) throw new Error(`${file} is not a notes file (header row missing)`);
    n = text.split("\n").filter((l) => /^\| N\d+ \|/.test(l)).length + 1;
  } else {
    writeFileSync(file, `# Notes: ${piece} (#1299)\n\n${HEADER_LINE}\n${SEP_LINE}\n`);
  }
  const row = [`N${n}`, istNow(now), FROM[from], what, opt.cause ?? "", opt.suggestion ?? "", opt.evidence ?? ""].map(cell);
  appendFileSync(file, `| ${row.join(" | ")} |\n`);
  return file;
}

type Row = { piece: string; cells: string[] };

export function readNotes(jobDir: string): Row[] {
  const dir = join(jobDir, "notes");
  if (!existsSync(dir)) return [];
  const rows: Row[] = [];
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".md")).sort()) {
    const path = join(dir, f);
    const lines = readFileSync(path, "utf8").split("\n");
    if (!lines.includes(HEADER_LINE)) throw new Error(`${path} is not a notes file (header row missing)`);
    for (const l of lines) {
      if (!/^\| N\d+ \|/.test(l)) continue;
      const c = splitRow(l);
      if (c.length !== HEAD.length) throw new Error(`${path}: a row has ${c.length} cells, not ${HEAD.length}: ${l}`);
      rows.push({ piece: f.replace(/\.md$/, ""), cells: c });
    }
  }
  return rows;
}

export function mergeNotes(jobDir: string): { file: string; rows: number; notes: number } {
  const rows = readNotes(jobDir);
  type Merged = { pieces: string[]; first: string[]; seen: number; ids: string[] };
  const byKey = new Map<string, Merged>();
  for (const r of rows.sort((a, b) => a.cells[1].localeCompare(b.cells[1]))) {
    const key = `${r.cells[2]}\u0000${r.cells[3].toLowerCase().replace(/\s+/g, " ")}`;
    const m = byKey.get(key);
    const id = `${r.piece}/${r.cells[0]}`;
    if (m) { m.seen++; m.ids.push(id); if (!m.pieces.includes(r.piece)) m.pieces.push(r.piece); }
    else byKey.set(key, { pieces: [r.piece], first: r.cells, seen: 1, ids: [id] });
  }
  const head = ["#", "When (IST)", "Piece", "From", "What happened", "Cause", "Suggestion", "Evidence", "Seen"];
  const out = [
    `# Notes: merged after Submit (#1299)`, "",
    `Merged ${rows.length} note${rows.length === 1 ? "" : "s"} from ${new Set(rows.map((r) => r.piece)).size} file(s) in \`notes/\`. Each is clarified with the job seeker one at a time: accepted ones are filed (\`yaarjoy-navi-issue-file\`), declined ones go on \`/home/joy/navigator-data/notes-dropped.md\` with the reason.`, "",
    `| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`,
  ];
  let i = 0;
  for (const m of byKey.values()) {
    const c = m.first;
    const seen = m.seen > 1 ? `seen ${m.seen}× (${m.ids.join(", ")})` : "once";
    out.push(`| M${++i} | ${[c[1], m.pieces.join(", "), c[2], c[3], c[4], c[5], c[6]].map(cell).join(" | ")} | ${seen} |`);
  }
  const file = join(jobDir, "notes.md");
  writeFileSync(file, out.join("\n") + "\n");
  return { file, rows: i, notes: rows.length };
}

if (import.meta.main) {
  const [cmd, ...args] = process.argv.slice(2);
  try {
    if (cmd === "add") {
      const [jobDir, piece, from, what, ...rest] = args;
      const opt: Record<string, string> = {};
      for (let k = 0; k < rest.length; k += 2) {
        const flag = rest[k];
        if (!["--cause", "--suggestion", "--evidence"].includes(flag) || rest[k + 1] === undefined) throw new Error(`unknown or incomplete option: ${flag}`);
        opt[flag.slice(2)] = rest[k + 1];
      }
      if (!jobDir || !piece || !from || what === undefined) throw new Error("usage: note.ts add <job folder> <piece> <worker|job-seeker> \"<what>\" [--cause ..] [--suggestion ..] [--evidence ..]");
      console.log(`noted: ${addNote(jobDir, piece, from as keyof typeof FROM, what, opt)}`);
    } else if (cmd === "merge") {
      if (!args[0]) throw new Error("usage: note.ts merge <job folder>");
      const r = mergeNotes(args[0]);
      console.log(`merged ${r.notes} note(s) into ${r.rows} row(s): ${r.file}`);
    } else throw new Error("usage: note.ts add|merge ...");
  } catch (e) {
    console.error(`note.ts: ${(e as Error).message}`);
    process.exit(1);
  }
}
