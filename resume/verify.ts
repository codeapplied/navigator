// Report-only check of a finished Document against the confirmed Facts,
// learnings and Self-assessment it cites (spec decisions 16, 17). It never
// blocks: it lists what to look at, and the agent fixes the Document or
// accepts the finding. The rules are /yaarjoy-navi-write's Honesty rules
// (.claude/skills/yaarjoy-navi-write/SKILL.md). Reads builder_* views only. Given a
// Resume's PDF, it also measures the page (layout.ts).
//
// Run: bun resume/verify.ts <content.json> [document.pdf]
//   content.json is the <name>.json compile() / compileLetter() writes beside
//   the PDF, or a DocumentContent saved as JSON.
import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { readPdf, type Claim, type ProfileCite, type ResumeContent } from "./build";
import { APPLICANT_FIELDS, isSent, type DocumentContent } from "./document";
import { verifyLayout } from "./layout";
import { verifyParse } from "./parse-check";
import { claimLimitRegex, dbPath } from "../scripts/portfolio/write";
import { openDb } from "../scripts/data-dir";
import { lineKey, workingHash, type LineEvidence } from "../scripts/portfolio/line-evidence";

export type Check =
  | "uncited"
  | "line-not-drilled"
  | "line-not-recomputed"
  | "unconfirmed-fact"
  | "unmatched-number"
  | "missing-hedge"
  | "missing-recalled"
  | "recalled-word"
  | "bullet-lines"
  | "unrecorded-conversion"
  | "claim-limit-pattern"
  | "claim-limit-prose"
  | "link-not-linkable"
  | "skill-not-linked"
  | "skill-not-backed"
  | "skill-whole-person"
  | "page-count"
  | "ownership-verb"
  | "solo-wording"
  | "learning-not-confirmed"
  | "viewpoint-not-confirmed"
  | "goal-not-confirmed"
  | "attribute-not-confirmed"
  | "self-assessment-in-sent"
  | "applicant-field-unknown"
  | "layout-edge"
  | "layout-gap"
  | "repeated-verb"
  | "profile-not-confirmed"
  | "profile-wording"
  | "profile-out-of-place"
  | "summary-lines";

export interface Finding {
  check: Check;
  where: string; // one claim's where; a claim-limit-prose finding joins every claim it covers with "; "
  message: string;
}

export interface CitedClaim extends Claim {
  where: string; // e.g. "experience: Elocity Technologies, bullet 2"
  link?: string;
  titleLine?: boolean; // a platform profile's Title field: the one place the freelance title may read "GTM Engineer"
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

// Words that tell the reader a number comes from memory. "Estimated", put
// before the number, was the Resume's form until #1043; a Resume now carries none
// of these words (Quality bar H6), so RECALLED_WORD finds them there.
const RECALLED_WORD = /\bestimated\b|\brecalled\b|\bfrom memory\b/i;
const RECALLED_SAID = /\brecalled\b|\bfrom memory\b|\bestimated?\b/i;

const HEDGE_BEFORE: Record<string, RegExp> = {
  approx: /(?:\babout|\broughly|\baround|\bnearly|\bapproximately|\bapprox\.?|\bestimated|~)\s*[₹$]?\s*$/i,
  at_least: /(?:\bat least|\bmore than|\bover)\s*[₹$]?\s*$/i,
  at_most: /(?:\bup to|\bat most|\bunder|\bless than)\s*[₹$]?\s*$/i,
};
const HEDGE_NEEDED: Record<string, string> = {
  approx: "about / roughly / around / nearly / estimated / ~ before it",
  at_least: '"+" after it or "at least" before it',
  at_most: '"up to" or "at most" before it',
};

function hedged(text: string, n: TextNumber, precision: string): boolean {
  if (!(precision in HEDGE_BEFORE)) return true; // exact
  // The far end of a range ("roughly 1-2 weeks") takes the hedge before its near end.
  const range = text.slice(0, n.index).match(/\d[\d,.]*\s*[-–]\s*$/);
  const start = range ? n.index - range[0].length : n.index;
  const before = text.slice(Math.max(0, start - 20), start);
  if (precision === "at_least" && text.slice(n.end).startsWith("+")) return true;
  return HEDGE_BEFORE[precision].test(before);
}

// A percentage its Facts support as a Derived figure: the floor of one of
// their numbers over another, never rounded up.
function derivedShare(text: string, n: TextNumber, values: number[]): boolean {
  if (!text.slice(n.end).startsWith("%")) return false;
  return values.some((a) => values.some((b) => b > 0 && a < b && Math.floor((a / b) * 100) === n.value));
}

// Verbs that claim sole credit (the ownership ceiling, spec decision 16):
// never on a claim citing a Fact the job seeker shared or only contributed to.
// "led to" is a cause ("which led to 3 demo sessions"), not leading anyone.
const SOLE_CREDIT = /\b(led(?! to\b)|owned|independently|single-handedly|drove|spearheaded|closed|quoted|negotiated)\b/i;
const SHARED_OWNERSHIP = new Set(["collaborated", "contributed"]);

// Words saying the work was done alone. The job seeker never wants that
// stated, whatever the Fact's ownership (wording.md, "Solo work").
const SOLO = /\b(solo|alone|single-?handedly|sole|independently|by (?:my|him|her|them)sel(?:f|ves)|on (?:my|his|her|their) own)\b/i;

type FactNumber = { fact_id: number; value: number | null; precision: string; basis: string | null; unit: string | null; fx_low: number | null; fx_high: number | null; fx_source: string | null };

// A $ figure is a converted rupee amount (#1012, D2): a Fact number in INR holds
// that year's lowest and highest INR per USD with a source, and the printed
// figure sits at or below the lowest result, rounded down by under 10%, hedged
// as an approximation.
function convertedMoney(text: string, n: TextNumber, numbers: FactNumber[]): string | null {
  const rates = numbers.filter((x) => x.unit === "INR" && x.value != null && x.fx_low && x.fx_high && x.fx_source);
  if (!rates.length) return `"${n.raw}" is a converted figure, but no Fact number in INR records that year's lowest and highest USD/INR rate and its source`;
  const ok = rates.some((x) => {
    const lowest = x.value! / x.fx_high!;
    return n.value <= lowest && n.value >= lowest * 0.9;
  });
  if (!ok) return `"${n.raw}" is not the lowest converted result rounded down (under 10%) from ${rates.map((x) => `${x.value} INR at ${x.fx_low}-${x.fx_high}`).join(" or ")}`;
  if (!hedged(text, n, "approx")) return `"${n.raw}" is a conversion: needs ${HEDGE_NEEDED.approx}`;
  return null;
}

// A Resume line may rest on Line evidence instead of a Fact (#812, #815): the
// record for its exact wording, drilled and held for that wording, and its
// number recomputed blind to match. Read from the builder views, every record
// (schema.ts says why).
const LINE_COLUMNS = `id, wording, experience_id AS experienceId, source, method, result, precision, my_part AS myPart, ownership,
  before_n AS beforeN, after_n AS afterN, made_on AS madeOn, confirmed_at AS confirmedAt`;
function lineRecords(db: Database): Map<string, LineEvidence> {
  if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'view' AND name = 'builder_line_evidence'").get()) return new Map();
  return new Map((db.query(`SELECT ${LINE_COLUMNS} FROM builder_line_evidence ORDER BY id`).all() as LineEvidence[]).map((r) => [lineKey(r.wording), r]));
}

function lineFindings(db: Database, c: CitedClaim, r: LineEvidence, add: (check: Check, message: string) => void): void {
  const drills = db.query("SELECT wording, decision FROM builder_line_drill WHERE line_evidence_id = ? ORDER BY id DESC").all(r.id) as { wording: string; decision: string | null }[];
  const drill = drills.find((d) => lineKey(d.wording) === lineKey(r.wording));
  // A number needs no drill, its blind recompute checks it (#1035 D6); a line
  // with no number does, and a drill once started binds until it is held.
  if (drill?.decision !== "hold" && (r.result == null || drill)) add("line-not-drilled", `"${c.text}" rests on Line evidence ${r.id}, which has no held drill for this wording (docs/agents/line-drill.md)`);
  if (r.result != null) {
    const re = db.query("SELECT matches FROM builder_line_recompute WHERE line_evidence_id = ? AND working_sha = ? ORDER BY id DESC LIMIT 1").get(r.id, workingHash(r)) as { matches: number } | null;
    if (re?.matches !== 1) add("line-not-recomputed", `Line evidence ${r.id}'s result has ${re ? "a recompute that differs" : "no blind recompute of its current working"}: no number may print`);
  }
  const verb = c.text.match(SOLE_CREDIT);
  if (verb && r.ownership !== "solo") add("ownership-verb", `"${verb[0]}" claims sole credit, but Line evidence ${r.id} is ${r.ownership}: pick a lower verb`);
  const solo = c.text.match(SOLO);
  if (solo) add("solo-wording", `"${solo[0]}" says the work was done alone: state what was done, not that it was done alone`);
  const values = [...numbersIn(r.result ?? "").map((n) => n.value), ...[r.beforeN, r.afterN].filter((v): v is number => v != null)];
  for (const n of numbersIn(c.text)) {
    if (!values.some((v) => same(v, n.value))) add("unmatched-number", `"${n.raw}" matches no number in Line evidence ${r.id}'s result or case counts`);
    else if (r.precision === "estimated" && !hedged(c.text, n, "approx")) add("missing-hedge", `"${n.raw}" is estimated in Line evidence ${r.id}: needs ${HEDGE_NEEDED.approx}`);
  }
}

// A figure a Line evidence row already backs (#1073, D2): a row on one of the
// claim's Experiences whose result or case counts hold that figure. Matched by
// the figure's value, as lineFindings matches a line's own numbers.
function lineBacked(db: Database, on: boolean | undefined, facts: number[], value: number): boolean {
  if (!on) return false;
  const ph = facts.map(() => "?").join(",");
  const exps = new Set((db.query(`SELECT experience_id AS e FROM builder_fact_experience WHERE fact_id IN (${ph})`).all(...facts) as { e: number }[]).map((x) => x.e));
  for (const r of lineRecords(db).values()) {
    if (!exps.has(r.experienceId)) continue;
    const values = [...numbersIn(r.result ?? "").map((n) => n.value), ...[r.beforeN, r.afterN].filter((v): v is number => v != null)];
    if (values.some((v) => same(v, value))) return true;
  }
  return false;
}

// opts.lineEvidence: a Resume, whose lines may rest on Line evidence; every other kind cites Facts.
export function verifyClaims(db: Database, claims: CitedClaim[], opts: { claimLimits?: boolean; lineEvidence?: boolean } = {}): Finding[] {
  const findings: Finding[] = [];
  const lines = opts.lineEvidence ? lineRecords(db) : new Map<string, LineEvidence>();
  const lineOf = new Map<CitedClaim, LineEvidence>();
  for (const c of claims) {
    const add = (check: Check, message: string) => findings.push({ check, where: c.where, message });
    if (!c.facts.length) {
      const r = lines.get(lineKey(c.text));
      if (r) {
        lineOf.set(c, r);
        lineFindings(db, c, r, add);
      } else add("uncited", `"${c.text}" cites no Fact${opts.lineEvidence ? " and has no Line evidence" : ""}`);
      continue;
    }
    const ph = c.facts.map(() => "?").join(",");
    const facts = db.query(`SELECT id, statement, ownership FROM builder_fact WHERE id IN (${ph})`).all(...c.facts) as { id: number; statement: string; ownership: string }[];
    for (const id of c.facts) if (!facts.some((f) => f.id === id)) add("unconfirmed-fact", `Fact ${id} is not a confirmed Fact`);
    const verb = c.text.match(SOLE_CREDIT);
    const shared = facts.filter((f) => SHARED_OWNERSHIP.has(f.ownership));
    if (verb && shared.length) {
      add("ownership-verb", `"${verb[0]}" claims sole credit, but Fact ${shared.map((f) => f.id).join(", ")} is ${shared[0].ownership}: pick a lower verb`);
    }
    const solo = c.text.match(SOLO);
    if (solo) add("solo-wording", `"${solo[0]}" says the work was done alone: state what was done, not that it was done alone`);

    if (opts.lineEvidence && RECALLED_WORD.test(c.text)) add("recalled-word", `"${c.text.match(RECALLED_WORD)![0]}" tells the reader a figure is recalled: print the figure with its precision hedge only (Quality bar H6)`);
    const numbers = db.query(`SELECT fact_id, value, precision, basis, unit, fx_low, fx_high, fx_source FROM builder_fact_number WHERE fact_id IN (${ph})`).all(...c.facts) as FactNumber[];
    const values = numbers.flatMap((x) => (x.value == null ? [] : [x.value]));
    const stated = facts.flatMap((f) => numbersIn(f.statement).map((n) => n.value));
    for (const n of numbersIn(c.text)) {
      if (c.text[n.index - 1] === "$") {
        const problem = convertedMoney(c.text, n, numbers);
        if (problem) add("unrecorded-conversion", problem);
        continue;
      }
      const matches = numbers.filter((x) => x.value != null && same(x.value, n.value));
      if (!matches.length) {
        if (!stated.some((v) => same(v, n.value)) && !derivedShare(c.text, n, values) && !lineBacked(db, opts.lineEvidence, c.facts, n.value)) {
          add("unmatched-number", `"${n.raw}" matches no number in Facts ${c.facts.join(", ")}; if it is a Derived figure, check its inputs support it`);
        }
        continue;
      }
      if (!matches.some((x) => hedged(c.text, n, x.precision))) {
        add("missing-hedge", `"${n.raw}" is ${matches[0].precision} in Fact ${matches[0].fact_id}: needs ${HEDGE_NEEDED[matches[0].precision]}`);
      }
      if (!opts.lineEvidence && matches.every((x) => x.basis === "recalled") && !RECALLED_SAID.test(c.text)) {
        add("missing-recalled", `"${n.raw}" is recalled in Fact ${matches[0].fact_id}: say so ("estimated" before it, or recalled / from memory)`);
      }
    }
  }
  return opts.claimLimits === false ? findings : [...findings, ...claimLimitFindings(db, claims, lineOf)];
}

// Claim limits 39 and 40 forbid "GTM Engineer" as an employer's title. On a
// platform profile's own Title line it is the job seeker's freelance title
// (limits 45 and 46), so these limits skip that line and hold everywhere else.
const TITLE_LINE_EXEMPT_SUBJECT = "GTM engineer title";

type Limit = { id: number; subject: string; must_not_say: string; pattern: string | null };

// The Claim limits binding a claim: those on an Experience one of its Facts
// belongs to (or its Line evidence's Experience, #815), and those guarding one
// of its Facts directly. A pattern limit
// is tested against the claim; a prose one can only be read, so it is listed
// once per document, after the pattern findings, naming every claim it covers,
// for the agent to check by hand.
function claimLimitFindings(db: Database, claims: CitedClaim[], lineOf = new Map<CitedClaim, LineEvidence>()): Finding[] {
  const findings: Finding[] = [];
  const prose = new Map<number, { limit: Limit; wheres: string[] }>();
  for (const c of claims) {
    const line = lineOf.get(c);
    if (!c.facts.length && !line) continue;
    const ph = c.facts.map(() => "?").join(",");
    const limits = (line
      ? db.query("SELECT DISTINCT id, subject, must_not_say, pattern FROM builder_claim_limit WHERE experience_id = ? ORDER BY id").all(line.experienceId)
      : db.query(
          `SELECT DISTINCT cl.id, cl.subject, cl.must_not_say, cl.pattern FROM builder_claim_limit cl
           WHERE cl.experience_id IN (SELECT experience_id FROM builder_fact_experience WHERE fact_id IN (${ph}))
              OR cl.id IN (SELECT claim_limit_id FROM builder_claim_limit_fact WHERE fact_id IN (${ph}))
           ORDER BY cl.id`,
        ).all(...c.facts, ...c.facts)) as Limit[];
    for (const l of limits) {
      if (l.pattern) {
        if (c.titleLine && l.subject === TITLE_LINE_EXEMPT_SUBJECT) continue;
        let re: RegExp;
        try {
          re = claimLimitRegex(l.pattern);
        } catch {
          findings.push({ check: "claim-limit-pattern", where: c.where, message: `Claim limit ${l.id}'s pattern is not a valid regex: ${l.pattern}` });
          continue;
        }
        if (re.test(c.text)) findings.push({ check: "claim-limit-pattern", where: c.where, message: `matches Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
      } else {
        let entry = prose.get(l.id);
        if (!entry) {
          entry = { limit: l, wheres: [] };
          prose.set(l.id, entry);
        }
        entry.wheres.push(c.where);
      }
    }
  }
  for (const { limit: l, wheres } of prose.values()) {
    findings.push({ check: "claim-limit-prose", where: wheres.join("; "), message: `check by hand, Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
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

// Quality bar H7 (#1056, was K1, #756): one rule for Skills and Tools. An item
// prints when a confirmed Fact is linked to it (builder_skill, the skill_fact
// link). A Tool the job seeker says they can use today (skill.proficiency 'can
// use today', #1010 D23) prints on that word, itself held as a confirmed Fact.
// No Bullet on the page needs to show it and no outcome reading needs to back
// a Skill (#1056 D2, reversing part of #756, #773, #1010 D23): the Fact is what
// an interviewer's probe lands on (#1056 D5). A Skill still needs its profile
// skill, so a whole-person ability (under ESCO's thinking, social interaction,
// or attitudes and values) is caught: it shows through Bullets, never as a word.
// A Skill with no linked Fact may print on a kept Profile statement instead
// (tier a′, #1035 D1); a Tool never takes one.
export function verifySkills(db: Database, content: ResumeContent): Finding[] {
  const findings: Finding[] = [];
  const linked = (item: string, kind: string) => !!db.query("SELECT 1 FROM builder_skill WHERE name = ? AND kind = ?").get(item, kind);
  for (const s of content.sections) {
    if (s.type !== "skills") continue;
    for (const g of s.groups) {
      const where = `skills: ${g.label}`;
      const add = (check: Check, message: string) => findings.push({ check, where, message });
      for (const item of g.items) {
        const p = db.query("SELECT kind, profile_name, whole_person FROM builder_skill_profile WHERE name = ?1 AND (?2 IS NULL OR kind = ?2)").get(item, g.kind ?? null) as
          { kind: "skill" | "tool"; profile_name: string | null; whole_person: string | null } | null;
        if (!p) add("skill-not-linked", `"${item}" is not a ${g.kind ?? "skill or tool"} in the Portfolio`);
        else if (p.kind === "skill") {
          if (p.whole_person) add("skill-whole-person", `"${item}" is a whole-person ability (${p.profile_name}, ESCO ${p.whole_person}): show it in a Bullet or the Summary, not the Skills line`);
          else if (profileCited(g.profileCites?.[item])) continue; // backed by a Profile statement (#1035 D1); verifyProfile checks the cite
          else if (!p.profile_name) add("skill-not-backed", `"${item}" is linked to no profile skill`);
          else if (!linked(item, "skill")) add("skill-not-backed", `"${item}" is linked to no confirmed Fact`);
        } else if (!linked(item, "tool")) add("skill-not-linked", `"${item}" is not a tool linked to a confirmed Fact`);
      }
    }
  }
  return findings;
}

// Quality bar H8 (was V1, #1010 D21): within one Entry, no two Bullets open with the
// same verb, so the lines stay distinct on a skim. Checked on every build.
export function verifyVerbs(content: ResumeContent): Finding[] {
  const findings: Finding[] = [];
  for (const sec of content.sections as any[]) for (const e of sec.entries ?? []) {
    const seen = new Map<string, number>();
    (e.bullets ?? []).forEach((b: { text: string }, i: number) => {
      const verb = b.text.trim().split(/[\s:;,]+/)[0].toLowerCase();
      if (seen.has(verb)) findings.push({ check: "repeated-verb", where: `${sec.type}: ${e.org ?? e.school}, bullet ${i + 1}`, message: `opens with "${verb}", like bullet ${seen.get(verb)! + 1} of the same entry: give it its own verb (Quality bar H8)` });
      else seen.set(verb, i);
    });
  }
  return findings;
}

const BULLET_WHERE = /^(experience|projects|leadership): .+, bullet \d+$/;
const profileCited = (c?: ProfileCite) => !!c && [c.viewpoints, c.goals, c.attributes].some((ids) => ids?.length);

// Wording a Profile statement may not carry (#1035 D1): it says what the job
// seeker can do or is focused on, never what happened. Past-tense events,
// "have built" forms, ownership and solo verbs, and experience claims belong
// to Bullets, which cite Facts or Line evidence. Adjectives that end in -ed
// ("focused", "detail-oriented") are allowed.
const PROFILE_ADJECTIVES = /^(experienced|focused|aligned|interested|skilled|structured|unified|automated|motivated|self-motivated|disciplined|self-disciplined|detailed|oriented|detail-oriented|data-driven|signal-driven|driven|based|related|advanced|connected|dedicated|organised|organized|need|seed|speed|feed)$/i;
const PAST_IRREGULAR = /\b(built|led|ran|sold|grew|won|made|cut|drove|wrote|took|brought|began|did|went|set up|shipped|hired|kept)\b/i;
const PERFECT = /\b(have|has|had)\s+(been\s+)?\w+(ed|en|t)\b/i;
const PROFILE_OWNERSHIP = /\b((?<!\b(?:my|his|her|their|our|its|your) )own|owns|owned|owning|ownership of|accountable for|responsible for|in charge of|headed|heads|spearhead\w*|leading|leads? (?:a|an|the|teams?)|drives?|drove)\b/i;
const EXPERIENCE_CLAIM = /\b(experienced?|years?|track record|proven|expert|veteran|seasoned)\b/i;

function profileWording(text: string): string[] {
  const out: string[] = [];
  const past = text.match(PAST_IRREGULAR) ?? [...text.matchAll(/\b[\w-]+ed\b/gi)].find((m) => !PROFILE_ADJECTIVES.test(m[0]));
  if (past) out.push(`"${past[0]}" tells a past event: a Profile line says what you can do or focus on; what happened goes in a Bullet`);
  const perfect = text.match(PERFECT);
  if (perfect && !past) out.push(`"${perfect[0]}" tells a past event: a Profile line says what you can do or focus on; what happened goes in a Bullet`);
  for (const n of numbersIn(text)) out.push(`"${n.raw}" is a number: a Profile line cites no Fact, so it carries none`);
  const own = text.match(PROFILE_OWNERSHIP) ?? text.match(SOLE_CREDIT);
  if (own) out.push(`"${own[0]}" is an ownership verb: a Profile line can't claim ownership; a Bullet with its Fact can`);
  const solo = text.match(SOLO);
  if (solo) out.push(`"${solo[0]}" says the work was done alone: never stated (wording.md, "Solo work")`);
  const exp = text.match(EXPERIENCE_CLAIM);
  if (exp) out.push(`"${exp[0]}" claims experience: the Bullets show experience; a Profile line says what you can do`);
  return out;
}

// The rows a Profile cite names must be confirmed, and no weakness prints.
function profileCiteFindings(db: Database, c: ProfileCite, where: string): { findings: Finding[]; experiences: number[] } {
  const findings: Finding[] = [];
  const experiences: number[] = [];
  const add = (message: string) => findings.push({ check: "profile-not-confirmed", where, message });
  for (const id of c.viewpoints ?? []) {
    const r = db.query("SELECT experience_id FROM builder_viewpoint WHERE id = ?").get(id) as { experience_id: number | null } | null;
    if (!r) add(`viewpoint ${id} is not confirmed`);
    else if (r.experience_id != null) experiences.push(r.experience_id);
  }
  for (const id of c.goals ?? []) {
    const r = db.query("SELECT experience_id FROM builder_goal WHERE id = ?").get(id) as { experience_id: number | null } | null;
    if (!r) add(`goal ${id} is not confirmed`);
    else if (r.experience_id != null) experiences.push(r.experience_id);
  }
  for (const id of c.attributes ?? []) {
    const r = db.query("SELECT experience_id, kind FROM builder_attribute WHERE id = ?").get(id) as { experience_id: number; kind: string } | null;
    if (!r) add(`attribute ${id} is not a confirmed Profile statement`);
    else if (r.kind === "weakness") add(`attribute ${id} is a weakness: a Sent Document never shows one`);
    else experiences.push(r.experience_id);
  }
  return { findings, experiences };
}

// Profile statements on a Resume (#1035 D1, reversing ADR 0004's "keep
// Self-assessment out" for this wording only). The Summary's Profile line and
// a Skills item may cite one; nothing else may. Its text is checked for
// wording it may not carry, and against every pattern Claim limit (a Profile
// statement speaks for the whole person, so no Experience scopes it), with the
// prose limits of the cited rows' Experiences listed for a hand check.
export function verifyProfile(db: Database, content: ResumeContent): Finding[] {
  const findings: Finding[] = [];
  const texts: { where: string; text: string; experiences: number[] }[] = [];
  for (const c of claimsOf(content)) {
    const cite = c as ProfileCite;
    if (!profileCited(cite)) continue;
    const out = (message: string) => findings.push({ check: "profile-out-of-place", where: c.where, message });
    if (!BULLET_WHERE.test(c.where)) { out("cites a Profile statement: only the Summary's profile line and a Skills item may"); continue; }
    // A Bullet may carry one belief clause, with the Fact that shows it (#1103,
    // reversing #1075 D2 and #1076 D2); a goal or an attribute never rides on one.
    if (cite.goals?.length || cite.attributes?.length) out("cites a goal or an attribute: only a saw or believe viewpoint may ride on a Bullet, with its Fact");
    const ids = cite.viewpoints ?? [];
    if (ids.length > 1) out(`cites ${ids.length} viewpoints: a Bullet carries one belief clause`);
    for (const id of ids) {
      const v = db.query("SELECT stance FROM builder_viewpoint WHERE id = ?").get(id) as { stance: string | null } | null;
      if (!v) out(`viewpoint ${id} is not confirmed`);
      else if (v.stance !== "saw" && v.stance !== "believe") out(`viewpoint ${id} is ${v.stance ?? "not read back with a stance"}: only a saw or believe viewpoint may ride on a Bullet`);
      else if (!c.facts.some((f) => db.query("SELECT 1 FROM builder_viewpoint_fact WHERE viewpoint_id = ? AND fact_id = ?").get(id, f))) out(`viewpoint ${id} has no viewpoint_fact link to a Fact this Bullet cites`);
    }
  }
  for (const s of content.sections) {
    if (s.type === "summary" && s.profileLine) {
      const where = "summary: profile line";
      if (!profileCited(s.profileLine)) findings.push({ check: "uncited", where, message: `"${s.profileLine.text}" cites no Profile statement` });
      const { findings: f, experiences } = profileCiteFindings(db, s.profileLine, where);
      findings.push(...f);
      for (const m of profileWording(s.profileLine.text)) findings.push({ check: "profile-wording", where, message: m });
      texts.push({ where, text: s.profileLine.text, experiences });
    }
    if (s.type === "skills") for (const g of s.groups) for (const [item, cite] of Object.entries(g.profileCites ?? {})) {
      const where = `skills: ${g.label}, ${item}`;
      if (!g.items.includes(item)) { findings.push({ check: "profile-out-of-place", where, message: `"${item}" is cited but not printed in this Skills line` }); continue; }
      const kind = (db.query("SELECT kind FROM builder_skill_profile WHERE name = ?").get(item) as { kind: string } | null)?.kind;
      if (kind === "tool") { findings.push({ check: "profile-out-of-place", where, message: `"${item}" is a Tool: a Profile statement never backs one (Quality bar H7)` }); continue; }
      const { findings: f, experiences } = profileCiteFindings(db, cite, where);
      findings.push(...f);
      texts.push({ where, text: item, experiences });
    }
  }
  const patterns = db.query("SELECT id, subject, must_not_say, pattern FROM builder_claim_limit WHERE pattern IS NOT NULL ORDER BY id").all() as Limit[];
  const prose = new Map<number, { limit: Limit; wheres: string[] }>();
  for (const t of texts) {
    for (const l of patterns) {
      let re: RegExp;
      try { re = claimLimitRegex(l.pattern!); } catch { continue; } // claimLimitFindings reports a bad pattern
      if (re.test(t.text)) findings.push({ check: "claim-limit-pattern", where: t.where, message: `matches Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
    }
    const ids = [...new Set(t.experiences)];
    if (!ids.length) continue;
    const limits = db.query(`SELECT id, subject, must_not_say, pattern FROM builder_claim_limit WHERE pattern IS NULL AND experience_id IN (${ids.map(() => "?").join(",")}) ORDER BY id`).all(...ids) as Limit[];
    for (const l of limits) {
      const e = prose.get(l.id) ?? { limit: l, wheres: [] };
      e.wheres.push(t.where);
      prose.set(l.id, e);
    }
  }
  for (const { limit: l, wheres } of prose.values()) findings.push({ check: "claim-limit-prose", where: wheres.join("; "), message: `check by hand, Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
  return findings;
}

// Quality bar H4 (was U1): the Summary's line budget is set before it is written, two
// printed lines, the Profile line included (the job seeker, 2026-11-29, #1035).
// Counted from the PDF's text: the lines between the SUMMARY heading and the next
// Section heading, the template's own titles (template.tex), so a wrapped line
// that is only an acronym ("CRM") is still counted.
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

// Quality bar H4 (was D5): a Bullet runs on at most BULLET_MAX_LINES printed lines (#1071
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
  const findings = [...verifyClaims(db, claimsOf(content), { lineEvidence: true }), ...verifyLinks(db, links), ...verifySkills(db, content), ...verifyVerbs(content), ...verifyProfile(db, content)];
  if (pdf && pdf.pages !== 1) findings.push({ check: "page-count", where: "PDF", message: `${pdf.pages} pages; every Resume is one page` });
  const n = pdf?.text ? summaryLines(pdf.text) : null;
  if (n != null && n > SUMMARY_MAX_LINES) findings.push({ check: "summary-lines", where: "summary", message: `prints ${n} lines; the Summary, Profile line included, fits in ${SUMMARY_MAX_LINES} (Quality bar H4)` });
  if (pdf?.text) {
    for (const b of bulletLines(pdf.text)) if (b.lines > BULLET_MAX_LINES) findings.push({ check: "bullet-lines", where: `bullet "${b.start}"`, message: `prints ${b.lines} lines; a Bullet runs on at most ${BULLET_MAX_LINES} printed lines (Quality bar H4)` });
  }
  return findings;
}

// A non-Resume Document (spec decision 2, ADR 0004). Every Document: each
// part cites something, its Facts are confirmed, its numbers resolve and are
// hedged, its verbs respect ownership, its learnings and Self-assessment are
// confirmed. A Sent Document also: Claim limits, links only to a linkable
// Artifact, and no Self-assessment at all.
export function verifyDocument(db: Database, doc: DocumentContent, pdf?: { links: string[] }): Finding[] {
  const sent = isSent(doc.kind);
  const findings: Finding[] = [];
  const claims: CitedClaim[] = [];
  doc.parts.forEach((p, i) => {
    const where = `${doc.kind}: part ${i + 1}`;
    const add = (check: Check, message: string) => findings.push({ check, where, message });
    const learned = p.learned ?? [];
    const attributes = p.attributes ?? [];
    const viewpoints = p.viewpoints ?? [];
    const goals = p.goals ?? [];
    const applicant = p.applicant ?? [];
    if (!p.facts.length && !learned.length && !viewpoints.length && !goals.length && !attributes.length && !p.words?.trim() && !applicant.length) {
      add("uncited", `"${p.text}" cites no Fact, learning, viewpoint, goal, Self-assessment item, applicant detail or words of the job seeker`);
      return;
    }
    for (const field of applicant.filter((a) => !APPLICANT_FIELDS.includes(a))) {
      add("applicant-field-unknown", `"${field}" isn't an applicant detail; those are: ${APPLICANT_FIELDS.join(", ")}`);
    }
    if (p.facts.length) claims.push({ text: p.text, facts: p.facts, link: p.link, where, titleLine: doc.kind === "platform_profile" && /^title$/i.test(p.field?.trim() ?? "") });
    for (const id of learned) {
      if (!db.query("SELECT 1 FROM builder_context WHERE id = ? AND section = 'learned'").get(id)) add("learning-not-confirmed", `context ${id} is not a confirmed learning`);
    }
    for (const id of viewpoints) {
      if (!db.query("SELECT 1 FROM builder_viewpoint WHERE id = ?").get(id)) add("viewpoint-not-confirmed", `viewpoint ${id} is not confirmed`);
    }
    for (const id of goals) {
      if (!db.query("SELECT 1 FROM builder_goal WHERE id = ?").get(id)) add("goal-not-confirmed", `goal ${id} is not confirmed`);
    }
    for (const id of attributes) {
      if (!db.query("SELECT 1 FROM builder_attribute WHERE id = ?").get(id)) add("attribute-not-confirmed", `attribute ${id} is not a confirmed Self-assessment item`);
      else if (sent) add("self-assessment-in-sent", `attribute ${id} is Self-assessment; a Sent Document never shows it`);
    }
  });
  findings.push(...verifyClaims(db, claims, { claimLimits: sent }));
  if (sent) {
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

// The CLI shows the prose Claim limits as one line (#1073, D1): the count and
// where the list is. The library still returns one finding per limit, and
// `--limits` prints them. Every other finding passes through unchanged (D3).
export function summarizeProse(findings: Finding[]): Finding[] {
  const prose = findings.filter((f) => f.check === "claim-limit-prose");
  if (!prose.length) return findings;
  const rest = findings.filter((f) => f.check !== "claim-limit-prose");
  return [...rest, { check: "claim-limit-prose", where: "document", message: `${prose.length} prose Claim limits apply, read by hand before a Draft is shown: bun resume/verify.ts --limits <content.json>` }];
}

if (import.meta.main) {
  const limitsFlag = process.argv.includes("--limits");
  const [jsonPath, pdfPath] = process.argv.slice(2).filter((a) => a !== "--limits");
  if (!jsonPath) {
    console.error("usage: bun resume/verify.ts [--limits] <content.json> [document.pdf]");
    process.exit(1);
  }
  const content = JSON.parse(readFileSync(jsonPath, "utf8")) as ResumeContent | DocumentContent;
  const db = openDb(dbPath(), { readonly: true });
  const pdf = pdfPath ? readPdf(pdfPath) : undefined;
  const findings = "sections" in content
    ? [...verifyResume(db, content, pdf), ...(pdfPath ? [...verifyLayout(pdfPath), ...verifyParse(content, pdfPath, { docling: true })] : [])]
    : verifyDocument(db, content, pdf);
  db.close();
  if (limitsFlag) {
    for (const f of findings.filter((x) => x.check === "claim-limit-prose")) console.log(`${f.message}\n    covers: ${f.where}`);
    process.exit(0);
  }
  const shown = summarizeProse(findings);
  if (!shown.length) console.log("no findings");
  for (const f of shown) console.log(`${f.check.padEnd(24)}${f.where}\n${" ".repeat(24)}${f.message}`);
}
