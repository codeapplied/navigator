// Pieces the Resume review page (#230) and the Fit check page (#237) share:
// escaping, IST time, badges, a Fact's details, the act panel, the list tray,
// the page shell with its tab and tray script, and the query behind a FactView.
import { Database } from "bun:sqlite";
import { ANNOYS_BLOCK } from "../annoys-block";

export interface Claim { text: string; facts: number[] }

export interface FactView {
  id: number;
  statement: string;
  ownership: string;
  happenedOn: string | null;
  used: boolean;
  numbers: { label: string; value: number | null; unit: string | null; precision: string; basis: string | null }[];
  sources: { quote: string; provenance: string; toldAt: string | null; artifact: string | null }[];
  limits: { subject: string; maySay: string | null; mustNotSay: string | null }[];
  openQuestions: string[];
  history: { documentId: number; createdAt: string; text: string }[];
  skills: string[];
  traits: string[];
  needs: string[];
}

// Every {text, facts} claim anywhere in a Selection, in reading order.
export function claimsOf(node: unknown): Claim[] {
  if (Array.isArray(node)) return node.flatMap(claimsOf);
  if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.text === "string" && Array.isArray(o.facts)) return [{ text: o.text, facts: o.facts as number[] }];
    return Object.values(o).flatMap(claimsOf);
  }
  return [];
}

// ---------- data ----------

// The FactView of each Fact in `ids` (every Fact when omitted): its numbers,
// sources, Claim limits, open questions, earlier Resume wording, Skills and
// Traits. `used` says which Facts the page's Resume cites; `needsOf` the job
// needs each Fact answers.
export function loadFactViews(
  portfolio: Database,
  nav: Database,
  opts: { ids?: number[]; usedFacts: Set<number>; needsOf: Map<number, string[]> },
): Record<number, FactView> {
  // History: every logged Resume's wording that cited each Fact.
  const historyOf = new Map<number, FactView["history"]>();
  for (const d of nav.query("SELECT id, created_at, content FROM sent_document WHERE kind = 'resume' ORDER BY id").all() as { id: number; created_at: string; content: string }[]) {
    for (const c of claimsOf(JSON.parse(d.content))) for (const f of c.facts) {
      const list = historyOf.get(f) ?? [];
      if (!list.some((h) => h.text === c.text)) list.push({ documentId: d.id, createdAt: d.created_at, text: c.text });
      historyOf.set(f, list);
    }
  }
  const q = {
    numbers: portfolio.query("SELECT label, value, unit, precision, basis FROM builder_fact_number WHERE fact_id = ? ORDER BY id"),
    sources: portfolio.query(
      `SELECT fs.quote, c.provenance, c.told_at AS toldAt, a.location AS artifact FROM fact_source fs JOIN chunk c ON c.id = fs.chunk_id
       LEFT JOIN artifact a ON a.id = c.artifact_id WHERE fs.fact_id = ? ORDER BY fs.id`,
    ),
    limits: portfolio.query(
      `SELECT DISTINCT cl.subject, cl.may_say AS maySay, cl.must_not_say AS mustNotSay FROM builder_claim_limit cl
       WHERE cl.experience_id IN (SELECT experience_id FROM builder_fact_experience WHERE fact_id = ?1)
          OR cl.id IN (SELECT claim_limit_id FROM builder_claim_limit_fact WHERE fact_id = ?1) ORDER BY cl.id`,
    ),
    questions: portfolio.query(
      `SELECT DISTINCT oq.question FROM open_question oq JOIN fact_source fs ON fs.chunk_id = oq.chunk_id
       WHERE fs.fact_id = ? AND oq.answer IS NULL`,
    ),
    skills: portfolio.query("SELECT name, kind FROM builder_skill WHERE fact_id = ? ORDER BY name"),
    traits: portfolio.query(
      `SELECT DISTINCT a.kind, a.competency, a.statement FROM builder_attribute_evidence e JOIN builder_attribute a ON a.id = e.attribute_id WHERE e.fact_id = ?`,
    ),
  };
  const rows = (portfolio.query("SELECT id, statement, ownership, happened_on FROM builder_fact ORDER BY id").all() as any[]).filter((f) => !opts.ids || opts.ids.includes(f.id));
  const facts: Record<number, FactView> = {};
  for (const f of rows) {
    facts[f.id] = {
      id: f.id,
      statement: f.statement,
      ownership: f.ownership,
      happenedOn: f.happened_on,
      used: opts.usedFacts.has(f.id),
      numbers: q.numbers.all(f.id) as FactView["numbers"],
      sources: q.sources.all(f.id) as FactView["sources"],
      limits: q.limits.all(f.id) as FactView["limits"],
      openQuestions: (q.questions.all(f.id) as { question: string }[]).map((r) => r.question),
      history: historyOf.get(f.id) ?? [],
      skills: (q.skills.all(f.id) as { name: string; kind: string }[]).map((s) => `${s.name} (${s.kind})`),
      traits: (q.traits.all(f.id) as { kind: string; competency: string; statement: string }[]).map((t) => `${t.competency}: ${t.statement}`),
      needs: opts.needsOf.get(f.id) ?? [],
    };
  }
  return facts;
}

// ---------- rendering ----------

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
// A string as a JS literal that is safe inside an inline <script>: `<` (a `</script>`
// in a company name), `>`, `&` and the two line separators are escaped.
export const jsStr = (s: string) =>
  JSON.stringify(s).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
export const ist = (iso: string) => new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 16).replace("T", " ") + " IST";
export const badge = { in: "badge-success", partly: "badge-warning", out: "badge-error" } as const;
export const whoBadge = (who: string) => `<span class="badge badge-sm badge-outline">${esc(who)}</span>`;
export const needTags = (needs: string[]) => [...new Set(needs)].map((n) => `<span class="badge badge-xs badge-outline">${esc(n)}</span>`).join(" ");

// The act panel every item carries: an action, a note, and its reach (a
// comment on one bullet may be meant for more than it). No Kind or Reach menu
// (#1010 D10, reversing #230 I1): the reach is a chip that starts at "Claude
// picks" and changes on each tap; Claude reads the kind from the note.
export function actPanel(itemId: string, label: string, section: string, opts: { actions?: string[]; reaches?: string[]; hint?: string } = {}): string {
  const actions = opts.actions ?? ["Bring in", "Take out", "Swap", "Reword", "Never use", "Comment"];
  const reaches = opts.reaches ?? ["this item", "this section", "every Resume (a rule)"];
  return `<details class="act mt-1" data-item="${esc(itemId)}" data-label="${esc(label)}" data-section="${esc(section)}">
  <summary class="text-xs cursor-pointer opacity-70">Act on this</summary>
  <div class="grid gap-1 p-2 bg-base-200 rounded-box mt-1 text-xs">
    <div class="flex flex-wrap gap-2">${actions.map((a) => `<label class="flex items-center gap-1"><input type="radio" class="radio radio-xs" name="a-${esc(itemId)}" value="${esc(a)}"${a === "Comment" ? " checked" : ""}>${esc(a)}</label>`).join("")}</div>
    <textarea class="textarea textarea-xs w-full" placeholder="${esc(opts.hint ?? "Your note: what to change, swap with what, or your thought")}"></textarea>
    <div class="flex flex-wrap gap-2 items-center">
      <button type="button" class="badge badge-outline cursor-pointer reach" data-reaches="${esc(JSON.stringify(["Claude picks", ...reaches]))}" data-reach="Claude picks" title="Tap to change how far this note reaches">reach: Claude picks</button>
      <button type="button" class="btn btn-xs btn-primary add">Add to my list</button>
      <button type="button" class="btn btn-xs why">Why?</button>
    </div>
  </div>
</details>`;
}

export function factDetails(f: FactView): string {
  const list = (title: string, items: string[]) => (items.length ? `<div><b>${title}</b><ul class="list-disc pl-4">${items.map((i) => `<li>${i}</li>`).join("")}</ul></div>` : "");
  return `<details class="text-xs"><summary class="cursor-pointer opacity-70">More</summary><div class="grid gap-1 p-2 bg-base-200 rounded-box">
  ${list("Numbers", f.numbers.map((n) => esc(`${n.label}: ${n.value ?? ""} ${n.unit ?? ""} (${n.precision}${n.basis ? ", " + n.basis : ""})`)))}
  ${list("Where it came from", f.sources.map((s) => `“${esc(s.quote)}” <span class="opacity-60">· ${esc(s.provenance)}${s.toldAt ? " · " + esc(s.toldAt.slice(0, 10)) : ""}${s.artifact ? " · " + esc(s.artifact) : ""}</span>`))}
  ${list("Claim limits", f.limits.map((l) => esc(`${l.subject}: may say ${l.maySay ?? "—"}; must not say ${l.mustNotSay ?? "—"}`)))}
  ${list("Open questions from the same source", f.openQuestions.map(esc))}
  ${list("Earlier wording", f.history.map((h) => `#${h.documentId} (${esc(h.createdAt.slice(0, 10))}): ${esc(h.text)}`))}
  ${list("Skills shown", f.skills.map(esc))}
  ${list("Traits shown", f.traits.map(esc))}
  <div class="opacity-60">Fact ${f.id} · ownership ${esc(f.ownership)}${f.happenedOn ? " · " + esc(f.happenedOn) : ""}</div>
</div></details>`;
}

// A Fact's line, the details folded under it. `labels` words the badge; `act`
// shapes the act panel (a Fit check offers only a comment).
export function factRow(f: FactView, section: string, o: { labels?: { in: string; out: string }; act?: Parameters<typeof actPanel>[3] } = {}): string {
  const labels = o.labels ?? { in: "In", out: "Out" };
  return `<li class="py-1 ${f.used ? "" : "opacity-80"}" data-fact="${f.id}">
  <span class="badge badge-xs ${f.used ? "badge-success" : "badge-ghost"}">${f.used ? labels.in : labels.out}</span> ${esc(f.statement)} ${needTags(f.needs)}
  ${factDetails(f)}${actPanel(`fact-${f.id}`, `Fact ${f.id}`, section, o.act)}
</li>`;
}

// A folded list of Facts, drawn only when opened so the page paints fast.
export function lazyFacts(title: string, rows: string): string {
  return `<details class="text-sm lazy"><summary class="cursor-pointer text-xs">${title}</summary><ul></ul><template>${rows}</template></details>`;
}

// The "Your list" tab: what the job seeker has queued, and the Send button.
export function listTab(): string {
  return `<div class="card bg-base-100"><div class="card-body"><ol id="tray" class="list-decimal pl-5 text-sm"></ol>
    <div class="flex gap-2"><button type="button" id="send" class="btn btn-primary btn-sm">Send my list</button><span id="sent" class="text-sm opacity-70"></span></div></div></div>`;
}

export type Tab = [id: string, name: string, body: string];

// The whole page: head, tabs (one panel visible at a time), and the script for
// lazy Fact lists, tab switching, the list tray, Add and Why?. `listPrompt` is
// what the Send button queues; `whyPrompt(label, section)` is the JS text for a Why?.
export function pageShell(o: { title: string; tabs: Tab[]; css?: string; script?: string; listPrompt: string; listKey: string; listLabel: string; whyPrompt: string }): string {
  return `<!doctype html>
<html lang="en" data-theme="emerald" data-lavish-annotate="on">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/daisyui.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/themes.css">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.4/dist/index.global.js"></script>
<style>html{font-size:90%}*,*::before,*::after{box-sizing:border-box}.panel{display:none}.panel.active{display:block}details:not([open])>:not(summary){display:none}${o.css ?? ""}</style>
</head>
<body class="bg-base-200 text-base-content"><main class="mx-auto max-w-5xl p-4 lg:p-8 space-y-4">
<h1 class="text-2xl font-bold">${esc(o.title)}</h1>
<div role="tablist" class="tabs tabs-box bg-base-100">${o.tabs.map(([id, name], i) => `<button role="tab" class="tab${i ? "" : " tab-active"}" data-tab="${id}">${esc(name)}</button>`).join("")}</div>
${o.tabs.map(([id, , body], i) => `<section id="${id}" class="panel space-y-4${i ? "" : " active"}">${body}</section>`).join("\n")}
</main>
<script>
const list = [];
// Fact lists stay inert in a <template> until opened: the page draws fast.
document.querySelectorAll('details.lazy').forEach(d => d.addEventListener('toggle', () => {
  const t = d.querySelector(':scope > template');
  if (d.open && t) { d.querySelector(':scope > ul').append(t.content.cloneNode(true)); t.remove(); }
}));
const tabsEls = document.querySelectorAll('[data-tab]');
tabsEls.forEach(t => t.addEventListener('click', () => {
  tabsEls.forEach(x => x.classList.toggle('tab-active', x === t));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === t.dataset.tab));
}));
${o.script ?? ""}
function render() {
  document.getElementById('tray').innerHTML = list.map((c, i) => '<li>' + [c.action, c.label, c.kind !== 'note' ? c.kind : '', 'reach: ' + c.reach, c.note].filter(Boolean).map(s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).join(' · ') + ' <button type="button" class="btn btn-ghost btn-xs" data-drop="' + i + '">remove</button></li>').join('');
  document.querySelector('[data-tab="list"]').textContent = 'Your list (' + list.length + ')';
}
document.addEventListener('click', (ev) => {
  const drop = ev.target.closest('[data-drop]');
  if (drop) { list.splice(Number(drop.dataset.drop), 1); render(); return; }
  const panel = ev.target.closest('details.act');
  if (!panel) return;
  const pick = () => ({
    id: panel.dataset.item, label: panel.dataset.label, section: panel.dataset.section,
    action: (panel.querySelector('input[type=radio]:checked') || {}).value || 'Comment',
    note: panel.querySelector('textarea').value.trim(),
    kind: 'note', reach: panel.querySelector('.reach').dataset.reach,
  });
  const chip = ev.target.closest('.reach');
  if (chip) {
    const all = JSON.parse(chip.dataset.reaches), next = all[(all.indexOf(chip.dataset.reach) + 1) % all.length];
    chip.dataset.reach = next; chip.textContent = 'reach: ' + next; return;
  }
  if (ev.target.closest('.add')) {
    list.push(pick()); render();
    panel.querySelector('textarea').value = ''; panel.open = false;
    const chip = panel.querySelector('.reach'); chip.dataset.reach = 'Claude picks'; chip.textContent = 'reach: Claude picks';
  } else if (ev.target.closest('.why') && window.lavish) {
    const c = pick();
    window.lavish.queuePrompt(${o.whyPrompt}, { tag: 'why', text: 'Why? ' + c.label, element: panel, data: { item: c.id } });
    window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
  }
});
document.getElementById('send').addEventListener('click', () => {
  if (!list.length) return;
  // splice(0) hands the queued prompt its own copy, then empties Your list (#699).
  const items = list.splice(0);
  if (window.lavish) window.lavish.queuePrompt(${jsStr(o.listPrompt)}, { tag: 'tracked-batch', text: ${jsStr(o.listLabel)} + ' ' + items.length + ' items', queueKey: ${jsStr(o.listKey)}, data: { items } });
  render();
  document.getElementById('sent').textContent = 'Sent ' + items.length + ' items: now press Send to Agent.';
  if (window.afterListSent) window.afterListSent(items);
});
</script>
${ANNOYS_BLOCK}
</body></html>`;
}
