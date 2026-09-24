// The Sent-Document log (spec decision 3): one sent_document row per Sent
// Document the job seeker approved, tied to its Application, recording what
// it claimed and what backed it. A Private Document is never logged. Rows are
// append-only (schema.ts's triggers): a later version is a new row that
// supersedes the earlier one, and sent_at is stamped once, on sending.
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { isSent } from "../../resume/document";

const ROOT = join(import.meta.dir, "..", "..");
export const NAVIGATOR_DB = join(ROOT, "data", "navigator.db");
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function openNavigator(path = NAVIGATOR_DB): Database {
  const db = new Database(path);
  db.exec("PRAGMA foreign_keys = ON");
  return db;
}

export interface FactSnapshot {
  id: number;
  statement: string;
  ownership: string;
  numbers: { label: string; value: number | null; unit: string | null; precision: string; basis: string | null }[];
}

// Each cited Fact as it stands now, for the log: if a Fact is corrected
// later, the row still shows what the Document rested on.
export function factsSnapshot(portfolio: Database, factIds: number[]): FactSnapshot[] {
  return [...new Set(factIds)]
    .sort((a, b) => a - b)
    .map((id) => {
      const f = portfolio.query("SELECT id, statement, ownership FROM builder_fact WHERE id = ?").get(id) as Omit<FactSnapshot, "numbers"> | null;
      if (!f) throw new Error(`Fact ${id} is not a confirmed Fact: a Sent Document cites confirmed Facts only`);
      const numbers = portfolio.query("SELECT label, value, unit, precision, basis FROM builder_fact_number WHERE fact_id = ? ORDER BY id").all(id) as FactSnapshot["numbers"];
      return { ...f, numbers };
    });
}

export interface ResolvedFinding {
  check: string;
  where: string;
  message: string;
  resolution: string; // why it was accepted as it stands
}
export interface Translation {
  requirement: string; // the posting's own wording
  category: string; // the task it was translated to
  substitute: string; // the literal tool or method the Fact used
  facts: number[];
}
export interface LimitChecked {
  claimLimitId: number;
  how: string;
}
export interface FramingUsed {
  framingId: number;
  experienceId: number;
  discipline: string;
}

export interface SentDocumentInput {
  applicationId: number;
  kind: string;
  createdAt: string; // UTC ISO, when the job seeker approved it
  supersedesId?: number | null;
  path?: string | null; // repo-relative (or absolute) file; omitted for plain text
  body: string;
  content: unknown;
  factsSnapshot: FactSnapshot[];
  framings: FramingUsed[];
  findings: ResolvedFinding[];
  gaps: string[];
  translations: Translation[];
  limitsChecked: LimitChecked[];
  note?: string | null;
}

export function logDocument(db: Database, d: SentDocumentInput): number {
  if (!isSent(d.kind)) throw new Error(`a ${d.kind} is a Private Document: Private Documents aren't logged`);
  if (!ISO.test(d.createdAt)) throw new Error(`createdAt must be UTC ISO (YYYY-MM-DDTHH:MM:SSZ): ${d.createdAt}`);
  if (!db.query("SELECT 1 FROM applications WHERE id = ?").get(d.applicationId)) {
    throw new Error(`no Application #${d.applicationId}: create it first (status 'prospect' if not applied yet)`);
  }
  if (d.supersedesId != null) {
    const prev = db.query("SELECT application_id, kind FROM sent_document WHERE id = ?").get(d.supersedesId) as { application_id: number; kind: string } | null;
    if (!prev || prev.application_id !== d.applicationId || prev.kind !== d.kind) {
      throw new Error(`sent_document #${d.supersedesId} is not an earlier ${d.kind} for Application #${d.applicationId}`);
    }
  }
  const unresolved = d.findings.filter((f) => !f.resolution?.trim());
  if (unresolved.length) {
    throw new Error(`every verify finding needs a resolution; missing for: ${unresolved.map((f) => `${f.check} at ${f.where}`).join("; ")}`);
  }
  if (!d.body.trim()) throw new Error("body is the Document's text as sent; it can't be empty");
  let sha256: string | null = null;
  if (d.path) {
    const full = isAbsolute(d.path) ? d.path : join(ROOT, d.path);
    if (!existsSync(full)) throw new Error(`no file at ${d.path}`);
    sha256 = createHash("sha256").update(readFileSync(full)).digest("hex");
  }
  const row = db
    .query(
      `INSERT INTO sent_document (application_id, kind, created_at, supersedes_id, path, sha256, body, content,
         facts_snapshot, framings, findings, gaps, translations, limits_checked, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .get(
      d.applicationId,
      d.kind,
      d.createdAt,
      d.supersedesId ?? null,
      d.path ?? null,
      sha256,
      d.body,
      JSON.stringify(d.content),
      JSON.stringify(d.factsSnapshot),
      JSON.stringify(d.framings),
      JSON.stringify(d.findings),
      JSON.stringify(d.gaps),
      JSON.stringify(d.translations),
      JSON.stringify(d.limitsChecked),
      d.note ?? null,
    ) as { id: number };
  return row.id;
}

// Stamped when the job seeker's go-ahead to Submit/Send has been carried out.
export function markSent(db: Database, id: number, sentAt: string): void {
  if (!ISO.test(sentAt)) throw new Error(`sentAt must be UTC ISO (YYYY-MM-DDTHH:MM:SSZ): ${sentAt}`);
  const exists = db.query("SELECT sent_at FROM sent_document WHERE id = ?").get(id) as { sent_at: string | null } | null;
  if (!exists) throw new Error(`sent_document #${id} doesn't exist`);
  if (exists.sent_at) throw new Error(`sent_document #${id} is already marked sent (${exists.sent_at})`);
  db.query("UPDATE sent_document SET sent_at = ? WHERE id = ?").run(sentAt, id);
}

// The two Sent Documents that belong to no company: each gets one standing
// prospect Application, created on first use.
const STANDING = {
  linkedin: { company: "LinkedIn", jobTitle: "Profile copy" },
  standalone_resume: { company: "(standalone)", jobTitle: "Standalone Resume" },
} as const;

export function standingApplication(db: Database, which: keyof typeof STANDING, createdAt: string): number {
  const s = STANDING[which];
  const found = db.query("SELECT id FROM applications WHERE company = ? AND job_title = ? AND status = 'prospect'").get(s.company, s.jobTitle) as { id: number } | null;
  if (found) return found.id;
  return (
    db
      .query("INSERT INTO applications (company, job_title, status, created_at, updated_at) VALUES (?, ?, 'prospect', ?, ?) RETURNING id")
      .get(s.company, s.jobTitle, createdAt, createdAt) as { id: number }
  ).id;
}

export function documentsFor(db: Database, applicationId: number) {
  return db
    .query("SELECT id, kind, created_at, sent_at, supersedes_id FROM sent_document WHERE application_id = ? ORDER BY id")
    .all(applicationId) as { id: number; kind: string; created_at: string; sent_at: string | null; supersedes_id: number | null }[];
}
