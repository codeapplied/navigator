// The Resume review page (#230): the current Base Resume beside everything the
// Portfolio holds, so the job seeker sees what went in, what stayed out and
// why, and acts on any of it in Lavish. The page is the job seeker's only
// window into the data, so it shows as much of it as it can.
//
//   bun scripts/documents/review-page.ts [out.html] [--india <selection.json> --international <selection.json>] [--fit <fit.json>]
//
// writes .lavish/resume-review.html by default; --outcomes <file> (default
// <draft>.outcomes.json beside the Drafts) shows Change outcomes (#700); open it with lavish-axi. With
// the two Draft Selections it reviews the Draft instead of the current base,
// shows the PDFs beside them (same name, .pdf) on its Resume tab, and every
// edit against the current base, before and after, on its Changes tab. With a
// Job's Fit check file (--fit) it is the one page for that Job (#1010): it opens
// on the Job's tab, the Resume with each Suggestion numbered beside its line.
import { Database } from "bun:sqlite";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { NAVIGATOR_DB, PORTFOLIO_DB, openDb } from "../data-dir";
import { sha256File } from "../portfolio/inbox-status";
import { lineKey, loadLineEvidence, workingHash, type LineEvidence, type ShownLine } from "../portfolio/line-evidence";
import { lineStatus, type LineStatus } from "../portfolio/line-drill";
import { currentBase, type CurrentBase, type ReviewChoice, type RequirementMapping, type SectionVerdict } from "./log";

import { resumeChanges, wordDiff, type Change } from "./resume-diff";
import { DECIDE_SCRIPT, fitData, type FitFile } from "./fit-page";
import { FIT_CSS, FIT_SCRIPT, fitTab, printedLines, versionDiffs, type FitView } from "./fit-view";
import { loadState, postingCounts, statePath, suggestionProblems, unconfirmedDraftFacts, type Check, type Suggestion } from "./suggestions";
import { tally } from "../job-needs/job-needs";
import { actPanel, badge, claimsOf, esc, factRow, ist, lazyFacts, listTab, loadFactViews, needTags, pageShell, whoBadge, type Claim, type FactView } from "./page-parts";

export { claimsOf, type FactView };
type Market = "india" | "international";

export interface WorkstreamView {
  id: number;
  experienceId: number;
  name: string;
  summary: string | null;
  facts: number[];
  usedCount: number;
  status: "in" | "partly" | "out";
  bullets: number[]; // indexes into the Experience's bullets
  lastChoice: ReviewChoice | null;
}
export interface EntryView {
  experienceId: number;
  org: string;
  title: string | null;
  section: string;
  onPage: boolean;
  bullets: Claim[];
  workstreams: WorkstreamView[];
  leftOutReason: { reason: string; who: ReviewChoice["who"] } | null;
}
export interface ReviewData {
  builtAt: string;
  draft: boolean;
  bases: Record<Market, { id: number; createdAt: string; path: string }>;
  summary: Claim | null;
  entries: EntryView[];
  education: Record<Market, { school: string; degree: string; dates: string; note?: string }[]>;
  educationExtra: Record<Market, string | null>;
  skills: { label: string; items: string[] }[];
  skillsLeftOut: { name: string; reason: string; who: ReviewChoice["who"] }[];
  facts: Record<number, FactView>;
  needs: { requirement: string; verdict: string; answered: boolean }[];
  lines?: Record<string, LineEvidence>; // Line evidence by wording (#813)
  drills?: Record<number, LineStatus>; // each record's drill and recompute, by record id (#814)
}

// Who decided a left-out entry, read from the reason the build wrote down:
// the job seeker's own call, a written rule (Quality bar ids, ADRs, Claim
// limits), or else Claude's judgement.
// The Experience a printed entry belongs to: each cited Fact votes for its
// Experiences, each line resting on Line evidence for its record's (#813).
export function ownerOf(bullets: Claim[], expOf: Map<number, number[]>, lines: Map<string, LineEvidence>): number | undefined {
  const votes = new Map<number, number>();
  for (const f of bullets.flatMap((b) => b.facts)) for (const x of expOf.get(f) ?? []) votes.set(x, (votes.get(x) ?? 0) + 1);
  for (const b of bullets) { const x = lines.get(lineKey(b.text))?.experienceId; if (x != null) votes.set(x, (votes.get(x) ?? 0) + 1); }
  return [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function deciderOf(reason: string): ReviewChoice["who"] {
  if (/job seeker/i.test(reason)) return "job seeker";
  if (/\b([A-Z]\d{1,2}|ADR \d+|Claim limit \d+)\b/.test(reason)) return "rule";
  return "Claude";
}

// Change outcomes (#700): what Claude did with the job seeker's comment on one
// change, saved beside the Draft so a rebuild or reload keeps them. Claude
// writes the file (the browser cannot). Kept, Rewritten and Answered match a
// change still on the tab by its group and position; Reverted carries the text
// it took back, since a reverted change no longer differs from the base.
export interface ChangeOutcome {
  market: Market | "both";
  group: string;
  pos: number;
  outcome: "Kept" | "Reverted" | "Rewritten" | "Answered";
  reply: string;
  text?: string;
}
export interface Outcomes {
  sentAt: string;
  sentCount: number;
  outcomes: ChangeOutcome[];
}

// The file beside a Draft: Navaneeth-Joypal-Resume-I-draft.json -> Navaneeth-Joypal-Resume.outcomes.json
// (the older gtm-engineering-india.json -> gtm-engineering.outcomes.json still works).
export function outcomesPath(indiaDraft: string): string {
  return indiaDraft.replace(/(-india|-I-draft)?\.json$/, "") + ".outcomes.json";
}
export function loadOutcomes(path: string): Outcomes | undefined {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Outcomes) : undefined;
}

function contentOf(nav: Database, id: number): any {
  return JSON.parse((nav.query("SELECT content FROM sent_document WHERE id = ?").get(id) as { content: string }).content);
}

// drafts: a Draft's Selection per market, reviewed before approval; without
// them the page shows the current Base Resume. The Requirement map, Section
// survey and last Review choices always come from the current base.
export function reviewData(
  portfolio: Database,
  nav: Database,
  builtAt = new Date().toISOString().replace(/\.\d+Z$/, "Z"),
  drafts?: Record<Market, unknown>,
): ReviewData {
  const base: Record<Market, CurrentBase> = { india: currentBase(nav, "india"), international: currentBase(nav, "international") };
  const content: Record<Market, any> = drafts ?? { india: contentOf(nav, base.india.id), international: contentOf(nav, base.international.id) };
  const sections = content.india.sections as any[];
  const usedFacts = new Set(claimsOf(content.india).concat(claimsOf(content.international)).flatMap((c) => c.facts));

  const experiences = portfolio.query("SELECT id, kind, org, title FROM builder_experience").all() as { id: number; kind: string; org: string; title: string | null }[];
  const expOf = new Map<number, number[]>();
  for (const r of portfolio.query("SELECT fact_id, experience_id FROM builder_fact_experience").all() as { fact_id: number; experience_id: number }[]) {
    expOf.set(r.fact_id, [...(expOf.get(r.fact_id) ?? []), r.experience_id]);
  }

  // Needs: the Requirement map's tags per Fact, and which needs the page leaves unanswered.
  const map = base.india.requirement_map as RequirementMapping[];
  const needsOf = new Map<number, string[]>();
  for (const r of map) for (const f of r.facts) needsOf.set(f, [...(needsOf.get(f) ?? []), r.requirement]);
  const needs = map.map((r) => ({ requirement: r.requirement, verdict: r.verdict, answered: r.facts.some((f) => usedFacts.has(f)) }));

  const facts = loadFactViews(portfolio, nav, { usedFacts, needsOf });

  // Entries: every Experience, on the page or left out, with its Workstreams.
  const lastChoices = base.india.review_choices;
  const survey = base.india.section_survey as SectionVerdict[];
  const leftOutOf = new Map<number, { reason: string; section: string }>();
  for (const v of survey) if (v.section !== "Skills and Tools") for (const l of v.leftOut) leftOutOf.set(l.id, { reason: l.reason, section: v.section });
  const sectionOf = new Map<number, string>();
  for (const v of survey) if (v.section !== "Skills and Tools") for (const id of [...v.used, ...v.leftOut.map((l) => l.id)]) sectionOf.set(id, v.section);

  // A page entry belongs to the Experience most of its lines point to (ownerOf):
  // the printed org name can differ from the Portfolio's.
  const lines = loadLineEvidence(portfolio);
  const pageEntries = new Map<number, Claim[]>(); // experience id -> bullets on the page
  for (const s of sections) if (s.type !== "education") for (const e of s.entries ?? []) {
    const bullets = claimsOf(e.bullets ?? e);
    const owner = ownerOf(bullets, expOf, lines);
    if (owner != null) pageEntries.set(owner, [...(pageEntries.get(owner) ?? []), ...bullets]);
  }
  const wsRows = portfolio.query("SELECT workstream_id, experience_id, name, summary, fact_id FROM builder_workstream ORDER BY workstream_id, fact_id").all() as any[];
  const entries: EntryView[] = experiences
    .filter((x) => sectionOf.has(x.id))
    .map((x) => {
      const bullets = pageEntries.get(x.id) ?? [];
      const onPage = bullets.length > 0 || [...expOf.entries()].some(([f, es]) => es.includes(x.id) && usedFacts.has(f));
      const grouped = new Map<number, any[]>();
      for (const r of wsRows.filter((r) => r.experience_id === x.id)) grouped.set(r.workstream_id, [...(grouped.get(r.workstream_id) ?? []), r]);
      const workstreams: WorkstreamView[] = [...grouped.values()].map((rows) => {
        const ids = rows.map((r) => r.fact_id as number);
        const usedCount = ids.filter((f) => usedFacts.has(f)).length;
        return {
          id: rows[0].workstream_id,
          experienceId: x.id,
          name: rows[0].name,
          summary: rows[0].summary,
          facts: ids,
          usedCount,
          status: usedCount === 0 ? "out" : usedCount * 3 < ids.length ? "partly" : "in",
          bullets: bullets.map((b, i) => (b.facts.some((f) => ids.includes(f)) ? i : -1)).filter((i) => i >= 0),
          lastChoice: lastChoices.find((c) => c.workstreamId === rows[0].workstream_id) ?? null,
        };
      });
      const order = { in: 0, partly: 1, out: 2 };
      workstreams.sort((a, b) => order[a.status] - order[b.status] || b.facts.length - a.facts.length);
      const left = leftOutOf.get(x.id);
      return {
        experienceId: x.id,
        org: x.org,
        title: x.title,
        section: sectionOf.get(x.id)!,
        onPage: onPage && !left,
        bullets,
        workstreams,
        leftOutReason: left ? { reason: left.reason, who: deciderOf(left.reason) } : null,
      };
    });

  const eduOf = (m: Market) => {
    const s = (content[m].sections as any[]).find((s) => s.type === "education");
    return {
      rows: ((s?.entries ?? []) as any[]).map((e) => ({ school: e.school, degree: e.degreeField ?? e.degree ?? "", dates: e.dates ?? "" })),
      // An education row's degree is a plain string, so every {text, facts}
      // claim in the Section is an extra line (CAT and JEE scores).
      extra: claimsOf(s ?? []).map((c) => c.text).join(" | ") || null,
    };
  };
  const skillsSection = sections.find((s) => s.type === "skills");
  const skillNames = new Map((portfolio.query("SELECT DISTINCT id, name FROM builder_skill").all() as { id: number; name: string }[]).map((s) => [s.id, s.name]));
  const skillSurvey = survey.find((v) => v.section === "Skills and Tools");
  return {
    builtAt,
    draft: drafts != null,
    bases: {
      india: { id: base.india.id, createdAt: base.india.created_at, path: base.india.path },
      international: { id: base.international.id, createdAt: base.international.created_at, path: base.international.path },
    },
    summary: claimsOf(sections.find((s) => s.type === "summary") ?? [])[0] ?? null,
    entries,
    education: { india: eduOf("india").rows, international: eduOf("international").rows },
    educationExtra: { india: eduOf("india").extra, international: eduOf("international").extra },
    skills: ((skillsSection?.groups ?? []) as any[]).map((g) => ({ label: g.label, items: g.items })),
    skillsLeftOut: (skillSurvey?.leftOut ?? []).map((l) => ({ name: skillNames.get(l.id) ?? `Skill #${l.id}`, reason: l.reason, who: deciderOf(l.reason) })),
    facts,
    needs,
    lines: Object.fromEntries(lines),
    drills: Object.fromEntries([...lines.values()].map((r) => [r.id, lineStatus(portfolio, r)])),
  };
}

// ---------- rendering ----------

// Clicking a bullet lights up the Workstreams its Facts come from.
const BULLET_SCRIPT = `document.querySelectorAll('.bullet').forEach(b => b.addEventListener('click', (ev) => {
  if (ev.target.closest('details')) return;
  const ids = (b.dataset.ws || '').split(' ').filter(Boolean);
  document.querySelectorAll('.ws, .bullet').forEach(x => x.classList.remove('lit'));
  b.classList.add('lit');
  ids.forEach(id => document.querySelectorAll('.ws[data-ws="' + id + '"]').forEach(w => w.classList.add('lit')));
  const first = ids.length && document.querySelector('.ws[data-ws="' + ids[0] + '"]');
  if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
}));
// Approve (#686): refuses while Your list holds items, asks first, then sends
// one prompt tagged 'approve', apart from the list's 'tracked-batch'. The ask
// is in the page (#703): Lavish's sandbox blocks browser pop-ups, so the first press
// arms the button for 5 seconds and a second press inside that time sends. The
// press carries the sha256 of both PDFs on the page and of each one's Selection
// JSON (APPROVE_PDFS, #783, #786), so finalize refuses a Draft changed after it.
const approveBtn = document.getElementById('approve');
let approveSent = false;
// After a list holding a Keep goes out, with Approve not pressed, say the Resume is unchanged (#1274).
window.afterListSent = (items) => {
  const note = document.getElementById('approve-note');
  if (!approveBtn || approveSent || !items.some(c => c.action === 'Keep')) return;
  const msg = 'Keep kept one change only. Your Resume is unchanged until you press Approve both versions.';
  if (note) note.textContent = msg;
  document.getElementById('sent').textContent += ' ' + msg;
};
let approveArmed = null;
if (approveBtn) approveBtn.addEventListener('click', () => {
  const note = document.getElementById('approve-note');
  if (list.length) { note.textContent = 'Your list holds ' + list.length + ' items: send or remove them first.'; return; }
  if (!approveArmed) {
    approveBtn.textContent = 'Click again to approve';
    approveArmed = setTimeout(() => { approveArmed = null; approveBtn.textContent = 'Approve both versions'; }, 5000);
    return;
  }
  clearTimeout(approveArmed);
  approveArmed = null;
  approveBtn.textContent = 'Approve both versions';
  if (window.lavish) {
    window.lavish.queuePrompt('Approve both versions (India and international) of this Draft.', { tag: 'approve', text: 'Approve both versions', data: { pdfs: APPROVE_PDFS, lines: APPROVE_LINES, pressedAt: new Date().toISOString() } });
    window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
  }
  approveSent = true;
  note.textContent = 'Approval sent.';
});`;

function workstreamCard(w: WorkstreamView, d: ReviewData, section: string): string {
  const reason = w.lastChoice
    ? `<div class="text-xs">Last review: <b>${esc(w.lastChoice.status)}</b> · ${esc(w.lastChoice.reason)} ${whoBadge(w.lastChoice.who)}</div>`
    : w.status === "in"
      ? ""
      : `<div class="text-xs opacity-70">Reason it's ${w.status === "out" ? "out" : "mostly out"}: none recorded yet</div>`;
  const needs = w.facts.flatMap((f) => d.facts[f]?.needs ?? []);
  return `<div class="card card-border bg-base-100 ws" data-ws="${w.id}"><div class="card-body p-3 gap-1">
  <div class="flex flex-wrap items-center gap-2"><b>${esc(w.name)}</b>
    <span class="badge badge-sm ${badge[w.status]}">${w.status === "in" ? "In" : w.status === "partly" ? "Partly" : "Out"}</span>
    <span class="text-xs opacity-70">${w.usedCount} of ${w.facts.length} Facts used${w.bullets.length ? " · bullet " + w.bullets.map((b) => b + 1).join(", ") : ""}</span></div>
  ${w.summary ? `<div class="text-xs opacity-80">${esc(w.summary)}</div>` : ""}
  <div>${needTags(needs)}</div>
  ${reason}
  ${actPanel(`ws-${w.id}`, w.name, section)}
  ${lazyFacts(`All ${w.facts.length} Facts`, w.facts.map((f) => factRow(d.facts[f], section)).join(""))}
</div></div>`;
}

// A line's working (#813): a fold-out box with its Line evidence, tagged
// "no result yet" or "estimated", the two things score sites mark down. A line
// with neither a record nor a Fact gets a red mark; Approve stays open.
// A record from another Experience counts as none. The Approve press carries
// only the records drawn here (shownLines).
const recordOf = (b: Claim, experienceId: number, d: ReviewData) => {
  const r = d.lines?.[lineKey(b.text)];
  return r && r.experienceId === experienceId ? r : undefined;
};
export function shownLines(d: ReviewData): ShownLine[] {
  return d.entries.flatMap((e) => e.bullets.map((b) => recordOf(b, e.experienceId, d)).filter((r) => r != null).map((r) => ({ id: r.id, sha256: workingHash(r) })));
}
export function lineWorking(b: Claim, experienceId: number, d: ReviewData): string {
  const r = recordOf(b, experienceId, d);
  if (!r) return b.facts.length ? "" : `<span class="badge badge-xs badge-error">no record or Fact</span>`;
  const tags = (r.result ? "" : `<span class="badge badge-xs badge-neutral">no result yet</span> `) + (r.precision === "estimated" ? `<span class="badge badge-xs badge-warning">estimated</span> ` : "");
  const st = d.drills?.[r.id];
  const drill = st?.drill
    ? `<span class="badge badge-xs ${st.drill.decision === "hold" ? "badge-success" : st.drill.decision ? "badge-error" : "badge-info"}">drilled: ${st.drill.decision ?? st.drill.grade + ", your call"}</span> `
    : `<span class="badge badge-xs badge-ghost">not drilled</span> `;
  const recompute = r.result == null ? "" : st?.recompute
    ? `<span class="badge badge-xs ${st.recompute.matches ? "badge-success" : "badge-error"}">recompute ${st.recompute.matches ? "matches" : "differs: no number"}</span> `
    : `<span class="badge badge-xs badge-ghost">not recomputed</span> `;
  const counts = r.beforeN != null ? `<div><b>Cases:</b> ${r.beforeN} before, ${r.afterN} after</div>` : "";
  return `${tags}${drill}${recompute}<details class="text-xs working"><summary class="cursor-pointer">Working · ${r.precision ?? "scope only"} · ${r.confirmedAt ? "confirmed " + esc(ist(r.confirmedAt)) : "not confirmed yet"}</summary>
  <div class="pl-3 space-y-1 font-sans">${r.result ? `<div><b>Result:</b> ${esc(r.result)}</div>` : ""}<div><b>Source:</b> ${esc(r.source)}</div><div><b>Method:</b> ${esc(r.method)}</div>${counts}<div><b>My part vs the team:</b> ${esc(r.myPart)} · ${esc(r.ownership)}</div></div></details>`;
}

function entryBlock(e: EntryView, d: ReviewData): string {
  const head = `<h3 class="font-bold">${esc(e.org)}${e.title ? ` <span class="font-normal opacity-70">· ${esc(e.title)}</span>` : ""}
    ${e.leftOutReason ? `<span class="badge badge-error badge-sm">Left off the page</span>` : `<span class="badge badge-success badge-sm">On the page</span>`}</h3>
    ${e.leftOutReason ? `<div class="text-sm">Reason: ${esc(e.leftOutReason.reason)} ${whoBadge(e.leftOutReason.who)}</div>${actPanel(`exp-${e.experienceId}`, e.org, e.section)}` : ""}`;
  const bullets = e.bullets.length
    ? `<div class="font-serif text-sm space-y-1">${e.bullets
        .map((b, i) => `<div class="bullet p-1 rounded cursor-pointer hover:bg-base-200" data-lavish-action data-ws="${e.workstreams.filter((w) => w.bullets.includes(i)).map((w) => w.id).join(" ")}">• ${esc(b.text)} ${needTags(b.facts.flatMap((f) => d.facts[f]?.needs ?? []))}${lineWorking(b, e.experienceId, d)}${actPanel(`bullet-${e.experienceId}-${i}`, `${e.org} bullet ${i + 1}`, e.section)}</div>`)
        .join("")}</div>`
    : `<div class="text-sm opacity-70">No bullets on the page.</div>`;
  return `<section class="card bg-base-100"><div class="card-body gap-2">${head}
  <div class="grid lg:grid-cols-2 gap-3"><div><div class="text-xs font-bold opacity-60 mb-1">ON THE RESUME</div>${bullets}</div>
  <div class="space-y-2"><div class="text-xs font-bold opacity-60">WORKSTREAMS · ${e.workstreams.length}</div>${e.workstreams.map((w) => workstreamCard(w, d, e.section)).join("")}</div></div>
</div></section>`;
}

// A Resume PDF as the Resume tab shows it: each page as a PNG data URI, so it
// reads exactly as printed (pdftoppm, from poppler-utils), and the file itself
// for its Download button. builtAt is the PDF's file time, shown beside its
// code (build.ts fingerprint()), so the reviewer can match the drafts on the
// page to the codes reported in chat (#765).
export interface Printed {
  pages: string[];
  file: { name: string; data: string; sha256: string; builtAt?: string; json: { name: string; sha256: string } };
}
export function printed(pdf: string): Printed {
  return { pages: pdfPages(pdf), file: printedFile(pdf) };
}
export function printedFile(pdf: string): Printed["file"] {
  const json = pdf.replace(/\.pdf$/, ".json");
  return { name: basename(pdf), data: `data:application/pdf;base64,${readFileSync(pdf).toString("base64")}`, sha256: sha256File(pdf), builtAt: statSync(pdf).mtime.toISOString(), json: { name: basename(json), sha256: sha256File(json) } };
}
function pdfPages(pdf: string): string[] {
  const dir = mkdtempSync(join(tmpdir(), "review-pdf-"));
  try {
    const run = Bun.spawnSync(["pdftoppm", "-png", "-r", "110", pdf, join(dir, "p")]);
    if (run.exitCode !== 0) throw new Error(`pdftoppm failed on ${pdf}: ${run.stderr.toString()}`);
    return readdirSync(dir).sort().map((f) => `data:image/png;base64,${readFileSync(join(dir, f)).toString("base64")}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The Changes tab: each line the Draft changed, moved, added or removed, before
// beside after, with its own act panel so the job seeker keeps or reverts it.
const OUTCOME = { Kept: ["✓ Kept", "badge-success"], Reverted: ["↺ Reverted", "badge-error"], Rewritten: ["✎ Rewritten", "badge-info"], Answered: ["💬 Answered", "badge-neutral"] } as const;
function changesTab(changes: Record<Market, Change[]>, outcomes?: Outcomes): string {
  const same = JSON.stringify(changes.india) === JSON.stringify(changes.international);
  const KIND = { changed: ["Changed", "badge-warning"], moved: ["Moved", "badge-info"], added: ["Added", "badge-success"], removed: ["Removed", "badge-error"] } as const;
  const where = (x?: { pos: number }) => (x ? (x.pos ? `#${x.pos}` : "title bar") : "");
  const table = (m: Market, list: Change[]) => {
    if (!list.length) return `<div class="opacity-70">No changes.</div>`;
    let group = "";
    return list.map((c, i) => {
      const [name, cls] = KIND[c.kind];
      const diff = c.kind === "changed" ? wordDiff(c.before!.text, c.after!.text) : { before: esc(c.before?.text ?? ""), after: esc(c.after?.text ?? "") };
      const head = c.group === group ? "" : `<h3 class="font-bold mt-3">${esc((group = c.group))}</h3>`;
      const label = `${c.group} ${where(c.after ?? c.before)}: ${name.toLowerCase()}`;
      const o = outcomes?.outcomes.find((x) => x.outcome !== "Reverted" && x.group === c.group && x.pos === (c.after ?? c.before)!.pos && (x.market === m || x.market === "both" || (same && x.market === "international")));
      const done = o ? `<span class="badge badge-sm ${OUTCOME[o.outcome][1]}">${OUTCOME[o.outcome][0]}</span>` : "";
      const reply = o ? `<div class="text-xs"><b>Claude:</b> ${esc(o.reply)}</div>` : "";
      return `${head}<div class="card bg-base-100"><div class="card-body p-3 gap-2 text-sm">
  <div class="flex gap-2 items-center"><span class="badge badge-sm ${cls}">${name}</span>${done}<span class="opacity-70">${where(c.before)}${c.before && c.after && where(c.before) !== where(c.after) ? " → " : ""}${c.before && c.after && where(c.before) === where(c.after) ? "" : where(c.after)}</span></div>
  <div class="grid md:grid-cols-2 gap-3"><div><div class="text-xs font-bold opacity-60">BEFORE</div><div class="font-serif">${diff.before || "<i class=opacity-60>not there</i>"}</div></div><div><div class="text-xs font-bold opacity-60">AFTER</div><div class="font-serif">${diff.after || "<i class=opacity-60>cut</i>"}</div></div></div>
  ${reply}
  ${actPanel(`change-${m}-${i}`, label, "Changes", { actions: ["Keep", "Revert", "Comment"], hint: "Keep keeps this one change only. Optional: why, or what to write instead" })}
</div></div>`;
    }).join("");
  };
  const sent = outcomes ? `<div class="text-sm opacity-70">Last list sent ${esc(ist(outcomes.sentAt))}: ${outcomes.sentCount} item${outcomes.sentCount === 1 ? "" : "s"}.</div>` : "";
  const reverted = (outcomes?.outcomes ?? []).filter((x) => x.outcome === "Reverted");
  const fold = reverted.length
    ? `<details class="mt-4"><summary class="cursor-pointer font-bold">Reverted (${reverted.length})</summary>${reverted.map((x) => `<div class="card bg-base-100 mt-2"><div class="card-body p-3 gap-1 text-sm"><div><span class="badge badge-sm ${OUTCOME.Reverted[1]}">${OUTCOME.Reverted[0]}</span> ${esc(x.group)} #${x.pos}${x.market === "both" ? "" : ` · ${x.market}`}</div>${x.text ? `<div class="font-serif">${esc(x.text)}</div>` : ""}<div class="text-xs"><b>Claude:</b> ${esc(x.reply)}</div></div></div>`).join("")}</details>`
    : "";
  const intro = `${sent}<div class="alert alert-info alert-soft text-sm"><span><b>Before</b> is the current Base Resume, <b>after</b> the new Draft. <del>Struck</del> words were removed, <ins>marked</ins> words added. Open <b>Act on this</b> on a change to keep or revert it, then send your list. <b>Keep</b> keeps that one change only: the Resume stays as it is until you press <b>Approve both versions</b> on the Resume tab, or type <code>approve &lt;code&gt; &lt;code&gt;</code> in the chat.</span></div>`;
  return same
    ? `${intro}<div class="text-xs font-bold opacity-60">INDIA AND INTERNATIONAL (the same changes)</div>${table("india", changes.india)}${fold}`
    : `${intro}<div class="text-xs font-bold opacity-60">INDIA</div>${table("india", changes.india)}<div class="text-xs font-bold opacity-60 mt-4">INTERNATIONAL</div>${table("international", changes.international)}${fold}`;
}

// fit (#1010): a Job's Fit check and its Suggestions. The page then opens on
// that Job's tab (fit-view.ts), which holds Apply / Skip and the one Approve
// button; every other tab stays as it was.
export function renderReviewPage(d: ReviewData, pages?: Record<Market, Printed>, changes?: Record<Market, Change[]>, outcomes?: Outcomes, fit?: FitView & { postingText?: string | null }): string {
  const tabs: [string, string, string][] = [];
  const approve = d.draft && pages ? `<div class="flex items-center gap-3 mb-3"><button type="button" id="approve" class="btn btn-success">Approve both versions</button><span id="approve-note" class="text-sm opacity-70"></span></div><div class="text-sm opacity-70 mb-3">Approve both versions: they become your Base Resume. Nothing else on this page changes it. The other way: type <code>approve &lt;code&gt; &lt;code&gt;</code> in the chat, with the two codes shown under the PDFs.</div>` : "";
  if (fit) tabs.push(["fit", fit.application.company, fitTab(d, fit, approve)]);
  if (pages) {
    const col = (m: Market, name: string) => `<div><div class="flex items-center gap-3 mb-1"><span class="text-xs font-bold opacity-60">${name}</span><a class="btn btn-sm btn-primary" href="${pages[m].file.data}" download="${esc(pages[m].file.name)}">Download PDF</a></div>${pages[m].file.builtAt ? `<div class="text-xs opacity-70 mb-2">Resume built ${esc(ist(pages[m].file.builtAt!))} · code ${esc(pages[m].file.sha256.slice(0, 8))}</div>` : ""}${pages[m].pages.map((src, i) => `<img src="${src}" alt="${name} Resume, page ${i + 1}" class="w-full shadow border border-base-300 bg-white mb-3">`).join("")}</div>`;
    tabs.push(["resume", "Resume", `<div class="card bg-base-100"><div class="card-body">${fit ? "" : approve}<div class="grid lg:grid-cols-2 gap-4">${col("india", "INDIA")}${col("international", "INTERNATIONAL")}</div></div></div>`]);
  }
  if (changes) tabs.push(["changes", `Changes (${changes.india.length})`, changesTab(changes, outcomes)]);
  const unanswered = d.needs.filter((n) => !n.answered);
  const strip = `<div class="alert alert-warning alert-soft text-sm"><span><b>Job needs nothing on the page answers (${unanswered.length}):</b> ${unanswered.map((n) => `<span class="badge badge-sm badge-outline">${esc(n.requirement)}</span>`).join(" ") || "none"}<br><span class="opacity-70">The needs list is under review in #234; tags may change.</span></span></div>`;
  const exp = d.entries.filter((e) => e.section === "Experience");
  const stats = exp.map((e) => {
    const all = e.workstreams.flatMap((w) => w.facts);
    const used = all.filter((f) => d.facts[f]?.used).length;
    return `<div class="stat"><div class="stat-title">${esc(e.org)}</div><div class="stat-value text-2xl">${used} / ${all.length}</div><div class="stat-desc">Facts used · ${e.workstreams.filter((w) => w.status === "out").length} of ${e.workstreams.length} Workstreams out</div></div>`;
  });
  tabs.push(["overview", "Overview", `<div class="stats stats-vertical md:stats-horizontal bg-base-100 w-full">${stats.join("")}</div>${strip}
    <div class="card bg-base-100"><div class="card-body text-sm"><b>How to use this page</b><ul class="list-disc pl-5">
    <li>The <b>Resume</b> tab shows both versions exactly as printed, each with a <b>Download PDF</b> button. Each tab after it is one part of the Resume. In Experience, the page as printed sits on the left; every Workstream (a piece of work and its Facts) on the right. Click a bullet to light up its Workstreams.</li>
    <li>Open <b>Act on this</b> on anything: bring it in, take it out, swap, reword, never use, or comment. Tap the <b>reach</b> chip when a comment is meant for more than that one item; left at <i>Claude picks</i>, I choose. <b>Add to my list</b> collects it; <b>Why?</b> asks me now.</li>
    <li>The <b>Your list</b> tab holds everything you've added. Press <b>Send my list</b> there, then <b>Send to Agent</b>.</li></ul>
    <div class="opacity-60 mt-1">Built ${esc(ist(d.builtAt))} from ${d.draft ? "the new Draft, compared with" : ""} Base Resume #${d.bases.india.id} (India) and #${d.bases.international.id} (international), approved ${esc(ist(d.bases.india.createdAt))}.</div></div></div>`]);
  tabs.push(["summary", "Summary", d.summary ? `<div class="card bg-base-100"><div class="card-body"><div class="font-serif">${esc(d.summary.text)}</div>${actPanel("summary", "Summary", "Summary")}${lazyFacts(`Its ${d.summary.facts.length} Facts`, d.summary.facts.map((f) => factRow(d.facts[f], "Summary")).join(""))}</div></div>` : "No Summary."]);
  tabs.push(["experience", "Experience", exp.map((e) => entryBlock(e, d)).join("")]);
  const eduRows = (m: Market) => d.education[m].map((r) => `<div><b>${esc(r.school)}</b> · ${esc(r.dates)}<br><i>${esc(r.degree)}</i></div>`).join("") + (d.educationExtra[m] ? `<div class="opacity-80">${esc(d.educationExtra[m])}</div>` : "");
  tabs.push(["education", "Education", `<div class="card bg-base-100"><div class="card-body"><div class="grid md:grid-cols-2 gap-3 font-serif text-sm">
    <div><div class="font-sans text-xs font-bold opacity-60">INDIA</div>${eduRows("india")}</div><div><div class="font-sans text-xs font-bold opacity-60">INTERNATIONAL</div>${eduRows("international")}</div></div>${actPanel("education", "Education lines", "Education")}</div></div>
    ${d.entries.filter((e) => e.section === "Education").map((e) => entryBlock(e, d)).join("")}`]);
  tabs.push(["leadership", "Leadership", d.entries.filter((e) => e.section === "Leadership & Activities").map((e) => entryBlock(e, d)).join("")]);
  tabs.push(["projects", "Projects", d.entries.filter((e) => e.section === "Projects and Papers").map((e) => entryBlock(e, d)).join("") || "None."]);
  tabs.push(["skills", "Skills", `<div class="card bg-base-100"><div class="card-body text-sm">${d.skills.map((g) => `<div><b>${esc(g.label)}:</b> ${g.items.map(esc).join(", ")}</div>`).join("")}${actPanel("skills", "Skills lines", "Skills")}</div></div>
    <div class="card bg-base-100"><div class="card-body text-sm"><b>Left off (${d.skillsLeftOut.length})</b><ul class="list-disc pl-5">${d.skillsLeftOut.map((s, i) => `<li><b>${esc(s.name)}</b>: ${esc(s.reason)} ${whoBadge(s.who)}${actPanel(`skill-out-${i}`, s.name, "Skills")}</li>`).join("")}</ul></div></div>`]);
  if (fit) tabs.push(["posting", "Posting", `<div class="card bg-base-100"><div class="card-body text-sm">${fit.postingText ? `<div class="whitespace-pre-wrap font-serif">${esc(fit.postingText)}</div>` : `<div class="opacity-70">No posting text was saved for this Share.</div>`}</div></div>`]);
  tabs.push(["list", "Your list (0)", listTab()]);


  return pageShell({
    title: fit ? `Review for ${fit.application.company}` : "Resume review",
    tabs,
    css: (fit ? FIT_CSS : "") + ".ws.lit{outline:3px solid var(--color-primary)}.bullet.lit{background:var(--color-base-200)}del{background:#fecaca;text-decoration:line-through}ins{background:#bbf7d0;text-decoration:none}",
    script: `const APPROVE_LINES = ${JSON.stringify(shownLines(d))};\nconst APPROVE_PDFS = ${JSON.stringify([pages?.india, pages?.international].filter(Boolean).map((p) => ({ name: p!.file.name, sha256: p!.file.sha256, json: p!.file.json }))).replace(/</g, "\\u003c")};\n${BULLET_SCRIPT}${fit ? DECIDE_SCRIPT(fit.application) + FIT_SCRIPT(fit.application) : ""}`,
    listKey: "review-list",
    listLabel: "Review list:",
    listPrompt: "Act on every item in my review list and report each ID: apply its action at its reach, and route each idea, pain point and critique.",
    whyPrompt: `'Why is "' + c.label + '" (' + c.section + ') in or out? Give the full reasoning: the job needs it answers, what it beat, which rule applied.'`,
  });
}

// A Fit check file read for the page: its Job, its Suggestions checked against
// the lines this Resume prints (a wrong one stops the build), the answers kept
// beside it, and each Suggestion's posting counts from the job-needs tally.
export function fitViewOf(portfolio: Database, nav: Database, path: string, d: ReviewData, content: Record<Market, unknown>): FitView & { postingText: string | null } {
  const file = JSON.parse(readFileSync(path, "utf8")) as FitFile & { suggestions?: Suggestion[]; checks?: Check[] };
  const f = fitData(portfolio, nav, file);
  const suggestions = file.suggestions ?? [];
  const international = versionDiffs(claimsOf(content.india), claimsOf(content.international));
  const problems = suggestionProblems(suggestions, file.fitCheck, printedLines(d, international));
  // builder_fact holds only confirmed Facts: a drafted line may cite nothing else (D8).
  const confirmed = new Set((portfolio.query("SELECT id FROM builder_fact").all() as { id: number }[]).map((r) => r.id));
  problems.push(...unconfirmedDraftFacts(suggestions, confirmed));
  if (problems.length) throw new Error("Suggestions: " + problems.join("; "));
  const t = tally(nav);
  return {
    application: f.application,
    fitCheck: file.fitCheck,
    suggestions,
    state: loadState(statePath(file.applicationId)),
    postingCounts: Object.fromEntries(suggestions.map((s) => [s.id, postingCounts(s.needs, t)])),
    skipReason: f.skipReason,
    warnings: f.warnings,
    international,
    pending: pendingChecks(portfolio, suggestions, file.checks ?? []),
    drafted: [...claimsOf(content.international), ...claimsOf(content.india)].map((c) => c.text).concat(
      ((content.international as any).sections as any[]).flatMap((s) => (s.entries ?? []).filter((e: any) => e.org && e.title).map((e: any) => `${e.org} | ${e.title}`))),
    left: f.entries.filter((e) => e.section === "left").map((e) => ({ requirement: e.entry.requirement, verdict: e.entry.verdict, facts: e.facts })),
    postingText: f.share.postingText,
  };
}

// The draft Facts the versions rest on, still unconfirmed, with whether each
// keeps the job seeker's own words (D15, D18). A confirmed one drops out.
export function pendingChecks(portfolio: Database, suggestions: Suggestion[], checks: Check[]): Record<number, { statement: string; own: boolean }> {
  const ids = [...new Set(suggestions.flatMap((s) => (s.variants ?? []).flatMap((v) => v.rests ?? [])))];
  const out: Record<number, { statement: string; own: boolean }> = {};
  for (const id of ids) {
    const r = portfolio.query("SELECT statement, status FROM fact WHERE id = ?").get(id) as { statement: string; status: string } | null;
    if (!r) throw new Error(`Fact ${id} does not exist`);
    if (r.status !== "confirmed") out[id] = { statement: r.statement, own: checks.find((c) => c.id === id)?.own ?? false };
  }
  return out;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  };
  const india = flag("--india");
  const international = flag("--international");
  if ((india == null) !== (international == null)) throw new Error("a Draft review needs both --india and --international");
  const outcomesFile = flag("--outcomes");
  const fitFile = flag("--fit");
  const out = args[0] ?? join(import.meta.dir, "..", "..", ".lavish", "resume-review.html");
  const portfolio = openDb(PORTFOLIO_DB, { readonly: true });
  const nav = openDb(NAVIGATOR_DB, { readonly: true });
  const drafts = india && international ? { india: JSON.parse(readFileSync(india, "utf8")), international: JSON.parse(readFileSync(international, "utf8")) } : undefined;
  const data = reviewData(portfolio, nav, undefined, drafts);
  mkdirSync(dirname(out), { recursive: true });
  const pdfOf = (m: Market) => (drafts ? (m === "india" ? india! : international!).replace(/\.json$/, ".pdf") : join(import.meta.dir, "..", "..", data.bases[m].path));
  const root = join(import.meta.dir, "..", "..");
  const changes = drafts && {
    india: resumeChanges(JSON.parse(readFileSync(join(root, data.bases.india.path.replace(/\.pdf$/, ".json")), "utf8")), drafts.india),
    international: resumeChanges(JSON.parse(readFileSync(join(root, data.bases.international.path.replace(/\.pdf$/, ".json")), "utf8")), drafts.international),
  };
  const outcomes = india ? loadOutcomes(outcomesFile ?? outcomesPath(india)) : undefined;
  const content = drafts ?? { india: contentOf(nav, data.bases.india.id), international: contentOf(nav, data.bases.international.id) };
  const fit = fitFile ? fitViewOf(portfolio, nav, fitFile, data, content) : undefined;
  writeFileSync(out, renderReviewPage(data, { india: printed(pdfOf("india")), international: printed(pdfOf("international")) }, changes, outcomes, fit));
  console.log(out);
}
