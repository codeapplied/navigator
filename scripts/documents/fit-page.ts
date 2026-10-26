// The Fit check page (#237): one Job's needs against the Base Resume, on a
// Lavish page instead of in chat. Claude judges each need and writes the Fit
// check file; this builds the page from it and the Share's saved posting text.
// The job seeker decides Apply or Skip there; Claude then runs the matching
// command below.
//
//   bun scripts/documents/fit-page.ts build <fit.json> [out.html]
//   bun scripts/documents/fit-page.ts apply <fit.json>             (keeps the Application prospect)
//   bun scripts/documents/fit-page.ts skip <fit.json> "<reason>"   (sets it skipped)
//   bun scripts/documents/fit-page.ts submit <fit.json>            (after the form is submitted: saves the Fit check)
//
// fit.json: {"applicationId": n, "shareId": n, "market": "india" | "international",
//   "fitCheck": [{"requirement": "<the posting's words>", "verdict": "direct" | "adjacent" | "translated" | "gap",
//   "facts": [ids], "onBase": bool}], "translations"?: [...]}
// A skipped Job's Fit check is not kept (ADR 0006); only submit writes it.
import { Database } from "bun:sqlite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { backupDb } from "../backups";
import { NAVIGATOR_DB, PORTFOLIO_DB, openDb } from "../data-dir";
import { actPanel, esc, factRow, ist, lazyFacts, listTab, loadFactViews, pageShell, type FactView, type Tab } from "./page-parts";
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

// ---------- rendering ----------

const verdictBadge: Record<string, string> = { direct: "badge-success", adjacent: "badge-info", translated: "badge-warning", gap: "badge-error" };
const ACT = { actions: ["Comment"], reaches: ["this need", "every Fit check (a rule)"], hint: "Disagree? Say why: Claude fixes the Fit check before it is saved" };
const FACT_OPTS = { labels: { in: "On the base", out: "Off the base" }, act: ACT };

function needCard(v: FitEntryView, i: number): string {
  const { entry: e } = v;
  const facts = v.facts.length ? lazyFacts(`${v.facts.length} Fact${v.facts.length > 1 ? "s" : ""} behind it`, v.facts.map((f) => factRow(f, "Fit check", FACT_OPTS)).join("")) : `<div class="text-xs opacity-70">No Fact backs this need.</div>`;
  const where = v.section === "on" ? "On the Resume" : v.section === "left" ? "Left off the Resume" : "Gap";
  return `<div class="card card-border bg-base-100 need" data-section="${v.section}"><div class="card-body p-3 gap-1">
  <blockquote class="font-serif border-l-4 border-primary pl-2">${esc(e.requirement)}</blockquote>
  <div class="flex flex-wrap items-center gap-2"><span class="badge badge-sm ${verdictBadge[e.verdict]}">${esc(e.verdict)}</span><span class="badge badge-sm badge-outline">${where}</span></div>
  ${facts}
  ${actPanel(`need-${i}`, e.requirement, where, ACT)}
</div></div>`;
}

function sectionTab(d: FitData, s: Section, empty: string): string {
  const cards = d.entries.map((v, i) => (v.section === s ? needCard(v, i) : "")).join("");
  return cards || `<div class="text-sm opacity-70">${empty}</div>`;
}

export function renderFitPage(d: FitData): string {
  const count = (s: Section) => d.entries.filter((v) => v.section === s).length;
  const a = d.application;
  const warn = d.warnings.length
    ? `<div class="alert alert-warning alert-soft text-sm"><span><b>Left off in 3 Fit checks: the Base Resume may need a rebuild.</b><ul class="list-disc pl-5">${d.warnings
        .map((w) => `<li>${esc(w.requirement)} <span class="opacity-70">· also ${w.earlier.map((e) => esc(`${e.company} (${e.jobTitle})`)).join(", ")}</span></li>`)
        .join("")}</ul><span class="opacity-70">This only warns. A rebuild starts in chat.</span></span></div>`
    : "";
  const decide = `<div class="stats stats-vertical md:stats-horizontal bg-base-100 w-full">
    <div class="stat"><div class="stat-title">On the Resume</div><div class="stat-value text-2xl text-success">${count("on")}</div></div>
    <div class="stat"><div class="stat-title">Left off</div><div class="stat-value text-2xl text-warning">${count("left")}</div></div>
    <div class="stat"><div class="stat-title">Gaps</div><div class="stat-value text-2xl text-error">${count("gap")}</div></div></div>
  ${warn}
  <div class="card bg-base-100"><div class="card-body gap-2">
    <div class="text-sm"><b>${esc(a.company)}</b> · ${esc(a.jobTitle)} <span class="opacity-60">· ${esc(d.market)} Base Resume #${d.base.id}</span></div>
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" id="apply" class="btn btn-primary btn-sm">Apply</button>
      <button type="button" id="skip" class="btn btn-sm">Skip</button>
      <input id="reason" class="input input-sm flex-1 min-w-48" placeholder="Why skip? (shown on a Skip)" value="${esc(d.skipReason)}">
    </div>
    <div id="chosen" class="text-sm opacity-70">Apply means go and fill the form; the Job counts as applied only when it is submitted. Press <b>Send to Agent</b> after choosing.</div>
  </div></div>`;
  const posting = `<div class="card bg-base-100"><div class="card-body text-sm"><div class="opacity-60">${esc(d.share.kind)} · ${esc(d.share.source)}</div>${
    d.share.postingText ? `<div class="whitespace-pre-wrap font-serif">${esc(d.share.postingText)}</div>` : `<div class="opacity-70">No posting text was saved for this Share.</div>`
  }</div></div>`;
  const tabs: Tab[] = [
    ["decide", "Decide", decide],
    ["on", `On the Resume (${count("on")})`, sectionTab(d, "on", "Nothing in this posting is on the Base Resume.")],
    ["left", `Left off (${count("left")})`, sectionTab(d, "left", "Nothing the Portfolio backs was left off the Resume.")],
    ["gap", `Gaps (${count("gap")})`, sectionTab(d, "gap", "No Gaps.")],
    ["posting", "Posting", posting],
    ["list", "Your list (0)", listTab()],
  ];
  return pageShell({
    title: `Fit check: ${a.company}`,
    tabs,
    script: DECIDE_SCRIPT(a),
    listKey: "fit-list",
    listLabel: "Fit check list:",
    listPrompt: `Act on every comment in my Fit check list for ${a.company} (Application #${a.id}) and report each ID: fix the Fit check file where I am right, say why where it stands, and rebuild the page.`,
    whyPrompt: `'Why is "' + c.label + '" (' + c.section + ') judged this way? Give the full reasoning: the Facts, the verdict, and what the Base Resume shows.'`,
  }).replace("</main>", `<div class="text-xs opacity-60">Built ${esc(ist(d.builtAt))} against Base Resume #${d.base.id}, approved ${esc(ist(d.base.createdAt))}.</div></main>`);
}

const DECIDE_SCRIPT = (a: FitData["application"]) => `
function choose(decision) {
  const reason = document.getElementById('reason').value.trim();
  if (decision === 'skip' && !reason) { document.getElementById('chosen').textContent = 'Give a reason to skip.'; return; }
  const label = decision === 'apply' ? 'Apply: go and fill the form' : 'Skip: ' + reason;
  if (window.lavish) window.lavish.queuePrompt(
    decision === 'apply'
      ? ${JSON.stringify(`Apply to ${a.company} (Application #${a.id}): keep it prospect and start the form. Save the Fit check only when I submit.`)}
      : ${JSON.stringify(`Skip ${a.company} (Application #${a.id}): set it skipped with the reason: `)} + reason,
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
    console.error('Usage: bun scripts/documents/fit-page.ts build <fit.json> [out.html] | apply <fit.json> | skip <fit.json> "<reason>" | submit <fit.json>');
    process.exit(1);
  };
  if (!path) usage();
  const file = JSON.parse(readFileSync(path, "utf8")) as FitFile;
  const now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");
  if (cmd === "build") {
    const out = rest[0] ?? join(import.meta.dir, "..", "..", ".lavish", `fit-${file.applicationId}.html`);
    const data = fitData(openDb(PORTFOLIO_DB, { readonly: true }), openDb(NAVIGATOR_DB, { readonly: true }), file);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, renderFitPage(data));
    console.log(out);
  } else if (cmd === "apply") {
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
