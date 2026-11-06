// Line evidence (#813): the working behind one Resume line, kept in
// portfolio.db's line_evidence table (schema.ts). The review page shows it
// beside the line; the Approve press confirms it, through finalize.
import type { Database } from "bun:sqlite";
import { claimsOf } from "../documents/page-parts";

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
  beforeN: number | null;
  afterN: number | null;
  madeOn: string;
  confirmedAt: string | null;
}

// Every record, by wording. Empty on a db made before the table existed, so
// the review page still opens there until migrate.ts runs.
export function loadLineEvidence(db: Database): Map<string, LineEvidence> {
  if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'line_evidence'").get()) return new Map();
  const rows = db.query(
    `SELECT id, wording, experience_id AS experienceId, source, method, result, precision, my_part AS myPart,
            before_n AS beforeN, after_n AS afterN, made_on AS madeOn, confirmed_at AS confirmedAt
     FROM line_evidence ORDER BY id`,
  ).all() as LineEvidence[];
  return new Map(rows.map((r) => [r.wording, r]));
}

// The Approve press (#783) confirms the records of the lines it approved: each
// {text, facts} claim in the approved Selection whose record is not yet
// confirmed gets the press's time. Returns how many were stamped. The caller
// opens db with openForWrite, so row_history names the press.
export function confirmLineEvidence(db: Database, selection: unknown, pressedAt: string): number {
  if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'line_evidence'").get()) return 0;
  const stamp = db.query("UPDATE line_evidence SET confirmed_at = ? WHERE wording = ? AND confirmed_at IS NULL");
  const keys = [...new Set(claimsOf(selection).map((c) => lineKey(c.text)))];
  return db.transaction(() => keys.reduce((n, k) => n + stamp.run(pressedAt, k).changes, 0))();
}
