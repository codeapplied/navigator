// Logs one sent outreach touch from a spec file (#1222): the `applications` row when there is none yet, the Sent Document
// (`outreach_message`) with the Facts it rests on, the send time, and the line in the row's notes. Written by hand ten times in
// rounds 3 and 4 of #1190; the steps are exact, so this command does them and reads the rows back.
// Usage: bun scripts/outreach/log-sent.ts <spec.json>     spec shape: see `Spec` below and `docs/agents/people-outreach.md`, Log every touch.
import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { PORTFOLIO_DB, openDb } from "../data-dir";
import { factsSnapshot, logDocument, markSent, openNavigator } from "../documents/log";

export interface Spec {
  /** An existing `applications` id, or `application` to create the row. */
  applicationId?: number;
  application?: { jobUrl: string; company: string; source: string; notes: string };
  /** The person's name: the row title is `Outreach: <name>, GTM career guidance` (career-call, the default) or `Outreach: <name>, hiring for <role>` (hiring); every quote's owner must be this name. */
  name: string;
  /** `career-call` (default, as before) or `hiring` (the person hires for an Application; `role` is then required, #1273). */
  mode?: "career-call" | "hiring";
  /** The role the person is hiring for; hiring mode only. */
  role?: string;
  /** The person's own job title, stored on the `contacts` row; a title the page does not state stays null. */
  personTitle?: string;
  /** The person's address and its grade, stored on the `contacts` row. */
  email?: string;
  emailConfidence?: "High" | "Medium" | "Low";
  /** A plain request with no text (a connection request with no note): logged with the body `(LinkedIn connection request, no note)`. Not with `document`. */
  plainRequest?: boolean;
  /** What was sent. Omit `document` for a touch with no text (a plain connection request). */
  document?: {
    subject?: string;
    heading: string;
    bodyFile: string;
    parts: { text: string; facts: number[]; words?: string }[];
    /** Every curly-quoted passage of the body, with whose words it is and where it was read. */
    quotes: { text: string; owner: string; source: string }[];
    facts?: number[];
    note: string;
  };
  /** UTC ISO time of the send (the toast, the sent tick, or Gmail's reply). */
  sentAt: string;
  /** One line appended to the row's notes. */
  noteLine: string;
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const KEYS = new Set(["applicationId", "application", "name", "mode", "role", "personTitle", "email", "emailConfidence", "plainRequest", "document", "sentAt", "noteLine"]);
export const PLAIN_REQUEST_BODY = "(LinkedIn connection request, no note)";

export function rowTitle(spec: Pick<Spec, "name" | "mode" | "role">): string {
  return spec.mode === "hiring" ? `Outreach: ${spec.name}, hiring for ${spec.role}` : `Outreach: ${spec.name}, GTM career guidance`;
}
const DOC_KEYS = new Set(["subject", "heading", "bodyFile", "parts", "quotes", "facts", "note"]);

const squash = (t: string) => t.replace(/\s*\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g, "").replace(/\s+/g, " ").trim();

/** Checks the spec against the text that was really sent; every problem stops the log. */
export function checkSpec(spec: Spec, body: string | null): string[] {
  const problems: string[] = [];
  for (const k of Object.keys(spec)) if (!KEYS.has(k)) problems.push(`unknown key "${k}"`);
  if (!!spec.applicationId === !!spec.application) problems.push("give exactly one of applicationId and application");
  if (!spec.name?.trim()) problems.push("name is empty");
  if (spec.mode !== undefined && spec.mode !== "career-call" && spec.mode !== "hiring") problems.push(`mode must be career-call or hiring, got: ${spec.mode}`);
  if (spec.mode === "hiring" && !spec.role?.trim()) problems.push("hiring mode needs role");
  if (spec.mode !== "hiring" && spec.role) problems.push("role is for hiring mode only");
  if (spec.plainRequest && spec.document) problems.push("plainRequest and document are two answers to what was sent: give one");
  if (spec.emailConfidence && !["High", "Medium", "Low"].includes(spec.emailConfidence)) problems.push(`emailConfidence must be High, Medium or Low, got: ${spec.emailConfidence}`);
  if (spec.emailConfidence && !spec.email) problems.push("emailConfidence without email");
  if (!ISO.test(spec.sentAt ?? "")) problems.push(`sentAt must be UTC ISO (YYYY-MM-DDTHH:MM:SSZ), got: ${spec.sentAt}`);
  if (!spec.noteLine?.trim()) problems.push("noteLine is empty");
  const d = spec.document;
  if (d) {
    for (const k of Object.keys(d)) if (!DOC_KEYS.has(k)) problems.push(`unknown document key "${k}"`);
    if (body === null) return [...problems, "the body file was not read"];
    const flat = squash(body);
    for (const [i, p] of d.parts.entries()) {
      if (!flat.includes(squash(p.text))) problems.push(`part ${i + 1} is not in the text that was sent: ${p.text.slice(0, 60)}`);
    }
    const quoted = [...flat.matchAll(/“([^”]{15,})”/g)].map((m) => m[1].replace(/[.,;]$/, ""));
    for (const q of quoted) {
      const hit = d.quotes.find((x) => squash(x.text).includes(q) || q.includes(squash(x.text).replace(/[.,;]$/, "")));
      if (!hit) problems.push(`quote has no ledger row: “${q.slice(0, 60)}”`);
    }
    for (const q of d.quotes) {
      if (squash(q.text).length < 15) problems.push(`ledger quote is under 15 characters, so it could cover any passage: “${q.text}”`);
      if (q.owner.trim().toLowerCase() !== spec.name.trim().toLowerCase()) problems.push(`quote owner is ${q.owner}, not ${spec.name}: another person's words are cut`);
      if (!q.source?.trim()) problems.push(`quote has no source: “${q.text.slice(0, 40)}”`);
    }
    const facts = new Set(d.facts ?? [134, 7, 9]);
    for (const p of d.parts) for (const f of p.facts) if (!facts.has(f)) problems.push(`a part cites Fact ${f}, which is not in facts`);
  }
  return problems;
}

export function logSent(nav: Database, portfolio: Database, spec: Spec): { applicationId: number; documentId: number | null } {
  const d = spec.document;
  const body = d ? readFileSync(d.bodyFile, "utf8").replace(/\n$/, "") : null;
  const problems = checkSpec(spec, body);
  if (problems.length) throw new Error(`the spec does not match what was sent:\n- ${problems.join("\n- ")}`);
  let applicationId = spec.applicationId ?? 0;
  const run = nav.transaction(() => {
    if (spec.application) {
      const a = spec.application;
      if (nav.query("SELECT 1 FROM applications WHERE job_url = ?").get(a.jobUrl)) throw new Error(`an Application for ${a.jobUrl} exists: pass its applicationId, a person gets no second row`);
      const r = nav.query("INSERT INTO applications (job_url, company, job_title, source, status, notes, created_at, updated_at, kind) VALUES (?, ?, ?, ?, 'prospect', ?, ?, ?, 'person') RETURNING id")
        .get(a.jobUrl, a.company, rowTitle(spec), a.source, a.notes, spec.sentAt, spec.sentAt) as { id: number };
      applicationId = r.id;
      // a new person also gets a contacts row (#1259) with the title and graded address when the spec states them
      nav.query("INSERT INTO contacts (application_id, name, title, company, linkedin_url, email, email_confidence) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(applicationId, spec.name, spec.personTitle ?? null, a.company, /linkedin\.com/i.test(a.jobUrl) ? a.jobUrl : null, spec.email ?? null, spec.email ? spec.emailConfidence ?? null : null);
    } else if (!nav.query("SELECT 1 FROM applications WHERE id = ?").get(applicationId)) {
      throw new Error(`no Application #${applicationId}`);
    } else {
      // a later touch may add what the page now states; a field not given stays as it is
      nav.query("UPDATE contacts SET title = coalesce(?, title), email = coalesce(?, email), email_confidence = coalesce(?, email_confidence) WHERE application_id = ?")
        .run(spec.personTitle ?? null, spec.email ?? null, spec.email ? spec.emailConfidence ?? null : null, applicationId);
    }
    // the guard (#1273): the same person, body and send time is the same touch; a rerun must not log it twice
    const text = body ?? (spec.plainRequest ? PLAIN_REQUEST_BODY : null);
    if (text !== null) {
      const dup = nav.query("SELECT id FROM sent_document WHERE application_id = ? AND kind = 'outreach_message' AND body = ? AND sent_at = ? ORDER BY id LIMIT 1").get(applicationId, text, spec.sentAt) as { id: number } | null;
      if (dup) throw new Error(`already logged: sent_document ${dup.id} holds this body for Application #${applicationId} at ${spec.sentAt}; nothing was written`);
    }
    let documentId: number | null = null;
    if (text !== null) {
      const last = nav.query("SELECT limits_checked FROM sent_document WHERE kind = 'outreach_message' ORDER BY id DESC LIMIT 1").get() as { limits_checked: string } | null;
      if (!last) throw new Error("no earlier outreach_message to copy limitsChecked from; log the first one by hand");
      documentId = logDocument(nav, {
        applicationId, kind: "outreach_message", createdAt: spec.sentAt, body: text,
        content: d
          ? { kind: "outreach_message", ...(d.subject ? { subject: d.subject } : {}), heading: d.heading, parts: d.parts, quotes: d.quotes }
          : { kind: "outreach_message", parts: [] },
        factsSnapshot: d ? factsSnapshot(portfolio, d.facts ?? [134, 7, 9]).filter((f) => d.parts.some((p) => p.facts.includes(f.id))) : [],
        framings: [], findings: [], gaps: [], translations: [], limitsChecked: JSON.parse(last.limits_checked), ...(d ? { note: d.note } : {}),
      });
      markSent(nav, documentId, spec.sentAt);
    }
    nav.query("UPDATE applications SET notes = trim(coalesce(notes, '') || ?), updated_at = ? WHERE id = ?").run(` ${spec.noteLine.trim()}`, spec.sentAt, applicationId);
    return documentId;
  });
  const documentId = run();
  // read back: the row says what was logged, and the document is marked sent
  const row = nav.query("SELECT notes FROM applications WHERE id = ?").get(applicationId) as { notes: string | null } | null;
  if (!row || !(row.notes ?? "").includes(spec.noteLine.trim())) throw new Error("read-back failed: the note line is not on the row");
  if (documentId !== null) {
    const doc = nav.query("SELECT sent_at, application_id FROM sent_document WHERE id = ?").get(documentId) as { sent_at: string | null; application_id: number } | null;
    if (!doc || doc.sent_at !== spec.sentAt || doc.application_id !== applicationId) throw new Error("read-back failed: the Sent Document is not marked sent on the row");
  }
  return { applicationId, documentId };
}

if (import.meta.main) {
  const path = process.argv[2];
  if (!path) { console.error("usage: bun scripts/outreach/log-sent.ts <spec.json>"); process.exit(2); }
  const spec = JSON.parse(readFileSync(path, "utf8")) as Spec;
  const nav = openNavigator();
  const portfolio = openDb(PORTFOLIO_DB);
  try {
    const r = logSent(nav, portfolio, spec);
    console.log(`logged: applications #${r.applicationId}${r.documentId !== null ? `, sent_document ${r.documentId}` : " (no text sent)"}; rows read back`);
  } catch (e) {
    console.error(String((e as Error).message));
    process.exit(1);
  } finally {
    nav.close();
    portfolio.close();
  }
}
