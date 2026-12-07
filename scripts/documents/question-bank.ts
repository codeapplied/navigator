// The Question bank's two commands (#981, parent #980 D2, D7, D11): write a
// round of an answer, and find the version a new question starts from.
//
// Run: bun scripts/documents/question-bank.ts record   (JSON on stdin, see Round)
//      bun scripts/documents/question-bank.ts approve <version id>
//      bun scripts/documents/question-bank.ts sent <version id> [sent_document id]
//      bun scripts/documents/question-bank.ts reply <application id> replied|none
//      bun scripts/documents/question-bank.ts moves
//      bun scripts/documents/question-bank.ts start <type> [--family F] [--stage S] [--industry I] [--exclude-application N]
import { Database } from "bun:sqlite";
import { NAVIGATOR_DB, openDb } from "../data-dir";

export const QUESTION_TYPES = ["knockout", "motivation", "behaviour", "skill", "logistics"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export interface Round {
  applicationId: number;
  question: string;
  charLimit?: number | null;
  type: QuestionType;
  text: string;
  changed?: string;
  why?: string;
  inferredTraits?: string[];
  scores?: Record<string, number>;
  approved?: boolean;
  movesNote?: string;
  titleFamily?: string | null;
  companyStage?: string | null;
  industry?: string | null;
}

const now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");

/** Writes the next round of a question's answer; adds the question the first time it is seen. Returns the version's ids. */
export function recordRound(db: Database, r: Round): { questionId: number; versionId: number; round: number } {
  if (!QUESTION_TYPES.includes(r.type)) throw new Error(`type must be one of ${QUESTION_TYPES.join(", ")}; got ${r.type}`);
  return db.transaction(() => {
    const at = now();
    db.query("INSERT OR IGNORE INTO question (application_id, text, char_limit, type, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(r.applicationId, r.question, r.charLimit ?? null, r.type, at);
    const q = db.query("SELECT id, type, char_limit FROM question WHERE application_id = ? AND text = ?").get(r.applicationId, r.question) as { id: number; type: QuestionType; char_limit: number | null };
    if (q.type !== r.type) throw new Error(`this question is stored as ${q.type}; a round cannot call it ${r.type}`);
    if (q.char_limit != null && r.text.length > q.char_limit) throw new Error(`the answer is ${r.text.length} characters; the form's limit is ${q.char_limit}`);
    const last = db.query("SELECT COALESCE(MAX(round), 0) AS n FROM answer_version WHERE question_id = ?").get(q.id) as { n: number };
    const round = last.n + 1;
    const values = Object.values(r.scores ?? {});
    const score = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
    const res = db.query(
      `INSERT INTO answer_version (question_id, round, text, changed, why, inferred_traits, scores, score, approved_at, moves_note,
         question_type, title_family, company_stage, industry, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(q.id, round, r.text, r.changed ?? null, r.why ?? null, JSON.stringify(r.inferredTraits ?? []), JSON.stringify(r.scores ?? {}), score,
      r.approved ? at : null, r.movesNote ?? null, r.type, r.titleFamily ?? null, r.companyStage ?? null, r.industry ?? null, at);
    return { questionId: q.id, versionId: Number(res.lastInsertRowid), round };
  })();
}

/** The job seeker approved this round; only approved versions are offered as a starting point. */
export function approve(db: Database, versionId: number): void {
  const res = db.query("UPDATE answer_version SET approved_at = ? WHERE id = ? AND approved_at IS NULL").run(now(), versionId);
  if (!res.changes) throw new Error(`version ${versionId} does not exist or was already approved`);
}

/** Marks a version as sent, linked to its Sent Document row. A reply is recorded later by recordReply. */
export function markSent(db: Database, versionId: number, sentDocumentId: number | null = null): void {
  const res = db.query("UPDATE answer_version SET sent_at = ?, sent_document_id = ? WHERE id = ? AND sent_at IS NULL").run(now(), sentDocumentId, versionId);
  if (!res.changes) throw new Error(`version ${versionId} does not exist or was already sent`);
}

/** Records the Application's outcome on every version of it that was sent. */
export function recordReply(db: Database, applicationId: number, reply: "replied" | "none"): number {
  return db.query(
    "UPDATE answer_version SET reply = ? WHERE sent_at IS NOT NULL AND question_id IN (SELECT id FROM question WHERE application_id = ?)",
  ).run(reply, applicationId).changes;
}

export interface StartQuery {
  type: QuestionType;
  titleFamily?: string | null;
  companyStage?: string | null;
  industry?: string | null;
  excludeApplicationId?: number;
}

export interface Start {
  versionId: number;
  questionId: number;
  round: number;
  text: string;
  question: string;
  movesNote: string | null;
  score: number | null;
  reply: string | null;
  sent: boolean;
}

/**
 * The starting version for a new question, by parent D11: the same question
 * type (required), then the same Title family, then the same company stage and
 * industry (one point each), preferring a version that got a reply, then the
 * highest score, then the newest. Only approved versions are offered. null when
 * the bank has none of that type.
 */
export function findStart(db: Database, q: StartQuery): Start | null {
  const row = db.query(
    `SELECT v.id AS versionId, v.question_id AS questionId, v.round, v.text, qu.text AS question, v.moves_note AS movesNote, v.score, v.reply, v.sent_at IS NOT NULL AS sent
     FROM answer_version v JOIN question qu ON qu.id = v.question_id
     WHERE v.question_type = $type AND v.approved_at IS NOT NULL
       AND ($exclude IS NULL OR qu.application_id <> $exclude)
     ORDER BY COALESCE(v.title_family = $family, 0) DESC,
              COALESCE(v.company_stage = $stage, 0) + COALESCE(v.industry = $industry, 0) DESC,
              (v.reply = 'replied') DESC,
              v.score DESC NULLS LAST,
              v.id DESC
     LIMIT 1`,
  ).get({ $type: q.type, $family: q.titleFamily ?? null, $stage: q.companyStage ?? null, $industry: q.industry ?? null, $exclude: q.excludeApplicationId ?? null }) as (Omit<Start, "sent"> & { sent: number }) | null;
  return row ? { ...row, sent: row.sent === 1 } : null;
}

export interface Move { type: QuestionType; question: string; round: number; score: number | null; reply: string | null; note: string }

/** The moves list (parent D5): every round's private moves note, by question type, newest first. Never part of a sent text. */
export function movesList(db: Database): Move[] {
  return db.query(
    `SELECT v.question_type AS type, qu.text AS question, v.round, v.score, v.reply, v.moves_note AS note
     FROM answer_version v JOIN question qu ON qu.id = v.question_id
     WHERE v.moves_note IS NOT NULL AND TRIM(v.moves_note) <> ''
     ORDER BY v.question_type, v.id DESC`,
  ).all() as Move[];
}

if (import.meta.main) {
  const [cmd, ...args] = process.argv.slice(2);
  const db = openDb(NAVIGATOR_DB);
  if (cmd === "record") {
    console.log(JSON.stringify(recordRound(db, JSON.parse(await Bun.stdin.text()) as Round)));
  } else if (cmd === "approve") {
    approve(db, Number(args[0]));
    console.log(`approved version ${args[0]}`);
  } else if (cmd === "sent") {
    markSent(db, Number(args[0]), args[1] ? Number(args[1]) : null);
    console.log(`version ${args[0]} marked sent`);
  } else if (cmd === "reply") {
    if (args[1] !== "replied" && args[1] !== "none") throw new Error("reply must be replied or none");
    console.log(`${recordReply(db, Number(args[0]), args[1])} sent version(s) updated`);
  } else if (cmd === "moves") {
    const list = movesList(db);
    console.log(list.length ? list.map((m) => `[${m.type}] ${m.question} (round ${m.round}, score ${m.score ?? "n/a"}, reply ${m.reply ?? "n/a"}): ${m.note}`).join("\n") : "none: no round has a moves note yet");
  } else if (cmd === "start") {
    const flag = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
    const ex = flag("exclude-application");
    const found = findStart(db, { type: args[0] as QuestionType, titleFamily: flag("family"), companyStage: flag("stage"), industry: flag("industry"), excludeApplicationId: ex ? Number(ex) : undefined });
    console.log(found ? JSON.stringify(found, null, 2) : "none: no approved version of that type in the bank");
  } else {
    console.error("usage: question-bank.ts record (JSON on stdin) | approve <id> | sent <id> [doc id] | reply <application id> replied|none | moves | start <type> [--family F] [--stage S] [--industry I] [--exclude-application N]");
    process.exit(2);
  }
  db.close();
}
