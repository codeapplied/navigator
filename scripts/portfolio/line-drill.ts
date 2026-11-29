// Line drill and blind recompute (#814): the two tests a Resume line resting
// on Line evidence passes before it ships (#812). Steps: docs/agents/line-drill.md.
import type { Database } from "bun:sqlite";
import { lineKey, workingHash, type LineEvidence } from "./line-evidence";

export type Grade = "hold" | "soften" | "cut";
export interface Drill {
  id: number;
  lineEvidenceId: number;
  wording: string;
  transcript: { q: string; a: string }[];
  grade: Grade;
  gradeReason: string;
  softerWording: string | null;
  decision: Grade | null;
  drilledAt: string;
}
export interface Recompute {
  id: number;
  lineEvidenceId: number;
  workingSha: string;
  measures: string;
  value: string;
  working: string;
  matches: boolean;
  doneAt: string;
}

// Where a line stands: its latest drill for the record's current wording, its
// latest recompute for the record's current working, and whether its number
// may print. A record with no result has no number to recompute.
export interface LineStatus {
  drill: Drill | null;          // null = not drilled for this wording
  recompute: Recompute | null;  // null = not recomputed for this working
  numberMayPrint: boolean;      // a result, and a matching recompute of this working
  ships: boolean;               // the job seeker decided hold, and the number (if any) may print
}

const hasTables = (db: Database) =>
  (db.query("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table' AND name IN ('line_drill','line_recompute')").get() as { n: number }).n === 2;

const NOW = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");

export function saveDrill(db: Database, d: Omit<Drill, "id" | "drilledAt" | "decision"> & { drilledAt?: string }): number {
  return Number(db.query(
    `INSERT INTO line_drill (line_evidence_id, wording, transcript, grade, grade_reason, softer_wording, drilled_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(d.lineEvidenceId, lineKey(d.wording), JSON.stringify(d.transcript), d.grade, d.gradeReason, d.softerWording, d.drilledAt ?? NOW()).lastInsertRowid);
}

// The job seeker's call on a drill. A soften means new wording: rewordLine
// makes its record, which needs a drill of its own.
export function decideDrill(db: Database, drillId: number, decision: Grade): void {
  if (db.query("UPDATE line_drill SET decision = ? WHERE id = ?").run(decision, drillId).changes !== 1) throw new Error(`no drill ${drillId}`);
}

// A softened line: a new, unconfirmed record with the new wording and the
// same working; scopeOnly drops the result, for a line whose number failed
// its recompute. The old record stays, with its drill.
export function rewordLine(db: Database, lineEvidenceId: number, wording: string, o: { scopeOnly?: boolean } = {}): number {
  const keep = o.scopeOnly ? "NULL, NULL" : "result, precision";
  const counts = o.scopeOnly ? "NULL, NULL" : "before_n, after_n";
  return Number(db.query(
    `INSERT INTO line_evidence (wording, experience_id, source, method, result, precision, my_part, ownership, before_n, after_n, made_on)
     SELECT ?, experience_id, source, method, ${keep}, my_part, ownership, ${counts}, ? FROM line_evidence WHERE id = ?`,
  ).run(lineKey(wording), NOW().slice(0, 10), lineEvidenceId).lastInsertRowid);
}

export function saveRecompute(db: Database, r: LineEvidence, c: { measures: string; value: string; working: string; matches: boolean; doneAt?: string }): number {
  return Number(db.query(
    `INSERT INTO line_recompute (line_evidence_id, working_sha, measures, value, working, matches, done_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(r.id, workingHash(r), c.measures, c.value, c.working, c.matches ? 1 : 0, c.doneAt ?? NOW()).lastInsertRowid);
}

export function lineStatus(db: Database, r: LineEvidence): LineStatus {
  if (!hasTables(db)) return { drill: null, recompute: null, numberMayPrint: false, ships: false };
  const drills = (db.query("SELECT * FROM line_drill WHERE line_evidence_id = ? ORDER BY id DESC").all(r.id) as any[])
    .filter((x) => lineKey(x.wording) === lineKey(r.wording));
  const d = drills[0];
  const drill: Drill | null = d ? {
    id: d.id, lineEvidenceId: d.line_evidence_id, wording: d.wording, transcript: JSON.parse(d.transcript), grade: d.grade,
    gradeReason: d.grade_reason, softerWording: d.softer_wording, decision: d.decision, drilledAt: d.drilled_at,
  } : null;
  const c = db.query("SELECT * FROM line_recompute WHERE line_evidence_id = ? AND working_sha = ? ORDER BY id DESC LIMIT 1").get(r.id, workingHash(r)) as any;
  const recompute: Recompute | null = c ? {
    id: c.id, lineEvidenceId: c.line_evidence_id, workingSha: c.working_sha, measures: c.measures, value: c.value, working: c.working,
    matches: c.matches === 1, doneAt: c.done_at,
  } : null;
  const numberMayPrint = r.result != null && recompute?.matches === true;
  // A number counted from the work data ships on its matching blind recompute
  // alone: the job seeker's "skip the drill for data-counted numbers" (#1035 D5,
  // reversing #812's drill for that case). A line with no number keeps the
  // drill, and a drill the job seeker did decide (soften, cut) still stands.
  const drillOk = drill?.decision === "hold" || (r.result != null && !drill?.decision);
  return { drill, recompute, numberMayPrint, ships: drillOk && (r.result == null || numberMayPrint) };
}
