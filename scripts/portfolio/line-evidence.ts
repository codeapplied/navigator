// Line evidence (#813): the working behind one Resume line, kept in
// portfolio.db's line_evidence table (schema.ts). The review page shows it
// beside the line; the Approve press confirms what the page showed, through finalize.
import type { Database } from "bun:sqlite";
import { createHash } from "node:crypto";

// The key a line's record is found by: its exact wording, whitespace tidied.
export const lineKey = (text: string): string => text.replace(/\s+/g, " ").trim();

export interface LineEvidence {
  id: number;
  wording: string;
  experienceId: number;
  source: string;
  method: string;
  result: string | null;
  precision: "exact" | "estimated" | null;
  myPart: string;
  ownership: "unknown" | "solo" | "collaborated" | "contributed";
  beforeN: number | null;
  afterN: number | null;
  madeOn: string;
  confirmedAt: string | null;
}

// A record the review page showed, as the Approve press carries it: the press
// confirms the record only while it still hashes the same (#783's binding).
export interface ShownLine { id: number; sha256: string }

const COLUMNS = `id, wording, experience_id AS experienceId, source, method, result, precision, my_part AS myPart, ownership,
  before_n AS beforeN, after_n AS afterN, made_on AS madeOn, confirmed_at AS confirmedAt`;

// A db made before the table existed has no records, so the review page still
// opens there until migrate.ts runs.
const hasTable = (db: Database) => db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'line_evidence'").get() != null;

// The working the job seeker sees, hashed: every field but the dates.
export function workingHash(r: LineEvidence): string {
  const shown = [r.id, r.wording, r.experienceId, r.source, r.method, r.result, r.precision, r.myPart, r.ownership, r.beforeN, r.afterN];
  return createHash("sha256").update(JSON.stringify(shown)).digest("hex");
}

// Every record, by lineKey of its wording.
export function loadLineEvidence(db: Database): Map<string, LineEvidence> {
  if (!hasTable(db)) return new Map();
  const rows = db.query(`SELECT ${COLUMNS} FROM line_evidence ORDER BY id`).all() as LineEvidence[];
  return new Map(rows.map((r) => [lineKey(r.wording), r]));
}

// The Approve press confirms each record the page showed that still hashes as
// shown and is not yet confirmed; one changed since is left for the next
// review. Returns how many were stamped. The caller holds a write session
// (withWrite), so row_history names the press.
export function confirmLineEvidence(db: Database, shown: ShownLine[], pressedAt: string): number {
  if (!hasTable(db)) return 0;
  const get = db.query(`SELECT ${COLUMNS} FROM line_evidence WHERE id = ?`);
  const stamp = db.query("UPDATE line_evidence SET confirmed_at = ? WHERE id = ? AND confirmed_at IS NULL");
  return db.transaction(() => shown.reduce((n, s) => {
    const r = get.get(s.id) as LineEvidence | null;
    return r && workingHash(r) === s.sha256 ? n + stamp.run(pressedAt, s.id).changes : n;
  }, 0))();
}
