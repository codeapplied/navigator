// Tags for the market codes (#715, target-role map step 4). Claude writes a
// proposals file (one tag per code with its proof); this builds the Lavish page
// where the job seeker confirms or changes every tag, and the page sends the
// answers back. save writes market_code.tag, only when every code has an
// explicit choice, and refuses a code that is already tagged.
//
//   bun scripts/documents/market-tags.ts build <proposals.json> [out.html]
//   bun scripts/documents/market-tags.ts save <proposals.json> <answers.json> [--dry-run]
//
// proposals.json: {"proposals": [{code, tag, proof, mixed?, basis}]}
// answers.json: the page's data: {"tags": [{code, tag}]}
import { Database } from "bun:sqlite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ANNOYS_BLOCK } from "../annoys-block";
import { backupDb } from "../backups";
import { NAVIGATOR_DB, openDb } from "../data-dir";
import { esc } from "./page-parts";

export const TAGS = ["knockout", "closable_gap", "strength"] as const;
export type Tag = (typeof TAGS)[number];

export interface Proposal { code: string; tag: Tag; proof: string; mixed?: string; basis: "batch" | "brief" | "none" }
export interface ProposalsFile { proposals: Proposal[] }
export interface AnswersFile { tags: { code: string; tag: string }[] }

const TAG_LABEL: Record<Tag, string> = { strength: "Strength", closable_gap: "Closable gap", knockout: "Knockout" };
const DEFINITIONS: Record<Tag, string> = {
  strength: "you can show it today, with Portfolio proof. Say it.",
  closable_gap: "you can't show it today, but weeks of work (a course, a small project, a Read-back of work you did) would. Don't let it stop you.",
  knockout: "it can't change within this job search (years of tenure, a degree, a language, a rule you won't bend). A posting that asks for it screens you out.",
};
const BASIS: Record<Proposal["basis"], string> = { batch: "from your batch 1–3 answers", brief: "from the brief's settled items", none: "no batch answer: Claude's lean only" };

const sql = (db: Database) => db.query("SELECT code, meaning, tag FROM market_code ORDER BY code").all() as { code: string; meaning: string; tag: string | null }[];

// Problems with a proposals file against market_code: a code with no proposal,
// an unknown code, a code twice, a tag outside the three, no proof.
export function proposalProblems(db: Database, file: ProposalsFile): string[] {
  const known = new Set(sql(db).map((r) => r.code));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of file.proposals) {
    if (!known.has(p.code)) out.push(`unknown code ${p.code}`);
    if (seen.has(p.code)) out.push(`code ${p.code} twice`);
    seen.add(p.code);
    if (!(TAGS as readonly string[]).includes(p.tag)) out.push(`${p.code}: bad tag ${p.tag}`);
    if (!p.proof?.trim()) out.push(`${p.code}: no proof`);
  }
  for (const c of known) if (!seen.has(c)) out.push(`no proposal for ${c}`);
  return out;
}

export function buildPage(db: Database, file: ProposalsFile): string {
  const problems = proposalProblems(db, file);
  if (problems.length) throw new Error(problems.join("\n"));
  const codes = new Map(sql(db).map((r) => [r.code, r]));
  const count = new Map((db.query("SELECT code, count(DISTINCT posting_id) AS n FROM market_need GROUP BY code").all() as { code: string; n: number }[]).map((r) => [r.code, r.n]));
  const total = file.proposals.length;
  const row = (p: Proposal) => `<div class="code card bg-base-100 border border-base-300 p-3 mb-2" data-code="${esc(p.code)}" data-claude="${p.tag}">
  <div class="flex flex-wrap items-baseline gap-2"><h3 class="font-bold">${esc(p.code)}</h3><span class="text-sm opacity-70">${esc(codes.get(p.code)!.meaning)} · asked by ${count.get(p.code) ?? 0} postings</span></div>
  <p class="text-sm mt-1">Claude proposes <b>${TAG_LABEL[p.tag]}</b> <span class="opacity-60">(${BASIS[p.basis]})</span></p>
  <p class="text-sm mt-1"><b>Proof:</b> ${esc(p.proof)}</p>${p.mixed ? `\n  <p class="text-sm mt-1"><b>Mixed:</b> ${esc(p.mixed)}</p>` : ""}
  <div class="mt-2 flex flex-wrap gap-3 items-center">${TAGS.map((t) => `<label class="cursor-pointer text-sm"><input type="radio" class="radio radio-xs" name="t-${esc(p.code)}" value="${t}"> ${TAG_LABEL[t]}</label>`).join("")}<button type="button" class="btn btn-xs same">Same as Claude</button><span class="state text-sm opacity-70"></span></div>
</div>`;
  const tabs = TAGS.map((t) => ({ t, rows: file.proposals.filter((p) => p.tag === t) })).filter((g) => g.rows.length);
  const script = `<script>
(() => {
  const rows = [...document.querySelectorAll(".code")];
  const picked = (r) => (r.querySelector("input:checked") || {}).value || "";
  const refresh = () => {
    rows.forEach((r) => { const v = picked(r); r.querySelector(".state").textContent = v ? (v === r.dataset.claude ? "\\u2714 agreed" : "\\u2714 changed from Claude\\u2019s") : ""; });
    const left = rows.filter((r) => !picked(r)).length;
    document.getElementById("left").textContent = left ? left + " of ${total} codes left" : "all ${total} decided";
    document.getElementById("send").disabled = left > 0;
  };
  rows.forEach((r) => {
    r.querySelectorAll("input").forEach((i) => i.addEventListener("change", refresh));
    r.querySelector(".same").addEventListener("click", () => { r.querySelector('input[value="' + r.dataset.claude + '"]').checked = true; refresh(); });
  });
  document.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-tab]").forEach((x) => x.classList.toggle("tab-active", x === b));
    document.querySelectorAll("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== b.dataset.tab; });
  }));
  document.getElementById("tags").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const d = { tags: rows.map((r) => ({ code: r.dataset.code, tag: picked(r) })) };
    window.lavish.queuePrompt("TAGS: my answers. Record nothing until I confirm; show me the dry run.", { tag: "tags", text: "Tag answers", element: ev.currentTarget, queueKey: "tags", data: d });
    window.lavish.sendQueuedPrompts();
    document.getElementById("status").textContent = "sent \\u2713";
  });
  refresh();
})();
</script>`;
  return `<!doctype html>
<html data-theme="emerald" lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tag the ${total} requirement codes</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/daisyui.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/themes.css">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.4/dist/index.global.js"></script>
<style>html{font-size:90%} *,*::before,*::after{box-sizing:border-box} .code:has(input:checked){border-left:3px solid #22c55e}</style>
</head>
<body class="bg-base-200 text-base-content">
<main class="mx-auto max-w-5xl p-4 pb-24">
<h1 class="text-xl font-bold">Tag the ${total} requirement codes</h1>
<p class="text-sm opacity-70">One tag per code, applied to every posting that asks for it. Choose a tag on every code, or press "Same as Claude". Send stays off until all are decided. Nothing is saved until you confirm in chat.</p>
<ul class="text-sm mt-3 list-disc pl-5">${TAGS.map((t) => `<li><b>${TAG_LABEL[t]}</b>: ${DEFINITIONS[t]}</li>`).join("")}</ul>
<form id="tags" class="mt-4">
<div role="tablist" class="tabs tabs-border mb-3">${tabs.map((g, i) => `<button type="button" role="tab" class="tab${i === 0 ? " tab-active" : ""}" data-tab="${g.t}">Claude: ${TAG_LABEL[g.t]} (${g.rows.length})</button>`).join("")}</div>
${tabs.map((g, i) => `<div data-pane="${g.t}"${i === 0 ? "" : " hidden"}>${g.rows.map(row).join("")}</div>`).join("\n")}
<div class="flex items-center gap-3 mt-4"><button id="send" class="btn btn-primary" type="submit" disabled>Send tags</button><span id="left" class="text-sm"></span><span id="status" class="text-sm opacity-70"></span></div>
</form>
</main>
${script}
${ANNOYS_BLOCK}
</body></html>`;
}

// What save would write, and the problems that stop it.
export interface SavePlan { problems: string[]; changes: { code: string; tag: Tag; claude: Tag; changed: boolean }[] }

export function planSave(db: Database, proposals: ProposalsFile, answers: AnswersFile): SavePlan {
  const problems = proposalProblems(db, proposals);
  const claude = new Map(proposals.proposals.map((p) => [p.code, p.tag]));
  const current = new Map(sql(db).map((r) => [r.code, r.tag]));
  const chosen = new Map<string, Tag>();
  for (const a of answers.tags) {
    if (!current.has(a.code)) problems.push(`answer for unknown code ${a.code}`);
    else if (chosen.has(a.code)) problems.push(`code ${a.code} answered twice`);
    else if (!(TAGS as readonly string[]).includes(a.tag)) problems.push(`${a.code}: no valid choice (${a.tag || "empty"})`);
    else if (current.get(a.code) !== null) problems.push(`${a.code} already tagged ${current.get(a.code)}`);
    else chosen.set(a.code, a.tag as Tag);
  }
  for (const c of current.keys()) if (!answers.tags.some((a) => a.code === c)) problems.push(`no answer for ${c}`);
  const changes = [...chosen].map(([code, tag]) => ({ code, tag, claude: claude.get(code)!, changed: claude.get(code) !== tag }));
  return { problems, changes };
}

// Writes market_code.tag for every code, all or nothing. Touches nothing else.
export function saveTags(db: Database, proposals: ProposalsFile, answers: AnswersFile): SavePlan {
  const plan = planSave(db, proposals, answers);
  if (plan.problems.length) throw new Error(plan.problems.join("\n"));
  db.transaction(() => {
    for (const c of plan.changes) db.query("UPDATE market_code SET tag = ? WHERE code = ?").run(c.tag, c.code);
  })();
  return plan;
}

function printPlan(plan: SavePlan) {
  for (const c of plan.changes) console.log(`${c.code}\tNULL → ${c.tag}${c.changed ? `\t(you changed Claude's ${c.claude})` : ""}`);
  const n = (t: Tag) => plan.changes.filter((c) => c.tag === t).length;
  console.log(`${plan.changes.length} codes: ${n("strength")} strength, ${n("closable_gap")} closable gap, ${n("knockout")} knockout; ${plan.changes.filter((c) => c.changed).length} changed from Claude's proposal`);
}

if (import.meta.main) {
  const [cmd, propPath, third, flag] = process.argv.slice(2);
  const proposals = JSON.parse(readFileSync(propPath, "utf8")) as ProposalsFile;
  if (cmd === "build") {
    const out = third ?? join(import.meta.dir, "../../.lavish", "market-tags.html");
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, buildPage(openDb(NAVIGATOR_DB, { readonly: true }), proposals));
    console.log(`wrote ${out}`);
  } else if (cmd === "save") {
    const answers = JSON.parse(readFileSync(third, "utf8")) as AnswersFile;
    if (flag === "--dry-run") {
      const plan = planSave(openDb(NAVIGATOR_DB, { readonly: true }), proposals, answers);
      printPlan(plan);
      if (plan.problems.length) console.log(`problems:\n${plan.problems.join("\n")}`);
    } else {
      backupDb(NAVIGATOR_DB, "navigator");
      const db = openDb(NAVIGATOR_DB);
      printPlan(saveTags(db, proposals, answers));
      db.close();
      console.log("saved tags");
    }
  } else {
    console.error("usage: market-tags.ts build <proposals.json> [out.html] | save <proposals.json> <answers.json> [--dry-run]");
    process.exit(1);
  }
}
