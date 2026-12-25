// The Sent-Document log (spec decision 3): one sent_document row per Sent
// Document the job seeker approved, tied to its Application, recording what
// it claimed and what backed it. A Private Document is never logged. Rows are
// append-only (schema.ts's triggers): a later version is a new row that
// supersedes the earlier one, and sent_at is stamped once, on sending.
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename, isAbsolute, join } from "node:path";
import { baseResumePath } from "../../resume/base-resume";
import { isSent } from "../../resume/document";
import { SECTION_ORDER, citationChecklist, groupBySection } from "../../resume/citation-checklist";
import { openFreelance } from "../freelance/freelance";

import { NAVIGATOR_DB, draftTarget, openDb, removeSentDraft } from "../data-dir";

const ROOT = join(import.meta.dir, "..", "..");
export { NAVIGATOR_DB };
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export function openNavigator(path = NAVIGATOR_DB): Database {
  const db = openDb(path);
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
// One Requirement a Resume was mapped against (/yaarjoy-navi-write step 5),
// with its verdict and the Facts behind it. The whole list is the build's
// matrix: several Facts can back one Requirement, and one Fact can back
// several. A Base Resume's list is reused by its next rebuild.
export const VERDICTS = ["direct", "adjacent", "translated", "gap"] as const;
export interface RequirementMapping {
  requirement: string;
  verdict: (typeof VERDICTS)[number];
  facts: number[]; // empty only for a gap
}

function checkRequirementMap(map: RequirementMapping[], translations: Translation[]): void {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const r of map) {
    const text = r.requirement?.trim() ?? "";
    if (!text) {
      problems.push("a Requirement needs its text");
      continue;
    }
    const key = text.toLowerCase();
    if (seen.has(key)) problems.push(`${text} appears twice`);
    seen.add(key);
    if (!(VERDICTS as readonly string[]).includes(r.verdict)) problems.push(`${text}: verdict must be direct, adjacent, translated or gap`);
    else if (r.verdict === "gap" && r.facts.length) problems.push(`${text}: a Gap cites no Fact`);
    else if (r.verdict !== "gap" && !r.facts.length) problems.push(`${text}: a ${r.verdict} verdict cites its Facts`);
  }
  const translated = new Set(map.filter((r) => r.verdict === "translated").map((r) => r.requirement.trim().toLowerCase()));
  for (const t of translations) {
    if (!translated.has(t.requirement.trim().toLowerCase())) problems.push(`${t.requirement} is a translation but isn't mapped as translated`);
  }
  refuse(problems);
}

export interface FramingUsed {
  framingId: number;
  experienceId: number;
  discipline: string;
}

// A Resume's Section survey (/yaarjoy-navi-write step 4): per Section, which entries it
// used and why it left each other one out. Ids are experience ids, or skill
// ids under Skills and Tools. Recording what was left out, not only what made
// the page, is what shows a skipped Section in the log.
const SKILLS_AND_TOOLS = "Skills and Tools";
export const SURVEY_SECTIONS = [...SECTION_ORDER, SKILLS_AND_TOOLS] as const;
export type SurveySection = (typeof SURVEY_SECTIONS)[number];

export interface LeftOut {
  id: number;
  reason: string;
  facts: number[]; // the Fact ids that drove the call; empty only when the entry has no confirmed Facts
}
export interface SectionVerdict {
  section: SurveySection;
  used: number[];
  leftOut: LeftOut[];
}

// One In/Out choice from a Resume's review page (#230): a Workstream, or a
// single Fact, kept on or off the page, with the reason and who decided. The
// next review starts from these instead of from zero.
export const DECIDERS = ["job seeker", "rule", "Claude"] as const;
export interface ReviewChoice {
  workstreamId: number | null; // null for a choice about Facts outside any Workstream
  label: string;
  status: "in" | "out";
  reason: string;
  who: (typeof DECIDERS)[number];
  facts: number[];
}

function checkReviewChoices(choices: ReviewChoice[]): void {
  const problems: string[] = [];
  for (const c of choices) {
    const name = c.label?.trim() || `Workstream #${c.workstreamId}`;
    if (c.status !== "in" && c.status !== "out") problems.push(`${name}: status must be in or out`);
    if (!c.reason?.trim()) problems.push(`${name}: needs a reason`);
    if (!(DECIDERS as readonly string[]).includes(c.who)) problems.push(`${name}: who must be the job seeker, a rule or Claude`);
    if (c.workstreamId == null && !c.facts.length) problems.push(`${name}: names a Workstream or its Facts`);
  }
  refuse(problems);
}

function refuse(problems: string[]): void {
  if (problems.length) throw new Error(problems.join("; "));
}

// The surveys sectionSurvey() has checked: logDocument takes no other, so a
// Resume can't be logged with a survey the Portfolio never saw.
const checkedSurveys = new WeakSet<SectionVerdict[]>();

// Checks a Resume's Section survey against the Portfolio as it stands:
// every Section appears once, every confirmed Experience and Skill is used
// or left out under its own Section, and each left-out one has a reason
// resting on its own Facts. Returns the verdicts in Section order, for
// logDocument's sectionSurvey.
export function sectionSurvey(portfolio: Database, verdicts: SectionVerdict[]): SectionVerdict[] {
  const named = verdicts.map((v) => v.section as string);
  const missing = SURVEY_SECTIONS.filter((s) => !named.includes(s));
  const problems = missing.length ? [`Section survey is missing: ${missing.join(", ")}`] : [];
  for (const s of new Set(named)) {
    if (!(SURVEY_SECTIONS as readonly string[]).includes(s)) problems.push(`${s} isn't a survey Section`);
    else if (named.filter((n) => n === s).length > 1) problems.push(`${s} appears twice`);
  }
  refuse(problems);

  const factsOf = new Map<string, Map<number, number[]>>(SURVEY_SECTIONS.map((s) => [s, new Map()]));
  for (const [section, entries] of Object.entries(groupBySection(citationChecklist(portfolio)))) {
    for (const e of entries) factsOf.get(section)!.set(e.id, e.facts.map((f) => f.id));
  }
  const skills = factsOf.get(SKILLS_AND_TOOLS)!;
  for (const r of portfolio.query("SELECT id, fact_id FROM builder_skill ORDER BY id, fact_id").all() as { id: number; fact_id: number }[]) {
    skills.set(r.id, [...(skills.get(r.id) ?? []), r.fact_id]);
  }
  const ordered = SURVEY_SECTIONS.map((s) => verdicts.find((v) => v.section === s)!);
  for (const v of ordered) {
    const entries = factsOf.get(v.section)!;
    const leftIds = v.leftOut.map((l) => l.id);
    for (const id of v.used.filter((u) => leftIds.includes(u))) problems.push(`${v.section}: #${id} is both used and left out`);
    for (const id of [...v.used, ...leftIds]) {
      if (!entries.has(id)) problems.push(`${v.section}: #${id} isn't a confirmed entry of this Section`);
    }
    for (const id of entries.keys()) {
      if (!v.used.includes(id) && !leftIds.includes(id)) problems.push(`${v.section}: #${id} not surveyed`);
    }
    for (const l of v.leftOut) {
      if (!l.reason?.trim()) problems.push(`${v.section}: #${l.id} needs a reason`);
      const own = entries.get(l.id);
      if (!own) continue;
      if (!l.facts.length && own.length) problems.push(`${v.section}: #${l.id} has confirmed Facts (${own.join(", ")}): cite the ones behind its reason`);
      for (const f of l.facts.filter((f) => !own.includes(f))) problems.push(`${v.section}: #${l.id}'s reason cites Fact ${f}, which isn't one of its confirmed Facts`);
    }
  }
  refuse(problems);
  checkedSurveys.add(ordered);
  return ordered;
}

// What a Sent Document is logged against (ADR 0005): a Proposal letter
// against its Proposal, a Platform profile against its platform profile,
// every other kind against an Application.
const TARGET_OF: Record<string, "proposalId" | "platformProfileId"> = {
  proposal_letter: "proposalId",
  platform_profile: "platformProfileId",
};
const TARGET_NAME = { applicationId: "an Application", proposalId: "a Proposal", platformProfileId: "a platform profile" } as const;

export interface SentDocumentInput {
  applicationId?: number;
  proposalId?: number; // freelance.db proposal.id
  platformProfileId?: number; // freelance.db platform_profile.id
  freelance?: Database; // freelance.db, for checking those two; opened from its default path when omitted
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
  sectionSurvey?: SectionVerdict[]; // a Resume's, via sectionSurvey(); required for a Resume
  requirementMap?: RequirementMapping[]; // required for a Resume
  reviewChoices?: ReviewChoice[]; // a Resume's, from its review page
  note?: string | null;
}

export function logDocument(db: Database, d: SentDocumentInput): number {
  if (!isSent(d.kind)) throw new Error(`a ${d.kind} is a Private Document: Private Documents aren't logged`);
  if (!ISO.test(d.createdAt)) throw new Error(`createdAt must be UTC ISO (YYYY-MM-DDTHH:MM:SSZ): ${d.createdAt}`);
  const target = TARGET_OF[d.kind] ?? "applicationId";
  const given = (["applicationId", "proposalId", "platformProfileId"] as const).filter((k) => d[k] != null);
  if (given.length !== 1 || given[0] !== target) throw new Error(`a ${d.kind} is logged against ${TARGET_NAME[target]}, and only that`);
  if (target === "applicationId") {
    if (!db.query("SELECT 1 FROM applications WHERE id = ?").get(d.applicationId!)) {
      throw new Error(`no Application #${d.applicationId}: create it first (status 'prospect' if not applied yet)`);
    }
  } else {
    const freelance = d.freelance ?? openFreelance();
    const [table, name] = target === "proposalId" ? ["proposal", "Proposal"] : ["platform_profile", "platform profile"];
    const found = freelance.query(`SELECT 1 FROM ${table} WHERE id = ?`).get(d[target]!);
    if (!d.freelance) freelance.close();
    if (!found) throw new Error(`no ${name} #${d[target]} in freelance.db: record it first`);
  }
  const column = { applicationId: "application_id", proposalId: "proposal_id", platformProfileId: "platform_profile_id" }[target];
  if (d.supersedesId != null) {
    const prev = db.query(`SELECT ${column} AS target, kind FROM sent_document WHERE id = ?`).get(d.supersedesId) as { target: number | null; kind: string } | null;
    if (!prev || prev.target !== d[target] || prev.kind !== d.kind) {
      throw new Error(`sent_document #${d.supersedesId} is not an earlier ${d.kind} for ${TARGET_NAME[target].replace(/^an? /, "")} #${d[target]}`);
    }
  }
  const unresolved = d.findings.filter((f) => !f.resolution?.trim());
  if (unresolved.length) {
    throw new Error(`every verify finding needs a resolution; missing for: ${unresolved.map((f) => `${f.check} (${f.where})`).join("; ")}`);
  }
  if (d.kind === "resume") {
    if (!d.sectionSurvey || !checkedSurveys.has(d.sectionSurvey)) throw new Error("a Resume needs its Section survey: pass sectionSurvey(<portfolio db>, verdicts)");
    if (!d.requirementMap?.length) throw new Error("a Resume needs its Requirement map: one {requirement, verdict, facts} per Requirement");
  }
  if (d.requirementMap) checkRequirementMap(d.requirementMap, d.translations);
  if (d.reviewChoices) checkReviewChoices(d.reviewChoices);
  if (!d.body.trim()) throw new Error("body is the Document's text as sent; it can't be empty");
  let sha256: string | null = null;
  if (d.path) {
    const full = isAbsolute(d.path) ? d.path : join(ROOT, d.path);
    if (!existsSync(full)) throw new Error(`no file at ${d.path}`);
    sha256 = createHash("sha256").update(readFileSync(full)).digest("hex");
  }
  const row = db
    .query(
      `INSERT INTO sent_document (application_id, proposal_id, platform_profile_id, kind, created_at, supersedes_id, path, sha256, body, content,
         facts_snapshot, framings, findings, gaps, translations, limits_checked, section_survey, requirement_map, review_choices, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
    )
    .get(
      d.applicationId ?? null,
      d.proposalId ?? null,
      d.platformProfileId ?? null,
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
      d.sectionSurvey ? JSON.stringify(d.sectionSurvey) : null,
      d.requirementMap ? JSON.stringify(d.requirementMap) : null,
      d.reviewChoices ? JSON.stringify(d.reviewChoices) : null,
      d.note ?? null,
    ) as { id: number };
  return row.id;
}

// Stamped when the job seeker's go-ahead to Submit/Send has been carried out.
// The send removes that Document's Draft from the Job's Drafts folder (#774): the
// Draft named `draft`, else the one named like the Document's file. Other Drafts
// stay; the data repo's history keeps what was removed.
export function markSent(db: Database, id: number, sentAt: string, opts: { draftsRoot?: string; draft?: string } = {}): void {
  if (!ISO.test(sentAt)) throw new Error(`sentAt must be UTC ISO (YYYY-MM-DDTHH:MM:SSZ): ${sentAt}`);
  const exists = db.query("SELECT sent_at, application_id, path FROM sent_document WHERE id = ?").get(id) as { sent_at: string | null; application_id: number | null; path: string | null } | null;
  if (!exists) throw new Error(`sent_document #${id} doesn't exist`);
  if (exists.sent_at) throw new Error(`sent_document #${id} is already marked sent (${exists.sent_at})`);
  db.query("UPDATE sent_document SET sent_at = ? WHERE id = ?").run(sentAt, id);
  if (exists.application_id != null) removeSentDraft(draftTarget("job", exists.application_id), opts.draft ?? exists.path, opts.draftsRoot);
}

// The Sent Documents that belong to no company: each gets one standing
// prospect Application, created on first use. The booking page is the public
// Google Calendar appointment page linked from outreach asks (2026-12-25).
const STANDING = {
  linkedin: { company: "LinkedIn", jobTitle: "Profile copy" },
  standalone_resume: { company: "(standalone)", jobTitle: "Standalone Resume" },
  booking_page: { company: "Google Calendar", jobTitle: "Booking page" },
} as const;

function findStanding(db: Database, which: keyof typeof STANDING): number | null {
  const s = STANDING[which];
  const found = db.query("SELECT id FROM applications WHERE company = ? AND job_title = ? AND status = 'prospect'").get(s.company, s.jobTitle) as { id: number } | null;
  return found?.id ?? null;
}

export function standingApplication(db: Database, which: keyof typeof STANDING, createdAt: string): number {
  const s = STANDING[which];
  const found = findStanding(db, which);
  if (found) return found;
  return (
    db
      .query("INSERT INTO applications (company, job_title, status, created_at, updated_at) VALUES (?, ?, 'prospect', ?, ?) RETURNING id")
      .get(s.company, s.jobTitle, createdAt, createdAt) as { id: number }
  ).id;
}

// A standing Document stays public after it is sent (LinkedIn copy, the
// standalone Resume, each platform profile), so a Portfolio change can leave
// it stale. Returns the current version of each: the newest row nothing
// supersedes. A Document for one Job or one Proposal is never standing.
export function standingDocuments(db: Database) {
  return db
    .query(
      `SELECT s.id, s.kind, s.created_at, s.sent_at, s.path,
              CASE WHEN s.platform_profile_id IS NOT NULL THEN 'Platform profile #' || s.platform_profile_id
                   WHEN a.job_title = 'Profile copy' THEN 'LinkedIn' ELSE a.job_title END AS surface
       FROM sent_document s LEFT JOIN applications a ON a.id = s.application_id
       WHERE NOT EXISTS (SELECT 1 FROM sent_document n WHERE n.supersedes_id = s.id)
         AND (s.platform_profile_id IS NOT NULL
              OR (a.status = 'prospect' AND (${Object.values(STANDING).map(() => "(a.company = ? AND a.job_title = ?)").join(" OR ")})))
       ORDER BY s.platform_profile_id IS NOT NULL, s.id`,
    )
    .all(...Object.values(STANDING).flatMap((s) => [s.company, s.jobTitle])) as { id: number; kind: string; created_at: string; sent_at: string | null; path: string | null; surface: string }[];
}

if (import.meta.main && process.argv[2] === "standing") {
  const db = openNavigator();
  for (const d of standingDocuments(db)) console.log(`#${d.id}  ${d.surface.padEnd(20)} ${d.kind.padEnd(17)} ${d.created_at}  ${d.path ?? "(text in the log)"}`);
  db.close();
}

// The current Base Resume for one market (`india` or `international`): the
// newest Resume on the standing Application that nothing supersedes.
export interface CurrentBase {
  id: number;
  path: string;
  created_at: string;
  requirement_map: RequirementMapping[];
  facts_snapshot: FactSnapshot[];
  section_survey: SectionVerdict[];
  review_choices: ReviewChoice[];
}

// A base is found by its file name: the timestamped
// gtm-engineering-base-<market>_... of bases logged before 2026-10-07,
// data/resumes/current/gtm-engineering-<market>.pdf of those logged before
// 2026-10-29, or data/resumes/current/<BASE_RESUME_NAME>-<suffix>.pdf, where
// finalize() now replaces it in place. In the last two patterns `_` matches
// either path separator.
export function currentBase(db: Database, market: "india" | "international"): CurrentBase {
  const app = findStanding(db, "standalone_resume");
  const base = db
    .query(
      `SELECT id, path, created_at, requirement_map, facts_snapshot, section_survey, review_choices FROM sent_document s
       WHERE application_id = ? AND kind = 'resume' AND (path LIKE ? ESCAPE '\\' OR path LIKE ? OR path LIKE ?)
         AND NOT EXISTS (SELECT 1 FROM sent_document n WHERE n.supersedes_id = s.id)
       ORDER BY id DESC LIMIT 1`,
    )
    .get(app, `%-base-${market}\\_%`, `%current_gtm-engineering-${market}.pdf`, `%current_${basename(baseResumePath(market))}`) as Record<string, any> | null;
  if (!base) throw new Error(`no current ${market} Base Resume on the standing Application`);
  return {
    id: base.id,
    path: base.path,
    created_at: base.created_at,
    requirement_map: JSON.parse(base.requirement_map ?? "[]"),
    facts_snapshot: JSON.parse(base.facts_snapshot),
    section_survey: JSON.parse(base.section_survey ?? "[]"),
    review_choices: JSON.parse(base.review_choices ?? "[]"),
  };
}

// One Requirement of a Job's Fit check (ADR 0006): its verdict against the
// Portfolio, and whether the Base Resume shows it. A Gap is never on the base.
export interface FitCheckEntry extends RequirementMapping {
  onBase: boolean;
  // A Gap's likely versions of the work (Scenario method), shown under "I did this"
  // for the job seeker to pick or edit; a pick is a note for a Read-back, never a Fact.
  versions?: string[];
}

// What is wrong with a Fit check against the Facts on the base: a Gap on the
// base, an on-base entry citing a Fact the base lacks, or a left-off entry
// whose Facts are all on the base. The Fit check page checks these before it
// is built; sendBase checks them again before it saves.
export function fitCheckProblems(onBaseFacts: Set<number>, fitCheck: FitCheckEntry[]): string[] {
  const problems: string[] = [];
  for (const r of fitCheck) {
    if (r.verdict === "gap") {
      if (r.onBase) problems.push(`${r.requirement}: a Gap is never on the base`);
    } else if (r.onBase) {
      const off = r.facts.filter((f) => !onBaseFacts.has(f));
      if (off.length) problems.push(`${r.requirement}: Fact ${off.join(", ")} isn't on the base, so it isn't answered on the base`);
    } else if (r.facts.every((f) => onBaseFacts.has(f))) {
      problems.push(`${r.requirement}: every Fact it cites is on the base, so it's on the base`);
    }
  }
  return problems;
}

// Every Job gets the Base Resume unchanged (ADR 0006). Records one send: a
// copy of the base's row on the Job's Application, with the base's file,
// claims and survey as approved, the Job's Fit check as its Requirement map,
// and sent_at stamped. Call it once the application has gone out; a skipped
// Job leaves no row.
export function sendBase(
  db: Database,
  d: { applicationId: number; baseId: number; fitCheck: FitCheckEntry[]; translations?: Translation[]; sentAt: string },
): number {
  if (!ISO.test(d.sentAt)) throw new Error(`sentAt must be UTC ISO (YYYY-MM-DDTHH:MM:SSZ): ${d.sentAt}`);
  const standing = findStanding(db, "standalone_resume");
  const base = db.query("SELECT application_id, kind, facts_snapshot FROM sent_document WHERE id = ?").get(d.baseId) as
    | { application_id: number | null; kind: string; facts_snapshot: string }
    | null;
  if (!base || base.kind !== "resume" || base.application_id !== standing) throw new Error(`sent_document #${d.baseId} is not a Base Resume`);
  if (db.query("SELECT 1 FROM sent_document WHERE supersedes_id = ?").get(d.baseId)) throw new Error(`Base Resume #${d.baseId} is superseded: send the current one`);
  if (d.applicationId === standing) throw new Error("the Base Resume is sent to a Job's Application, not its own standing one");
  if (!db.query("SELECT 1 FROM applications WHERE id = ?").get(d.applicationId)) throw new Error(`no Application #${d.applicationId}: create it first`);
  if (!d.fitCheck.length) throw new Error("a send needs its Fit check: one entry per Requirement of the posting");
  const translations = d.translations ?? [];
  checkRequirementMap(d.fitCheck, translations);
  refuse(fitCheckProblems(new Set((JSON.parse(base.facts_snapshot) as FactSnapshot[]).map((f) => f.id)), d.fitCheck));
  const gaps = d.fitCheck.filter((r) => r.verdict === "gap").map((r) => r.requirement);
  return (
    db
      .query(
        `INSERT INTO sent_document (application_id, kind, created_at, sent_at, path, sha256, body, content, facts_snapshot, framings,
           findings, gaps, translations, limits_checked, section_survey, requirement_map, note)
         SELECT ?, kind, created_at, ?, path, sha256, body, content, facts_snapshot, framings,
           findings, ?, ?, limits_checked, section_survey, ?, ?
         FROM sent_document WHERE id = ? RETURNING id`,
      )
      .get(d.applicationId, d.sentAt, JSON.stringify(gaps), JSON.stringify(translations), JSON.stringify(d.fitCheck), `Base Resume #${d.baseId} sent as-is`, d.baseId) as { id: number }
  ).id;
}

// Every Requirement a Fit check found in the Portfolio but left off the base,
// across the sends of the Base Resume it was checked against. The same need
// left off in three Fit checks is a reason to rebuild the base (ADR 0006).
export function leftOffBase(db: Database) {
  return db
    .query(
      `SELECT s.id AS sendId, a.company, a.job_title AS jobTitle, json_extract(r.value, '$.requirement') AS requirement, json_extract(r.value, '$.facts') AS facts
       FROM sent_document s JOIN applications a ON a.id = s.application_id, json_each(s.requirement_map) r
       WHERE s.note LIKE 'Base Resume #% sent as-is' AND json_extract(r.value, '$.onBase') = 0 AND json_extract(r.value, '$.verdict') != 'gap'
       ORDER BY s.id`,
    )
    .all()
    .map((r: any) => ({ ...r, facts: JSON.parse(r.facts) as number[] })) as { sendId: number; company: string; jobTitle: string; requirement: string; facts: number[] }[];
}

if (import.meta.main && process.argv[2] === "left-off") {
  const db = openNavigator();
  for (const r of leftOffBase(db)) console.log(`#${r.sendId}  ${r.company} (${r.jobTitle})  ${r.requirement}  Facts ${r.facts.join(", ")}`);
  db.close();
}

export function documentsFor(db: Database, applicationId: number) {
  return db
    .query("SELECT id, kind, created_at, sent_at, supersedes_id FROM sent_document WHERE application_id = ? ORDER BY id")
    .all(applicationId) as { id: number; kind: string; created_at: string; sent_at: string | null; supersedes_id: number | null }[];
}
