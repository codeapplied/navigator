// Held-out voice test (#1107). Read-only: opens portfolio.db readonly, never writes `portfolio/voice.md`.
//
//   bun scripts/portfolio/voice-test.ts            # numbers without the held pieces + Delta per piece
//   bun scripts/portfolio/voice-test.ts --pairs    # write the blind pairs and, apart, their key, into the drafts folder outside the repo
//
// For each held-out chunk: the pool is the real piece, its guided and generic imitations, and the other real
// pieces as foils. Delta (Burrows, reference words from that pool, D3) ranks closeness to the real piece; it has
// no pass mark. The foils show how far the same writer's other pieces sit, the only yardstick available.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DRAFTS_DIR, openDb } from "../data-dir";
import { dbPath } from "./write";
import { LONG_CHARS, burrowsDelta, loadSources, measure, splitChunks, type ChunkRow } from "./voice-measure";

const root = join(import.meta.dir, "../..");
const imit = JSON.parse(readFileSync(join(root, "portfolio/voice-test/imitations.json"), "utf8")) as {
  held: number[];
  pieces: Record<string, { brief: string; guided: string; generic: string }>;
};

const db = openDb(dbPath(), { readonly: true });
const rows = db.query("SELECT id, raw_text, provenance FROM chunk WHERE provenance IN ('own_words','unknown') ORDER BY id").all() as ChunkRow[];
const real: Record<number, string> = Object.fromEntries(
  (db.query(`SELECT id, raw_text FROM chunk WHERE id IN (${imit.held.join(",")})`).all() as { id: number; raw_text: string }[]).map((r) => [r.id, r.raw_text]),
);

if (process.argv.includes("--pairs")) {
  // Pair order is fixed by a seeded shuffle so A/B is not always the real one; the key goes last, apart.
  let seed = 1107;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
  const key: string[] = [];
  let out = "# Blind pairs (#1107): which paragraph is mine?\n\nFor each pair, pick the one the writer really wrote. Private: share only yourself.\n\n";
  imit.held.forEach((id, i) => {
    const fake = (rnd() < 0.5 ? imit.pieces[id].guided : imit.pieces[id].generic);
    const which = fake === imit.pieces[id].guided ? "guided" : "generic";
    const realFirst = rnd() < 0.5;
    const [a, b] = realFirst ? [real[id], fake] : [fake, real[id]];
    key.push(`Pair ${i + 1}: real is ${realFirst ? "A" : "B"}; the other is the ${which} imitation (chunk ${id})`);
    out += `## Pair ${i + 1}\n\n**A**\n\n${a.trim()}\n\n**B**\n\n${b.trim()}\n\n`;
  });
  // The pairs hold the job seeker's real private text and the key gives the answer: both go outside the repo
  // (security review, #1107), in two files so the pairs can be shared without the key.
  const dir = join(DRAFTS_DIR, "voice-test");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "blind-pairs.md"), out);
  writeFileSync(join(dir, "blind-key.md"), "# Key to the blind pairs (do not show)\n\n" + key.map((k) => `- ${k}`).join("\n") + "\n");
  console.log(`wrote ${dir}/blind-pairs.md (${imit.held.length} pairs) and blind-key.md`);
  process.exit(0);
}

// 1. The guide's numbers re-measured without the held pieces, in memory only.
const src = loadSources(join(root, "portfolio/voice-sources.json"));
const s = splitChunks(rows, src);
const keep = (cs: ChunkRow[]) => cs.filter((c) => !imit.held.includes(c.id)).map((c) => c.raw_text);
const withAll = (cs: ChunkRow[]) => cs.map((c) => c.raw_text);
const shortRows = s.written.filter((c) => c.raw_text.length < LONG_CHARS);
const pick = (m: ReturnType<typeof measure>) => ({
  words: m.words, sentMean: m.meanSentenceWords, sentMedian: m.medianSentenceWords, paraMean: m.meanParagraphWords,
  hedges: m.hedgesPer100, commas: m.punctPer100.comma, dashes: m.punctPer100.dash, questions: m.punctPer100.question,
});
const numbers = { shortWithHeld: pick(measure(withAll(shortRows))), shortWithoutHeld: pick(measure(keep(shortRows))) };

// 2. Delta per piece. Top 30 words of the pool; pieces are short, so this is a rough ranking.
const N = 30;
const deltas = imit.held.map((id) => {
  const foils = Object.fromEntries(imit.held.filter((o) => o !== id).map((o) => [`real${o}`, real[o]]));
  const pool = { real: real[id], guided: imit.pieces[id].guided, generic: imit.pieces[id].generic, ...foils };
  const d = burrowsDelta(pool, "real", N);
  const foilVals = Object.entries(d).filter(([k]) => k.startsWith("real")).map(([, v]) => v);
  return { chunk: id, words: real[id].split(/\s+/).length, guided: d.guided, generic: d.generic, foilMin: Math.min(...foilVals), foilMax: Math.max(...foilVals), guidedCloser: d.guided < d.generic };
});
console.log(JSON.stringify({ numbers, topWords: N, deltas }, null, 2));
