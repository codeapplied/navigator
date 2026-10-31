// A batch of market-sample jobs for the job seeker to judge (#714, target-role
// map step 3). Claude writes a cards file (its read and call per posting); this
// builds the Lavish page, where the job seeker gives their own call before
// Claude's is shown, answers the Resume check, and ranks the batch's jobs. The
// page sends the answers back; save records them in market_review and makes a
// prospect Application for each APPLY pick (an existing one with the same link
// is reused). Nothing becomes a Share, so the batch stays out of the
// Requirement list (#234).
//
//   bun scripts/documents/market-batch.ts build <cards.json> [out.html]
//   bun scripts/documents/market-batch.ts save <cards.json> <answers.json> [--dry-run]
//
// cards.json: {"batch": n, "callShownFirst"?: bool, "cards": [Card]}
// answers.json: the page's data: {"batch": n, "jobs": [Answer], "decisions": {...}}
import { Database } from "bun:sqlite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { ANNOYS_BLOCK } from "../annoys-block";
import { backupDb } from "../backups";
import { NAVIGATOR_DB, PORTFOLIO_DB, openDb } from "../data-dir";
import { loadResumeCheck } from "./market-check";
import { esc } from "./page-parts";

export const CALLS = ["APPLY", "STRETCH", "MAYBE", "SKIP"] as const;
export type Call = (typeof CALLS)[number];

export interface Card {
  id: number; // market_posting.id
  facts: string[]; // the badges: place, years, pay, shift
  plain: string; // the job in plain words
  strengths: string[];
  stretch: string[];
  knockout: string; // "none" or the line that screens the job seeker out
  call: Call;
  reason: string;
  yearsNote: string;
  years?: 0 | 1 | 2; // Claude's read of the years line: 2 meets, 1 stretch, 0 gap
}
export interface CardsFile { batch: number; callShownFirst?: boolean; cards: Card[] }

export interface ResumeAnswer { need: number; mine: "resume" | "silent" | "missing"; you: string; line: string }
export interface Answer { id: number; seekerCall: Call | null; why: string[]; rank: number | null; want?: number | null; note?: string; resumeCheck: ResumeAnswer[] }
export interface AnswersFile { batch: number; jobs: Answer[] }

// Claude's read of each need code against the Base Resume and the Portfolio,
// for the meter: 2 = meets it, 1 = stretch, 0 = gap. A code absent here reads 1.
export const READ: Record<string, 0 | 1 | 2> = {
  "crm-admin": 2, enrichment: 2, outbound: 2, "lead-qualification": 2, "gtm-automation": 2, "python-sql-apis": 2, "funnel-analysis": 2,
  "reporting-bi": 2, experiments: 2, "reliable-systems": 2, "build-vs-buy": 2, "ai-fluency": 2, "top-school": 2, "marketplace-growth": 2,
  "financial-modelling": 2, "process-sops": 2, ownership: 2, "learn-fast": 2, "cross-team": 2, "customer-communication": 2, "startup-pace": 2,
  "sales-experience": 1, "exec-decks": 1, "strategy-projects": 1, "phone-field": 1, "partner-accounts": 1, "product-judgment": 1,
  enablement: 1, industry: 1, "paid-acquisition": 0, "consulting-banking": 0, "contracts-billing": 0,
};
const WHY = ["work", "place", "pay", "company", "level", "shift"];
const CALL_BADGE: Record<Call, string> = { APPLY: "badge-success", STRETCH: "badge-warning", MAYBE: "badge-info", SKIP: "badge-error" };
const BTN: Record<string, [string, string][]> = {
  resume: [["right", "right"], ["not-really", "not really"]],
  silent: [["include", "put it on the Resume"], ["not-needed", "not needed"]],
  missing: [["did-it", "I did it, not recorded"], ["truly-missing", "truly missing"], ["no-matter", "doesn't matter"]],
};
const LABEL: Record<string, string> = { resume: "✔ On your Resume", silent: "🔇 Silently ignored: in your Portfolio, not on the Resume", missing: "✘ Missing: in neither" };

// Problems with a cards file against the market sample: postings that don't
// exist, a posting twice, a call outside the four.
export function cardProblems(db: Database, file: CardsFile): string[] {
  const problems: string[] = [];
  if (!Number.isInteger(file.batch) || file.batch < 1) problems.push(`batch ${JSON.stringify(file.batch)} is not a whole number from 1`);
  const seen = new Set<number>();
  for (const c of file.cards) {
    if (!Number.isInteger(c.id)) problems.push(`posting id ${JSON.stringify(c.id)} is not a whole number`);
    else if (!db.query("SELECT 1 FROM market_posting WHERE id = ?").get(c.id)) problems.push(`posting ${c.id} is not in the market sample`);
    if (seen.has(c.id)) problems.push(`posting ${c.id} is in the batch twice`);
    seen.add(c.id);
    if (!CALLS.includes(c.call)) problems.push(`posting ${c.id}: call ${c.call} is not one of ${CALLS.join(", ")}`);
  }
  return problems;
}

// The job seeker's earlier Resume-check answers, by need code and box, so a
// need decided on one card shows as decided on every later card.
export function earlierDecisions(db: Database, beforeBatch: number): Record<string, { status: string; value: string; job: string }> {
  const out: Record<string, { status: string; value: string; job: string }> = {};
  const rows = db.query("SELECT r.resume_check, p.company FROM market_review r JOIN market_posting p ON p.id = r.posting_id WHERE r.batch < ? ORDER BY r.batch, r.id").all(beforeBatch) as { resume_check: string; company: string }[];
  for (const r of rows)
    for (const a of JSON.parse(r.resume_check) as ResumeAnswer[]) {
      const code = (db.query("SELECT code FROM market_need WHERE id = ?").get(a.need) as { code: string } | null)?.code;
      if (code && a.you) out[`${code}|${a.mine}`] = { status: a.mine, value: a.you, job: r.company };
    }
  return out;
}

type Checker = ReturnType<typeof loadResumeCheck>;

// JSON safe inside a <script>: a "<" in the data can't close the tag.
const scriptJson = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c");

function meter(db: Database, c: Card) {
  const rows = db.query("SELECT code FROM market_need WHERE posting_id = ? AND kind IN ('must','nice')").all(c.id) as { code: string }[];
  const reads = rows.map((r) => (r.code === "years" ? c.years ?? 1 : READ[r.code] ?? 1));
  return { met: reads.filter((r) => r === 2).length, part: reads.filter((r) => r === 1).length, gaps: reads.filter((r) => r === 0).length, total: reads.length };
}

function resumeCheck(db: Database, id: number, ck: Checker, market: Map<string, number>, total: number): string {
  let rows = db.query("SELECT id, kind, wording, code FROM market_need WHERE posting_id = ? AND kind IN ('must','nice') AND code <> 'years' ORDER BY id").all(id) as { id: number; kind: string; wording: string; code: string }[];
  if (rows.length < 6) rows = rows.concat(db.query("SELECT id, kind, wording, code FROM market_need WHERE posting_id = ? AND kind = 'work' ORDER BY id").all(id) as typeof rows);
  const checked = rows.map((r) => ({ ...r, ck: ck.check(r.code, r.wording) }));
  const count = (st: string) => checked.filter((r) => r.ck.status === st).length;
  const groups = (["silent", "missing", "resume"] as const).map((st) => {
    const g = checked.filter((r) => r.ck.status === st);
    if (!g.length) return "";
    const colour = st === "resume" ? "text-success" : st === "silent" ? "text-warning" : "text-error";
    return `<div class="mt-2"><div class="text-xs font-bold ${colour}">${LABEL[st]} (${g.length})</div>${g.map((r) => `
      <div class="rc" data-need="${r.id}" data-code="${esc(r.code)}" data-status="${st}" data-text="${esc(r.wording.slice(0, 110))}">
        <div class="text-sm">${esc(r.wording)}${r.kind === "nice" ? ' <span class="badge badge-xs">nice to have</span>' : r.kind === "work" ? ' <span class="badge badge-xs badge-ghost">duty</span>' : ""}</div>
        ${r.ck.evidence ? `<div class="text-xs opacity-70">Resume: ${esc(r.ck.evidence)}</div>` : ""}
        ${r.ck.facts.map((fid) => `<div class="text-xs text-warning">Portfolio #${fid}: ${esc((ck.facts.get(fid) ?? "").slice(0, 150))}</div>
          <div class="text-xs ml-3"><b>Why it's off the Resume:</b> ${ck.whyOut(fid).map(esc).join(" · ")}</div>`).join("")}
        ${st !== "resume" ? `<div class="text-xs ml-3"><b>Why it matters:</b> this job asks for it${market.get(r.code) ? `, and ${market.get(r.code)} of ${total} postings in the market sample ask for the same need` : ""}.</div>` : ""}
        ${r.ck.tools.filter((t) => t.where !== "resume").map((t) => `<span class="badge badge-xs ${t.where === "none" ? "badge-error" : "badge-warning"} badge-soft">${esc(t.name)}: ${t.where === "none" ? "nowhere" : "Portfolio only"}</span>`).join(" ")}
        <div class="decided text-xs text-success"></div>
        <div class="join mt-1">${BTN[st].map(([v, l]) => `<input class="join-item btn btn-xs" type="radio" name="rc-${r.id}" value="${v}" aria-label="${l}">`).join("")}</div>
      </div>`).join("")}</div>`;
  }).join("");
  return `<details class="mt-3 border border-base-300 rounded-box p-3" open><summary class="cursor-pointer font-semibold text-sm">Resume check: ${count("resume")} on your Resume · <span class="text-warning">${count("silent")} silently ignored</span> · <span class="text-error">${count("missing")} missing</span></summary>${groups}</details>`;
}

function card(db: Database, c: Card, n: number, of: number, ck: Checker, market: Map<string, number>, total: number): string {
  const p = db.query("SELECT company, job_title, url FROM market_posting WHERE id = ?").get(c.id) as { company: string; job_title: string; url: string | null };
  const m = meter(db, c);
  const pct = m.total ? Math.round(((m.met + m.part * 0.5) / m.total) * 100) : 0;
  const clear = c.knockout.startsWith("none");
  return `
<section class="card bg-base-100 border border-base-300 p-5 mb-4 job" data-id="${c.id}" data-name="${esc(`${p.company} · ${p.job_title}`)}" data-call="${c.call}">
  <div class="flex flex-wrap items-baseline gap-2"><span class="opacity-50 text-sm">${n + 1}/${of}</span><h2 class="text-lg font-bold">${esc(p.job_title)}</h2><span class="opacity-70">· ${esc(p.company)}</span>${p.url ? `<a class="link link-primary text-sm" href="${esc(p.url)}" target="_blank">posting ↗</a>` : ""}</div>
  <div class="flex flex-wrap gap-1 mt-1">${c.facts.map((f) => `<span class="badge badge-sm badge-ghost">${esc(f)}</span>`).join("")}</div>
  <p class="text-sm mt-2"><b>In plain words:</b> ${esc(c.plain)}</p>
  <div class="mt-3 grid sm:grid-cols-[9rem_1fr] gap-x-3 gap-y-1 text-sm">
    <div class="font-semibold">My read</div>
    <div><progress class="progress ${clear ? "progress-success" : "progress-error"} w-40 align-middle" value="${pct}" max="100"></progress> <span class="text-xs">meets ${m.met} of ${m.total} asked lines, partly ${m.part}, gap ${m.gaps}${clear ? "" : " · <b>knockout overrides</b>"}</span></div>
    <div class="opacity-70">✔ strengths</div><div>${c.strengths.map(esc).join(" · ")}</div>
    <div class="opacity-70">⚠ stretch</div><div>${c.stretch.map(esc).join(" · ")} · <i>years: ${esc(c.yearsNote)}</i></div>
    <div class="opacity-70">✘ knockout</div><div>${esc(c.knockout)}</div>
  </div>
  ${resumeCheck(db, c.id, ck, market, total)}
  <div class="mt-3 p-3 rounded-box bg-base-200 text-sm flex flex-wrap items-center gap-3">
    <span class="font-semibold">Your call:</span>
    <div class="join">${CALLS.map((k) => `<input class="join-item btn btn-sm" type="radio" name="v-${c.id}" value="${k}" aria-label="${k}">`).join("")}</div>
    <span class="why">what decided it: ${WHY.map((w) => `<label class="cursor-pointer"><input type="checkbox" class="checkbox checkbox-xs" value="${w}"> ${w}</label>`).join(" ")}</span>
    <input type="text" class="input input-xs grow min-w-48 note" placeholder="note (optional)">
  </div>
  <div class="mine mt-2 text-sm" hidden><b>My call:</b> <span class="badge ${CALL_BADGE[c.call]}">${c.call}</span> ${esc(c.reason)} <span class="match"></span></div>
</section>`;
}

export function buildPage(db: Database, file: CardsFile, ck: Checker): string {
  const problems = cardProblems(db, file);
  if (problems.length) throw new Error(problems.join("\n"));
  const market = new Map((db.query("SELECT code, count(DISTINCT posting_id) AS n FROM market_need WHERE kind IN ('work','must','nice') GROUP BY code").all() as { code: string; n: number }[]).map((r) => [r.code, r.n]));
  const total = (db.query("SELECT count(*) AS n FROM market_posting").get() as { n: number }).n;
  const of = file.cards.length;
  const seed = earlierDecisions(db, file.batch);
  const script = `<script>
(() => {
  const t0 = Date.now(); let moves = 0;
  // decide once: a choice on one line applies to every line with the same need and the same box, on every card
  const decisions = Object.assign({}, ${scriptJson(seed)});
  const LABELS = { right: "right", "not-really": "not really", include: "on the Resume", "not-needed": "not needed", "did-it": "you did it, not recorded", "truly-missing": "truly missing", "no-matter": "doesn\\u2019t matter" };
  const short = (rc) => rc.closest(".job").dataset.name.split(" \\u00b7 ")[0];
  const apply = () => document.querySelectorAll(".rc").forEach((rc) => {
    const d = decisions[rc.dataset.code + "|" + rc.dataset.status], note = rc.querySelector(".decided");
    if (!d) { note.textContent = ""; delete rc.dataset.decided; return; }
    const inp = [...rc.querySelectorAll("input")].find((i) => i.value === d.value); if (inp) inp.checked = true;
    note.textContent = short(rc) === d.job ? "" : "\\u2714 Decided: " + LABELS[d.value] + " (you chose it on " + d.job + "). Click another button to change it everywhere.";
    rc.dataset.decided = "1";
  });
  document.querySelectorAll(".rc input").forEach((inp) => inp.addEventListener("change", () => {
    const rc = inp.closest(".rc");
    decisions[rc.dataset.code + "|" + rc.dataset.status] = { status: rc.dataset.status, value: inp.value, job: short(rc) };
    apply();
  }));
  apply();
  // my call stays hidden until you give yours
  document.querySelectorAll(".job").forEach((j) => j.querySelectorAll("input[name^=v-]").forEach((inp) => inp.addEventListener("change", () => {
    const mine = j.querySelector(".mine"); mine.hidden = false;
    mine.querySelector(".match").textContent = inp.value === j.dataset.call ? "\\u2714 same as yours" : "\\u2260 yours was " + inp.value;
  })));
  // ranking: 1 = the job you want most
  const list = document.getElementById("rank");
  const draw = () => [...list.children].forEach((li, i) => { li.querySelector(".n").textContent = i + 1; });
  list.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const li = b.closest("li");
    if (b.dataset.move === "up" && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
    if (b.dataset.move === "down" && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
    list.dataset.touched = "1"; draw();
  });
  document.getElementById("rank-ok").addEventListener("change", (e) => { if (e.target.checked) list.dataset.touched = "1"; });
  draw();
  document.addEventListener("change", () => { moves++; });
  document.getElementById("batch").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const order = [...list.children].map((li) => +li.dataset.id);
    const ranked = !!list.dataset.touched;
    const jobs = [...document.querySelectorAll(".job")].map((j) => ({ id: +j.dataset.id,
      seekerCall: (j.querySelector("input[name^=v-]:checked") || {}).value || null,
      why: [...j.querySelectorAll(".why input:checked")].map((i) => i.value),
      rank: ranked ? order.indexOf(+j.dataset.id) + 1 : null,
      note: j.querySelector(".note").value.trim(),
      resumeCheck: [...j.querySelectorAll(".rc")].map((r) => ({ need: +r.dataset.need, mine: r.dataset.status, you: (r.querySelector("input:checked") || {}).value || "", line: r.dataset.text })).filter((x) => x.you) }));
    const d = { batch: ${file.batch}, jobs, decisions, moves, seconds: Math.round((Date.now() - t0) / 1000) };
    window.lavish.queuePrompt("BATCH ${file.batch}: my answers. Record nothing until I confirm; tell me what you would record and what you learned.", { tag: "batch", text: "Batch ${file.batch} answers", element: ev.currentTarget, queueKey: "batch${file.batch}", data: d });
    window.lavish.sendQueuedPrompts();
    document.getElementById("status").textContent = "sent \\u2713 (" + jobs.filter((j) => j.seekerCall).length + " of ${of} calls" + (ranked ? ", ranked" : ", not ranked") + ")";
  });
})();
</script>`;
  const rankRows = file.cards.map((c) => {
    const p = db.query("SELECT company, job_title FROM market_posting WHERE id = ?").get(c.id) as { company: string; job_title: string };
    return `<li class="flex items-center gap-2 py-1" data-id="${c.id}"><span class="n badge badge-sm w-8"></span><span class="grow">${esc(p.company)} · ${esc(p.job_title)}</span><button type="button" class="btn btn-xs" data-move="up" aria-label="move up">↑</button><button type="button" class="btn btn-xs" data-move="down" aria-label="move down">↓</button></li>`;
  }).join("");
  return `<!doctype html>
<html data-theme="emerald" lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Batch ${file.batch}: ${of} jobs</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/daisyui.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/themes.css">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.4/dist/index.global.js"></script>
<style>html{font-size:90%} *,*::before,*::after{box-sizing:border-box} .rc{padding:.4rem .5rem;border-left:3px solid #e7e5e4;margin:.3rem 0} .rc:has(input:checked){border-left-color:#22c55e} .rc[data-decided]{background:#f0fdf4}</style>
</head>
<body class="bg-base-200 text-base-content">
<main class="mx-auto max-w-5xl p-4 pb-24">
<h1 class="text-xl font-bold">Batch ${file.batch}: ${of} jobs</h1>
<p class="text-sm opacity-70">For each job: answer the Resume check where you have something to say, then give your own call. My call shows only after you give yours. At the end, rank the ${of} jobs by how much you want them. Nothing is saved until you confirm in chat.</p>
<form id="batch" class="mt-4">${file.cards.map((c, i) => card(db, c, i, of, ck, market, total)).join("")}
<section class="card bg-base-100 border border-base-300 p-5 mb-4">
  <h2 class="text-lg font-bold">Rank the ${of} jobs</h2>
  <p class="text-sm opacity-70">1 = the job you want most. Move rows with ↑ ↓.</p>
  <ol id="rank" class="mt-2">${rankRows}</ol>
  <label class="text-sm mt-2 cursor-pointer"><input id="rank-ok" type="checkbox" class="checkbox checkbox-xs"> this order is right as it stands</label>
</section>
<div class="flex items-center gap-3"><button class="btn btn-primary" type="submit">Send batch ${file.batch}</button><span id="status" class="text-sm opacity-70"></span></div></form>
</main>
${script}
${ANNOYS_BLOCK}
</body></html>`;
}

// What save would write, and the problems that stop it.
export interface SavePlan { problems: string[]; reviews: { posting: string; claudeCall: Call; seekerCall: Call | null; rank: number | null; application: "new" | number | null }[] }

const ATS: Record<string, string> = { ashby: "Ashby", greenhouse: "Greenhouse", lever: "Lever", personio: "Personio" };

export function planSave(db: Database, cards: CardsFile, answers: AnswersFile): SavePlan {
  const problems = cardProblems(db, cards);
  if (answers.batch !== cards.batch) problems.push(`answers are for batch ${answers.batch}, cards for batch ${cards.batch}`);
  if (db.query("SELECT 1 FROM market_review WHERE batch = ?").get(cards.batch)) problems.push(`batch ${cards.batch} is already saved`);
  const byId = new Map(answers.jobs.map((j) => [j.id, j]));
  for (const c of cards.cards) if (!byId.has(c.id)) problems.push(`posting ${c.id} has no answer`);
  for (const j of answers.jobs) {
    if (!cards.cards.some((c) => c.id === j.id)) problems.push(`answer for posting ${j.id}, which isn't in the batch`);
    if (j.seekerCall !== null && !CALLS.includes(j.seekerCall)) problems.push(`posting ${j.id}: call ${j.seekerCall} is not one of ${CALLS.join(", ")}`);
  }
  const ranks = answers.jobs.map((j) => j.rank);
  if (ranks.some((r) => r !== null)) {
    const want = answers.jobs.map((_, i) => i + 1).join(",");
    if ([...ranks].sort((a, b) => (a ?? 0) - (b ?? 0)).join(",") !== want) problems.push(`ranks must be 1 to ${answers.jobs.length}, each once`);
  }
  const reviews = cards.cards.filter((c) => byId.has(c.id)).map((c) => {
    const a = byId.get(c.id)!;
    const p = db.query("SELECT company, job_title, url FROM market_posting WHERE id = ?").get(c.id) as { company: string; job_title: string; url: string | null } | null;
    const existing = a.seekerCall === "APPLY" && p?.url ? (db.query("SELECT id FROM applications WHERE job_url = ?").get(p.url) as { id: number } | null)?.id ?? null : null;
    return { posting: p ? `${p.company} · ${p.job_title}` : `#${c.id}`, claudeCall: c.call, seekerCall: a.seekerCall, rank: a.rank, application: a.seekerCall === "APPLY" ? existing ?? ("new" as const) : null };
  });
  return { problems, reviews };
}

// Records the batch: one market_review row per card and a prospect
// Application per APPLY pick. All or nothing; refuses a batch already saved.
export function saveBatch(db: Database, cards: CardsFile, answers: AnswersFile, now: string): SavePlan {
  const plan = planSave(db, cards, answers);
  if (plan.problems.length) throw new Error(plan.problems.join("\n"));
  const byId = new Map(answers.jobs.map((j) => [j.id, j]));
  db.transaction(() => {
    for (const c of cards.cards) {
      const a = byId.get(c.id)!;
      let appId: number | null = null;
      if (a.seekerCall === "APPLY") {
        const p = db.query("SELECT company, job_title, url, feed, location FROM market_posting WHERE id = ?").get(c.id) as { company: string; job_title: string; url: string | null; feed: string; location: string | null };
        appId = p.url ? (db.query("SELECT id FROM applications WHERE job_url = ?").get(p.url) as { id: number } | null)?.id ?? null : null;
        appId ??= (
          db
            .query("INSERT INTO applications (job_url, company, job_title, location, ats, source, status, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'market sample', 'prospect', ?, ?, ?) RETURNING id")
            .get(p.url, p.company, p.job_title, p.location, ATS[p.feed] ?? null, `Picked APPLY in market batch ${cards.batch} (#714). Claude's call: ${c.call}, ${c.reason}`, now, now) as { id: number }
        ).id;
      }
      const { id, call, ...read } = c;
      db.query(
        `INSERT INTO market_review (posting_id, batch, claude_call, claude_read, call_shown_first, seeker_call, rank, want, why, resume_check, note, application_id, reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, cards.batch, call, JSON.stringify(read), cards.callShownFirst ? 1 : 0, a.seekerCall, a.rank, a.want ?? null, JSON.stringify(a.why ?? []), JSON.stringify(a.resumeCheck ?? []), a.note || null, appId, now);
    }
  })();
  return plan;
}

function printPlan(plan: SavePlan) {
  for (const r of plan.reviews)
    console.log(`${r.rank ?? "-"}\t${r.posting}\tClaude ${r.claudeCall}\tyou ${r.seekerCall ?? "(none)"}${r.application === "new" ? "\t→ new prospect Application" : r.application ? `\t→ Application ${r.application}` : ""}`);
}

if (import.meta.main) {
  const [cmd, cardsPath, third, flag] = process.argv.slice(2);
  const cards = JSON.parse(readFileSync(cardsPath, "utf8")) as CardsFile;
  if (cmd === "build") {
    const ndb = openDb(NAVIGATOR_DB, { readonly: true });
    const pdb = openDb(PORTFOLIO_DB, { readonly: true });
    const out = third ?? join(import.meta.dir, "../../.lavish", `market-batch-${cards.batch}.html`);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, buildPage(ndb, cards, loadResumeCheck(ndb, pdb, join(import.meta.dir, "../.."))));
    console.log(`wrote ${out}`);
  } else if (cmd === "save") {
    const answers = JSON.parse(readFileSync(third, "utf8")) as AnswersFile;
    if (flag === "--dry-run") {
      const plan = planSave(openDb(NAVIGATOR_DB, { readonly: true }), cards, answers);
      printPlan(plan);
      if (plan.problems.length) console.log(`problems:\n${plan.problems.join("\n")}`);
    } else {
      backupDb(NAVIGATOR_DB, "navigator");
      const db = openDb(NAVIGATOR_DB);
      printPlan(saveBatch(db, cards, answers, new Date().toISOString().replace(/\.\d+Z$/, "Z")));
      db.close();
      console.log(`saved batch ${cards.batch}`);
    }
  } else {
    console.error("usage: market-batch.ts build <cards.json> [out.html] | save <cards.json> <answers.json> [--dry-run]");
    process.exit(1);
  }
}
