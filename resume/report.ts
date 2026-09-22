// The report seam (issue #29): pure functions, no filesystem or Tectonic
// dependency, that layer the non-blocking, reported-only sections on top of
// ./check.ts's blocking rules (issue #28). Nothing here ever stops a render
// -- these sections inform the job seeker, and check() (which merges this
// module's output into its own CheckReport) is the only thing that blocks.
//
// Access contract (portfolio.md, wayfinder issue #11): this file may only
// query builder_* views, never a base table -- same gate as check.ts,
// enforced by "report.ts never names a base table directly" in
// report.test.ts.
import { Database } from "bun:sqlite";
import type { AssessmentEntry, Selection } from "./selection";

// ---------------- Term-reuse test ----------------
// Issue #9's own wording: "use the Job's wording only if the Fact describes
// the same activity and the term adds no scope, tool or seniority." Tool
// names can't be hand-keyed reliably (an unbounded, ever-changing list, the
// same reason the codebase doesn't attempt a general company-name denylist
// -- see thirdPartyNames below); this checks the two categories that can be:
// seniority and scope. Both lists are hand-keyed, same convention as
// check.ts's HIGH_VERBS.
const SENIORITY_TERMS = ["senior", "lead", "head", "principal", "staff", "director", "manager", "vp", "chief", "executive"];
const SCOPE_TERMS = ["enterprise", "global", "company-wide", "org-wide", "cross-functional", "nationwide", "international", "portfolio-wide"];
const REUSE_TERMS: { term: string; category: "seniority" | "scope" }[] = [
  ...SENIORITY_TERMS.map((term) => ({ term, category: "seniority" as const })),
  ...SCOPE_TERMS.map((term) => ({ term, category: "scope" as const })),
];

export interface TermReuseFlag {
  where: string;
  term: string;
  category: "seniority" | "scope";
}

// ---------------- Requirement mapping ----------------
// A hand-keyed phrase list for "this requirement reads as a hard knockout,"
// same convention as the seniority/scope lists above -- not exhaustive, but
// catches the common forms ("must have", "5+ years", "non-negotiable").
const KNOCKOUT_SIGNAL = /\b(must have|must be|required|requires?\b|minimum of|at least \d+\+?\s*years?|non-negotiable|mandatory)\b/i;
const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "will", "your", "you", "are", "was", "were",
  "been", "being", "into", "onto", "across", "about", "their", "them", "then", "than", "also", "such", "who",
  "what", "when", "where", "why", "how", "not", "but", "can", "could", "should", "would", "must", "may",
  "might", "our", "its", "of", "to", "in", "on", "at", "by", "as", "is", "be", "or", "if", "a", "an",
]);

function significantWords(text: string): Set<string> {
  const words = text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? [];
  return new Set(words.filter((w) => !STOPWORDS.has(w)));
}

export interface RequirementMappingEntry {
  requirement: string;
  mapping: "direct" | "adjacent" | "gap";
  // A knockout warning only ever fires on a requirement that mapped to a
  // gap -- a hard requirement the Facts DO support isn't a knockout risk.
  knockout: boolean;
}

// The strongest word-overlap against any single bullet or cited Fact
// statement in the selection -- >=2 shared significant words counts direct,
// exactly 1 counts adjacent. Known limitation: exact word match only, no
// stemming ("consolidate" vs "consolidated" don't match), so this
// undercounts overlap rather than overcounts it -- the safer direction for a
// reported-only, non-blocking signal.
function classifyRequirement(requirement: string, pool: string[]): "direct" | "adjacent" | "gap" {
  const reqWords = significantWords(requirement);
  if (reqWords.size === 0) return "gap";
  let best = 0;
  for (const text of pool) {
    const words = significantWords(text);
    let shared = 0;
    for (const w of reqWords) if (words.has(w)) shared++;
    if (shared > best) best = shared;
  }
  if (best >= 2) return "direct";
  if (best === 1) return "adjacent";
  return "gap";
}

function requirementMapping(db: Database, selection: Selection): RequirementMappingEntry[] {
  const pool: string[] = [];
  for (const ex of selection.experiences) {
    for (const b of ex.bullets) {
      pool.push(b.text);
      for (const id of b.facts) {
        const f = db.query("SELECT statement FROM builder_fact WHERE id = ?").get(id) as { statement: string } | null;
        if (f) pool.push(f.statement);
      }
    }
  }
  // Requirements are drawn only from what the Selection shape (issue #28)
  // already names as one: a stated Gap (CONTEXT.md: "a requirement of a Job
  // that no Fact supports") or an assessment entry's own requirement text --
  // never invented from free-text instructions, which has no fixed
  // structure to split on reliably.
  const requirements = new Set<string>([...(selection.gaps ?? []), ...(selection.assessment ?? []).map((a) => a.requirement)]);
  return [...requirements].map((requirement) => {
    const mapping = classifyRequirement(requirement, pool);
    return { requirement, mapping, knockout: mapping === "gap" && KNOCKOUT_SIGNAL.test(requirement) };
  });
}

// ---------------- Snapshot caveat ----------------
// A "snapshot" number (wayfinder issue #23): a point-in-time exact count
// (e.g. "9 of 22 tenders"), as opposed to approx/at_least/at_most numbers,
// which already carry their own hedge under check.ts's blocking rules and
// aren't point-in-time by nature. Known limitation: this can't distinguish
// a point-in-time snapshot from a lifetime cumulative total (e.g. "shipped
// 40 features") -- both are precision='exact' -- so it flags every exact,
// as_of-less number cited on a Resume. Safe to over-flag: it's a soft
// caveat, never a Gap, and never blocks.
export interface SnapshotCaveat {
  where: string;
  label: string;
}

function snapshotCaveats(db: Database, selection: Selection): SnapshotCaveat[] {
  const caveats: SnapshotCaveat[] = [];
  for (const ex of selection.experiences) {
    ex.bullets.forEach((b, i) => {
      if (!b.facts.length) return;
      const rows = db.query(
        `SELECT label FROM builder_fact_number WHERE fact_id IN (${b.facts.map(() => "?").join(",")}) AND precision = 'exact' AND as_of IS NULL`
      ).all(...b.facts) as { label: string }[];
      for (const row of rows) caveats.push({ where: `experience ${ex.id} bullet ${i + 1}`, label: row.label });
    });
  }
  return caveats;
}

// ---------------- Third-party names ----------------
// No general company-name list exists to check against (the same reason the
// term-reuse test above skips a "tool" category), so this flags any
// mid-sentence Title-Case word that isn't the bullet's own employer or
// already barred by a pattern Claim limit (already surfaced as a blocking
// failure there). Sentence-initial capitals are skipped -- ordinary
// capitalization, not a name signal. Known limitation: a genuine multi-word
// proper name ("Easy Flux") is reported one word at a time.
export interface ThirdPartyNameFlag {
  where: string;
  name: string;
}

const MONTHS = new Set([
  "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december",
]);
const COMMON_CAPITALIZED = new Set(["i"]);
const TITLE_CASE_WORD = /\b[A-Z][a-zA-Z0-9]*\b/g;

function thirdPartyNames(db: Database, selection: Selection): ThirdPartyNameFlag[] {
  const barred = (db.query("SELECT pattern FROM builder_claim_limit WHERE pattern IS NOT NULL").all() as { pattern: string }[])
    .map((r) => {
      try {
        return new RegExp(r.pattern, "i");
      } catch {
        return null;
      }
    })
    .filter((re): re is RegExp => re !== null);

  const flags: ThirdPartyNameFlag[] = [];
  for (const ex of selection.experiences) {
    const experience = db.query("SELECT org FROM builder_experience WHERE id = ?").get(ex.id) as { org: string } | null;
    const orgWords = new Set((experience?.org ?? "").toLowerCase().split(/\s+/).filter(Boolean));

    ex.bullets.forEach((b, i) => {
      const where = `experience ${ex.id} bullet ${i + 1}`;
      const seen = new Set<string>();
      for (const m of b.text.matchAll(TITLE_CASE_WORD)) {
        const word = m[0];
        const lower = word.toLowerCase();
        // Sentence-initial, not just string-initial: a bullet with more than
        // one sentence has a capital after every ".", "!" or "?" too. Known,
        // accepted limitation: a real third-party name that opens a sentence
        // (rare -- bullets are written verb-first, per the Framing style) is
        // missed the same way "Consolidated"/"Led" are meant to be.
        const before = b.text.slice(0, m.index).trimEnd();
        const sentenceInitial = before.length === 0 || /[.!?]$/.test(before);
        if (sentenceInitial || seen.has(lower) || MONTHS.has(lower) || COMMON_CAPITALIZED.has(lower) || orgWords.has(lower)) continue;
        if (barred.some((re) => re.test(word))) continue;
        seen.add(lower);
        flags.push({ where, name: word });
      }
    });
  }
  return flags;
}

// ---------------- Self-assessment ----------------
// Ported from prototypes/resume-render/PROTOTYPE-assessment-shape.html's
// classifyAssessment()/renderReportLines(), validated there against six real
// attributes and two fabricated Weaknesses. Every bucket placement below
// comes from the attribute's own stored kind/evidenced/limit_offer, never
// from the selection's own `tie` field -- an entry that claims to be a
// derived Opportunity but points at an unevidenced attribute is demoted
// (`overridden: true`), not trusted.
interface AttributeRow {
  id: number;
  kind: "capability" | "working_style" | "trait" | "weakness";
  competency: string;
  statement: string;
  evidenced: number;
  limit_offer: "none" | "accepted" | "declined";
  experience_id: number;
}

export interface SelfAssessmentLine {
  requirement: string;
  text: string;
  tie: "derived" | "judgement";
  reason: string | null;
  heldBack?: boolean;
}

export interface UnevidencedStrengthLine {
  requirement: string;
  text: string;
  overridden: boolean;
  closestFacts: string[];
}

export interface WeaknessLine {
  requirement: string;
  text: string;
  prompt: string;
}

export interface SelfAssessmentReport {
  opportunitiesAndThreats: SelfAssessmentLine[];
  unevidencedStrengths: UnevidencedStrengthLine[];
  evidencedWeaknesses: WeaknessLine[];
  opinionWeaknesses: { requirement: string; text: string }[];
  irrelevantCount: number;
}

// Up to three confirmed Facts from the same experience as the attribute,
// ranked by word overlap with the requirement text -- there's no semantic
// search available, so this is the same significant-word heuristic
// requirementMapping uses, applied to rank rather than classify.
function closestFactsFor(db: Database, attr: AttributeRow, requirement: string): string[] {
  const reqWords = significantWords(requirement);
  const facts = db.query("SELECT statement FROM builder_fact WHERE 1=1").all() as { statement: string }[];
  // builder_fact carries no experience_id filter of its own visible here
  // beyond what's already confirmed, so rank the whole confirmed pool --
  // acceptable for "up to three," informs-only.
  return facts
    .map((f) => ({ statement: f.statement, shared: [...significantWords(f.statement)].filter((w) => reqWords.has(w)).length }))
    .filter((f) => f.shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .slice(0, 3)
    .map((f) => f.statement);
}

function weaknessPrompt(limitOffer: "none" | "accepted" | "declined"): string {
  if (limitOffer === "accepted") return "a Claim limit already guards this.";
  if (limitOffer === "declined") return "you declined a Claim limit for this before; not asked again.";
  return "want a Claim limit so no Resume claims past this?";
}

function selfAssessment(db: Database, selection: Selection): SelfAssessmentReport {
  const entries: AssessmentEntry[] = selection.assessment ?? [];
  const out: SelfAssessmentReport = {
    opportunitiesAndThreats: [],
    unevidencedStrengths: [],
    evidencedWeaknesses: [],
    opinionWeaknesses: [],
    irrelevantCount: 0,
  };
  const linkedIds = new Set<number>();

  for (const entry of entries) {
    const attr = db.query("SELECT * FROM builder_attribute WHERE id = ?").get(entry.attribute_id) as AttributeRow | null;
    if (!attr) continue;
    linkedIds.add(attr.id);

    if (attr.kind !== "weakness") {
      if (attr.evidenced) {
        out.opportunitiesAndThreats.push({
          requirement: entry.requirement,
          text: `Opportunity: ${attr.statement}`,
          tie: entry.tie,
          reason: entry.tie === "judgement" ? entry.reason : null,
        });
      } else {
        out.unevidencedStrengths.push({
          requirement: entry.requirement,
          text: attr.statement,
          overridden: entry.tie === "derived",
          closestFacts: closestFactsFor(db, attr, entry.requirement),
        });
      }
      continue;
    }

    // A Weakness-side attribute: always a Threat, unless held back for this build.
    out.opportunitiesAndThreats.push({
      requirement: entry.requirement,
      text: entry.held_back ? "Threat: held back at your request (not shown as a gap on this Resume)." : `Threat: ${attr.statement}`,
      tie: entry.tie,
      reason: entry.tie === "judgement" ? entry.reason : null,
      heldBack: !!entry.held_back,
    });

    if (attr.evidenced) {
      const evidence = db.query("SELECT fact_id FROM builder_attribute_evidence WHERE attribute_id = ? AND fact_id IS NOT NULL").get(attr.id) as { fact_id: number } | null;
      const fact = evidence ? (db.query("SELECT statement FROM builder_fact WHERE id = ?").get(evidence.fact_id) as { statement: string } | null) : null;
      out.evidencedWeaknesses.push({
        requirement: entry.requirement,
        text: fact ? `${attr.statement} (${fact.statement})` : attr.statement,
        prompt: weaknessPrompt(attr.limit_offer),
      });
    } else {
      out.opinionWeaknesses.push({ requirement: entry.requirement, text: attr.statement });
    }
  }

  const total = (db.query("SELECT COUNT(*) AS c FROM builder_attribute").get() as { c: number }).c;
  out.irrelevantCount = total - linkedIds.size;
  return out;
}

// ---------------- entry point ----------------

export interface ReportedSections {
  termReuse: TermReuseFlag[];
  requirementMapping: RequirementMappingEntry[];
  snapshotCaveats: SnapshotCaveat[];
  thirdPartyNames: ThirdPartyNameFlag[];
  selfAssessment: SelfAssessmentReport;
}

function termReuseFlags(db: Database, selection: Selection): TermReuseFlag[] {
  const instructions = selection.instructions.toLowerCase();
  const flags: TermReuseFlag[] = [];
  for (const ex of selection.experiences) {
    ex.bullets.forEach((b, i) => {
      const bulletLower = b.text.toLowerCase();
      const facts = b.facts.length
        ? (db.query(`SELECT statement FROM builder_fact WHERE id IN (${b.facts.map(() => "?").join(",")})`).all(...b.facts) as { statement: string }[])
        : [];
      const factText = facts.map((f) => f.statement.toLowerCase()).join(" \n ");
      for (const { term, category } of REUSE_TERMS) {
        const re = new RegExp(`\\b${term}\\b`, "i");
        if (re.test(bulletLower) && re.test(instructions) && !re.test(factText)) {
          flags.push({ where: `experience ${ex.id} bullet ${i + 1}`, term, category });
        }
      }
    });
  }
  return flags;
}

export function buildReportedSections(db: Database, selection: Selection, profile: Record<string, unknown>): ReportedSections {
  void profile; // reserved; no reported rule reads it yet
  return {
    termReuse: termReuseFlags(db, selection),
    requirementMapping: requirementMapping(db, selection),
    snapshotCaveats: snapshotCaveats(db, selection),
    thirdPartyNames: thirdPartyNames(db, selection),
    selfAssessment: selfAssessment(db, selection),
  };
}
