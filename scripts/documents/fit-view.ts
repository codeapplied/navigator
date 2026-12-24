// The one review page's first tab for a Job (#1010, D11 "Read the meaning"):
// the Resume as it prints, each weak line numbered, its note level beside it
// with the same number. A note reads the Job's line for what it means, counts
// the saved postings that ask the same, quotes what the job seeker said, and
// names the move a professional would make. Gaps get an "I did this" box (D6).
// Apply / Skip keep fit-page's prompt; Approve keeps the review page's (box 5).
import type { ReviewData } from "./review-page";
import { esc, factRow, jsStr, lazyFacts, type FactView } from "./page-parts";
import type { FitCheckEntry } from "./log";
import { pickedOf, reactionsOf, REASONS, SOURCES, stateOf, type StateFile, type Suggestion, type Variant } from "./suggestions";
import { wordDiff } from "./resume-diff";

// About how many printed lines a Resume line takes: the template wraps a bullet
// at about 122 characters (the Kameleoon Drafts' longest printed lines are 124-127
// characters with the bullet, pdftotext, 2026-11-18). An estimate, labelled so.
export const LINE_CHARS = 122;
export const printedLinesOf = (text: string) => Math.max(1, Math.ceil(text.length / LINE_CHARS));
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
  drafted?: string[]; // every claim the Draft prints (about lines included) and each "org | title", for Approve's check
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
  const said = reactionsOf(v.state, s.id);
  const lines = printedLinesOf(s.line);
  const versions = (s.variants ?? []).map((x, i) => {
    const diff = wordDiff(s.line, x.text);
    const n = printedLinesOf(x.text);
    const fit = n > lines ? `<span class="badge badge-xs badge-warning">about ${n} lines, ${n - lines} more than now: may push the page over</span>` : n < lines ? `<span class="badge badge-xs badge-success badge-outline">about ${n} line${n > 1 ? "s" : ""}, ${lines - n} fewer than now</span>` : `<span class="badge badge-xs badge-ghost">about ${n} line${n > 1 ? "s" : ""}, same as now</span>`;
    const r = said[i];
    const last = r ? `<div class="text-xs mt-1">You said: ${r.answer === "keep" ? "👍 keep" : r.answer === "drop" ? "👎 drop" : "✎ edited"}${r.reasons?.length ? " · " + esc(r.reasons.join(", ")) : ""}${r.note ? " · " + esc(r.note) : ""}</div>` : "";
    const choose = st === "untrue" || (st === "confirmed" && i === picked) ? "" : st === "confirmed" ? (ready(x) ? btn("confirm", "Switch to this one", "btn-success", ` data-variant="${i}"`) : btn("pick", "Use this one", "btn-outline", ` data-variant="${i}"`)) : ready(x) ? btn("confirm", i === best && unanswered ? "Use Claude's pick" : "Use this one", "btn-success", ` data-variant="${i}"`) : btn("pick", i === best && unanswered ? "Use Claude's pick" : "Use this one", "btn-outline", ` data-variant="${i}"`);
    return `<div class="p-2 rounded border ${i === shown && st !== "untrue" ? "border-success bg-success/10" : "border-base-300"} variant" data-variant="${i}">
    <div class="text-xs opacity-70">Version ${i + 1} · ${SOURCES[x.source]}${i === best && unanswered ? ` · <b>Claude's pick</b>` : ""}</div>
    <div class="font-serif">${diff.after}</div>
    <details class="text-xs"><summary class="cursor-pointer opacity-70">What changed: green is added, the struck words go</summary><div class="font-serif">${diff.before}</div></details>
    <div class="flex flex-wrap gap-1 items-center mt-1">${fit}</div>
    ${x.basis ? `<div class="text-xs opacity-60">Rests on: ${esc(x.basis)}</div>` : `<div class="text-xs opacity-60">Facts ${x.facts.join(", ")}</div>`}
    ${(x.rests ?? []).map((id) => factCheck(id, v)).join("")}
    ${last}
    <div class="flex flex-wrap gap-1 mt-1">${choose}<button type="button" class="btn btn-xs" data-react="keep">👍 Keep</button><button type="button" class="btn btn-xs" data-react="drop">👎 Drop</button><button type="button" class="btn btn-xs" data-react="edit">✎ Edit</button></div>
    <div class="hidden reasons mt-1"><div class="flex flex-wrap gap-1">${REASONS.map((w) => `<button type="button" class="badge badge-outline cursor-pointer" data-reason="${w}">${w}</button>`).join("")}</div>
      <input class="input input-xs w-full mt-1 why" placeholder="Why, in a few words (optional)"><button type="button" class="btn btn-xs btn-primary mt-1 reactadd">Add to my picks</button></div>
    <div class="hidden editbox mt-1"><textarea class="textarea textarea-xs w-full font-serif">${esc(x.text)}</textarea><button type="button" class="btn btn-xs btn-primary mt-1 editadd">Add my edit to my picks</button></div>
    </div>`;
  }).join("");
  return `<div class="card bg-base-100 shadow-sm note ${["fine", "untrue", "undone", "confirmed"].includes(st) ? "opacity-70" : ""}" data-s="${s.id}" data-n="${n}"><div class="card-body p-3 gap-1 text-sm">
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

function gapBox(e: FitCheckEntry, i: number, v: FitView): string {
  const req = e.requirement;
  const kept = v.state.gaps.filter((g) => g.requirement === req);
  // Likely versions of the work (Scenario method): a pick fills the note, which stays editable (job seeker, 2026-12-23).
  const letter = (n: number) => String.fromCharCode(65 + n);
  const versions = e.versions?.length
    ? `<div class="space-y-1 mb-1 text-xs"><div class="opacity-70">Tick every version that happened (two or more make a combination), then edit the note if needed:</div>${e.versions.map((t, n) => `<label class="flex items-start gap-2"><input type="checkbox" class="checkbox checkbox-xs gv" value="${esc(`Version ${letter(n)}: ${t}`)}"><span>${letter(n)}. ${esc(t)}</span></label>`).join("")}<label class="flex items-start gap-2"><input type="checkbox" class="checkbox checkbox-xs gvnone"><span>None of these: I'll write it myself</span></label></div>`
    : "";
  return `<div class="p-2 rounded bg-base-100 text-sm gap" data-req="${esc(req)}"><div>✗ ${esc(req)}</div>
  ${kept.map((g) => `<div class="text-xs opacity-70">You noted: ${esc(g.note)} · waiting for a Read-back</div>`).join("")}
  <label class="flex items-center gap-2 mt-1"><input type="checkbox" class="checkbox checkbox-xs did" id="did-${i}">I did this</label>
  <div class="hidden didbox mt-1">${versions}<textarea class="textarea textarea-xs w-full" placeholder="What you did. It comes to the chat and becomes a Fact only after you confirm it in a Read-back."></textarea><button type="button" class="btn btn-xs btn-primary mt-1 didsend">Send</button><span class="text-xs opacity-70 ml-2 didmsg"></span></div></div>`;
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

// Confirmed versions the Draft does not print yet: Approve waits for the rebuild (D5).
export function unbuilt(d: ReviewData, v: FitView): Suggestion[] {
  const printed = new Set([...printedLines(d, v.international), ...(v.drafted ?? [])]);
  return v.suggestions.filter((s) => {
    const i = pickedOf(v.state, s.id);
    const x = i != null ? s.variants?.[i] : undefined;
    return stateOf(v.state, s.id) === "confirmed" && x && !printed.has(x.text.replace(/^(Under the name|New bullet): /, ""));
  });
}

export function fitTab(d: ReviewData, v: FitView, approve: string): string {
  const waiting = unbuilt(d, v);
  if (approve && waiting.length) approve = `<div class="alert alert-warning alert-soft text-sm"><span><b>Approve waits:</b> ${waiting.length} confirmed line${waiting.length === 1 ? " is" : "s are"} not in the Draft yet. Claude rebuilds both versions with them first; then you see every change here and Approve.</span></div>`;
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
  const gaps = v.fitCheck.filter((e) => e.verdict === "gap");
  const left = v.fitCheck.filter((e) => e.verdict !== "gap" && !e.onBase);
  return `<div class="flex flex-wrap items-center gap-2 bg-base-100 rounded p-2"><b>${esc(a.company)} · ${esc(a.jobTitle)}</b>
  <span class="badge badge-success">${count((e) => e.verdict === "direct" && e.onBase)} strong</span><span class="badge badge-warning">${count((e) => e.verdict !== "direct" && e.verdict !== "gap" && e.onBase)} weak</span><span class="badge badge-error">${gaps.length} gaps</span><span class="badge badge-ghost">${left.length} not on the Resume</span>
  <span class="grow"></span><button type="button" id="apply" class="btn btn-primary btn-sm">Apply</button><button type="button" id="skip" class="btn btn-sm">Skip</button>
  <input id="reason" class="input input-sm w-48" placeholder="Why skip? (shown on a Skip)" value="${esc(v.skipReason)}"></div>
  ${v.warnings?.length ? `<div class="alert alert-warning alert-soft text-sm"><span><b>Left off in 3 Fit checks: the Base Resume may need a rebuild.</b><ul class="list-disc pl-5">${v.warnings.map((w) => `<li>${esc(w.requirement)} <span class="opacity-70">· also ${w.earlier.map((e) => esc(`${e.company} (${e.jobTitle})`)).join(", ")}</span></li>`).join("")}</ul><span class="opacity-70">A yes to a Suggestion starts the rebuild; Approve stays the final yes (D5).</span></span></div>` : ""}
  <div id="chosen" class="text-xs opacity-70">Apply means go and fill the form; the Job counts as applied only when it is submitted.</div>
  ${approve}
  ${ownChecks(v)}
  <div class="grid grid-cols-[1fr_22rem] gap-3"><div class="paper bg-white rounded shadow p-5 font-serif text-[13px] leading-snug h-[78vh] overflow-y-auto">${paper(d, hits, v)}</div>
  <div class="margin h-[78vh] overflow-y-auto space-y-3 pr-1">${numbered.map(({ n, s }) => note(s, n, v)).join("")}</div></div>
  ${gaps.length ? `<h3 class="font-bold">Gaps</h3><div class="grid md:grid-cols-2 gap-2">${gaps.map((g, i) => gapBox(g, i, v)).join("")}</div>` : ""}
  ${left.length ? `<details class="bg-base-100 rounded p-2 text-sm"><summary class="cursor-pointer">Not on the Resume (${left.length}): backed by your Facts, left off</summary><div class="space-y-2 mt-2">${left.map((e) => leftNeed(e, v)).join("")}</div></details>` : ""}
  <div class="picks sticky bottom-0 z-10 bg-base-100 border border-base-300 rounded p-2 text-sm shadow"><div class="flex flex-wrap items-center gap-2"><b class="pickcount">Your picks: 0</b><span class="opacity-70 text-xs">Nothing is sent until you press Send; change your mind any time before.</span><span class="grow"></span><button type="button" class="btn btn-sm btn-primary sendpicks" disabled>Send my picks</button></div><ol class="picklist list-decimal pl-5 text-xs mt-1"></ol></div>`;
}

// The tab's script: every press goes into Your picks and one Send sends them all
// (D19); a line and its note find each other; hovering one outlines both.
export const FIT_SCRIPT = (a: FitView["application"]) => `
const COMPANY = ${jsStr(a.company)}, APP = ${a.id};
const ASK = { versions: 'show me more versions', fine: 'the line is fine', did: "here's what I did", untrue: "not true, don't claim it", pick: 'use version ', confirm: 'confirm version ', undo: 'undo: keep the original line' };
// Your picks (D19): one entry per thing chosen, replaced when you choose again, sent together.
const picks = new Map();
function addPick(key, item, label) { picks.set(key, { item, label }); drawPicks(); }
function drawPicks() {
  const bar = document.querySelector('.picks'); if (!bar) return;
  bar.querySelector('.pickcount').textContent = 'Your picks: ' + picks.size;
  bar.querySelector('.sendpicks').disabled = !picks.size;
  // Built with DOM nodes and textContent: what you typed never becomes HTML.
  const list = bar.querySelector('.picklist'); list.replaceChildren();
  for (const [k, p] of picks) {
    const li = document.createElement('li'); li.textContent = p.label + ' ';
    const rm = document.createElement('button'); rm.type = 'button'; rm.className = 'btn btn-ghost btn-xs'; rm.dataset.unpick = k; rm.textContent = 'remove';
    li.append(rm); list.append(li);
  }
}
function noteLabel(card) { return 'Note ' + card.dataset.n; }
document.addEventListener('click', (ev) => {
  const un = ev.target.closest('[data-unpick]');
  if (un) { picks.delete(un.dataset.unpick); drawPicks(); return; }
  const send = ev.target.closest('.sendpicks');
  if (send) {
    const items = [...picks.values()].map(p => p.item);
    if (!items.length) return;
    if (window.lavish) {
      window.lavish.queuePrompt('My picks for ' + COMPANY + ' (Application #' + APP + '), ' + items.length + ' of them: act on each in order (suggestions.ts answer and react, apply-readback.ts for checks), then rebuild the page.', { tag: 'review-batch', text: 'My picks: ' + items.length, element: send, data: { applicationId: APP, items } });
      window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
    }
    picks.clear(); drawPicks();
    document.querySelector('.pickcount').textContent = 'Sent ' + items.length + '. The page updates when Claude has applied them.';
    return;
  }
  const b = ev.target.closest('.note [data-answer]');
  if (b) {
    const card = b.closest('.note'), answer = b.dataset.answer;
    if (answer === 'did') { card.querySelector('.notebox').classList.remove('hidden'); return; }
    const variant = b.dataset.variant != null ? Number(b.dataset.variant) : undefined;
    addPick('answer:' + card.dataset.s, { kind: 'answer', id: card.dataset.s, answer, variant }, noteLabel(card) + ': ' + ASK[answer] + (variant != null ? (variant + 1) : ''));
    return;
  }
  const ns = ev.target.closest('.notesend');
  if (ns) {
    const card = ns.closest('.note'), note = card.querySelector('.notebox textarea').value.trim();
    if (note) addPick('answer:' + card.dataset.s, { kind: 'answer', id: card.dataset.s, answer: 'did', note }, noteLabel(card) + ": here's what I did: " + note);
    return;
  }
  const rx = ev.target.closest('button[data-react]');
  if (rx) {
    const ver = rx.closest('.variant'), react = rx.dataset.react;
    ver.dataset.chosen = react;
    ver.querySelector('.reasons').classList.toggle('hidden', react === 'edit');
    ver.querySelector('.editbox').classList.toggle('hidden', react !== 'edit');
    ver.querySelectorAll('[data-react]').forEach(x => x.classList.toggle('btn-active', x === rx));
    return;
  }
  const chip = ev.target.closest('[data-reason]');
  if (chip) { chip.classList.toggle('badge-primary'); chip.classList.toggle('badge-outline'); return; }
  const ra = ev.target.closest('.reactadd');
  if (ra) {
    const ver = ra.closest('.variant'), card = ver.closest('.note'), variant = Number(ver.dataset.variant), react = ver.dataset.chosen || 'keep';
    const reasons = [...ver.querySelectorAll('[data-reason].badge-primary')].map(x => x.dataset.reason), note = ver.querySelector('.why').value.trim();
    addPick('react:' + card.dataset.s + ':' + variant, { kind: 'react', id: card.dataset.s, react, variant, reasons, note }, noteLabel(card) + ', version ' + (variant + 1) + ': ' + (react === 'keep' ? '👍 keep' : '👎 drop') + (reasons.length ? ' (' + reasons.join(', ') + ')' : '') + (note ? ': ' + note : ''));
    return;
  }
  const ea = ev.target.closest('.editadd');
  if (ea) {
    const ver = ea.closest('.variant'), card = ver.closest('.note'), variant = Number(ver.dataset.variant), text = ver.querySelector('.editbox textarea').value.trim();
    if (text) addPick('react:' + card.dataset.s + ':' + variant, { kind: 'react', id: card.dataset.s, react: 'edit', variant, text }, noteLabel(card) + ', version ' + (variant + 1) + ': ✎ ' + text);
    return;
  }
  const ck = ev.target.closest('[data-check]');
  if (ck) {
    const box = ck.closest('.factcheck'), action = ck.dataset.check;
    if (action === 'fix') { box.querySelector('.fixbox').classList.remove('hidden'); return; }
    addPick('check:' + box.dataset.fact, { kind: 'check', facts: [Number(box.dataset.fact)], action }, action + ' what I wrote down (Fact ' + box.dataset.fact + ')');
    return;
  }
  const fx = ev.target.closest('.fixsend');
  if (fx) {
    const box = fx.closest('.factcheck'), text = box.querySelector('textarea').value.trim();
    if (text) addPick('check:' + box.dataset.fact, { kind: 'check', facts: [Number(box.dataset.fact)], action: 'fix', text }, 'fix Fact ' + box.dataset.fact + ': ' + text);
    return;
  }
  const co = ev.target.closest('.confirmown');
  if (co) {
    const facts = co.closest('.owncheck').dataset.facts.split(' ').map(Number);
    addPick('check:own', { kind: 'check', facts, action: 'confirm' }, 'confirm the ' + facts.length + ' things in your own words');
    return;
  }
  const plus = ev.target.closest('.plus');
  if (plus) { plus.nextElementSibling.classList.toggle('hidden'); return; }
  const ls = ev.target.closest('.linesend');
  if (ls) {
    const box = ls.closest('.linebox'), note = box.querySelector('textarea').value.trim(), action = (box.querySelector('input[type=radio]:checked') || {}).value || 'Comment';
    if (!note && action === 'Comment') { box.querySelector('.linemsg').textContent = 'Write your note first.'; return; }
    addPick('line:' + box.dataset.no, { kind: 'line', line: box.dataset.line, action, note }, 'Line ' + box.dataset.no + ': ' + action + (note ? ': ' + note : ''));
    box.querySelector('.linemsg').textContent = 'Added to your picks.';
    return;
  }
  const s = ev.target.closest('.didsend');
  if (s) {
    const g = s.closest('.gap'), note = g.querySelector('textarea').value.trim();
    if (!note) { g.querySelector('.didmsg').textContent = 'Write what you did first.'; return; }
    addPick('gap:' + g.dataset.req, { kind: 'gap', requirement: g.dataset.req, note }, 'Gap "' + g.dataset.req + '": I did this: ' + note);
    g.querySelector('.didmsg').textContent = 'Added to your picks.';
    return;
  }
  const l = !ev.target.closest('.linebox') && ev.target.closest('.line[data-ss]');
  if (l) { const n = document.querySelector('.note[data-s="' + l.dataset.ss.split(' ')[0] + '"]'); n && inColumn(n); return; }
  const num = ev.target.closest('.note .num');
  if (num) { const line = document.querySelector('.line[data-ss~="' + num.closest('.note').dataset.s + '"]'); line && inColumn(line); }
});
document.querySelectorAll('.did').forEach(k => k.addEventListener('change', () => k.closest('.gap').querySelector('.didbox').classList.toggle('hidden', !k.checked)));
document.querySelectorAll('.gv, .gvnone').forEach(r => r.addEventListener('change', () => { const g = r.closest('.gap'), ta = g.querySelector('textarea'); if (r.classList.contains('gvnone') && r.checked) g.querySelectorAll('.gv').forEach(x => { x.checked = false; }); if (r.classList.contains('gv') && r.checked) g.querySelector('.gvnone').checked = false; const auto = [...g.querySelectorAll('.gv:checked')].map(x => x.value).join('\\n'); if (ta.value === '' || ta.value === (ta.dataset.auto || '')) { ta.value = auto; ta.dataset.auto = auto; } ta.focus(); }));
// The Resume and the notes scroll separately (the job seeker, 2026-11-18): this
// scrolls only the column holding el, so the other column stays where it is.
function inColumn(el) {
  const col = el.closest('.paper, .margin');
  if (!col) return;
  col.scrollTo({ top: el.getBoundingClientRect().top - col.getBoundingClientRect().top + col.scrollTop - col.clientHeight / 3, behavior: 'smooth' });
  el.classList.add('pair'); setTimeout(() => el.classList.remove('pair'), 1200);
}
document.addEventListener('mouseover', (e) => {
  document.querySelectorAll('.pair').forEach(p => p.classList.remove('pair'));
  const x = e.target.closest('.line[data-ss], .note'); if (!x) return;
  for (const id of (x.dataset.ss || x.dataset.s).split(' ')) document.querySelectorAll('.note[data-s="' + id + '"], .line[data-ss~="' + id + '"]').forEach(p => p.classList.add('pair'));
});`;
export const FIT_CSS = ".pair{outline:2px solid var(--color-warning);outline-offset:2px}.variant ins{background:#bbf7d0;text-decoration:none}.variant del{background:#fecaca}";
