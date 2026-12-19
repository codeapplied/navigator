// The Read-back page (#236): everything pending for one Experience as one
// Lavish card per item, grouped by kind in tabs, open questions last. Each
// card shows what was drafted and the words it came from, with Confirm / Fix /
// Drop; one Send hands every touched card back as a tracked-batch prompt.
//
//   bun scripts/portfolio/readback-page.ts <experience_id> [out.html]
//
// writes .lavish/readback-<id>.html by default; open it with lavish-axi (see
// .claude/skills/yaarjoy-navi-ingest/SKILL.md, step 4). An untouched card
// carries forward; nothing confirms by default.
import { Database } from "bun:sqlite";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { REPO_ROOT, dbPath } from "./write";
import { openDb } from "../data-dir";
import { ANNOYS_BLOCK } from "../annoys-block";
import { type Parked, readParked } from "./parked";
import { pendingDrafts, type PendingDrafts } from "./pending";

export type CardKind = "facts" | "context" | "artifacts" | "parties" | "claimLimits" | "attributes" | "viewpoints" | "goals" | "defenceCards" | "questions";

export interface Card {
  n: number; // the number the saved reply uses
  kind: CardKind;
  table: string;
  id: number;
  text: string; // the drafted item, in plain words
  detail: string[]; // extra lines (numbers, reason, where)
  source: string[]; // the words it was taken from
  blockers: string[]; // a card with any shows its question, not Confirm
}

export const KINDS: { kind: CardKind; label: string }[] = [
  { kind: "facts", label: "Facts" },
  { kind: "context", label: "Context" },
  { kind: "artifacts", label: "Artifacts" },
  { kind: "parties", label: "People & parties" },
  { kind: "claimLimits", label: "Claim limits" },
  { kind: "attributes", label: "Attributes" },
  { kind: "viewpoints", label: "Viewpoints" },
  { kind: "goals", label: "Goals" },
  { kind: "defenceCards", label: "Defence cards" },
  { kind: "questions", label: "Open questions" },
];

const BLOCKER_QUESTION: Record<string, string> = {
  ownership: "Who did this: you alone, you led it, a team?",
  date: "When did it happen?",
  own_work: "Is this your own work?",
  evidence: "Which Fact shows this?",
  fact: "Which confirmed Fact backs this card? Confirm those Facts first.",
};
export const blockerQuestion = (b: string) => BLOCKER_QUESTION[b] ?? (b.startsWith("precision of ") ? `How exact is the number "${b.slice(13)}"?` : b);

export function readbackCards(db: Database, experienceId: number, parked: Parked[] = []): Card[] {
  const p: PendingDrafts = pendingDrafts(db, experienceId, parked);
  const quotes = (table: string, col: string, id: number): string[] =>
    (db.query(`SELECT quote FROM ${table} WHERE ${col} = ? ORDER BY id`).all(id) as { quote: string }[]).map((r) => r.quote);
  const cards: Omit<Card, "n">[] = [];
  for (const f of p.facts) {
    cards.push({
      kind: "facts", table: "fact", id: f.id, text: f.statement, blockers: f.blockers,
      detail: [
        `ownership: ${f.ownership}`,
        f.happened_on ? `happened: ${f.happened_on} (${f.happened_precision})` : `happened: ${f.happened_precision}`,
        ...f.numbers.map((n) => `${n.label}: ${n.value ?? "?"} ${n.unit ?? ""} (${n.precision})`.replace(/ +/g, " ")),
      ],
      source: quotes("fact_source", "fact_id", f.id),
    });
  }
  for (const c of p.context) {
    cards.push({ kind: "context", table: "context", id: c.id, text: c.body, blockers: c.blockers, detail: [`part: ${c.section}`, `happened: ${c.happened_on ?? c.happened_precision}`], source: [] });
  }
  for (const a of p.artifacts) {
    cards.push({ kind: "artifacts", table: "artifact", id: a.id, text: `${a.title} (${a.kind})`, blockers: a.blockers, detail: [a.location, a.public ? "public" : "private", ...(a.note ? [a.note] : [])], source: [] });
  }
  for (const x of p.parties) {
    cards.push({ kind: "parties", table: "experience_party", id: x.id, text: `${x.name} (${x.party_kind}): ${x.role}`, blockers: [], detail: x.note ? [x.note] : [], source: [] });
  }
  for (const l of p.claimLimits) {
    cards.push({
      kind: "claimLimits", table: "claim_limit", id: l.id, text: l.subject, blockers: [],
      detail: [...(l.may_say ? [`may say: ${l.may_say}`] : []), `must not say: ${l.must_not_say}`, ...(l.reason ? [`why: ${l.reason}`] : [])], source: [],
    });
  }
  for (const a of p.attributes) {
    cards.push({ kind: "attributes", table: "attribute", id: a.id, text: a.statement, blockers: a.blockers, detail: [`${a.kind} · ${a.competency}`], source: [] });
  }
  for (const v of p.viewpoints) cards.push({ kind: "viewpoints", table: "viewpoint", id: v.id, text: v.statement, blockers: [], detail: [], source: quotes("viewpoint_source", "viewpoint_id", v.id) });
  for (const g of p.goals) cards.push({ kind: "goals", table: "goal", id: g.id, text: g.statement, blockers: [], detail: [`${g.kind} goal`], source: quotes("goal_source", "goal_id", g.id) });
  for (const d of p.defenceCards) {
    cards.push({
      kind: "defenceCards", table: "defence_card", id: d.id, text: d.claim, blockers: d.blockers,
      detail: [
        `level ${d.level}`, `say: ${d.say}`, `do not say: ${d.do_not_say}`, `probe: ${d.probe}`, `honest answer: ${d.probe_answer}`,
        ...d.facts.map((f: any) => `Fact ${f.id} (${f.status}): ${f.statement}`),
      ],
      source: [],
    });
  }
  for (const q of p.openQuestions) cards.push({ kind: "questions", table: "open_question", id: q.id, text: q.question, blockers: [], detail: [`about: ${q.about}`], source: [] });
  return cards.map((c, i) => ({ ...c, n: i + 1 }));
}

// One page over several Experiences (#750: a transcript's courses sit under the
// school, the thesis and the MBA): each Experience's cards in turn, numbered
// on through, open questions last of all.
export function readbackCardsFor(db: Database, experienceIds: number[], parked: Parked[] = []): Card[] {
  const all = experienceIds.flatMap((id) => readbackCards(db, id, parked));
  const ordered = [...all.filter((c) => c.kind !== "questions"), ...all.filter((c) => c.kind === "questions")];
  return ordered.map((c, i) => ({ ...c, n: i + 1 }));
}

// What the job seeker picked or typed, one line per touched card, keyed by
// card number: the text saved verbatim as the own_words chunk. Claude's
// restatements stay out.
// A viewpoint card also carries endorsement (agree, partly, curious, reject) and why, in their words (#1104).
export const ENDORSEMENTS = ["agree", "partly", "curious", "reject"] as const;
export interface Answer { n: number; action: "confirm" | "fix" | "drop" | "answer"; text?: string; endorsement?: (typeof ENDORSEMENTS)[number]; why?: string }
export function replyOf(answers: Answer[], thought?: string): string {
  const lines = [...answers].sort((a, b) => a.n - b.n).flatMap((a) => [
    a.text ? `${a.n} ${a.action}: ${a.text}` : `${a.n} ${a.action}`,
    ...(a.endorsement ? [`${a.n} endorse ${a.endorsement}`] : []),
    ...(a.why?.trim() ? [`${a.n} why: ${a.why.trim()}`] : []),
  ]);
  if (thought?.trim()) lines.push(`thought: ${thought.trim()}`);
  return lines.join("\n");
}

// ---------- rendering ----------

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function cardHtml(c: Card): string {
  const blocked = c.blockers.length > 0;
  const choices = c.kind === "questions"
    ? ""
    : (blocked ? ["fix", "drop"] : ["confirm", "fix", "drop"])
        .map((a) => `<label class="flex items-center gap-1"><input type="radio" class="radio radio-xs" name="a-${c.n}" value="${a}">${a[0].toUpperCase() + a.slice(1)}</label>`)
        .join("");
  const endorse = c.kind === "viewpoints"
    ? `<div class="flex flex-wrap gap-3 items-center text-sm"><b>Do you hold this?</b>${ENDORSEMENTS
        .map((e) => `<label class="flex items-center gap-1"><input type="radio" class="radio radio-xs" name="e-${c.n}" value="${e}">${e[0].toUpperCase() + e.slice(1)}</label>`)
        .join("")}</div>
  <textarea class="textarea textarea-sm w-full why" placeholder="Why you liked it, and what you would reject (your words, optional)"></textarea>`
    : "";
  const placeholder = c.kind === "questions" ? "Your answer" : blocked ? "Your answer to the question above (then pick Fix)" : "Your correction, if you pick Fix";
  return `<div class="card card-border bg-base-100 rb" data-n="${c.n}" data-kind="${c.kind}" data-table="${c.table}" data-id="${c.id}"><div class="card-body p-3 gap-1">
  <div class="flex items-start gap-2"><span class="badge badge-sm badge-neutral">${c.n}</span><div class="font-medium">${esc(c.text)}</div></div>
  ${c.detail.length ? `<div class="text-xs opacity-70">${c.kind === "defenceCards" ? c.detail.map((d) => `<div>${esc(d)}</div>`).join("") : c.detail.map(esc).join(" · ")}</div>` : ""}
  ${c.source.length ? `<div class="text-xs"><b>Your words</b><ul class="list-disc pl-4">${c.source.map((s) => `<li>“${esc(s)}”</li>`).join("")}</ul></div>` : ""}
  ${blocked ? `<div class="alert alert-warning alert-soft text-sm py-1"><span><b>Needs an answer first:</b> ${c.blockers.map((b) => esc(blockerQuestion(b))).join(" ")}</span></div>` : ""}
  <div class="flex flex-wrap gap-3 items-center text-sm">${choices}</div>
  ${endorse}
  <textarea class="textarea textarea-sm w-full" placeholder="${esc(placeholder)}"></textarea>
</div></div>`;
}

export function renderReadbackPage(org: string, title: string | null, cards: Card[], experienceId: number | string): string {
  const tabs = KINDS.map((k) => ({ ...k, cards: cards.filter((c) => c.kind === k.kind) })).filter((k) => k.cards.length);
  const send = `<div class="card bg-base-100"><div class="card-body gap-2 text-sm">
    <div id="summary" class="opacity-80">Nothing touched yet. A card you leave alone carries forward to the next Read-back.</div>
    <label class="font-bold">One thought for the whole page (optional)</label>
    <textarea id="thought" class="textarea textarea-sm w-full" placeholder="Anything that doesn't fit a card"></textarea>
    <div class="flex gap-2 items-center"><button type="button" id="send-btn" class="btn btn-primary btn-sm">Send my answers</button><span id="sent" class="opacity-70"></span></div></div></div>`;
  const panels = [
    ...tabs.map((k) => ({ id: k.kind, name: `${k.label} (${k.cards.length})`, body: k.cards.map(cardHtml).join("") })),
    { id: "send", name: "Send", body: send },
  ];
  return `<!doctype html>
<html lang="en" data-theme="emerald" data-lavish-annotate="on">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Read-back: ${esc(org)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/daisyui.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/themes.css">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.4/dist/index.global.js"></script>
<style>html{font-size:90%}*,*::before,*::after{box-sizing:border-box}.panel{display:none}.panel.active{display:block}</style>
</head>
<body class="bg-base-200 text-base-content"><main class="mx-auto max-w-5xl p-4 lg:p-8 space-y-4">
<h1 class="text-2xl font-bold">Read-back: ${esc(org)}${title ? ` <span class="font-normal opacity-70">· ${esc(title)}</span>` : ""}</h1>
<div class="text-sm opacity-70">${cards.length} items. Confirm what is right, Fix what is off (type the right version), Drop what is wrong. Then open Send.</div>
<div role="tablist" class="tabs tabs-box bg-base-100">${panels.map((p, i) => `<button role="tab" class="tab${i ? "" : " tab-active"}" data-tab="${p.id}">${esc(p.name)}</button>`).join("")}</div>
${panels.map((p, i) => `<section id="${p.id}" class="panel space-y-3${i ? "" : " active"}">${p.body}</section>`).join("\n")}
</main>
<script>
const EXPERIENCE = ${JSON.stringify(experienceId)};
const tabEls = document.querySelectorAll('[data-tab]');
tabEls.forEach(t => t.addEventListener('click', () => {
  tabEls.forEach(x => x.classList.toggle('tab-active', x === t));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === t.dataset.tab));
  if (t.dataset.tab === 'send') summarize();
}));
// A card is touched when an action is picked, or for an open question when text is typed.
function collect() {
  const items = [];
  document.querySelectorAll('.rb').forEach(card => {
    const text = card.querySelector('textarea:not(.why)').value.trim();
    const picked = (card.querySelector('input[type=radio]:checked') || {}).value;
    const action = card.dataset.kind === 'questions' ? (text ? 'answer' : '') : (picked || '');
    const endorsement = (card.querySelector('input[name^="e-"]:checked') || {}).value || '';
    const whyEl = card.querySelector('textarea.why');
    const why = whyEl ? whyEl.value.trim() : '';
    if (!action && !endorsement && !why) return;
    items.push({ n: Number(card.dataset.n), kind: card.dataset.kind, table: card.dataset.table, id: Number(card.dataset.id), action, text, endorsement, why });
  });
  return items;
}
function summarize() {
  const items = collect();
  const count = a => items.filter(i => i.action === a).length;
  document.getElementById('summary').textContent = items.length
    ? items.length + ' touched: ' + count('confirm') + ' confirm, ' + count('fix') + ' fix, ' + count('drop') + ' drop, ' + count('answer') + ' answered. The rest carry forward.'
    : 'Nothing touched yet. A card you leave alone carries forward to the next Read-back.';
  return items;
}
document.getElementById('send-btn').addEventListener('click', () => {
  const items = summarize();
  const thought = document.getElementById('thought').value.trim();
  const stray = items.filter(i => (i.endorsement || i.why) && i.action !== 'confirm' && i.action !== 'fix').map(i => i.n);
  if (stray.length) { document.getElementById('sent').textContent = 'Pick Confirm or Fix on card ' + stray.join(', ') + ' to save your endorsement.'; return; }
  const empty = items.filter(i => i.action === 'fix' && !i.text).map(i => i.n);
  if (empty.length) { document.getElementById('sent').textContent = 'Type the correction on card ' + empty.join(', ') + ' (you picked Fix).'; return; }
  if (!items.length && !thought) return;
  if (window.lavish) window.lavish.queuePrompt('Apply my Read-back for Experience ' + EXPERIENCE + ': every card below by its number. Turn each Fix into set fields, run each Drop (dependents first), confirm the Confirms, record the answers. Save only my picks and typed words as the reply.', { tag: 'tracked-batch', text: 'Read-back: ' + items.length + ' cards' + (thought ? ' + a thought' : ''), queueKey: 'readback-' + EXPERIENCE, data: { experience_id: EXPERIENCE, items, thought } });
  document.getElementById('sent').textContent = 'Queued ' + items.length + ' cards: now press Send to Agent.';
});
</script>
${ANNOYS_BLOCK}
</body></html>`;
}

if (import.meta.main) {
  const ids = (process.argv[2] ?? "").split(",").map(Number);
  if (!ids.every((n) => n > 0)) {
    console.error("Usage: bun scripts/portfolio/readback-page.ts <experience_id>[,<experience_id>...] [out.html]");
    process.exit(2);
  }
  const label = ids.join(",");
  const out = process.argv[3] ?? join(REPO_ROOT, ".lavish", `readback-${ids.join("-")}.html`);
  const db = openDb(dbPath(), { readonly: true });
  const exps = ids.map((id) => {
    const exp = db.query("SELECT org, title FROM experience WHERE id = ?").get(id) as { org: string; title: string | null } | null;
    if (!exp) throw new Error(`no Experience ${id}`);
    return exp;
  });
  const cards = readbackCardsFor(db, ids, readParked(join(REPO_ROOT, "inbox")));
  db.close();
  if (!cards.length) throw new Error(`Experience ${label} has nothing pending`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, renderReadbackPage(exps.map((e) => e.org).join(" + "), exps.length === 1 ? exps[0].title : null, cards, label));
  console.log(out);
}
