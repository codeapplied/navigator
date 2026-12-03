// Voice measuring script (#1105, #1098 D4): numbers about how the job seeker
// writes and speaks, from `own_words` chunks plus any the job seeker confirmed
// as their own. Read-only; installs nothing.
//
//   bun scripts/portfolio/voice-measure.ts            # measure by register
//   bun scripts/portfolio/voice-measure.ts --pending  # list chunks held out, with the reason
//
// Which chunks count: `own_words` chunks, minus (a) card-numbered Read-back
// replies (start with a number) and (b) chunks named in `portfolio/voice-sources.json`
// under `excluded`. `unknown` chunks join only when listed under `confirmed`
// (#1105 D6). A chunk is `spoken` when listed under `spoken`, else `written` (D7).
import type { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { openDb } from "../data-dir";
import { dbPath } from "./write";

export interface Sources {
  spoken: number[];
  excluded: number[];
  confirmed: number[];
}

export const HEDGES = [
  "maybe", "perhaps", "probably", "i think", "i guess", "kind of", "sort of",
  "a bit", "somewhat", "might", "i feel", "i believe", "seems", "not sure",
];

export interface Measure {
  words: number;
  sentences: number;
  meanSentenceWords: number;
  medianSentenceWords: number;
  paragraphs: number;
  meanParagraphWords: number;
  hedgesPer100: number;
  punctPer100: Record<string, number>;
  openers: { word: string; share: number }[];
}

const PUNCT: Record<string, RegExp> = {
  comma: /,/g,
  semicolon: /;/g,
  colon: /:/g,
  dash: /—|–|(?<=\s)-(?=\s)/g,
  ellipsis: /…|\.\.\./g,
  question: /\?/g,
  exclamation: /!/g,
  parenthesis: /\(/g,
};

const wordsOf = (s: string): string[] => s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];

export function splitSentences(text: string): string[] {
  return text
    .replace(/\.\.\./g, "…")
    .split(/(?<=[.!?…])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => wordsOf(s).length > 0);
}

const median = (xs: number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = (n: number, d = 2): number => Math.round(n * 10 ** d) / 10 ** d;

/** Card markers in Read-back replies ("21a. ", "3) ") are the card's numbering, not the job seeker's sentences. */
export const stripCardMarkers = (t: string): string =>
  t.replace(/^\s*\[(?:Reply|Replies)[^\]]*\]\s*/, "").replace(/(^|\s)\d{1,3}[a-z]?[.)]\s+(?=\S)/g, "$1");

export function measure(rawTexts: string[]): Measure {
  const texts = rawTexts.map(stripCardMarkers);
  const all = texts.join("\n\n");
  const words = wordsOf(all).length;
  const sentences = texts.flatMap(splitSentences);
  const lens = sentences.map((s) => wordsOf(s).length);
  const paras = texts.flatMap((t) => t.split(/\n\s*\n/)).filter((p) => wordsOf(p).length > 0);
  const paraLens = paras.map((p) => wordsOf(p).length);
  const lower = all.toLowerCase();
  const hedgeCount = HEDGES.reduce((n, h) => n + (lower.match(new RegExp(`\\b${h}\\b`, "g"))?.length ?? 0), 0);
  const per100 = (n: number) => (words ? round((n / words) * 100) : 0);
  const punctPer100: Record<string, number> = {};
  for (const [k, re] of Object.entries(PUNCT)) punctPer100[k] = per100(all.match(re)?.length ?? 0);
  const openCount = new Map<string, number>();
  for (const s of sentences) {
    const w = wordsOf(s)[0].toLowerCase();
    openCount.set(w, (openCount.get(w) ?? 0) + 1);
  }
  const openers = [...openCount.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([word, n]) => ({ word, share: round(n / sentences.length) }));
  return {
    words,
    sentences: sentences.length,
    meanSentenceWords: lens.length ? round(lens.reduce((a, b) => a + b, 0) / lens.length) : 0,
    medianSentenceWords: median(lens),
    paragraphs: paras.length,
    meanParagraphWords: paraLens.length ? round(paraLens.reduce((a, b) => a + b, 0) / paraLens.length) : 0,
    hedgesPer100: per100(hedgeCount),
    punctPer100,
    openers,
  };
}

/** Largest relative change across the headline numbers, for the "under 10%" stop rule (#1105 D5). */
export function maxRelativeShift(before: Measure, after: Measure): number {
  const pairs: [number, number][] = [
    [before.meanSentenceWords, after.meanSentenceWords],
    [before.medianSentenceWords, after.medianSentenceWords],
    [before.meanParagraphWords, after.meanParagraphWords],
    [before.hedgesPer100, after.hedgesPer100],
    ...Object.keys(PUNCT).map((k): [number, number] => [before.punctPer100[k], after.punctPer100[k]]),
  ];
  return Math.max(...pairs.map(([a, b]) => (a === 0 && b === 0 ? 0 : Math.abs(b - a) / Math.max(Math.abs(a), 1e-9))));
}

export interface ChunkRow { id: number; raw_text: string; provenance: string }
export interface Split {
  written: ChunkRow[];
  spoken: ChunkRow[];
  held: { chunk: ChunkRow; reason: string }[];
}

export function splitChunks(rows: ChunkRow[], src: Sources): Split {
  const out: Split = { written: [], spoken: [], held: [] };
  for (const c of rows) {
    const confirmedUnknown = c.provenance === "unknown" && src.confirmed.includes(c.id);
    if (c.provenance !== "own_words" && !confirmedUnknown) {
      if (c.provenance === "unknown") out.held.push({ chunk: c, reason: "unknown authorship, not confirmed" });
      continue;
    }
    if (src.excluded.includes(c.id)) { out.held.push({ chunk: c, reason: "excluded in voice-sources.json" }); continue; }
    if (/^\s*\d/.test(c.raw_text) && !src.confirmed.includes(c.id)) { out.held.push({ chunk: c, reason: "card-numbered Read-back reply, authorship not confirmed" }); continue; }
    (src.spoken.includes(c.id) ? out.spoken : out.written).push(c);
  }
  return out;
}

export function loadSources(path: string): Sources {
  const empty: Sources = { spoken: [], excluded: [], confirmed: [] };
  if (!existsSync(path)) return empty;
  return { ...empty, ...JSON.parse(readFileSync(path, "utf8")) };
}

export const LONG_CHARS = 1000;

export function measureDb(db: Database, src: Sources) {
  const rows = db.query("SELECT id, raw_text, provenance FROM chunk WHERE provenance IN ('own_words','unknown') ORDER BY id").all() as ChunkRow[];
  const s = splitChunks(rows, src);
  const grp = (cs: ChunkRow[]) => ({ chunks: cs.map((c) => c.id), ...measure(cs.map((c) => c.raw_text)) });
  return {
    // Long notes (1,000+ characters) can swamp the short typed replies, so each is measured on its own too.
    writtenLong: grp(s.written.filter((c) => c.raw_text.length >= LONG_CHARS)),
    writtenShort: grp(s.written.filter((c) => c.raw_text.length < LONG_CHARS)),
    written: { chunks: s.written.map((c) => c.id), ...measure(s.written.map((c) => c.raw_text)) },
    spoken: { chunks: s.spoken.map((c) => c.id), ...measure(s.spoken.map((c) => c.raw_text)) },
    held: s.held.map((h) => ({ id: h.chunk.id, words: wordsOf(h.chunk.raw_text).length, reason: h.reason })),
  };
}

if (import.meta.main) {
  const db = openDb(dbPath(), { readonly: true });
  const src = loadSources(join(import.meta.dir, "../../portfolio/voice-sources.json"));
  const r = measureDb(db, src);
  console.log(JSON.stringify(process.argv.includes("--pending") ? r.held : r, null, 2));
}
