// The Fit check (#237): one Job's needs against the Base Resume. Claude judges
// each need and writes the Fit check file; the one review page shows it
// (review-page.ts --fit, #1010). The job seeker decides Apply or Skip there;
// Claude then runs the matching command below.
//
//   bun scripts/documents/fit-page.ts apply <fit.json>             (keeps the Application prospect)
//   bun scripts/documents/fit-page.ts skip <fit.json> "<reason>"   (sets it skipped)
//   bun scripts/documents/fit-page.ts submit <fit.json>            (after the form is submitted: saves the Fit check)
//
// fit.json: {"applicationId": n, "shareId": n, "market": "india" | "international",
//   "fitCheck": [{"requirement": "<the posting's words>", "verdict": "direct" | "adjacent" | "translated" | "gap",
//   "facts": [ids], "onBase": bool}], "translations"?: [...]}
// A skipped Job's Fit check is not kept (ADR 0006); only submit writes it.
import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { backupDb } from "../backups";
import { NAVIGATOR_DB, openDb } from "../data-dir";
import { jsStr, loadFactViews, type FactView } from "./page-parts";
import { currentBase, fitCheckProblems, leftOffBase, sendBase, type FitCheckEntry, type Translation } from "./log";

type Market = "india" | "international";
export type Section = "on" | "left" | "gap";

export interface FitFile {
  applicationId: number;
  shareId: number;
  market: Market;
  fitCheck: FitCheckEntry[];
  translations?: Translation[];
}

export interface FitEntryView {
  entry: FitCheckEntry;
  section: Section;
  facts: FactView[];
}
export interface RepeatWarning {
  requirement: string;
  earlier: { sendId: number; company: string; jobTitle: string; requirement: string }[];
}
export interface FitData {
  builtAt: string;
  application: { id: number; company: string; jobTitle: string; status: string };
  share: { id: number; kind: string; source: string; postingText: string | null };
  market: Market;
  base: { id: number; createdAt: string };
  entries: FitEntryView[];
  warnings: RepeatWarning[];
  skipReason: string;
  facts: Record<number, FactView>;
}

export const sectionOf = (e: FitCheckEntry): Section => (e.verdict === "gap" ? "gap" : e.onBase ? "on" : "left");

// "Requires N years" when a Gap is about years of experience (the longest asked).
export function yearsReason(fitCheck: FitCheckEntry[]): string {
  let most = 0;
  for (const e of fitCheck) {
    if (e.verdict !== "gap") continue;
    for (const m of e.requirement.matchAll(/(?:\d{1,2}\s*[-\u2013]\s*)?(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/gi)) most = Math.max(most, Number(m[1]));
  }
  return most ? `Requires ${most} years` : "";
}

// A need left off the base in three Fit checks, this one included, is a reason
// to rebuild it (ADR 0006). "The same need" is judged by the Facts: an earlier
// left-off entry counts when it cites a Fact this one does, or has the same words.
export function repeatWarnings(nav: Database, fitCheck: FitCheckEntry[], applicationId: number): RepeatWarning[] {
  const earlier = leftOffBase(nav);
  const sendApp = new Map((nav.query("SELECT id, application_id FROM sent_document").all() as { id: number; application_id: number }[]).map((r) => [r.id, r.application_id]));
  const out: RepeatWarning[] = [];
  for (const e of fitCheck.filter((e) => sectionOf(e) === "left")) {
    const same = earlier.filter((r) => sendApp.get(r.sendId) !== applicationId && (r.requirement.toLowerCase() === e.requirement.toLowerCase() || r.facts.some((f) => e.facts.includes(f))));
    const sends = new Set(same.map((r) => r.sendId));
    if (sends.size + 1 >= 3) out.push({ requirement: e.requirement, earlier: same.map(({ sendId, company, jobTitle, requirement }) => ({ sendId, company, jobTitle, requirement })) });
  }
  return out;
}

export function fitData(portfolio: Database, nav: Database, file: FitFile, builtAt = new Date().toISOString().replace(/\.\d+Z$/, "Z")): FitData {
  const app = nav.query("SELECT id, company, job_title AS jobTitle, status FROM applications WHERE id = ?").get(file.applicationId) as FitData["application"] | null;
  if (!app) throw new Error(`no Application #${file.applicationId}`);
  const share = nav.query("SELECT id, kind, source, posting_text AS postingText FROM posting_share WHERE id = ?").get(file.shareId) as FitData["share"] | null;
  if (!share) throw new Error(`no Share #${file.shareId}`);
  if (!file.fitCheck.length) throw new Error("a Fit check needs one entry per Requirement of the posting");
  const base = currentBase(nav, file.market);
  const problems = fitCheckProblems(new Set(base.facts_snapshot.map((f) => f.id)), file.fitCheck);
  const cited = [...new Set(file.fitCheck.flatMap((e) => e.facts))];
  const known = new Set((portfolio.query("SELECT id FROM builder_fact").all() as { id: number }[]).map((r) => r.id));
  for (const f of cited) if (!known.has(f)) problems.push(`Fact ${f} is not in the Portfolio`);
  if (problems.length) throw new Error(problems.join("; "));

  const needsOf = new Map<number, string[]>();
  for (const e of file.fitCheck) for (const f of e.facts) needsOf.set(f, [...(needsOf.get(f) ?? []), e.requirement]);
  const onBaseFacts = new Set(base.facts_snapshot.map((f) => f.id));
  const facts = loadFactViews(portfolio, nav, { ids: cited, usedFacts: onBaseFacts, needsOf });
  return {
    builtAt,
    application: app,
    share,
    market: file.market,
    base: { id: base.id, createdAt: base.created_at },
    entries: file.fitCheck.map((entry) => ({ entry, section: sectionOf(entry), facts: entry.facts.map((f) => facts[f]) })),
    warnings: repeatWarnings(nav, file.fitCheck, file.applicationId),
    skipReason: yearsReason(file.fitCheck),
    facts,
  };
}

// ---------- the page ----------

// The Fit check shows on the one review page (#1010, D1): review-page.ts --fit
// opens on the Job's tab (fit-view.ts). DECIDE_SCRIPT is its Apply / Skip.
export const DECIDE_SCRIPT = (a: FitData["application"]) => `
function choose(decision) {
  const reason = document.getElementById('reason').value.trim();
  if (decision === 'skip' && !reason) { document.getElementById('chosen').textContent = 'Give a reason to skip.'; return; }
  const label = decision === 'apply' ? 'Apply: go and fill the form' : 'Skip: ' + reason;
  if (window.lavish) window.lavish.queuePrompt(
    decision === 'apply'
      ? ${jsStr(`Apply to ${a.company} (Application #${a.id}): keep it prospect and start the form. Save the Fit check only when I submit.`)}
      : ${jsStr(`Skip ${a.company} (Application #${a.id}): set it skipped with the reason: `)} + reason,
    { tag: 'decision', text: label, queueKey: 'fit-decision', data: { decision, applicationId: ${a.id}, reason } });
  document.getElementById('chosen').textContent = 'Queued: ' + label + '. Now press Send to Agent.';
}
document.getElementById('apply').addEventListener('click', () => choose('apply'));
document.getElementById('skip').addEventListener('click', () => choose('skip'));`;

// ---------- the job seeker's decision ----------

// Apply keeps the Application as it is: prospect, while the form is filled.
export function applyJob(db: Database, applicationId: number): void {
  const row = db.query("SELECT status FROM applications WHERE id = ?").get(applicationId) as { status: string } | null;
  if (!row) throw new Error(`no Application #${applicationId}`);
  if (row.status !== "prospect") throw new Error(`Application #${applicationId} is ${row.status}, not prospect`);
}

// Skip sets it skipped with its reason. The Fit check is not kept (ADR 0006).
export function skipJob(db: Database, applicationId: number, reason: string): void {
  if (!reason.trim()) throw new Error("a skip needs its reason");
  applyJob(db, applicationId);
  db.query("UPDATE applications SET status = 'skipped', skip_reason = ? WHERE id = ?").run(reason.trim(), applicationId);
}

// After the form is submitted: save the Fit check on the Job's Application as
// the Base Resume as sent.
export function submitFit(db: Database, file: FitFile, sentAt: string): number {
  applyJob(db, file.applicationId);
  return sendBase(db, { applicationId: file.applicationId, baseId: currentBase(db, file.market).id, fitCheck: file.fitCheck, translations: file.translations, sentAt });
}

if (import.meta.main) {
  const [cmd, path, ...rest] = process.argv.slice(2);
  const usage = () => {
    console.error('Usage: bun scripts/documents/fit-page.ts apply <fit.json> | skip <fit.json> "<reason>" | submit <fit.json>\nThe page: bun scripts/documents/review-page.ts <out.html> --fit <fit.json> [--india <draft.json> --international <draft.json>]');
    process.exit(1);
  };
  if (!path) usage();
  const file = JSON.parse(readFileSync(path, "utf8")) as FitFile;
  const now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");
  if (cmd === "apply") {
    applyJob(openDb(NAVIGATOR_DB, { readonly: true }), file.applicationId);
    console.log(`Application #${file.applicationId} stays prospect`);
  } else if (cmd === "skip" && rest[0]) {
    backupDb(NAVIGATOR_DB, "navigator");
    skipJob(openDb(NAVIGATOR_DB), file.applicationId, rest[0]);
    console.log(`Application #${file.applicationId} skipped: ${rest[0]}`);
  } else if (cmd === "submit") {
    backupDb(NAVIGATOR_DB, "navigator");
    console.log(`Fit check saved as sent_document #${submitFit(openDb(NAVIGATOR_DB), file, now())}`);
  } else usage();
}
