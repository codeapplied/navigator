// Dedup before write (docs/agents/ingestion.md, step 3). Before a note or
// Document lands, find what already holds it: the same bytes (sha256File, CRLF
// read as LF), or 5-word-shingle containment of 0.5 or more against files of
// the same kind. At 0.5 or more it stops and prints a line diff. A Document's
// employers and job titles are checked against portfolio.db, the one source.
//
// Run: bun scripts/ingest/check.ts <file> [--against <file-or-folder>...] [--db <portfolio.db>]
// With no --against, the peers are the files in the same folder; a folder named
// with --against is searched with its sub-folders.
// Exit 0: clear. Exit 1: a duplicate or near-duplicate. Exit 2: bad usage.
import { Database } from "bun:sqlite";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { PORTFOLIO_DB, openDb } from "../data-dir";
import { sha256File } from "../portfolio/inbox-status";

export const SHINGLE_SIZE = 5;
export const STOP_AT = 0.5;

const words = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

export function shingles(text: string, size = SHINGLE_SIZE): Set<string> {
  const w = words(text);
  const out = new Set<string>();
  if (w.length < size) {
    if (w.length) out.add(w.join(" "));
    return out;
  }
  for (let i = 0; i + size <= w.length; i++) out.add(w.slice(i, i + size).join(" "));
  return out;
}

// Share of a's shingles that b also holds: 1 when a is a copy of b, or sits
// whole inside it. Not symmetric: a short note inside a long one scores 1, the
// long one inside the short scores lower.
export function containment(a: string, b: string): number {
  const sa = shingles(a);
  if (sa.size === 0) return 0;
  const sb = shingles(b);
  let shared = 0;
  for (const s of sa) if (sb.has(s)) shared++;
  return shared / sa.size;
}

// Lines of `a` that `b` lacks, then lines of `b` that `a` lacks, trimmed, for
// the job seeker to see what differs.
export function lineDiff(a: string, b: string, max = 20): { onlyInA: string[]; onlyInB: string[] } {
  const norm = (t: string) => t.replace(/\r\n/g, "\n").split("\n").map((l) => l.trim()).filter(Boolean);
  const la = norm(a);
  const lb = norm(b);
  const sa = new Set(la);
  const sb = new Set(lb);
  return { onlyInA: la.filter((l) => !sb.has(l)).slice(0, max), onlyInB: lb.filter((l) => !sa.has(l)).slice(0, max) };
}

// containment: the checked file inside the peer; reverse: the peer inside the file.
export type Match = { peer: string; sameBytes: boolean; containment: number; reverse: number };

export function findMatches(file: string, peers: string[]): Match[] {
  const text = readFileSync(file, "utf8");
  const hash = sha256File(file);
  const out: Match[] = [];
  for (const peer of peers) {
    if (resolve(peer) === resolve(file)) continue;
    const sameBytes = sha256File(peer) === hash;
    const peerText = readFileSync(peer, "utf8");
    const c = sameBytes ? 1 : containment(text, peerText);
    const r = sameBytes ? 1 : containment(peerText, text);
    if (sameBytes || Math.max(c, r) >= STOP_AT) out.push({ peer, sameBytes, containment: c, reverse: r });
  }
  return out.sort((x, y) => Math.max(y.containment, y.reverse) - Math.max(x.containment, x.reverse));
}

const TEXT = /\.(md|txt|markdown)$/i;

// deep: also the text files in sub-folders, for a folder named with --against
// (references/ holds one folder per Reference; the dry run of #1087 found a flat
// read missed a re-fetched copy).
export function textFilesIn(target: string, deep = false): string[] {
  if (!statSync(target).isDirectory()) return [target];
  return readdirSync(target, { withFileTypes: true })
    .flatMap((e) => {
      const p = join(target, e.name);
      if (e.isDirectory() && deep) return textFilesIn(p, true);
      return e.isFile() && TEXT.test(e.name) ? [p] : [];
    })
    .sort();
}

export type TitleFlag = { org: string; title: string; problem: string };

// An employer the text names whose stored title the text never gives: the
// Elocity title lived in 6 files while the database held one value (#1082).
export function checkAgainstPortfolio(text: string, db: Database): TitleFlag[] {
  const rows = db.query("SELECT org, title FROM experience").all() as { org: string; title: string }[];
  const lower = text.toLowerCase();
  const flags: TitleFlag[] = [];
  for (const { org, title } of rows) {
    if (!lower.includes(org.toLowerCase())) continue;
    if (!lower.includes(title.toLowerCase())) flags.push({ org, title, problem: `names "${org}" but not the stored title "${title}"` });
  }
  return flags;
}

function main(argv: string[]): number {
  const args = argv.slice(2);
  const file = args.find((a) => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--db" && args[args.indexOf(a) - 1] !== "--against");
  if (!file) {
    console.error("usage: bun scripts/ingest/check.ts <file> [--against <file-or-folder>...] [--db <portfolio.db>]");
    return 2;
  }
  const againstAt = args.indexOf("--against");
  const againstArgs: string[] = [];
  if (againstAt >= 0) for (const a of args.slice(againstAt + 1)) { if (a.startsWith("--")) break; againstArgs.push(a); }
  const peers = againstArgs.length ? againstArgs.flatMap((a) => textFilesIn(a, true)) : textFilesIn(resolve(file, ".."));
  const dbAt = args.indexOf("--db");
  const dbFile = dbAt >= 0 ? args[dbAt + 1] : PORTFOLIO_DB;

  let stop = false;
  const text = readFileSync(file, "utf8");
  for (const m of findMatches(file, peers)) {
    stop = true;
    console.log(`STOP ${m.sameBytes ? "same bytes" : `containment ${m.containment.toFixed(2)} (peer inside file ${m.reverse.toFixed(2)})`}: ${file} vs ${m.peer}`);
    if (!m.sameBytes) {
      const d = lineDiff(text, readFileSync(m.peer, "utf8"));
      console.log(`  only in ${basename(file)}:`);
      for (const l of d.onlyInA) console.log(`    ${l}`);
      console.log(`  only in ${basename(m.peer)}:`);
      for (const l of d.onlyInB) console.log(`    ${l}`);
    }
  }
  try {
    const db = openDb(dbFile, { readonly: true });
    for (const f of checkAgainstPortfolio(text, db)) console.log(`CHECK ${file}: ${f.problem}`);
    db.close();
  } catch (e) {
    console.log(`SKIP portfolio check: ${(e as Error).message}`);
  }
  if (!stop) console.log(`clear: ${file} matches no peer at ${STOP_AT} or more`);
  return stop ? 1 : 0;
}

if (import.meta.main) process.exit(main(process.argv));
