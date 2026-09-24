// Report-only check of a finished Resume against the confirmed Facts it
// cites (spec decision 17). It never blocks: it lists what to look at, and
// the agent fixes the Resume or accepts the finding. The rules are
// resume-curation.md's Reference section. Reads builder_* views only.
//
// Run: bun resume/verify.ts <selection.json> [resume.pdf]
//   selection.json is the <name>.json compile() writes beside the PDF.
import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { readPdf, type Claim, type ResumeContent } from "./build";
import { DEFAULT_ROOT, dbPath } from "../scripts/portfolio/write";

export type Check =
  | "uncited"
  | "unconfirmed-fact"
  | "unmatched-number"
  | "missing-hedge"
  | "missing-recalled"
  | "claim-limit-pattern"
  | "claim-limit-prose"
  | "link-not-linkable"
  | "skill-not-linked"
  | "page-count";

export interface Finding {
  check: Check;
  where: string;
  message: string;
}

export interface CitedClaim extends Claim {
  where: string; // e.g. "experience: Elocity Technologies, bullet 2"
  link?: string;
}

export interface TextNumber {
  value: number;
  raw: string;
  index: number;
  end: number;
}

// A number standing on its own: not inside a word (B2B, 3D, 12th), with
// thousands or Indian (1,50,000) commas, decimals, a lakh/crore/k/M multiplier,
// and a unit glued on (3.5x, 40s, 24hrs). Case-sensitive, so 3M is a million
// and 3D is no number at all.
const NUM =
  /(?<![\w.,])(\d{1,2}(?:,\d{2})+,\d{3}|\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s*([Ll]akhs?|[Cc]rores?)\b|(k|K|M|L|Cr|x|X|s|hrs?|mins?|days?|yrs?)\b)?(?!\.?\w)/g;

const MULTIPLIER: Record<string, number> = { lakh: 1e5, l: 1e5, crore: 1e7, cr: 1e7, k: 1e3, m: 1e6 };

export function numbersIn(text: string): TextNumber[] {
  return [...text.matchAll(NUM)].map((m) => {
    let value = Number((m[1] + (m[2] ?? "")).replaceAll(",", ""));
    const suffix = (m[3] ?? m[4] ?? "").toLowerCase().replace(/s$/, "");
    value *= MULTIPLIER[suffix] ?? 1;
    return { value, raw: m[0], index: m.index!, end: m.index! + m[0].length };
  });
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;

const HEDGE_BEFORE: Record<string, RegExp> = {
  approx: /(?:\babout|\broughly|\baround|\bnearly|\bapproximately|\bapprox\.?|~)\s*[₹$]?\s*$/i,
  at_least: /(?:\bat least|\bmore than|\bover)\s*[₹$]?\s*$/i,
  at_most: /(?:\bup to|\bat most|\bunder|\bless than)\s*[₹$]?\s*$/i,
};
const HEDGE_NEEDED: Record<string, string> = {
  approx: "about / roughly / around / nearly / ~ before it",
  at_least: '"+" after it or "at least" before it',
  at_most: '"up to" or "at most" before it',
};

function hedged(text: string, n: TextNumber, precision: string): boolean {
  if (!(precision in HEDGE_BEFORE)) return true; // exact
  const before = text.slice(Math.max(0, n.index - 20), n.index);
  if (precision === "at_least" && text.slice(n.end).startsWith("+")) return true;
  return HEDGE_BEFORE[precision].test(before);
}

// A percentage its Facts support as a Derived figure: the floor of one of
// their numbers over another, never rounded up.
function derivedShare(text: string, n: TextNumber, values: number[]): boolean {
  if (!text.slice(n.end).startsWith("%")) return false;
  return values.some((a) => values.some((b) => b > 0 && a < b && Math.floor((a / b) * 100) === n.value));
}

type FactNumber = { fact_id: number; value: number | null; precision: string; basis: string | null };

export function verifyClaims(db: Database, claims: CitedClaim[]): Finding[] {
  const findings: Finding[] = [];
  for (const c of claims) {
    const add = (check: Check, message: string) => findings.push({ check, where: c.where, message });
    if (!c.facts.length) {
      add("uncited", `"${c.text}" cites no Fact`);
      continue;
    }
    const ph = c.facts.map(() => "?").join(",");
    const facts = db.query(`SELECT id, statement FROM builder_fact WHERE id IN (${ph})`).all(...c.facts) as { id: number; statement: string }[];
    for (const id of c.facts) if (!facts.some((f) => f.id === id)) add("unconfirmed-fact", `Fact ${id} is not a confirmed Fact`);

    const numbers = db.query(`SELECT fact_id, value, precision, basis FROM builder_fact_number WHERE fact_id IN (${ph})`).all(...c.facts) as FactNumber[];
    const values = numbers.flatMap((x) => (x.value == null ? [] : [x.value]));
    const stated = facts.flatMap((f) => numbersIn(f.statement).map((n) => n.value));
    for (const n of numbersIn(c.text)) {
      const matches = numbers.filter((x) => x.value != null && same(x.value, n.value));
      if (!matches.length) {
        if (!stated.some((v) => same(v, n.value)) && !derivedShare(c.text, n, values)) {
          add("unmatched-number", `"${n.raw}" matches no number in Facts ${c.facts.join(", ")}; if it is a Derived figure, check its inputs support it`);
        }
        continue;
      }
      if (!matches.some((x) => hedged(c.text, n, x.precision))) {
        add("missing-hedge", `"${n.raw}" is ${matches[0].precision} in Fact ${matches[0].fact_id}: needs ${HEDGE_NEEDED[matches[0].precision]}`);
      }
      if (matches.every((x) => x.basis === "recalled") && !/\brecalled\b|\bfrom memory\b/i.test(c.text)) {
        add("missing-recalled", `"${n.raw}" is recalled in Fact ${matches[0].fact_id}: say so (recalled / from memory)`);
      }
    }
  }
  return [...findings, ...claimLimitFindings(db, claims)];
}

type Limit = { id: number; subject: string; must_not_say: string; pattern: string | null };

// The Claim limits binding a claim: those on an Experience one of its Facts
// belongs to, and those guarding one of its Facts directly. A pattern limit
// is tested against the claim; a prose one can only be read, so it is listed
// once per document for the agent to check by hand.
function claimLimitFindings(db: Database, claims: CitedClaim[]): Finding[] {
  const findings: Finding[] = [];
  const listed = new Set<number>();
  for (const c of claims) {
    if (!c.facts.length) continue;
    const ph = c.facts.map(() => "?").join(",");
    const limits = db.query(
      `SELECT DISTINCT cl.id, cl.subject, cl.must_not_say, cl.pattern FROM builder_claim_limit cl
       WHERE cl.experience_id IN (SELECT experience_id FROM builder_fact_experience WHERE fact_id IN (${ph}))
          OR cl.id IN (SELECT claim_limit_id FROM builder_claim_limit_fact WHERE fact_id IN (${ph}))
       ORDER BY cl.id`,
    ).all(...c.facts, ...c.facts) as Limit[];
    for (const l of limits) {
      if (l.pattern) {
        let re: RegExp;
        try {
          re = new RegExp(l.pattern, "i");
        } catch {
          findings.push({ check: "claim-limit-pattern", where: c.where, message: `Claim limit ${l.id}'s pattern is not a valid regex: ${l.pattern}` });
          continue;
        }
        if (re.test(c.text)) findings.push({ check: "claim-limit-pattern", where: c.where, message: `matches Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
      } else if (!listed.has(l.id)) {
        listed.add(l.id);
        findings.push({ check: "claim-limit-prose", where: c.where, message: `check by hand, Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
      }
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
      case "positions":
      case "extracurricular":
        for (const e of s.entries) e.bullets.forEach((b, i) => out.push({ ...b, where: `${s.type}: ${e.org}, bullet ${i + 1}` }));
        break;
      case "education":
        for (const e of s.entries) out.push({ text: e.degreeField, facts: e.facts, where: `education: ${e.school}` });
        if (s.sideNote) out.push({ ...s.sideNote, where: "education: side note" });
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
    if (s.type === "experience" || s.type === "projects" || s.type === "positions" || s.type === "extracurricular") {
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
// work (spec decision 9).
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

// A Skill or Tool prints only when linked to a confirmed Fact (spec decision 7).
export function verifySkills(db: Database, content: ResumeContent): Finding[] {
  const findings: Finding[] = [];
  for (const s of content.sections) {
    if (s.type !== "skills" && s.type !== "tools") continue;
    const kind = s.type === "skills" ? "skill" : "tool";
    const names = new Set((db.query("SELECT DISTINCT name FROM builder_skill WHERE kind = ?").all(kind) as { name: string }[]).map((r) => r.name));
    for (const item of s.items) {
      if (!names.has(item)) findings.push({ check: "skill-not-linked", where: s.type, message: `"${item}" is not a ${kind} linked to a confirmed Fact` });
    }
  }
  return findings;
}

export function verifyResume(db: Database, content: ResumeContent, pdf?: { pages: number; links: string[] }): Finding[] {
  const links = linksOf(content);
  if (pdf) for (const url of pdf.links) links.push({ where: "PDF", url });
  const findings = [...verifyClaims(db, claimsOf(content)), ...verifyLinks(db, links), ...verifySkills(db, content)];
  if (pdf && pdf.pages !== 1) findings.push({ check: "page-count", where: "PDF", message: `${pdf.pages} pages; every Resume is one page` });
  return findings;
}

if (import.meta.main) {
  const [jsonPath, pdfPath] = process.argv.slice(2);
  if (!jsonPath) {
    console.error("usage: bun resume/verify.ts <selection.json> [resume.pdf]");
    process.exit(1);
  }
  const content = JSON.parse(readFileSync(jsonPath, "utf8")) as ResumeContent;
  const db = new Database(dbPath(DEFAULT_ROOT), { readonly: true });
  const findings = verifyResume(db, content, pdfPath ? readPdf(pdfPath) : undefined);
  db.close();
  if (!findings.length) console.log("no findings");
  for (const f of findings) console.log(`${f.check.padEnd(20)}${f.where}\n${" ".repeat(20)}${f.message}`);
}
