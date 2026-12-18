// Report-only check of a finished Document for what gets a page rejected by sight
// or by a parser (#1134, ADR 0011): page count, layout, parse, links that open,
// line lengths, and the pattern Claim limits (a banned title). It never blocks: it
// lists what to look at, and the agent fixes the Document or accepts the finding.
// It does not judge a claim: what a line says rests on the scenario the job seeker
// picked (.claude/skills/yaarjoy-navi-write/SKILL.md, Scenario method). Reads
// builder_* views only. Given a Resume's PDF, it also measures the page (layout.ts).
//
// Run: bun resume/verify.ts <content.json> [document.pdf]
//   content.json is the <name>.json compile() / compileLetter() writes beside
//   the PDF, or a DocumentContent saved as JSON.
import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { MAX_RESUME_PAGES, readPdf, type Claim, type ResumeContent } from "./build";
import { APPLICANT_FIELDS, isSent, type DocumentContent } from "./document";
import { verifyLayout } from "./layout";
import { verifyParse } from "./parse-check";
import { claimLimitRegex, dbPath } from "../scripts/portfolio/write";
import { openDb } from "../scripts/data-dir";

export type Check =
  | "bullet-lines"
  | "claim-limit-pattern"
  | "link-not-linkable"
  | "page-count"
  | "applicant-field-unknown"
  | "layout-edge"
  | "layout-gap"
  | "summary-lines";

export interface Finding {
  check: Check;
  where: string;
  message: string;
}

export interface CitedClaim extends Claim {
  where: string; // e.g. "experience: Elocity Technologies, bullet 2"
  link?: string;
  titleLine?: boolean; // a platform profile's Title field: the one place the freelance title may read "GTM Engineer"
}

// Claim limits 39 and 40 forbid "GTM Engineer" as an employer's title. On a
// platform profile's own Title line it is the job seeker's freelance title
// (limits 45 and 46), so these limits skip that line and hold everywhere else.
const TITLE_LINE_EXEMPT_SUBJECT = "GTM engineer title";

type Limit = { id: number; subject: string; must_not_say: string; pattern: string | null };

// The pattern Claim limits (a regex the text must not match), tested against
// every claim. A prose limit is a sentence only a reader can judge, so it is not
// checked here (#1134 D3).
export function claimLimitFindings(db: Database, claims: CitedClaim[]): Finding[] {
  const findings: Finding[] = [];
  const limits = db.query("SELECT id, subject, must_not_say, pattern FROM builder_claim_limit WHERE pattern IS NOT NULL ORDER BY id").all() as Limit[];
  for (const l of limits) {
    let re: RegExp;
    try {
      re = claimLimitRegex(l.pattern!);
    } catch {
      findings.push({ check: "claim-limit-pattern", where: "document", message: `Claim limit ${l.id}'s pattern is not a valid regex: ${l.pattern}` });
      continue;
    }
    for (const c of claims) {
      if (c.titleLine && l.subject === TITLE_LINE_EXEMPT_SUBJECT) continue;
      if (re.test(c.text)) findings.push({ check: "claim-limit-pattern", where: c.where, message: `matches Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
    }
  }
  return findings;
}

// Every claim on the Resume, labelled with where it sits. Entry headers
// (org, title, dates) aren't claims here: they come from builder_experience.
export function claimsOf(content: ResumeContent): CitedClaim[] {
  const out: CitedClaim[] = [];
  for (const s of content.sections) {
    switch (s.type) {
      case "summary":
        out.push({ ...s.claim, where: "summary" });
        break;
      case "experience":
      case "projects":
      case "leadership":
        for (const e of s.entries) {
          if (e.about) out.push({ ...e.about, where: `${s.type}: ${e.org}, about` });
          e.bullets.forEach((b, i) => out.push({ ...b, where: `${s.type}: ${e.org}, bullet ${i + 1}` }));
        }
        break;
      case "education":
        for (const e of s.entries) out.push({ text: e.degreeField, facts: e.facts, where: `education: ${e.school}` });
        if (s.sideNote) out.push({ ...s.sideNote, where: "education: side note" });
        if (s.scores) out.push({ ...s.scores, where: "education: scores" });
        if (s.other) out.push({ ...s.other, where: "education: other" });
        break;
      case "certifications":
        for (const c of s.entries) out.push({ text: c.name, facts: c.facts, link: c.link, where: `certifications: ${c.name}` });
        break;
    }
  }
  return out;
}

// Every URL the Resume links: the contact line's profiles, then each Entry,
// Bullet and certification link, in page order.
export function linksOf(content: ResumeContent): { where: string; url: string }[] {
  const out = content.person.profiles.map((url) => ({ where: "contact line", url }));
  for (const s of content.sections) {
    if (s.type === "experience" || s.type === "projects" || s.type === "leadership") {
      for (const e of s.entries) {
        if (e.link) out.push({ where: `${s.type}: ${e.org}`, url: e.link });
        e.bullets.forEach((b, i) => b.link && out.push({ where: `${s.type}: ${e.org}, bullet ${i + 1}`, url: b.link }));
      }
    }
    if (s.type === "certifications") for (const c of s.entries) if (c.link) out.push({ where: `certifications: ${c.name}`, url: c.link });
  }
  return out;
}

// A Resume links only a confirmed, public Artifact of the job seeker's own
// work (spec decision 9). This also keeps Elocity code, names and credentials
// off the page: a company file or fork is no linkable Artifact.
export function verifyLinks(db: Database, links: { where: string; url: string }[]): Finding[] {
  const linkable = new Set((db.query("SELECT location FROM builder_linkable_artifact").all() as { location: string }[]).map((r) => r.location));
  const reported = new Set<string>();
  const findings: Finding[] = [];
  for (const l of links) {
    if (linkable.has(l.url) || reported.has(l.url)) continue;
    reported.add(l.url);
    findings.push({ check: "link-not-linkable", where: l.where, message: `${l.url} is not a confirmed public Artifact of the job seeker's own work (builder_linkable_artifact)` });
  }
  return findings;
}

// Quality bar H4: the Summary's line budget is two printed lines, the Profile
// line included (the job seeker, 2026-11-29, #1035). Counted from the PDF's text:
// the lines between the SUMMARY heading and the next Section heading, the
// template's own titles (template.tex), so a wrapped line that is only an
// acronym ("CRM") is still counted.
export const SUMMARY_MAX_LINES = 2;
const SECTION_HEADINGS = new Set(["EXPERIENCE", "PROJECTS AND PAPERS", "EDUCATION", "LEADERSHIP & ACTIVITIES", "SKILLS", "CERTIFICATIONS"]);
export function summaryLines(pdfText: string): number | null {
  const lines = pdfText.split(/\r?\n/).map((l) => l.trim());
  const start = lines.indexOf("SUMMARY");
  if (start < 0) return null;
  let n = 0;
  for (const l of lines.slice(start + 1)) {
    if (SECTION_HEADINGS.has(l) || l.startsWith("EDUCATION ")) break; // EDUCATION may carry a side note
    if (l) n++;
  }
  return n;
}

// Quality bar H4: a Bullet runs on at most BULLET_MAX_LINES printed lines (#1071
// reversing #1045's two; #1045 reversed #1043's one). Counted from the PDF's text:
// the lines from a "•" up to the next "•", Section heading or entry line (org | title | dates).
export const BULLET_MAX_LINES = 3;
export function bulletLines(pdfText: string): { start: string; lines: number }[] {
  const out: { start: string; lines: number }[] = [];
  let cur: { start: string; lines: number } | null = null;
  for (const raw of pdfText.split(/\r?\n/)) {
    const l = raw.trim();
    if (l.startsWith("•")) {
      cur = { start: l.slice(1).trim().slice(0, 50), lines: 1 };
      out.push(cur);
    } else if (!l || SECTION_HEADINGS.has(l) || l.startsWith("EDUCATION ") || l.includes(" | ")) cur = null;
    else if (cur) cur.lines++;
  }
  return out;
}

export function verifyResume(db: Database, content: ResumeContent, pdf?: { pages: number; links: string[]; text?: string }): Finding[] {
  const links = linksOf(content);
  if (pdf) for (const url of pdf.links) links.push({ where: "PDF", url });
  const findings = [...claimLimitFindings(db, claimsOf(content)), ...verifyLinks(db, links)];
  if (pdf && pdf.pages > MAX_RESUME_PAGES) findings.push({ check: "page-count", where: "PDF", message: `${pdf.pages} pages; a Resume is at most ${MAX_RESUME_PAGES} pages` });
  const n = pdf?.text ? summaryLines(pdf.text) : null;
  if (n != null && n > SUMMARY_MAX_LINES) findings.push({ check: "summary-lines", where: "summary", message: `prints ${n} lines; the Summary, Profile line included, fits in ${SUMMARY_MAX_LINES} (Quality bar H4)` });
  if (pdf?.text) {
    for (const b of bulletLines(pdf.text)) if (b.lines > BULLET_MAX_LINES) findings.push({ check: "bullet-lines", where: `bullet "${b.start}"`, message: `prints ${b.lines} lines; a Bullet runs on at most ${BULLET_MAX_LINES} printed lines (Quality bar H4)` });
  }
  return findings;
}

// A non-Resume Document (spec decision 2, ADR 0004, ADR 0011). Data checks only:
// an applicant detail the profile table knows, and for a Sent Document the pattern
// Claim limits and links to a linkable Artifact.
export function verifyDocument(db: Database, doc: DocumentContent, pdf?: { links: string[] }): Finding[] {
  const sent = isSent(doc.kind);
  const findings: Finding[] = [];
  const claims: CitedClaim[] = [];
  doc.parts.forEach((p, i) => {
    const where = `${doc.kind}: part ${i + 1}`;
    for (const field of (p.applicant ?? []).filter((a) => !APPLICANT_FIELDS.includes(a))) {
      findings.push({ check: "applicant-field-unknown", where, message: `"${field}" isn't an applicant detail; those are: ${APPLICANT_FIELDS.join(", ")}` });
    }
    claims.push({ text: p.text, facts: p.facts, link: p.link, where, titleLine: doc.kind === "platform_profile" && /^title$/i.test(p.field?.trim() ?? "") });
  });
  if (sent) {
    findings.push(...claimLimitFindings(db, claims));
    const links = doc.parts.flatMap((p, i) => (p.link ? [{ where: `${doc.kind}: part ${i + 1}`, url: p.link }] : []));
    if (pdf) for (const url of pdf.links) links.push({ where: "PDF", url });
    findings.push(...verifyLinks(db, links));
  }
  return findings;
}

// Every Fact a Resume or Document cites, for the log's Fact snapshot.
export function factIdsOf(content: ResumeContent | DocumentContent): number[] {
  const claims: { facts: number[] }[] = "sections" in content ? claimsOf(content) : content.parts;
  return [...new Set(claims.flatMap((c) => c.facts))].sort((a, b) => a - b);
}

if (import.meta.main) {
  const [jsonPath, pdfPath] = process.argv.slice(2);
  if (!jsonPath) {
    console.error("usage: bun resume/verify.ts <content.json> [document.pdf]");
    process.exit(1);
  }
  const content = JSON.parse(readFileSync(jsonPath, "utf8")) as ResumeContent | DocumentContent;
  const db = openDb(dbPath(), { readonly: true });
  const pdf = pdfPath ? readPdf(pdfPath) : undefined;
  const findings = "sections" in content
    ? [...verifyResume(db, content, pdf), ...(pdfPath ? [...verifyLayout(pdfPath), ...verifyParse(content, pdfPath, { docling: true })] : [])]
    : verifyDocument(db, content, pdf);
  db.close();
  if (!findings.length) console.log("no findings");
  for (const f of findings) console.log(`${f.check.padEnd(24)}${f.where}\n${" ".repeat(24)}${f.message}`);
}
