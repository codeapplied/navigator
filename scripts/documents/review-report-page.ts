// The Resume review report as a Lavish page (#808): the score, the top
// problems with Claude's fixes to approve or reject, the keyword match, and
// the Approve press. New content only: nothing from the old review page
// (#230, #686) is reused, Lavish is just where it is shown.
//
//   bun scripts/documents/review-report-page.ts build <drafts folder> <out.html>
//   bun scripts/documents/review-report-page.ts answer <drafts folder> <prompt data.json>
//   bun scripts/documents/review-report-page.ts approve <drafts folder> <prompt data.json>
//
// The drafts folder holds both Drafts (Navaneeth-Joypal-Resume-I-draft and
// -G-draft, .pdf and .json) and, written by Claude before the page is built:
//   review-runs/run-<n>.md   each cold reviewer report, word for word (3 runs)
//   review-fixes.json        Claude's fix for each top problem (Fix[])
// `answer` takes the data of a `fix-answers` prompt and keeps it in
// review-fix-answers.json beside them. Approving a fix never approves the
// Resume: `approve` takes the data of the `approve` prompt, refuses while a
// fix is unanswered or an approved fix waits to be written in, and refuses a
// press whose files aren't the Drafts as they are now (#783, #786); then it
// writes approval.json (saveApproval), the press finalize() reads. Claude
// never asks for the press (#709).
import type { Database } from "bun:sqlite";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { saveApproval, type Approval, type ResumeContent } from "../../resume/build";
import { claimsOf } from "../../resume/verify";
import { sha256File } from "../portfolio/inbox-status";
import { ANNOYS_BLOCK } from "../annoys-block";
import { esc, jsStr } from "./page-parts";
import { keywordMatch, keywordScore, mergeRuns, parseReport, score, topProblems, type Fix, type FixAnswer, type NeedRow, type RunReport } from "./review-report";

export const RUNS_DIR = "review-runs";
export const FIXES_FILE = "review-fixes.json";
export const ANSWERS_FILE = "review-fix-answers.json";

type Market = "india" | "international";
const SUFFIX: Record<Market, string> = { india: "I", international: "G" };

export interface Needs {
  onList: { need: string; count: number }[];
  postings: number;
  map: { requirement: string; verdict: string; facts: number[] }[];
  mapFrom: string; // which Base's map, for the page's footnote
}

export interface Report {
  folder: string;
  runs: RunReport[];
  drafts: { market: Market; pdf: string; json: string; pdfSha: string; jsonSha: string; content: ResumeContent }[];
  fixes: Fix[];
  answers: Record<string, FixAnswer>;
  needs: Needs;
}

const draftPath = (folder: string, m: Market, ext: string) => join(folder, `Navaneeth-Joypal-Resume-${SUFFIX[m]}-draft.${ext}`);

export function loadReport(folder: string, needs: Needs): Report {
  const dir = join(folder, RUNS_DIR);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^run-\d+\.md$/.test(f)).sort() : [];
  if (files.length < 3) throw new Error(`${dir} holds ${files.length} reviewer reports; the report needs 3 (run-1.md, run-2.md, run-3.md)`);
  const runs = files.map((f) => parseReport(readFileSync(join(dir, f), "utf8")));
  const drafts = (["india", "international"] as Market[]).map((market) => {
    const pdf = draftPath(folder, market, "pdf"), json = draftPath(folder, market, "json");
    return { market, pdf, json, pdfSha: sha256File(pdf), jsonSha: sha256File(json), content: JSON.parse(readFileSync(json, "utf8")) as ResumeContent };
  });
  const read = <T>(name: string, empty: T): T => (existsSync(join(folder, name)) ? (JSON.parse(readFileSync(join(folder, name), "utf8")) as T) : empty);
  return { folder, runs, drafts, fixes: read<Fix[]>(FIXES_FILE, []), answers: read<Record<string, FixAnswer>>(ANSWERS_FILE, {}), needs };
}

// Everything the page shows, worked out from the files.
export function reportView(r: Report) {
  const findings = mergeRuns(r.runs);
  const lines = r.drafts.flatMap((d) => claimsOf(d.content).map((c) => c.text));
  const cited = new Set(r.drafts.flatMap((d) => claimsOf(d.content).flatMap((c) => c.facts)));
  const keywords: NeedRow[] = keywordMatch(r.needs.onList, r.needs.postings, r.needs.map, cited);
  const problems = topProblems(findings, r.fixes).map((p) => {
    const a = p.fix ? r.answers[p.key] : undefined;
    // A fix whose after reads as its before keeps the line (no Fact backs a change): approving it writes nothing in.
    const pending = a?.answer === "approve" && !!p.fix && p.fix.after !== p.fix.before && lines.includes(p.fix.before);
    return { ...p, answer: a ?? null, pending };
  });
  const unanswered = problems.filter((p) => p.fix && !p.answer).length;
  const pending = problems.filter((p) => p.pending).length;
  return {
    score: score(r.runs, findings, keywordScore(keywords)),
    problems,
    steadyCount: findings.filter((f) => f.steady).length,
    keywords,
    postings: r.needs.postings,
    mapFrom: r.needs.mapFrom,
    sixSecond: r.runs.map((x) => x.sixSecond),
    approve: { ready: unanswered === 0 && pending === 0, unanswered, pending },
  };
}

export const pressOf = (r: Report): Approval["pdfs"] =>
  r.drafts.map((d) => ({ name: basename(d.pdf), sha256: d.pdfSha, json: { name: basename(d.json), sha256: d.jsonSha } }));

// ---------- the prompts the page sends ----------

// A `fix-answers` prompt's data: { answers: [{ key, answer, note? }] }.
export function saveAnswers(r: Report, data: { answers?: { key: string; answer: string; note?: string }[] }, at: string): string[] {
  const keys = new Set(reportView(r).problems.filter((p) => p.fix).map((p) => p.key));
  const done: string[] = [];
  for (const a of data.answers ?? []) {
    if (!keys.has(a.key)) throw new Error(`no fix for ${a.key}: rebuild the page`);
    if (a.answer !== "approve" && a.answer !== "reject") throw new Error(`answer for ${a.key} is ${a.answer}, not approve or reject`);
    const note = String(a.note ?? "").replace(/\s+/g, " ").trim().slice(0, 400);
    r.answers[a.key] = { answer: a.answer, ...(note ? { note } : {}), at };
    done.push(`${a.answer} · ${a.key}${note ? ` · ${note}` : ""}`);
  }
  writeFileSync(join(r.folder, ANSWERS_FILE), JSON.stringify(r.answers, null, 2));
  return done;
}

// An `approve` prompt's data: { pdfs, pressedAt }. Checked against the files as they are now.
export function approve(r: Report, data: { pdfs?: unknown; pressedAt?: string }): Approval {
  const v = reportView(r);
  if (!v.approve.ready) throw new Error(`not yet: ${v.approve.unanswered} fixes to answer, ${v.approve.pending} approved fixes to write in`);
  if (JSON.stringify(data.pdfs) !== JSON.stringify(pressOf(r))) throw new Error("the press names other files than the Drafts as they are now: rebuild the page and press again");
  const press = { pdfs: pressOf(r), pressedAt: data.pressedAt };
  saveApproval(r.folder, press);
  return press;
}

// ---------- the page ----------

const TAG_BADGE = { fatal: "badge-error", costly: "badge-warning", polish: "badge-ghost" } as const;
const STATE_BADGE = { shown: "badge-success", "backed, not shown": "badge-warning", "not backed": "badge-error", "not mapped": "badge-ghost" } as const;

export function renderReport(r: Report): string {
  const v = reportView(r);
  const s = v.score;
  const scoreTab = `<div class="card bg-base-100"><div class="card-body">
  <div class="flex items-center gap-4"><div class="text-5xl font-bold">${s.total}</div><div><div class="text-lg font-semibold capitalize">${esc(s.band)}</div><div class="text-sm opacity-70">out of 100 · a guide, not a callback forecast</div></div></div>
  <div class="overflow-x-auto"><table class="table table-sm"><thead><tr><th>Part</th><th>Score</th><th>What this band means</th></tr></thead><tbody>
  ${s.parts.map((p) => `<tr><td>${esc(p.name)} <span class="opacity-60">(${p.weight}%)</span></td><td class="whitespace-nowrap"><b>${p.score}</b> <span class="capitalize">${esc(p.band)}</span><progress class="progress progress-success w-24 block" value="${p.score}" max="100" aria-label="${esc(p.name)}: ${p.score} of 100"></progress>${p.unsure ? `<div class="text-warning-content bg-warning/30 rounded px-1 text-xs mt-1">unsure: the 3 reviews gave ${p.runScores.join(", ")}</div>` : ""}</td><td class="text-sm">${esc(p.example)}</td></tr>`).join("")}
  </tbody></table></div>
  <div class="text-sm opacity-70">How the 3 cold reviews read the page in a few seconds:</div><ul class="list-disc pl-5 text-sm">${v.sixSecond.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
</div></div>`;

  const fixBlock = (p: (typeof v.problems)[number]) => {
    if (!p.fix) return `<div class="text-sm opacity-70">No fix written yet.</div>`;
    const keep = p.fix.after === p.fix.before;
    const body = keep
      ? `<div class="text-sm"><b>Claude's fix: keep the line as it is.</b> ${esc(p.fix.why)}</div>`
      : `<div class="text-xs font-bold opacity-60">CLAUDE'S FIX</div><div class="font-serif text-sm bg-error/10 rounded p-2">${esc(p.fix.before)}</div><div class="font-serif text-sm bg-success/15 rounded p-2">${p.fix.after ? esc(p.fix.after) : "<i>cut the line</i>"}</div><div class="text-sm opacity-80">${esc(p.fix.why)}</div>`;
    const picked = (a: string) => (p.answer?.answer === a ? " btn-active" : "");
    const status = p.pending ? `<span class="text-sm opacity-70">approved: Claude writes it in and rebuilds</span>` : p.answer ? `<span class="text-sm opacity-70">${p.answer.answer === "approve" ? (keep ? "agreed" : "approved") : "rejected"}</span>` : "";
    return `${body}<div class="flex flex-wrap items-center gap-2 mt-1" data-key="${esc(p.key)}">
      <button type="button" class="btn btn-sm btn-success${picked("approve")}" data-answer="approve">${keep ? "Agree" : "Approve fix"}</button>
      <button type="button" class="btn btn-sm${picked("reject")}" data-answer="reject">Reject</button>
      <input type="text" class="input input-sm flex-1 min-w-48" aria-label="Why, or what to write instead (optional)" placeholder="why, or what to write instead (optional)" value="${esc(p.answer?.note ?? "")}">${status}</div>`;
  };
  const problemsTab = `<div class="alert alert-soft text-sm"><span>Most serious first, by the rule each breaks: <b>fatal</b>, <b>costly</b>, <b>polish</b>. That is rule severity, not a measured callback cost: there are 4 outcomes so far. Each problem was found by at least 2 of the 3 cold reviews (${v.steadyCount} in all; the top ${v.problems.length} are here). Mark each fix, then press <b>Send my answers</b>.</span></div>
  ${v.problems.length ? v.problems.map((p, i) => `<div class="card bg-base-100"><div class="card-body p-4 gap-2">
    <h3 class="font-semibold">${i + 1}. <span class="badge badge-sm ${TAG_BADGE[p.tag]}">${p.tag}</span> ${esc(p.rule)} · ${esc(p.rule_name)} <span class="text-sm font-normal opacity-60">· ${p.holds} of ${p.runs} reviews</span></h3>
    <div class="font-serif text-sm">"${esc(p.line)}"</div><div class="text-sm opacity-80">${esc(p.what)}</div>${fixBlock(p)}</div></div>`).join("") : `<div class="card bg-base-100"><div class="card-body">No problem was found by 2 of the 3 reviews.</div></div>`}
  <div class="flex items-center gap-3"><button type="button" class="btn btn-primary" id="send-answers">Send my answers</button><span id="answers-note" class="text-sm" role="status"></span></div>`;

  const order = { shown: 0, "backed, not shown": 1, "not backed": 2, "not mapped": 3 } as const;
  const keywordsTab = `<div class="card bg-base-100"><div class="card-body">
  <p class="text-sm opacity-80">What ${v.postings} postings in your target families ask for, matched to the Resume through the Facts behind each line (Requirement map of ${esc(v.mapFrom)}). Score ${s.parts.find((p) => p.id === "keywords")!.score}: a need shown counts in full, one backed by your work but not shown counts a third.</p>
  <div class="overflow-x-auto"><table class="table table-sm"><thead><tr><th>Need</th><th>Asked by</th><th>On the Resume</th></tr></thead><tbody>
  ${[...v.keywords].sort((a, b) => order[a.state] - order[b.state] || b.count - a.count).map((k) => `<tr><td>${esc(k.need)}</td><td>${k.count} of ${k.postings}</td><td><span class="badge badge-sm ${STATE_BADGE[k.state]}">${esc(k.state)}</span></td></tr>`).join("")}
  </tbody></table></div></div></div>`;

  const approveTab = `<div class="card bg-base-100"><div class="card-body gap-3">
  <p class="text-sm">Approving here sends both versions, India and international, exactly as they are now. Approving a fix on the Problems tab never does this.</p>
  <ul class="text-sm list-disc pl-5">${r.drafts.map((d) => `<li>${esc(basename(d.pdf))} · fingerprint ${d.pdfSha.slice(0, 8)}</li>`).join("")}</ul>
  <div class="flex items-center gap-3"><button type="button" class="btn btn-success" id="approve"${v.approve.ready ? "" : " disabled"}>Approve both versions</button><span id="approve-note" class="text-sm" role="status">${v.approve.ready ? "" : esc(`Opens once every fix is answered${v.approve.pending ? " and the approved ones are written in" : ""}.`)}</span></div>
</div></div>`;

  const tabs: [string, string, string][] = [
    ["score", "Score", scoreTab],
    ["problems", `Problems (${v.problems.length})`, problemsTab],
    ["keywords", "Keyword match", keywordsTab],
    ["approve-tab", "Approve", approveTab],
  ];
  return `<!doctype html>
<html lang="en" data-theme="emerald">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Resume review report</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/daisyui.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/themes.css">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.4/dist/index.global.js"></script>
<style>html{font-size:90%}.panel{display:none}.panel.active{display:block}</style>
</head>
<body class="bg-base-200 text-base-content"><main class="mx-auto max-w-5xl p-4 lg:p-8 space-y-4">
<h1 class="text-2xl font-bold">Resume review report</h1>
<div role="tablist" class="tabs tabs-box bg-base-100">${tabs.map(([id, name], i) => `<button role="tab" class="tab${i ? "" : " tab-active"}" data-tab="${id}">${esc(name)}</button>`).join("")}</div>
${tabs.map(([id, , body], i) => `<section id="${id}" class="panel space-y-3${i ? "" : " active"}">${body}</section>`).join("\n")}
</main>
<script>
const PRESS = JSON.parse(${jsStr(JSON.stringify(pressOf(r)))});
const tabsEls = document.querySelectorAll('[data-tab]');
tabsEls.forEach((t) => t.addEventListener('click', () => {
  tabsEls.forEach((x) => x.classList.toggle('tab-active', x === t));
  document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === t.dataset.tab));
}));
// Fix answers: marked on the page, sent together as one prompt tagged 'fix-answers'.
const marks = {};
document.querySelectorAll('[data-key]').forEach((row) => {
  row.querySelectorAll('[data-answer]').forEach((b) => b.addEventListener('click', () => {
    marks[row.dataset.key] = b.dataset.answer;
    row.querySelectorAll('[data-answer]').forEach((x) => x.classList.toggle('btn-active', x === b));
  }));
});
document.getElementById('send-answers').addEventListener('click', () => {
  const answers = [...document.querySelectorAll('[data-key]')].filter((row) => marks[row.dataset.key])
    .map((row) => ({ key: row.dataset.key, answer: marks[row.dataset.key], note: row.querySelector('input').value.trim() }));
  const note = document.getElementById('answers-note');
  if (!answers.length) { note.textContent = 'Mark at least one fix first.'; return; }
  window.lavish.queuePrompt('My answers on ' + answers.length + ' fixes in the Resume review report.', { tag: 'fix-answers', text: answers.length + ' fix answers', data: { answers } });
  window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
  note.textContent = 'Sent: ' + answers.length + ' answers. Claude writes the approved fixes in and rebuilds this page.';
});
// Approve: its own press, armed for 5 seconds by the first click (Lavish blocks pop-ups),
// carrying the sha256 of both PDFs and Selection JSONs this page was built from.
const approveBtn = document.getElementById('approve');
let armed = null;
approveBtn.addEventListener('click', () => {
  if (!armed) { approveBtn.textContent = 'Click again to approve'; armed = setTimeout(() => { armed = null; approveBtn.textContent = 'Approve both versions'; }, 5000); return; }
  clearTimeout(armed); armed = null; approveBtn.textContent = 'Approve both versions';
  window.lavish.queuePrompt('Approve both versions (India and international) of this Draft.', { tag: 'approve', text: 'Approve both versions', data: { pdfs: PRESS, pressedAt: new Date().toISOString() } });
  window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
  document.getElementById('approve-note').textContent = 'Approval sent.';
});
</script>
${ANNOYS_BLOCK}
</body></html>`;
}

// ---------- running it ----------

export function realNeeds(nav: Database, tally: (db: Database) => { postings: number; onList: { need: string; count: number }[] }): Needs {
  const t = tally(nav);
  const base = nav.query("SELECT id, created_at, requirement_map FROM sent_document WHERE kind = 'resume' AND requirement_map IS NOT NULL ORDER BY id DESC LIMIT 1").get() as { id: number; created_at: string; requirement_map: string };
  return { onList: t.onList.map((n) => ({ need: n.need, count: n.count })), postings: t.postings, map: JSON.parse(base.requirement_map), mapFrom: `Base Resume #${base.id}, ${base.created_at.slice(0, 10)}` };
}

if (import.meta.main) {
  const { openDb, NAVIGATOR_DB } = await import("../data-dir");
  const { tally } = await import("../job-needs/job-needs");
  const [cmd, folder, arg] = process.argv.slice(2);
  if (!["build", "answer", "approve"].includes(cmd ?? "") || !folder || !arg) {
    console.error("usage: bun scripts/documents/review-report-page.ts build <drafts folder> <out.html> | answer <drafts folder> <data.json> | approve <drafts folder> <data.json>");
    process.exit(1);
  }
  const r = loadReport(folder, realNeeds(openDb(NAVIGATOR_DB, { readonly: true }), tally));
  if (cmd === "build") {
    writeFileSync(arg, renderReport(r));
    const v = reportView(r);
    console.log(`${arg} · score ${v.score.total} · ${v.problems.length} top problems · ${v.approve.unanswered} fixes to answer, ${v.approve.pending} to write in`);
  } else if (cmd === "answer") {
    for (const line of saveAnswers(r, JSON.parse(readFileSync(arg, "utf8")), new Date().toISOString().replace(/\.\d+Z$/, "Z"))) console.log(line);
  } else {
    const press = approve(r, JSON.parse(readFileSync(arg, "utf8")));
    console.log(`approved · ${press.pdfs.map((p) => `${p.name} ${p.sha256.slice(0, 8)}`).join(" · ")}`);
  }
}
