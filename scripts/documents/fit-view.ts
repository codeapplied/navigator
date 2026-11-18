// The one review page's first tab for a Job (#1010, D11 "Read the meaning"):
// the Resume as it prints, each weak line numbered, its note level beside it
// with the same number. A note reads the Job's line for what it means, counts
// the saved postings that ask the same, quotes what the job seeker said, and
// names the move a professional would make. Gaps get an "I did this" box (D6).
// Apply / Skip keep fit-page's prompt; Approve keeps the review page's (box 5).
import type { ReviewData } from "./review-page";
import { esc, factRow, jsStr, lazyFacts, type FactView } from "./page-parts";
import type { FitCheckEntry } from "./log";
import { pickedOf, SOURCES, stateOf, type StateFile, type Suggestion, type Variant } from "./suggestions";
import type { RepeatWarning } from "./fit-page";

export interface FitView {
  application: { id: number; company: string; jobTitle: string };
  fitCheck: FitCheckEntry[];
  suggestions: Suggestion[];
  state: StateFile;
  postingCounts: Record<string, string>; // by Suggestion id: "ownership 19 of 27 · ..."
  skipReason: string;
  warnings?: RepeatWarning[]; // needs left off in 3 Fit checks, this one included (ADR 0006)
  left?: { requirement: string; verdict: string; facts: FactView[] }[]; // backed by Facts, not printed (#237's Left off)
  international?: Record<string, string>; // India's wording -> the international version's, where they differ (D7)
  pending?: Record<number, { statement: string; own: boolean }>; // draft Facts the versions rest on (D15, D18)
}

// A draft Fact beside the version resting on it (D15): its sentence, and a
// check of its own when it is reworded or inferred (D18).
function factCheck(id: number, v: FitView): string {
  const f = v.pending?.[id];
  if (!f) return `<div class="text-xs text-success">✓ Fact ${id} confirmed</div>`;
  const own = f.own ? `<span class="badge badge-xs badge-ghost">your words: confirms with the others at the top</span>` : `<span class="badge badge-xs badge-warning">reworded: check it</span>`;
  return `<div class="factcheck text-xs p-1 rounded bg-base-200 mt-1" data-fact="${id}">I wrote down: <i>${esc(f.statement)}</i> ${own}
    <div class="flex flex-wrap gap-1 mt-1"><button type="button" class="btn btn-xs btn-success" data-check="confirm">Confirm</button><button type="button" class="btn btn-xs" data-check="fix">Fix</button><button type="button" class="btn btn-xs" data-check="drop">Drop</button></div>
    <div class="hidden fixbox"><textarea class="textarea textarea-xs w-full" placeholder="The right wording, in your words"></textarea><button type="button" class="btn btn-xs btn-primary mt-1 fixsend">Send</button></div><span class="checkmsg opacity-70"></span></div>`;
}

// Each line where the two versions differ, India's wording to the international
// one, read in the same order from both Selections (claimsOf).
export function versionDiffs(india: { text: string }[], international: { text: string }[]): Record<string, string> {
  return Object.fromEntries(india.map((c, i) => [c.text, international[i]?.text]).filter(([a, b]) => b != null && a !== b));
}

// Every line printed on the Resume, word for word: what a Suggestion may point
// at. An entry's heading (its org) counts, for a Suggestion that adds proof under it.
export function printedLines(d: ReviewData, international: Record<string, string> = {}): string[] {
  const india = [
    ...(d.summary ? [d.summary.text] : []),
    ...d.entries.filter((e) => e.onPage).flatMap((e) => [e.org, ...e.bullets.map((b) => b.text)]),
    ...d.skills.map(skillLine),
  ];
  return [...india, ...india.flatMap((t) => (international[t] ? [international[t]] : []))];
}
const skillLine = (g: { label: string; items: string[] }) => `${g.label}: ${g.items.join(", ")}`;

const ORDER = ["Experience", "Projects and Papers", "Education", "Leadership & Activities"];
type Hits = Map<string, { n: number; s: Suggestion }[]>;

function paper(d: ReviewData, hits: Hits, v: FitView): string {
  // Which of the Job's lines a printed line answers: the Fit check entries citing one of its Facts.
  const answers = (facts: number[]) => v.fitCheck.filter((e) => e.facts.some((f) => facts.includes(f))).map((e) => e.requirement);
  let lineNo = 0;
  // One line may carry several Suggestions: each number shows on it, and each picked version under it.
  const line = (text: string, kind: "bullet" | "text" | "heading", facts: number[] | null, label = esc(text)) => {
    const hs = hits.get(text) ?? [];
    const tags = hs.map((h) => `<span class="num badge badge-warning font-sans font-bold mr-1">${h.n}</span>`).join("");
    const drafts = hs.map((h) => {
      const st = stateOf(v.state, h.s.id), i = pickedOf(v.state, h.s.id);
      const pick = i != null ? h.s.variants?.[i] : undefined;
      return pick && (st === "picked" || st === "confirmed")
        ? `<div class="drafted mt-1 px-2 py-1 rounded bg-success/15 border-l-4 border-success font-sans text-sm font-normal">${h.n} · ${st === "confirmed" ? "✓ confirmed" : "your pick, not yet confirmed"}: ${esc(pick.text)} <span class="opacity-60 text-xs">· ${SOURCES[pick.source]}</span></div>`
        : "";
    }).join("");
    const weak = hs.some((h) => ["open", "asked", "picked"].includes(stateOf(v.state, h.s.id)));
    const cls = kind === "bullet" ? "pl-4 -indent-3" : kind === "heading" ? "text-sm font-bold mt-1" : "";
    const other = v.international?.[text] ? `<div class="text-xs font-sans font-normal opacity-60">International version: ${esc(v.international[text])}</div>` : "";
    // Lines with Facts say which Job lines they answer; headings and Skills lines carry no Facts, so no chip.
    const reqs = facts ? answers(facts) : null;
    const chip = reqs == null ? "" : reqs.length
      ? `<span class="badge badge-xs badge-success badge-outline font-sans ml-1" title="${esc(reqs.join(" · "))}">answers ${reqs.length} Job line${reqs.length > 1 ? "s" : ""}</span>`
      : `<span class="badge badge-xs badge-ghost font-sans ml-1">answers none of this Job's lines</span>`;
    const n = ++lineNo;
    const plus = `<button type="button" class="btn btn-ghost btn-xs font-sans plus" title="Start a note on this line">+</button><div class="hidden linebox font-sans font-normal text-xs mt-1 p-2 rounded bg-base-200" data-line="${esc(text)}" data-no="${n}">
      <div class="flex flex-wrap gap-2">${["Reword", "Move up", "Move down", "Cut", "Comment"].map((a) => `<label class="flex items-center gap-1"><input type="radio" class="radio radio-xs" name="l-${n}" value="${a}"${a === "Comment" ? " checked" : ""}>${a}</label>`).join("")}</div>
      <textarea class="textarea textarea-xs w-full mt-1" placeholder="Your note: what to change, or why. A cut still waits for your confirm."></textarea><button type="button" class="btn btn-xs btn-primary mt-1 linesend">Send</button><span class="linemsg ml-2 opacity-70"></span></div>`;
    return `<div class="line rounded px-1 ${cls} ${weak ? "bg-warning/20 cursor-pointer" : ""} ${reqs && !reqs.length ? "text-base-content/60" : ""}"${hs.length ? ` data-ss="${hs.map((h) => h.s.id).join(" ")}"` : ""}>${kind === "bullet" ? "• " : ""}${tags}${label}${chip}${plus}${other}${drafts}</div>`;
  };
  const head = (t: string) => `<div class="mt-3 font-bold tracking-wide border-b border-base-300">${esc(t.toUpperCase())}</div>`;
  const parts: string[] = [];
  if (d.summary) parts.push(head("Summary"), line(d.summary.text, "text", d.summary.facts));
  for (const section of ORDER) {
    const es = d.entries.filter((e) => e.onPage && e.section === section);
    if (section === "Education") {
      parts.push(head("Education"));
      d.education.international.forEach((r, i) => {
        const india = d.education.india[i];
        parts.push(`<div class="text-sm"><b>${esc(r.school)}</b> | ${esc(r.dates)}<br>${esc(r.degree)}${india && india.degree !== r.degree ? `<div class="text-xs font-sans opacity-60">India version: ${esc(india.degree)}</div>` : ""}</div>`);
      });
      const [gi, ii] = [d.educationExtra.international, d.educationExtra.india];
      if (gi) parts.push(`<div class="text-sm">${esc(gi)}${ii && ii !== gi ? `<div class="text-xs font-sans opacity-60">India version: ${esc(ii)}</div>` : ""}</div>`);
      continue;
    }
    if (!es.length) continue;
    parts.push(head(section));
    for (const e of es) parts.push(line(e.org, "heading", null, `${esc(e.org)}${e.title ? ` | <span class="font-normal">${esc(e.title)}</span>` : ""}`), ...e.bullets.map((b) => line(b.text, "bullet", b.facts)));
  }
  if (d.skills.length) parts.push(head("Skills"), ...d.skills.map((g) => line(skillLine(g), "text", null)));
  return parts.join("");
}

function note(s: Suggestion, n: number, v: FitView): string {
  const st = stateOf(v.state, s.id), picked = pickedOf(v.state, s.id);
  const status = {
    open: `<span class="badge badge-warning badge-sm">weak spot</span>`,
    asked: s.variants?.length ? `<span class="badge badge-info badge-sm">pick a version</span>` : `<span class="badge badge-info badge-sm">Claude is writing versions</span>`,
    fine: `<span class="badge badge-ghost badge-sm">line stays as it is</span>`,
    untrue: `<span class="badge badge-ghost badge-sm">not true: nothing claimed</span>`,
    picked: `<span class="badge badge-info badge-sm">picked: confirm?</span>`,
    confirmed: `<span class="badge badge-success badge-sm">confirmed: goes into the rebuild</span>`,
    undone: `<span class="badge badge-ghost badge-sm">undone: line stays as it is</span>`,
  }[st];
  const rec = s.rec === "change" ? `<span class="badge badge-sm badge-success badge-outline">Claude: change it</span>` : `<span class="badge badge-sm badge-ghost">Claude: leave it</span>`;
  const btn = (answer: string, label: string, cls = "", extra = "") => `<button type="button" class="btn btn-xs ${cls}" data-answer="${answer}"${extra}>${label}</button>`;
  // The four answers (D13), while nothing is picked or confirmed.
  const four = btn("versions", "Show me versions", "btn-success") + btn("fine", "The line is fine") + btn("did", "Here's what I did") + btn("untrue", "Not true, don't claim it");
  const pickedV = picked != null ? s.variants?.[picked] : undefined;
  const buttons = st === "confirmed" ? btn("undo", "Undo")
    : st === "picked" ? (pickedV?.source === "fact" ? btn("confirm", "Confirm this version", "btn-success") : `<span class="text-xs opacity-70">This version waits for your Read-back before it can be confirmed.</span>`) + btn("undo", "Undo") + btn("did", "Here's what I did")
    : four;
  // Claude's pick shows pre-picked until the job seeker answers (D16).
  const unanswered = ["open", "asked", "fine", "undone"].includes(st);
  const best = s.rec === "change" && s.variants?.length ? (s.best ?? 0) : undefined;
  const shown = unanswered ? best : picked;
  const ready = (x: Variant) => x.source === "fact" && (x.rests ?? []).every((id) => !v.pending?.[id]);
  const versions = (s.variants ?? []).map((x, i) => `<div class="p-2 rounded border ${i === shown && st !== "untrue" ? "border-success bg-success/10" : "border-base-300"} variant">
    <div class="text-xs opacity-70">Version ${i + 1} · ${SOURCES[x.source]}${i === best && unanswered ? ` · <b>Claude's pick</b>` : ""}</div><div class="font-serif">${esc(x.text)}</div>
    ${x.basis ? `<div class="text-xs opacity-60">Rests on: ${esc(x.basis)}</div>` : `<div class="text-xs opacity-60">Facts ${x.facts.join(", ")}</div>`}
    ${(x.rests ?? []).map((id) => factCheck(id, v)).join("")}
    ${st !== "confirmed" && st !== "untrue" ? (i === best && unanswered && ready(x) ? btn("confirm", "Confirm Claude's pick", "btn-success mt-1", ` data-variant="${i}"`) : btn("pick", i === best && unanswered ? "Use Claude's pick" : "Use this one", "btn-outline mt-1", ` data-variant="${i}"`)) : ""}</div>`).join("");
  return `<div class="card bg-base-100 shadow-sm note absolute left-0 right-0 ${["fine", "untrue", "undone", "confirmed"].includes(st) ? "opacity-70" : ""}" data-s="${s.id}" data-n="${n}"><div class="card-body p-3 gap-1 text-sm">
  <div class="flex flex-wrap gap-1 items-center"><span class="num badge badge-warning font-bold">${n}</span>${status}${rec}</div>
  ${s.asked ? `<div class="text-xs"><b>You asked:</b> <q>${esc(s.asked)}</q></div>` : ""}${s.requirement ? `<div class="text-xs opacity-70">Job says: <q>${esc(s.requirement)}</q></div>` : ""}
  <div><b>Why it falls short:</b> ${esc(s.why)}</div>
  <div><b>What it means:</b> ${esc(s.means)}</div>
  ${v.postingCounts[s.id] ? `<div class="text-xs"><b>Across your saved postings:</b> ${esc(v.postingCounts[s.id])}</div>` : ""}
  ${s.said ? `<div class="text-xs"><b>You said:</b> ${esc(s.said)}</div>` : ""}
  <div class="mt-1 p-2 rounded bg-base-200"><span class="badge badge-sm badge-primary">${esc(s.move)}</span> <b>A professional would:</b> ${esc(s.pro)}</div>
  ${versions ? `<details class="versions"${st === "asked" || st === "picked" || best != null ? " open" : ""}><summary class="cursor-pointer text-xs font-bold">${s.variants!.length} versions of a better line</summary><div class="space-y-1 mt-1">${versions}</div></details>` : ""}
  <div class="flex flex-wrap gap-1 mt-1">${buttons}</div>
  <div class="hidden notebox"><textarea class="textarea textarea-xs w-full" placeholder="What you did, in your words. It goes to a Read-back before it becomes a Fact."></textarea><button type="button" class="btn btn-xs btn-primary mt-1 notesend">Send</button></div>
  <div class="sent text-xs opacity-70"></div>
</div></div>`;
}

function gapBox(req: string, i: number, v: FitView): string {
  const kept = v.state.gaps.filter((g) => g.requirement === req);
  return `<div class="p-2 rounded bg-base-100 text-sm gap" data-req="${esc(req)}"><div>✗ ${esc(req)}</div>
  ${kept.map((g) => `<div class="text-xs opacity-70">You noted: ${esc(g.note)} · waiting for a Read-back</div>`).join("")}
  <label class="flex items-center gap-2 mt-1"><input type="checkbox" class="checkbox checkbox-xs did" id="did-${i}">I did this</label>
  <div class="hidden didbox mt-1"><textarea class="textarea textarea-xs w-full" placeholder="What you did. It comes to the chat and becomes a Fact only after you confirm it in a Read-back."></textarea><button type="button" class="btn btn-xs btn-primary mt-1 didsend">Send</button><span class="text-xs opacity-70 ml-2 didmsg"></span></div></div>`;
}

// A need the Portfolio backs but the Resume leaves off, with its Facts (#237's Left off tab).
function leftNeed(e: FitCheckEntry, v: FitView): string {
  const facts = v.left?.find((l) => l.requirement === e.requirement)?.facts ?? [];
  const list = facts.length ? lazyFacts(`${facts.length} Fact${facts.length > 1 ? "s" : ""} behind it`, facts.map((f) => factRow(f, "Fit check", { labels: { in: "On the base", out: "Off the base" }, act: { actions: ["Comment"], reaches: ["this need", "every Fit check (a rule)"] } })).join("")) : "";
  return `<div><blockquote class="font-serif border-l-4 border-primary pl-2">${esc(e.requirement)}</blockquote><span class="badge badge-sm badge-outline">${esc(e.verdict)}</span>${list}</div>`;
}

function ownChecks(v: FitView): string {
  const own = Object.entries(v.pending ?? {}).filter(([, f]) => f.own);
  const risky = Object.values(v.pending ?? {}).filter((f) => !f.own).length;
  if (!own.length && !risky) return "";
  return `<div class="alert alert-info alert-soft text-sm owncheck" data-facts="${own.map(([id]) => id).join(" ")}"><div><b>I wrote down ${own.length} thing${own.length === 1 ? "" : "s"} you told me, in your own words.</b> <ul class="list-disc pl-5">${own.map(([, f]) => `<li>${esc(f.statement)}</li>`).join("")}</ul>
  ${own.length ? `<button type="button" class="btn btn-sm btn-success mt-1 confirmown">Confirm all ${own.length}</button>` : ""} <span class="ownmsg text-xs opacity-70">${risky ? `${risky} reworded one${risky === 1 ? "" : "s"} wait${risky === 1 ? "s" : ""} for a check beside ${risky === 1 ? "its" : "their"} version.` : ""}</span></div></div>`;
}

export function fitTab(d: ReviewData, v: FitView, approve: string): string {
  // Numbers follow the Resume's reading order, so 1 is the first weak line down the page.
  // A Suggestion on the international wording sits on the line India prints.
  const onPage = new Map(Object.entries(v.international ?? {}).map(([india, intl]) => [intl, india]));
  const at = (s: Suggestion) => onPage.get(s.line) ?? s.line;
  const order = printedLines(d);
  const numbered = [...v.suggestions].sort((a, b) => order.indexOf(at(a)) - order.indexOf(at(b))).map((s, i) => ({ n: i + 1, s }));
  const hits: Hits = new Map();
  for (const h of numbered) hits.set(at(h.s), [...(hits.get(at(h.s)) ?? []), h]);
  const count = (f: (e: FitCheckEntry) => boolean) => v.fitCheck.filter(f).length;
  const a = v.application;
  const gaps = v.fitCheck.filter((e) => e.verdict === "gap").map((e) => e.requirement);
  const left = v.fitCheck.filter((e) => e.verdict !== "gap" && !e.onBase);
  return `<div class="flex flex-wrap items-center gap-2 bg-base-100 rounded p-2"><b>${esc(a.company)} · ${esc(a.jobTitle)}</b>
  <span class="badge badge-success">${count((e) => e.verdict === "direct" && e.onBase)} strong</span><span class="badge badge-warning">${count((e) => e.verdict !== "direct" && e.verdict !== "gap" && e.onBase)} weak</span><span class="badge badge-error">${gaps.length} gaps</span><span class="badge badge-ghost">${left.length} not on the Resume</span>
  <span class="grow"></span><button type="button" id="apply" class="btn btn-primary btn-sm">Apply</button><button type="button" id="skip" class="btn btn-sm">Skip</button>
  <input id="reason" class="input input-sm w-48" placeholder="Why skip? (shown on a Skip)" value="${esc(v.skipReason)}"></div>
  ${v.warnings?.length ? `<div class="alert alert-warning alert-soft text-sm"><span><b>Left off in 3 Fit checks: the Base Resume may need a rebuild.</b><ul class="list-disc pl-5">${v.warnings.map((w) => `<li>${esc(w.requirement)} <span class="opacity-70">· also ${w.earlier.map((e) => esc(`${e.company} (${e.jobTitle})`)).join(", ")}</span></li>`).join("")}</ul><span class="opacity-70">A yes to a Suggestion starts the rebuild; Approve stays the final yes (D5).</span></span></div>` : ""}
  <div id="chosen" class="text-xs opacity-70">Apply means go and fill the form; the Job counts as applied only when it is submitted.</div>
  ${approve}
  ${ownChecks(v)}
  <div class="grid grid-cols-[1fr_22rem] gap-3"><div class="bg-white rounded shadow p-5 font-serif text-[13px] leading-snug">${paper(d, hits, v)}</div>
  <div class="relative margin">${numbered.map(({ n, s }) => note(s, n, v)).join("")}</div></div>
  ${gaps.length ? `<h3 class="font-bold">Gaps</h3><div class="grid md:grid-cols-2 gap-2">${gaps.map((g, i) => gapBox(g, i, v)).join("")}</div>` : ""}
  ${left.length ? `<details class="bg-base-100 rounded p-2 text-sm"><summary class="cursor-pointer">Not on the Resume (${left.length}): backed by your Facts, left off</summary><div class="space-y-2 mt-2">${left.map((e) => leftNeed(e, v)).join("")}</div></details>` : ""}`;
}

// The tab's script: answers and Gap notes go to the chat at once (no list to
// send); each note sits level with its line; hovering one outlines both.
export const FIT_SCRIPT = (a: FitView["application"]) => `
const COMPANY = ${jsStr(a.company)}, APP = ${a.id};
const ASK = { versions: 'show me versions of a better line (D12)', fine: 'the line is fine', did: "here's what I did", untrue: "not true, don't claim it", pick: 'use version ', confirm: 'confirm the picked version', undo: 'undo: keep the original line' };
function send(card, answer, extra) {
  const id = card.dataset.s, say = ASK[answer] + (answer === 'pick' ? (extra.variant + 1) : '') + (extra.note ? ': ' + extra.note : '');
  if (window.lavish) {
    window.lavish.queuePrompt('Suggestion ' + id + ' (' + card.dataset.n + ') for ' + COMPANY + ' (Application #' + APP + '): ' + say + '. Record it with suggestions.ts answer, then rebuild the page.', { tag: 'suggestion', text: 'Suggestion ' + card.dataset.n + ': ' + answer, element: card, data: Object.assign({ applicationId: APP, id, answer }, extra) });
    window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
  }
  card.querySelectorAll('[data-answer]').forEach(x => x.disabled = true);
  card.querySelector('.sent').textContent = 'Sent: ' + say + '. The page updates when Claude has recorded it.';
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('.note [data-answer]');
  if (b) {
    const card = b.closest('.note');
    if (b.dataset.answer === 'did') { card.querySelector('.notebox').classList.remove('hidden'); return; }
    send(card, b.dataset.answer, b.dataset.answer === 'pick' ? { variant: Number(b.dataset.variant) } : {});
    return;
  }
  const ns = ev.target.closest('.notesend');
  if (ns) {
    const card = ns.closest('.note'), note = card.querySelector('.notebox textarea').value.trim();
    if (note) send(card, 'did', { note });
    return;
  }
  const ck = ev.target.closest('[data-check]');
  if (ck) {
    const box = ck.closest('.factcheck'), action = ck.dataset.check;
    if (action === 'fix') { box.querySelector('.fixbox').classList.remove('hidden'); return; }
    checkFacts([Number(box.dataset.fact)], action, '', box);
    return;
  }
  const fx = ev.target.closest('.fixsend');
  if (fx) {
    const box = fx.closest('.factcheck'), text = box.querySelector('textarea').value.trim();
    if (text) checkFacts([Number(box.dataset.fact)], 'fix', text, box);
    return;
  }
  const co = ev.target.closest('.confirmown');
  if (co) {
    const box = co.closest('.owncheck');
    checkFacts(box.dataset.facts.split(' ').map(Number), 'confirm', '', box);
    return;
  }
  const plus = ev.target.closest('.plus');
  if (plus) { plus.nextElementSibling.classList.toggle('hidden'); return; }
  const ls = ev.target.closest('.linesend');
  if (ls) {
    const box = ls.closest('.linebox'), note = box.querySelector('textarea').value.trim(), action = (box.querySelector('input[type=radio]:checked') || {}).value || 'Comment';
    if (!note && action === 'Comment') { box.querySelector('.linemsg').textContent = 'Write your note first.'; return; }
    if (window.lavish) {
      window.lavish.queuePrompt('Line ' + box.dataset.no + ' on the ' + COMPANY + ' Resume (Application #' + APP + '): ' + action + (note ? ': ' + note : '') + '. The line: "' + box.dataset.line + '". Act on it as a Suggestion: nothing changes until I confirm (D3, D14).', { tag: 'line-note', text: action + ': line ' + box.dataset.no, element: box, data: { applicationId: APP, line: box.dataset.line, action, note } });
      window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
    }
    box.querySelector('.linemsg').textContent = 'Sent.';
    return;
  }
  const s = ev.target.closest('.didsend');
  if (s) {
    const g = s.closest('.gap'), note = g.querySelector('textarea').value.trim();
    if (!note) { g.querySelector('.didmsg').textContent = 'Write what you did first.'; return; }
    if (window.lavish) {
      window.lavish.queuePrompt('Gap for ' + COMPANY + ' (Application #' + APP + '): I did this. "' + g.dataset.req + '": ' + note + '. Keep it with suggestions.ts gap; it becomes a Fact only through a Read-back (D6).', { tag: 'gap-did', text: 'I did this: ' + g.dataset.req, element: g, data: { applicationId: APP, requirement: g.dataset.req, note } });
      window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
    }
    g.querySelector('.didmsg').textContent = 'Sent.';
    return;
  }
  const l = !ev.target.closest('.linebox') && ev.target.closest('.line[data-ss]');
  if (l) { const n = document.querySelector('.note[data-s="' + l.dataset.ss.split(' ')[0] + '"]'); n && n.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
});
document.querySelectorAll('.did').forEach(k => k.addEventListener('change', () => k.closest('.gap').querySelector('.didbox').classList.toggle('hidden', !k.checked)));
// What I wrote down, checked from the page: a Read-back underneath (D15).
function checkFacts(facts, action, text, box) {
  if (window.lavish) {
    window.lavish.queuePrompt('Check for ' + COMPANY + ' (Application #' + APP + '): ' + action + ' Fact ' + facts.join(', ') + (text ? ': ' + text : '') + '. Apply it as a Read-back (apply-readback.ts), then rebuild the page.', { tag: 'fact-check', text: action + ': Fact ' + facts.join(', '), element: box, data: { applicationId: APP, facts, action, text } });
    window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
  }
  box.querySelectorAll('button').forEach(x => x.disabled = true);
  const m = box.querySelector('.checkmsg, .ownmsg'); if (m) m.textContent = 'Sent: ' + action + '. The page updates when Claude has applied it.';
}
function placeNotes() {
  for (const col of document.querySelectorAll('.margin')) {
    let next = 0;
    for (const c of col.querySelectorAll('.note')) {
      const l = document.querySelector('.line[data-ss~="' + c.dataset.s + '"]');
      if (!l || !l.offsetParent) continue;
      const top = Math.max(l.getBoundingClientRect().top - col.getBoundingClientRect().top, next);
      c.style.top = top + 'px'; next = top + c.offsetHeight + 8;
    }
    if (Math.abs((parseFloat(col.style.minHeight) || 0) - next) > 1) col.style.minHeight = next + 'px';
  }
}
let placedWidth = 0;
const placeOnWidth = () => { if (innerWidth === placedWidth) return; placedWidth = innerWidth; placeNotes(); };
// Only a new width moves the notes: placing them changes the page's height, and
// Lavish resizes its frame to fit, which must not start another placing.
addEventListener('load', placeNotes); addEventListener('resize', placeOnWidth); setTimeout(placeNotes, 300);
document.querySelectorAll('[data-tab]').forEach(t => t.addEventListener('click', () => setTimeout(placeNotes, 50)));
document.addEventListener('mouseover', (e) => {
  document.querySelectorAll('.pair').forEach(p => p.classList.remove('pair'));
  const x = e.target.closest('.line[data-ss], .note'); if (!x) return;
  for (const id of (x.dataset.ss || x.dataset.s).split(' ')) document.querySelectorAll('.note[data-s="' + id + '"], .line[data-ss~="' + id + '"]').forEach(p => p.classList.add('pair'));
});`;
export const FIT_CSS = ".pair{outline:2px solid var(--color-warning);outline-offset:2px}";
