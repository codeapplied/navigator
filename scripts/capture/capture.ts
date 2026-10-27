// The Capture page (#238): the job seeker's one box, sorted by Claude into
// cards, each with a kind. OK / change kind / edit / Drop per card, OK all;
// one Send hands every touched card back as a tracked-batch prompt and nothing
// goes anywhere before it (the readback-page.ts pattern, #236).
//
//   bun scripts/capture/capture.ts page <cards.json> [out.html]   cards -> page
//   bun scripts/capture/capture.ts apply <items.json>             Send -> plan, keeps screenshots
//
// Steps: docs/agents/capture.md.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { DATA_DIR } from "../data-dir";

export type Kind = "story" | "idea" | "pain" | "question" | "critique" | "unsure";

export const KINDS: { kind: Kind; label: string; place: string }[] = [
  { kind: "story", label: "Career story", place: "Portfolio, as an own_words chunk (yaarjoy-navi-ingest)" },
  { kind: "idea", label: "Idea", place: "catch tray, as a 🔔 side note" },
  { kind: "pain", label: "Pain point", place: "catch tray, as a 🔔 side note" },
  { kind: "question", label: "Question", place: "answered in chat" },
  { kind: "critique", label: "Critique", place: "answered in chat; a repeat proposed as a rule" },
  { kind: "unsure", label: "Unsure", place: "nowhere until you pick a kind" },
];

// What Claude proposes: a piece of the box, its kind, and the screenshot it belongs to (a file path).
export interface Card { n: number; kind: Kind; text: string; screenshot?: string }

// What came back from Send, one per touched card.
export interface Item { n: number; kind: Kind; text: string; action: "ok" | "drop"; screenshot?: string }

export interface Routed { n: number; kind: Kind; text: string; place: string; screenshot?: string }
export interface Plan { routed: Routed[]; dropped: number[] }

// The "This annoys me" button every Lavish page carries (~/.claude/lavish.md, #239).
const ANNOYS_BLOCK = readFileSync(join(import.meta.dir, "annoys.html"), "utf8");

const placeOf = (k: Kind) => KINDS.find((x) => x.kind === k)!.place;

// OK on an unsure card is refused: the job seeker picks the kind first (Q9).
export function planOf(items: Item[]): Plan {
  const routed: Routed[] = [];
  const dropped: number[] = [];
  for (const i of [...items].sort((a, b) => a.n - b.n)) {
    if (i.action === "drop") { dropped.push(i.n); continue; }
    if (i.kind === "unsure") throw new Error(`card ${i.n} is still unsure: pick a kind before OK`);
    if (!i.text.trim()) throw new Error(`card ${i.n} has no text`);
    routed.push({ n: i.n, kind: i.kind, text: i.text.trim(), place: placeOf(i.kind), ...(i.screenshot ? { screenshot: i.screenshot } : {}) });
  }
  return { routed, dropped };
}

// An OK'd card's screenshot is copied to <data>/captures/ (VM only, git-ignored
// there) and the card names the file; a dropped card's is not kept (Q10, Q11).
export function keepScreenshots(plan: Plan, capturesDir = join(DATA_DIR, "captures"), stamp = new Date().toISOString().replace(/[:.]/g, "-")): Routed[] {
  return plan.routed.map((r) => {
    if (!r.screenshot) return r;
    if (!existsSync(r.screenshot)) throw new Error(`card ${r.n}: screenshot not found: ${r.screenshot}`);
    mkdirSync(capturesDir, { recursive: true });
    const dest = join(capturesDir, `${stamp}-card${r.n}-${basename(r.screenshot)}`);
    copyFileSync(r.screenshot, dest);
    return { ...r, screenshot: dest };
  });
}

// ---------- rendering ----------

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function cardHtml(c: Card): string {
  const opts = KINDS.map((k) => `<option value="${k.kind}"${k.kind === c.kind ? " selected" : ""}>${esc(k.label)}</option>`).join("");
  return `<div class="card card-border bg-base-100 cp" data-n="${c.n}" data-shot="${esc(c.screenshot ?? "")}"><div class="card-body p-3 gap-2">
  <div class="flex items-center gap-2"><span class="badge badge-sm badge-neutral">${c.n}</span>
    <select class="select select-sm kind">${opts}</select>
    <span class="text-xs opacity-70 where"></span></div>
  ${c.screenshot ? `<div class="text-xs opacity-70">screenshot: ${esc(basename(c.screenshot))}</div>` : ""}
  <textarea class="textarea textarea-sm w-full text">${esc(c.text)}</textarea>
  <div class="flex gap-4 text-sm"><label class="flex items-center gap-1"><input type="radio" class="radio radio-xs" name="a-${c.n}" value="ok">OK</label>
    <label class="flex items-center gap-1"><input type="radio" class="radio radio-xs" name="a-${c.n}" value="drop">Drop</label>
    <button type="button" class="btn btn-ghost btn-xs clear">Clear</button></div>
</div></div>`;
}

// receipts: after Send, the page is read-only and shows where each card went ("dropped" for a Drop, passed by the caller; a card with no receipt shows "left out").
export function renderCapturePage(cards: Card[], id: string, receipts?: { n: number; went: string }[]): string {
  const places = JSON.stringify(Object.fromEntries(KINDS.map((k) => [k.kind, k.place])));
  const done = receipts ? new Map(receipts.map((r) => [r.n, r.went])) : null;
  const body = done
    ? `<table class="table table-sm bg-base-100"><thead><tr><th>#</th><th>Card</th><th>Went to</th></tr></thead><tbody>${
        cards.map((c) => `<tr><td>${c.n}</td><td>${esc(c.text)}</td><td>${esc(done.get(c.n) ?? "left out")}</td></tr>`).join("")}</tbody></table>`
    : `<div class="flex gap-2 items-center"><button type="button" id="ok-all" class="btn btn-sm">OK all</button><span class="text-xs opacity-70">skips Unsure and Drop cards</span></div>
${cards.map(cardHtml).join("\n")}
<div class="card bg-base-100"><div class="card-body gap-2 text-sm"><div id="summary" class="opacity-80">Nothing touched yet. Nothing goes anywhere before Send.</div>
  <div class="flex gap-2 items-center"><button type="button" id="send-btn" class="btn btn-primary btn-sm">Send</button><span id="sent" class="opacity-70"></span></div></div></div>`;
  return `<!doctype html>
<html lang="en" data-theme="emerald" data-lavish-annotate="on">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Capture: ${esc(id)}</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/daisyui.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/themes.css">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.4/dist/index.global.js"></script>
<style>html{font-size:90%}*,*::before,*::after{box-sizing:border-box}</style>
</head>
<body class="bg-base-200 text-base-content"><main class="mx-auto max-w-5xl p-4 lg:p-8 space-y-4">
<h1 class="text-2xl font-bold">Capture page</h1>
<div class="text-sm opacity-70">${done ? "Sent. Where each card went:" : `${cards.length} cards. OK what is right, change the kind or edit what is off, Drop what is wrong. Then Send. Screenshots go in Lavish's chat box.`}</div>
${body}
${done ? "" : `<script>
const CAPTURE = ${JSON.stringify(id)}, PLACES = ${places};
const cards = () => [...document.querySelectorAll('.cp')];
function sync(card) {
  const unsure = card.querySelector('.kind').value === 'unsure';
  card.querySelector('input[value=ok]').disabled = unsure;
  if (unsure && card.querySelector('input[value=ok]').checked) card.querySelector('input[value=ok]').checked = false;
  card.querySelector('.where').textContent = '→ ' + PLACES[card.querySelector('.kind').value];
}
function collect() {
  return cards().map(c => {
    const picked = (c.querySelector('input[type=radio]:checked') || {}).value;
    if (!picked) return null;
    return { n: Number(c.dataset.n), kind: c.querySelector('.kind').value, text: c.querySelector('.text').value.trim(), action: picked, screenshot: c.dataset.shot || undefined };
  }).filter(Boolean);
}
function summarize() {
  const items = collect(), ok = items.filter(i => i.action === 'ok').length;
  document.getElementById('summary').textContent = items.length ? items.length + ' touched: ' + ok + ' OK, ' + (items.length - ok) + ' dropped. The rest are left out.' : 'Nothing touched yet. Nothing goes anywhere before Send.';
  return items;
}
cards().forEach(c => {
  sync(c);
  c.addEventListener('change', () => { sync(c); summarize(); });
  c.querySelector('.clear').addEventListener('click', () => { c.querySelectorAll('input[type=radio]').forEach(r => { r.checked = false; }); summarize(); });
});
document.getElementById('ok-all').addEventListener('click', () => {
  cards().forEach(c => { const ok = c.querySelector('input[value=ok]'); if (!ok.disabled && !c.querySelector('input[value=drop]').checked) ok.checked = true; });
  summarize();
});
document.getElementById('send-btn').addEventListener('click', () => {
  const items = summarize();
  if (!items.length) return;
  if (window.lavish) window.lavish.queuePrompt('Route my Capture page ' + CAPTURE + ': every card below by its number, as the kind and text I left. Save only my words as the own_words chunk for a story; drop the Drops.', { tag: 'tracked-batch', text: 'Capture: ' + items.length + ' cards', queueKey: 'capture-' + CAPTURE, data: { capture: CAPTURE, items } });
  document.getElementById('sent').textContent = 'Queued ' + items.length + ' cards: now press Send to Agent.';
});
</script>`}
</main>
${ANNOYS_BLOCK}
</body></html>`;
}

if (import.meta.main) {
  const [cmd, file, out] = process.argv.slice(2);
  if (cmd === "page" && file) {
    const cards = JSON.parse(readFileSync(file, "utf8")) as Card[];
    const id = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
    const dest = out ?? join(process.cwd(), ".lavish", `capture-${id}.html`);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, renderCapturePage(cards, id));
    console.log(dest);
  } else if (cmd === "apply" && file) {
    const items = JSON.parse(readFileSync(file, "utf8")).items as Item[];
    const plan = planOf(items);
    console.log(JSON.stringify({ routed: keepScreenshots(plan), dropped: plan.dropped }, null, 2));
  } else {
    console.error("Usage: bun scripts/capture/capture.ts page <cards.json> [out.html] | apply <items.json>");
    process.exit(2);
  }
}
