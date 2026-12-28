// The job scorecard and the blind reader's results (#982, parent #980 D3, D6, D10).
// A scorecard is built per Application from the posting's full text and the
// company's own pages; the blind reader (.claude/agents/yaarjoy-navi-cold-reader.md, mode answers)
// scores an Answer version against it; this file checks both and writes the
// reader's result onto the version's answer_version row.
//
// Run: bun scripts/documents/scorecard.ts save <application id>    (scorecard JSON on stdin)
//      bun scripts/documents/scorecard.ts show <application id>
//      bun scripts/documents/scorecard.ts review <version id>      (reader's JSON on stdin)
import { Database } from "bun:sqlite";
import { NAVIGATOR_DB, openDb } from "../data-dir";

export const CORE_TRAITS = ["curious", "ownership", "handles ambiguity", "learns fast"] as const;

export interface Anchor {
  text: string; // what an answer at this level shows, in the company's words
  quote: string; // the words on the page that anchor it
  source: string; // URL of the page the quote is from; must appear in sources
}

export interface Trait {
  name: string;
  weight: 1 | 2 | 3;
  anchors: Record<"1" | "2" | "3" | "4" | "5", Anchor>;
}

export interface Scorecard {
  outcomes: string[];
  traits: Trait[];
  sources: { url: string; fetched: string }[]; // the posting and the company's pages the card was built from
}

export interface Review {
  inferredTraits: string[]; // named before any scoring, from the question and the job alone
  scores: Record<string, { score: number; evidence: string | null }>; // 0 = no action shown; a score above 0 quotes the answer
  adjectives: { word: string; quote: string }[]; // self-praising words the answer uses
}

const LEVELS = ["1", "2", "3", "4", "5"] as const;
const squash = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
const now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");

/** Throws a message naming the first rule the scorecard breaks (parent D10). */
export function checkScorecard(card: Scorecard): void {
  if (!card.outcomes?.length) throw new Error("a scorecard needs the role's outcomes");
  if (!card.sources?.length) throw new Error("a scorecard needs the pages it was built from");
  if (card.traits.length < 4 || card.traits.length > 6) throw new Error(`a scorecard has 4-6 traits; got ${card.traits.length}`);
  const names = card.traits.map((t) => squash(t.name));
  for (const core of CORE_TRAITS) if (!names.includes(core)) throw new Error(`the core trait "${core}" must be on every scorecard`);
  if (new Set(names).size !== names.length) throw new Error("a trait appears twice");
  const urls = new Set(card.sources.map((s) => s.url));
  for (const t of card.traits) {
    if (![1, 2, 3].includes(t.weight)) throw new Error(`${t.name}: weight must be 1, 2 or 3`);
    for (const level of LEVELS) {
      const a = t.anchors?.[level];
      if (!a?.text || !a.quote || !a.source) throw new Error(`${t.name}: anchor ${level} needs text, quote and source`);
      if (!urls.has(a.source)) throw new Error(`${t.name}: anchor ${level} cites ${a.source}, which is not in sources`);
    }
  }
}

/** Throws unless the reader's result follows parent D6 and D10 for this answer and scorecard; returns the weighted mean. */
export function checkReview(card: Scorecard, answer: string, review: Review): number {
  const text = squash(answer);
  if (!review.inferredTraits?.length) throw new Error("the reader must name the traits it infers before scoring");
  let weighted = 0;
  let weights = 0;
  for (const t of card.traits) {
    const s = review.scores[t.name];
    if (!s) throw new Error(`no score for ${t.name}`);
    if (!Number.isInteger(s.score) || s.score < 0 || s.score > 5) throw new Error(`${t.name}: score must be 0-5; got ${s.score}`);
    if (s.score > 0 && !(s.evidence && text.includes(squash(s.evidence)))) throw new Error(`${t.name}: a score above 0 must quote words that are in the answer`);
    weighted += s.score * t.weight;
    weights += t.weight;
  }
  for (const name of Object.keys(review.scores)) if (!card.traits.some((t) => t.name === name)) throw new Error(`${name} is not a trait on the scorecard`);
  for (const a of review.adjectives ?? []) if (!a.quote?.trim() || !text.includes(squash(a.quote))) throw new Error(`the adjective "${a.word}" is quoted from words not in the answer`);
  return weighted / weights;
}

export function saveScorecard(db: Database, applicationId: number, card: Scorecard): void {
  checkScorecard(card);
  db.query("INSERT INTO job_scorecard (application_id, scorecard, created_at) VALUES (?, ?, ?) ON CONFLICT (application_id) DO UPDATE SET scorecard = excluded.scorecard")
    .run(applicationId, JSON.stringify(card), now());
}

export function loadScorecard(db: Database, applicationId: number): Scorecard | null {
  const row = db.query("SELECT scorecard FROM job_scorecard WHERE application_id = ?").get(applicationId) as { scorecard: string } | null;
  return row ? (JSON.parse(row.scorecard) as Scorecard) : null;
}

/** Writes the reader's result onto the version's row: traits, scores, weighted mean, adjective count and the full output. */
export function recordReview(db: Database, versionId: number, review: Review): { score: number; adjectiveCount: number } {
  const v = db.query("SELECT v.text, q.application_id AS app FROM answer_version v JOIN question q ON q.id = v.question_id WHERE v.id = ?").get(versionId) as { text: string; app: number } | null;
  if (!v) throw new Error(`version ${versionId} does not exist`);
  const card = loadScorecard(db, v.app);
  if (!card) throw new Error(`Application ${v.app} has no scorecard; build one first`);
  const score = checkReview(card, v.text, review);
  const scores = Object.fromEntries(Object.entries(review.scores).map(([k, s]) => [k, s.score]));
  const adjectiveCount = review.adjectives?.length ?? 0;
  db.query("UPDATE answer_version SET inferred_traits = ?, scores = ?, score = ?, adjective_count = ?, review = ? WHERE id = ?")
    .run(JSON.stringify(review.inferredTraits), JSON.stringify(scores), score, adjectiveCount, JSON.stringify(review), versionId);
  return { score, adjectiveCount };
}

if (import.meta.main) {
  const [cmd, arg] = process.argv.slice(2);
  const db = openDb(NAVIGATOR_DB);
  if (cmd === "save") {
    saveScorecard(db, Number(arg), JSON.parse(await Bun.stdin.text()) as Scorecard);
    console.log(`scorecard saved for Application ${arg}`);
  } else if (cmd === "show") {
    const card = loadScorecard(db, Number(arg));
    console.log(card ? JSON.stringify(card, null, 2) : `none: Application ${arg} has no scorecard`);
  } else if (cmd === "review") {
    const r = recordReview(db, Number(arg), JSON.parse(await Bun.stdin.text()) as Review);
    console.log(`version ${arg}: score ${r.score.toFixed(2)}, ${r.adjectiveCount} self-praising adjective(s)`);
  } else {
    console.error("usage: scorecard.ts save <application id> (JSON on stdin) | show <application id> | review <version id> (JSON on stdin)");
    process.exit(2);
  }
  db.close();
}
