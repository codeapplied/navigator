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
  /** The person's name: the job title is `Outreach: <name>, GTM career guidance`; every quote's owner must be this name. */
  name: string;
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
const KEYS = new Set(["applicationId", "application", "name", "document", "sentAt", "noteLine"]);
const DOC_KEYS = new Set(["subject", "heading", "bodyFile", "parts", "quotes", "facts", "note"]);

const squash = (t: string) => t.replace(/\s*\((https?:\/\/[^)\s]+|mailto:[^)\s]+)\)/g, "").replace(/\s+/g, " ").trim();

/** Checks the spec against the text that was really sent; every problem stops the log. */
export function checkSpec(spec: Spec, body: string | null): string[] {
  const problems: string[] = [];
  for (const k of Object.keys(spec)) if (!KEYS.has(k)) problems.push(`unknown key "${k}"`);
  if (!!spec.applicationId === !!spec.application) problems.push("give exactly one of applicationId and application");
  if (!spec.name?.trim()) problems.push("name is empty");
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
        .get(a.jobUrl, a.company, `Outreach: ${spec.name}, GTM career guidance`, a.source, a.notes, spec.sentAt, spec.sentAt) as { id: number };
      applicationId = r.id;
      // a new person also gets a contacts row (#1259); title and address are added when the notes state them
      nav.query("INSERT INTO contacts (application_id, name, company, linkedin_url) VALUES (?, ?, ?, ?)").run(applicationId, spec.name, a.company, /linkedin\.com/i.test(a.jobUrl) ? a.jobUrl : null);
    } else if (!nav.query("SELECT 1 FROM applications WHERE id = ?").get(applicationId)) {
      throw new Error(`no Application #${applicationId}`);
    }
    let documentId: number | null = null;
    if (d && body !== null) {
      const last = nav.query("SELECT limits_checked FROM sent_document WHERE kind = 'outreach_message' ORDER BY id DESC LIMIT 1").get() as { limits_checked: string } | null;
      if (!last) throw new Error("no earlier outreach_message to copy limitsChecked from; log the first one by hand");
      documentId = logDocument(nav, {
        applicationId, kind: "outreach_message", createdAt: spec.sentAt, body,
        content: { kind: "outreach_message", ...(d.subject ? { subject: d.subject } : {}), heading: d.heading, parts: d.parts, quotes: d.quotes },
        factsSnapshot: factsSnapshot(portfolio, d.facts ?? [134, 7, 9]).filter((f) => d.parts.some((p) => p.facts.includes(f.id))),
        framings: [], findings: [], gaps: [], translations: [], limitsChecked: JSON.parse(last.limits_checked), note: d.note,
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
