import { test, expect, afterAll } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, CONTACTS_SQL, SENT_DOCUMENT_SQL } from "../documents/schema";
import { logDocument } from "../documents/log";
import { checkSpec, logSent, type Spec } from "./log-sent";

const TMP = mkdtempSync(join(tmpdir(), "log-sent-test-"));
afterAll(() => rmSync(TMP, { recursive: true, force: true }));

function setup(): { nav: Database; portfolio: Database } {
  const nav = new Database(":memory:");
  nav.exec("PRAGMA foreign_keys = ON");
  nav.exec(APPLICATIONS_SQL);
  nav.exec(APPLICATIONS_TOUCH_SQL);
  nav.exec(CONTACTS_SQL);
  for (const sql of SENT_DOCUMENT_SQL) nav.exec(sql);
  nav.exec("INSERT INTO applications (id, job_url, company, job_title, status) VALUES (1, 'https://example.com/earlier', 'Earlier', 'Outreach: Earlier Person, GTM career guidance', 'prospect')");
  logDocument(nav, { applicationId: 1, kind: "outreach_message", createdAt: "2026-12-20T10:00:00Z", body: "earlier", content: { kind: "outreach_message", parts: [] }, factsSnapshot: [], framings: [], findings: [], gaps: [], translations: [], limitsChecked: [{ claimLimitId: 39, how: "copied" }] });
  const portfolio = new Database(":memory:");
  portfolio.exec("CREATE TABLE builder_fact (id INTEGER PRIMARY KEY, statement TEXT, ownership TEXT); CREATE TABLE builder_fact_number (id INTEGER PRIMARY KEY, fact_id INTEGER, label TEXT, value REAL, unit TEXT, precision TEXT, basis TEXT)");
  for (const id of [134, 7, 9]) portfolio.exec(`INSERT INTO builder_fact VALUES (${id}, 'Fact ${id}', 'solo')`);
  return { nav, portfolio };
}

const BODY = `Hi Ann (https://www.linkedin.com/in/ann),

I read 92 public GTM resumes, and yours was one. Your site (https://ann.example) says “I replace the manual work with something that just runs.” That is the part I want to understand.

I merged duplicate records in a sales team’s Pipedrive.

Could we do 20 minutes on a call?

Navaneeth`;
const file = (text = BODY) => { const p = join(TMP, `b${Math.random().toString(36).slice(2)}.txt`); writeFileSync(p, text); return p; };

function spec(over: Partial<Spec> = {}, bodyFile = file()): Spec {
  return {
    application: { jobUrl: "https://www.linkedin.com/in/ann/", company: "Acme", source: "corpus, test", notes: "Plain request sent." },
    name: "Ann Lee",
    document: {
      subject: "20 minutes?", heading: "Hi Ann,", bodyFile,
      parts: [
        { text: "I read 92 public GTM resumes, and yours was one. Your site says “I replace the manual work with something that just runs.” That is the part I want to understand.", facts: [134] },
        { text: "I merged duplicate records in a sales team’s Pipedrive.", facts: [7, 9] },
      ],
      quotes: [{ text: "I replace the manual work with something that just runs.", owner: "Ann Lee", source: "https://ann.example, read 2026-12-21" }],
      note: "Email to Ann.",
    },
    sentAt: "2026-12-21T06:00:00Z",
    noteLine: "Email sent 2026-12-21T06:00:00Z.",
    ...over,
  };
}

test("a new person: the row, the Sent Document with only the cited Facts, the send time and the note line", () => {
  const { nav, portfolio } = setup();
  const r = logSent(nav, portfolio, spec());
  const app = nav.query("SELECT job_title, status, notes FROM applications WHERE id = ?").get(r.applicationId) as any;
  expect(app.job_title).toBe("Outreach: Ann Lee, GTM career guidance");
  expect(app.status).toBe("prospect");
  expect(app.notes).toContain("Plain request sent. Email sent 2026-12-21T06:00:00Z.");
  const doc = nav.query("SELECT sent_at, facts_snapshot, content, limits_checked FROM sent_document WHERE id = ?").get(r.documentId) as any;
  expect(doc.sent_at).toBe("2026-12-21T06:00:00Z");
  expect(JSON.parse(doc.facts_snapshot).map((f: any) => f.id)).toEqual([7, 9, 134]);
  expect(JSON.parse(doc.content).quotes[0].owner).toBe("Ann Lee");
  expect(JSON.parse(doc.limits_checked)).toEqual([{ claimLimitId: 39, how: "copied" }]);
});

test("a second touch on an existing row appends to it and adds no row", () => {
  const { nav, portfolio } = setup();
  const first = logSent(nav, portfolio, spec({ document: undefined, noteLine: "Request sent." }));
  expect(first.documentId).toBeNull();
  const second = logSent(nav, portfolio, spec({ application: undefined, applicationId: first.applicationId }));
  expect(second.applicationId).toBe(first.applicationId);
  expect((nav.query("SELECT COUNT(*) AS n FROM applications").get() as any).n).toBe(2);
  expect((nav.query("SELECT notes FROM applications WHERE id = ?").get(first.applicationId) as any).notes).toContain("Request sent. Email sent");
});

test("a person gets no second Application row", () => {
  const { nav, portfolio } = setup();
  logSent(nav, portfolio, spec());
  expect(() => logSent(nav, portfolio, spec())).toThrow("no second row");
});

test("a part that is not in the text that was sent stops the log", () => {
  const { nav, portfolio } = setup();
  const s = spec();
  s.document!.parts[1].text = "I built a CRM from scratch.";
  expect(() => logSent(nav, portfolio, s)).toThrow("not in the text that was sent");
  expect((nav.query("SELECT COUNT(*) AS n FROM applications").get() as any).n).toBe(1);
});

test("a quote with no ledger row, or owned by someone else, or with no source, stops the log (the 2026-12-21 slip)", () => {
  const { nav, portfolio } = setup();
  const s1 = spec(); s1.document!.quotes = [];
  expect(() => logSent(nav, portfolio, s1)).toThrow("no ledger row");
  const s2 = spec(); s2.document!.quotes[0].owner = "Nirav Panchal";
  expect(() => logSent(nav, portfolio, s2)).toThrow("another person's words");
  const s3 = spec(); s3.document!.quotes[0].source = " ";
  expect(() => logSent(nav, portfolio, s3)).toThrow("no source");
});

test("an unknown key, a bad time, a Fact not listed, and two ways to name the row all stop the log", () => {
  const { nav, portfolio } = setup();
  expect(() => logSent(nav, portfolio, { ...spec(), extra: 1 } as any)).toThrow("unknown key");
  expect(() => logSent(nav, portfolio, spec({ sentAt: "21 Dec 2026" }))).toThrow("UTC ISO");
  const s = spec(); s.document!.parts[0].facts = [999];
  expect(() => logSent(nav, portfolio, s)).toThrow("Fact 999");
  expect(() => logSent(nav, portfolio, spec({ applicationId: 1 }))).toThrow("exactly one");
});

test("checkSpec ignores the signature links in the plain text when matching parts", () => {
  expect(checkSpec(spec(), BODY)).toEqual([]);
});

test("a second touch on a row whose notes are empty (NULL) keeps its note line (review of #1222)", () => {
  const { nav, portfolio } = setup();
  nav.exec("INSERT INTO applications (id, job_url, company, job_title, status, notes) VALUES (2, 'https://www.linkedin.com/in/ann/', 'Acme', 'Outreach: Ann Lee, GTM career guidance', 'prospect', NULL)");
  const r = logSent(nav, portfolio, spec({ application: undefined, applicationId: 2 }));
  expect((nav.query("SELECT notes FROM applications WHERE id = 2").get() as any).notes).toBe("Email sent 2026-12-21T06:00:00Z.");
  expect(r.documentId).not.toBeNull();
});

test("a ledger quote under 15 characters stops the log: it could cover any passage (review of #1222)", () => {
  const { nav, portfolio } = setup();
  const s = spec(); s.document!.quotes = [{ text: "a", owner: "Ann Lee", source: "site" }];
  expect(() => logSent(nav, portfolio, s)).toThrow("under 15 characters");
  const s2 = spec(); s2.document!.quotes = [{ text: "", owner: "Ann Lee", source: "site" }];
  expect(() => logSent(nav, portfolio, s2)).toThrow("under 15 characters");
});

test("hiring mode: the row title names the role, the contacts row holds title and graded address (#1273 L3)", () => {
  const { nav, portfolio } = setup();
  const r = logSent(nav, portfolio, spec({ mode: "hiring", role: "GTM Engineer", personTitle: "Head of Growth", email: "ann@acme.example", emailConfidence: "Medium" }));
  expect((nav.query("SELECT job_title FROM applications WHERE id = ?").get(r.applicationId) as any).job_title).toBe("Outreach: Ann Lee, hiring for GTM Engineer");
  const c = nav.query("SELECT title, email, email_confidence FROM contacts WHERE application_id = ?").get(r.applicationId) as any;
  expect(c).toEqual({ title: "Head of Growth", email: "ann@acme.example", email_confidence: "Medium" });
  expect(() => logSent(nav, portfolio, spec({ application: { jobUrl: "https://www.linkedin.com/in/bob/", company: "B", source: "t", notes: "n" }, mode: "hiring" }))).toThrow("hiring mode needs role");
  expect(() => logSent(nav, portfolio, spec({ role: "X" }))).toThrow("role is for hiring mode only");
});

test("a plain request with no text is logged as (LinkedIn connection request, no note) (#1273 L3)", () => {
  const { nav, portfolio } = setup();
  const r = logSent(nav, portfolio, spec({ document: undefined, plainRequest: true, noteLine: "Request sent." }));
  const doc = nav.query("SELECT body, sent_at FROM sent_document WHERE id = ?").get(r.documentId) as any;
  expect(doc).toEqual({ body: "(LinkedIn connection request, no note)", sent_at: "2026-12-21T06:00:00Z" });
  expect(() => logSent(nav, portfolio, spec({ plainRequest: true }))).toThrow("give one");
});

test("a second touch with the same person, body and send time is refused with the existing id (#1273 L4)", () => {
  const { nav, portfolio } = setup();
  const first = logSent(nav, portfolio, spec({ document: undefined, plainRequest: true }));
  const again = () => logSent(nav, portfolio, spec({ application: undefined, applicationId: first.applicationId, document: undefined, plainRequest: true }));
  expect(again).toThrow(`already logged: sent_document ${first.documentId}`);
  expect((nav.query("SELECT COUNT(*) AS n FROM sent_document").get() as any).n).toBe(2);
  expect(((nav.query("SELECT notes FROM applications WHERE id = ?").get(first.applicationId) as any).notes.match(/Email sent/g) ?? []).length).toBe(1);
  // another send time is a new touch
  const later = logSent(nav, portfolio, spec({ application: undefined, applicationId: first.applicationId, document: undefined, plainRequest: true, sentAt: "2026-12-22T06:00:00Z" }));
  expect(later.documentId).not.toBe(first.documentId);
});
