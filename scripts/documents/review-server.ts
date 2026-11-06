// The Resume review (#808): three questions, asked in order, on a small page
// this server draws for the laptop's Chrome. It replaces the Lavish review
// page and its Send/poll (#230, #686).
//
//   1 First look: the Resume as printed for 7 seconds, then hidden; "What job
//     is this person going for?" and "What one thing do you remember?". The
//     role Claude aimed for (review-plan.json, written first) shows only after.
//   2 Is this you?: every risky line (review-lines.ts) as a first-person
//     sentence, marked true / not quite / no, its Facts' source quotes one tap
//     away; one may be planted, told after the last mark.
//   3 Send: both files as a recruiter gets them, the machine checks, and one
//     Send bound to exactly those PDFs and Selection JSONs (#783, #786).
//
//   bun scripts/documents/review-server.ts <drafts folder> [port]
//
// Run it in Claude's pane, never in the background (safe-execution.md): it
// prints one `review: ...` line per answer, which pane-watch.sh wakes Claude
// on. Answers are kept in review-answers.json beside the Drafts, so a restart
// after a rewrite loses nothing; a mark counts only while its line's text is
// unchanged, so a rewritten line is asked again. Send writes approval.json
// (saveApproval), the same press finalize() reads. Claude's opinion never
// shows before the job seeker answers.
import type { Database } from "bun:sqlite";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { readPdf, saveApproval, type Approval, type ResumeContent } from "../../resume/build";
import { baseResumePath, type Market } from "../../resume/base-resume";
import { claimsOf, verifyResume, type Finding } from "../../resume/verify";
import { verifyLayout } from "../../resume/layout";
import { verifyParse } from "../../resume/parse-check";
import { sha256File } from "../portfolio/inbox-status";
import { ANNOYS_SERVER_BLOCK } from "../annoys-block";
import { coverage, type PlanLine, type ReviewPlan } from "./review-lines";
import { jsStr } from "./page-parts";

export const PLAN_FILE = "review-plan.json";
export const ANSWERS_FILE = "review-answers.json";
// The laptop's Chrome reaches only these VM ports (scripts/laptop/browser-bridge.ps1);
// Lavish chats share them, so the server takes the first one free.
export const BRIDGE_PORTS = [4903, 4904, 4905, 4900];
export const GLANCE_SECONDS = 7; // a recruiter's first screen averages 7.4 s (Ladders eye-tracking study, 2018)

const SUFFIX: Record<Market, string> = { india: "I", international: "G" };
const LABEL: Record<Market, string> = { india: "India", international: "everywhere else" };

export type Mark = "true" | "not quite" | "no";
export interface Answers {
  firstLook?: { job: string; remember: string; at: string };
  marks: Record<string, { line: string; mark: Mark; note?: string; at: string }>;
  // The planted line's score, kept from the moment it was told: a mark changed after that doesn't count.
  planted?: { caught: boolean; falseAlarms: number; at: string };
  sent?: { at: string };
}

export interface DraftFile {
  market: Market;
  pdf: string;
  json: string;
  content: ResumeContent;
  sendAs: string; // the file name a recruiter receives
  title: string; // the PDF's Title field
  pdfSha: string;
  jsonSha: string;
  findings: Finding[]; // verify, layout and parse findings Claude has not accepted
}

export interface Deps {
  findings(content: ResumeContent, pdf: string): Finding[];
  title(pdf: string): string;
  sources(facts: number[]): { fact: string; quote: string }[];
  now(): string;
}

export interface Review {
  folder: string;
  plan: ReviewPlan;
  drafts: DraftFile[];
  answers: Answers;
  factsOf: Map<string, number[]>; // line id -> its Facts
  deps: Deps;
}

const draftPath = (folder: string, m: Market, ext: string) => join(folder, `Navaneeth-Joypal-Resume-${SUFFIX[m]}-draft.${ext}`);

// Reads the Drafts, the plan and the answers; refuses a plan that fails the
// coverage check, so a review never opens with a risky line left out.
export function loadReview(folder: string, deps: Deps): Review {
  const plan = JSON.parse(readFileSync(join(folder, PLAN_FILE), "utf8")) as ReviewPlan;
  const accepted = plan.accepted ?? [];
  const drafts: DraftFile[] = (["india", "international"] as Market[]).map((market) => {
    const pdf = draftPath(folder, market, "pdf");
    const json = draftPath(folder, market, "json");
    const content = JSON.parse(readFileSync(json, "utf8")) as ResumeContent;
    return {
      market,
      pdf,
      json,
      content,
      sendAs: basename(baseResumePath(market)),
      title: deps.title(pdf),
      pdfSha: sha256File(pdf),
      jsonSha: sha256File(json),
      findings: deps.findings(content, pdf).filter((f) => !accepted.some((a) => a.check === f.check && a.where === f.where)),
    };
  });
  const problems = coverage(drafts.map((d) => d.content), plan);
  if (problems.length) throw new Error(`review-plan.json fails the coverage check:\n- ${problems.join("\n- ")}`);
  const claims = drafts.flatMap((d) => claimsOf(d.content));
  const factsOf = new Map<string, number[]>(plan.lines.map((l) => [l.id, claims.find((c) => c.text === l.line)!.facts]));
  if (plan.planted) factsOf.set(plan.planted.id, plan.planted.facts ?? []);
  const file = join(folder, ANSWERS_FILE);
  const answers: Answers = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { marks: {} };
  return { folder, plan, drafts, answers, factsOf, deps };
}

// Step 2's lines in a fixed order, the planted one mixed in at a position set
// by its id, so a reload doesn't move it.
export function askedLines(r: Review): PlanLine[] {
  const lines = [...r.plan.lines];
  if (r.plan.planted) {
    const p = r.plan.planted;
    const at = [...p.id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % (lines.length + 1);
    lines.splice(at, 0, { id: p.id, where: p.where, line: p.line, sentence: p.sentence });
  }
  return lines;
}

// A mark still counts while its line reads as it did when marked.
const currentMark = (r: Review, l: PlanLine) => (r.answers.marks[l.id]?.line === l.line ? r.answers.marks[l.id] : undefined);
// The page knows each line only by its place (q1, q2, ...), so no id gives the planted one away.
const askId = (i: number) => `q${i + 1}`;
const byAsk = (r: Review, q: unknown) => askedLines(r).find((_, i) => askId(i) === q);
const allMarked = (r: Review) => askedLines(r).every((l) => currentMark(r, l));

// What the page may show now: nothing of Claude's before the job seeker has answered.
export function view(r: Review) {
  const first = r.answers.firstLook;
  const lines = askedLines(r).map((l, i) => ({ id: askId(i), sentence: l.sentence, mark: currentMark(r, l)?.mark ?? null, note: currentMark(r, l)?.note ?? null }));
  const done = allMarked(r);
  const planted = r.plan.planted;
  return {
    firstLook: first ?? null,
    aim: first ? { role: r.plan.aim.role, remember: r.plan.aim.remember } : null,
    lines,
    // The planted line and its truth, only once every line is marked.
    planted: done && planted ? { id: askId(askedLines(r).findIndex((l) => l.id === planted.id)), truth: planted.truth, caught: r.answers.planted?.caught ?? currentMark(r, planted)!.mark !== "true" } : null,
    send: sendState(r),
  };
}

export function sendState(r: Review) {
  const waiting: string[] = [];
  if (!r.answers.firstLook) waiting.push("step 1");
  const open = r.plan.lines.filter((l) => currentMark(r, l)?.mark !== "true");
  if (open.length) waiting.push(`${open.length} line${open.length === 1 ? "" : "s"} in step 2 not yet true`);
  if (r.plan.planted && !currentMark(r, r.plan.planted)) waiting.push("step 2");
  if (r.drafts.some((d) => d.findings.length)) waiting.push("machine checks");
  return {
    ready: waiting.length === 0,
    waiting,
    files: r.drafts.map((d) => ({ market: d.market, label: LABEL[d.market], sendAs: d.sendAs, title: d.title, findings: d.findings.map((f) => `${f.where}: ${f.message}`) })),
    // Findings Claude read by hand and accepted, each with why: shown at Send, never hidden.
    accepted: (r.plan.accepted ?? []).map((a) => ({ what: `${a.check} · ${a.where}`, why: a.why })),
    sent: r.answers.sent ?? null,
  };
}

// The press the page sends: the hashes it was drawn with.
export const pressOf = (r: Review): Approval["pdfs"] =>
  r.drafts.map((d) => ({ name: basename(d.pdf), sha256: d.pdfSha, json: { name: basename(d.json), sha256: d.jsonSha } }));

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 400);
const say = (event: string) => console.log(`review: ${oneLine(event)}`);
const save = (r: Review) => writeFileSync(join(r.folder, ANSWERS_FILE), JSON.stringify(r.answers, null, 2));
const json = (body: unknown, status = 200) => Response.json(body, { status });

// One request. Every step is checked here too, not only on the page.
export async function handle(r: Review, req: Request): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname;
  if (req.method === "GET" && path === "/") return new Response(renderPage(r), { headers: { "content-type": "text/html; charset=utf-8" } });
  if (req.method === "GET" && path === "/api/view") return json(view(r));
  // The accessibility scan's script (axe-core, a dev dependency), for Claude's checks only.
  if (req.method === "GET" && path === "/axe.min.js") return new Response(Bun.file(join(import.meta.dir, "..", "..", "node_modules", "axe-core", "axe.min.js")), { headers: { "content-type": "text/javascript" } });
  const file = path.match(/^\/file\/(I|G)\.(pdf|png)$/);
  if (req.method === "GET" && file) {
    const d = r.drafts.find((x) => SUFFIX[x.market] === file[1])!;
    if (file[2] === "pdf") return new Response(Bun.file(d.pdf), { headers: { "content-type": "application/pdf", "content-disposition": `inline; filename="${d.sendAs}"` } });
    return new Response(Bun.file(pagePng(d.pdf)), { headers: { "content-type": "image/png" } });
  }
  const src = path.match(/^\/api\/source\/([\w-]+)$/);
  if (req.method === "GET" && src) return json(r.deps.sources(r.factsOf.get(byAsk(r, src[1])?.id ?? "") ?? []));
  if (req.method !== "POST") return new Response("not found", { status: 404 });
  const body = (await req.json().catch(() => ({}))) as Record<string, any>;

  if (path === "/api/first-look") {
    if (r.answers.firstLook) return json({ error: "step 1 is already answered" }, 409);
    const job = oneLine(String(body.job ?? "")), remember = oneLine(String(body.remember ?? ""));
    if (!job || !remember) return json({ error: "both answers are needed" }, 400);
    r.answers.firstLook = { job, remember, at: r.deps.now() };
    save(r);
    say(`first look · job: ${job} · remembers: ${remember} · aimed for: ${r.plan.aim.role} · ${r.plan.aim.remember}`);
    return json(view(r));
  }
  if (path === "/api/mark") {
    if (!r.answers.firstLook) return json({ error: "answer step 1 first" }, 409);
    const line = byAsk(r, body.id);
    if (!line) return json({ error: "no such line" }, 404);
    if (line.id === r.plan.planted?.id && r.answers.planted) return json({ error: "this line was planted and is already told" }, 409);
    const mark = body.mark as Mark;
    if (!["true", "not quite", "no"].includes(mark)) return json({ error: "mark is true, not quite or no" }, 400);
    const note = oneLine(String(body.note ?? ""));
    if (mark !== "true" && !note) return json({ error: "say in one sentence what is right" }, 400);
    r.answers.marks[line.id] = { line: line.line, mark, ...(note ? { note } : {}), at: r.deps.now() };
    save(r);
    say(`line ${line.id} ${mark}${note ? ` · ${note}` : ""} · ${line.where}`);
    const v = view(r);
    if (v.planted && !r.answers.planted) {
      r.answers.planted = { caught: v.planted.caught, falseAlarms: falseAlarms(r), at: r.deps.now() };
      save(r);
      say(`planted line ${r.plan.planted!.id} (${v.planted.id}) ${v.planted.caught ? "caught" : "missed"} · false alarms ${falseAlarms(r)}`);
    }
    return json(v);
  }
  if (path === "/api/send") {
    const s = sendState(r);
    if (!s.ready) return json({ error: `not ready: ${s.waiting.join(", ")}` }, 409);
    // Bound to the files the page was drawn with, and to the files as they are now.
    const press = pressOf(r);
    if (JSON.stringify(body.pdfs) !== JSON.stringify(press)) return json({ error: "the page is older than the Drafts: reload it" }, 409);
    for (const d of r.drafts) if (sha256File(d.pdf) !== d.pdfSha || sha256File(d.json) !== d.jsonSha) return json({ error: `${basename(d.pdf)} changed since the page opened: reload it` }, 409);
    const at = r.deps.now();
    saveApproval(r.folder, { pdfs: press, pressedAt: at });
    r.answers.sent = { at };
    save(r);
    say(`sent · ${press.map((p) => `${p.name} ${p.sha256.slice(0, 8)}`).join(" · ")}`);
    return json(view(r));
  }
  if (path === "/api/annoys") {
    say(`annoys · ${oneLine(String(body.text ?? ""))} · section: ${oneLine(String(body.section ?? ""))} · selection: ${oneLine(String(body.selection ?? ""))}`);
    return json({ ok: true });
  }
  return new Response("not found", { status: 404 });
}

// A real line marked not quite or no: the job seeker's catch on the Resume, or a false alarm; Claude decides which.
const falseAlarms = (r: Review) => r.plan.lines.filter((l) => currentMark(r, l) && currentMark(r, l)!.mark !== "true").length;

// The page as printed, one PNG per PDF, drawn once per server run (pdftoppm, poppler-utils).
const PNG_DIR = mkdtempSync(join(tmpdir(), "review-png-"));
const pngs = new Map<string, string>();
function pagePng(pdf: string): string {
  const hit = pngs.get(pdf);
  if (hit) return hit;
  const stem = join(PNG_DIR, `p${pngs.size}`);
  const run = Bun.spawnSync(["pdftoppm", "-png", "-r", "130", "-singlefile", pdf, stem]);
  if (run.exitCode !== 0) throw new Error(`pdftoppm failed on ${pdf}: ${run.stderr.toString()}`);
  pngs.set(pdf, `${stem}.png`);
  return `${stem}.png`;
}
export const cleanUp = () => rmSync(PNG_DIR, { recursive: true, force: true });

// ---------- the page ----------

const CSS = `
:root{--ink:#1f2937;--soft:#6b7280;--line:#e5e7eb;--ok:#047857;--warn:#b45309;--bad:#b91c1c;--accent:#047857}
*{box-sizing:border-box}html{font-size:90%}body{margin:0;font:1rem/1.5 system-ui,sans-serif;color:var(--ink);background:#f3f4f6}
main{max-width:64rem;margin:0 auto;padding:1rem}h1{font-size:1.3rem;margin:.2rem 0 .8rem}h2{font-size:1.1rem;margin:0 0 .6rem}
.steps{display:flex;gap:.5rem;margin-bottom:1rem}.steps span{padding:.2rem .7rem;border-radius:1rem;background:#fff;border:1px solid var(--line);color:var(--soft)}
.steps span.on{background:var(--accent);color:#fff;border-color:var(--accent)}.steps span.done{color:var(--ok);border-color:var(--ok)}
section{display:none;background:#fff;border:1px solid var(--line);border-radius:.6rem;padding:1rem}section.on{display:block}
.glance img{display:block;width:100%;border:1px solid var(--line);box-shadow:0 1px 4px #0002}
.timer{position:sticky;top:0;background:#fffe;padding:.3rem;margin:0;text-align:center;font-variant-numeric:tabular-nums;color:var(--soft)}label{display:block;font-weight:600;margin:.8rem 0 .3rem}
input[type=text],textarea{width:100%;font:inherit;padding:.45rem .6rem;border:1px solid #cbd5e1;border-radius:.4rem}
button{font:inherit;padding:.45rem .9rem;border-radius:.4rem;border:1px solid #cbd5e1;background:#fff;cursor:pointer}
button.go{background:var(--accent);color:#fff;border-color:var(--accent)}button:disabled{opacity:.45;cursor:not-allowed}
button.picked{outline:3px solid var(--accent)}.row{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;margin-top:.6rem}
.line{border-top:1px solid var(--line);padding:.8rem 0}.line:first-of-type{border-top:0}.say{font-size:1.08rem}
.src{font-size:.9rem;color:var(--soft);margin:.4rem 0 0 .8rem}.src q{color:var(--ink)}.muted{color:var(--soft)}
.compare{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin-top:1rem}.compare div{background:#f9fafb;border-radius:.4rem;padding:.6rem}
.file{display:grid;grid-template-columns:auto 1fr;gap:.2rem 1rem;padding:.7rem 0;border-top:1px solid var(--line)}
.ok{color:var(--ok)}.bad{color:var(--bad)}.note{background:#fef3c7;border-radius:.4rem;padding:.6rem;margin-top:.8rem}
`;

export function renderPage(r: Review): string {
  const press = pressOf(r);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Resume review</title><style>${CSS}</style></head>
<body><main>
<h1>Resume review</h1>
<nav class="steps" aria-label="Steps"><span id="s1">1 First look</span><span id="s2">2 Is this you?</span><span id="s3">3 Send</span></nav>

<section id="step1" aria-labelledby="h1">
  <h2 id="h1">Step 1 · First look</h2>
  <div id="before"><p>The Resume shows for ${GLANCE_SECONDS} seconds, full width, the way a recruiter first sees it; scroll if you like. Then it hides and asks two questions.</p>
  <div class="row"><button class="go" id="start">Show the Resume</button></div></div>
  <div id="glance" class="glance" hidden><p class="timer" id="timer" aria-live="polite"></p><img id="glanceImg" alt="The Resume, India version, as printed"></div>
  <form id="ask" hidden>
    <label for="job">What job is this person going for?</label><input type="text" id="job" required>
    <label for="remember">What one thing do you remember?</label><input type="text" id="remember" required>
    <div class="row"><button class="go" type="submit">Next</button></div>
  </form>
  <div id="compare" hidden></div>
</section>

<section id="step2" aria-labelledby="h2">
  <h2 id="h2">Step 2 · Is this you?</h2>
  <p class="muted">Each line that could hurt you if it were wrong, as you'd say it out loud. Mark each one. For "not quite" or "no", say in one sentence what is right; Claude rewrites the Resume.</p>
  <div id="lines"></div>
  <div id="planted"></div>
</section>

<section id="step3" aria-labelledby="h3">
  <h2 id="h3">Step 3 · Send</h2>
  <p class="muted">What a recruiter receives.</p>
  <div id="files"></div>
  <div class="row"><button class="go" id="send">Send these two</button><span id="sendNote" role="status"></span></div>
</section>
</main>
<script>
const PRESS = ${jsStr(JSON.stringify(press))};
const GLANCE = ${GLANCE_SECONDS};
let V = null;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
async function call(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const out = await res.json();
  if (!res.ok) throw new Error(out.error || res.statusText);
  return out;
}
function show(step) {
  for (const n of [1, 2, 3]) {
    $('step' + n).classList.toggle('on', n === step);
    $('s' + n).className = n === step ? 'on' : n < step ? 'done' : '';
  }
}
function draw() {
  const step = !V.firstLook ? 1 : V.lines.some((l) => !l.mark) ? 2 : 3;
  if (V.firstLook) {
    $('before').hidden = true; $('ask').hidden = true; $('glance').hidden = true; $('compare').hidden = false;
    $('compare').innerHTML = '<div class="compare"><div><b>You saw</b><br>' + esc(V.firstLook.job) + '<br><span class="muted">Remembered:</span> ' + esc(V.firstLook.remember) +
      '</div><div><b>Claude aimed for</b><br>' + esc(V.aim.role) + '<br><span class="muted">Meant to stick:</span> ' + esc(V.aim.remember) + '</div></div>' +
      '<div class="row"><button class="go" onclick="show(2)">Next: is this you?</button></div>';
  }
  $('lines').innerHTML = V.lines.map((l) => '<div class="line" data-id="' + esc(l.id) + '"><div class="say">"' + esc(l.sentence) + '"</div>' +
    '<div class="row" role="group" aria-label="Is this true?">' + ['true', 'not quite', 'no'].map((m) => '<button type="button" data-mark="' + m + '"' + (l.mark === m ? ' class="picked" aria-pressed="true"' : ' aria-pressed="false"') + '>' + m + '</button>').join('') +
    '<button type="button" data-src>where it comes from</button></div>' +
    (l.mark && l.mark !== 'true' ? '<div class="src">Your words: ' + esc(l.note) + '</div>' : '') + '<div class="srcs"></div></div>').join('');
  $('planted').innerHTML = (V.planted ? '<div class="note">One line was planted to keep the check honest: ' + esc(V.planted.truth) + ' You ' + (V.planted.caught ? '<b>caught it</b>.' : '<b>marked it true</b>.') + ' It is not on the Resume.</div>' : '') +
    (step === 3 ? '<div class="row"><button class="go" onclick="show(3)">Next: send</button></div>' : '');
  $('files').innerHTML = V.send.files.map((f) => '<div class="file"><b>' + esc(f.sendAs) + '</b><span>' + esc(f.label) + ' · PDF title "' + esc(f.title) + '" · <a href="/file/' + (f.market === 'india' ? 'I' : 'G') + '.pdf" target="_blank">open</a></span>' +
    '<span></span><span class="' + (f.findings.length ? 'bad' : 'ok') + '">' + (f.findings.length ? 'Machine checks failed: ' + f.findings.map(esc).join('; ') : '✓ machine checks pass') + '</span></div>').join('') +
    (V.send.accepted.length ? '<details><summary>Claude checked ' + V.send.accepted.length + ' by hand</summary>' + V.send.accepted.map((a) => '<div class="src">' + esc(a.what) + '<br>' + esc(a.why) + '</div>').join('') + '</details>' : '');
  $('send').disabled = !V.send.ready || !!V.send.sent;
  $('sendNote').textContent = V.send.sent ? 'Sent ✓' : V.send.ready ? '' : 'Waiting on: ' + V.send.waiting.join(', ');
  return step;
}
$('start').onclick = () => {
  $('before').hidden = true; $('glance').hidden = false;
  const img = $('glanceImg');
  img.onload = () => {
    let left = GLANCE; $('timer').textContent = left + ' s';
    const t = setInterval(() => { left -= 1; $('timer').textContent = left + ' s';
      if (left <= 0) { clearInterval(t); $('glance').hidden = true; img.removeAttribute('src'); $('ask').hidden = false; $('job').focus(); } }, 1000);
  };
  img.src = '/file/I.png';
};
$('ask').onsubmit = async (e) => {
  e.preventDefault();
  try { V = await call('/api/first-look', { job: $('job').value, remember: $('remember').value }); draw(); } catch (err) { alert(err.message); }
};
$('lines').onclick = async (e) => {
  const row = e.target.closest('.line'); if (!row) return;
  const id = row.dataset.id;
  if (e.target.closest('[data-src]')) {
    const box = row.querySelector('.srcs');
    if (box.innerHTML) { box.innerHTML = ''; return; }
    const list = await call('/api/source/' + id);
    box.innerHTML = list.length ? list.map((s) => '<div class="src">' + esc(s.fact) + '<br>You said: <q>' + esc(s.quote) + '</q></div>').join('') : '<div class="src">No source recorded.</div>';
    return;
  }
  const save = e.target.closest('[data-save]');
  const b = e.target.closest('[data-mark]');
  if (!b && !save) return;
  const mark = save ? save.dataset.save : b.dataset.mark;
  // "not quite" and "no" open a one-sentence box first; "true" saves at once.
  if (!save && mark !== 'true') {
    row.querySelector('.why')?.remove();
    row.insertAdjacentHTML('beforeend', '<div class="why row"><input type="text" aria-label="In one sentence, what is right?" placeholder="In one sentence, what is right?"><button type="button" class="go" data-save="' + esc(mark) + '">Save</button></div>');
    row.querySelector('.why input').focus();
    return;
  }
  const note = save ? row.querySelector('.why input').value : '';
  if (save && !note.trim()) return;
  try { V = await call('/api/mark', { id, mark, note }); draw(); } catch (err) { alert(err.message); }
};
$('send').onclick = async () => {
  if ($('send').dataset.armed !== '1') { $('send').dataset.armed = '1'; $('send').textContent = 'Press again to send'; setTimeout(() => { $('send').dataset.armed = ''; $('send').textContent = 'Send these two'; }, 5000); return; }
  try { V = await call('/api/send', { pdfs: JSON.parse(PRESS) }); draw(); } catch (err) { $('sendNote').textContent = err.message; }
};
call('/api/view').then((v) => { V = v; show(draw()); });
</script>
${ANNOYS_SERVER_BLOCK}
</body></html>`;
}

// ---------- running it ----------

export function realDeps(portfolio: Database, verifyDb: Database): Deps {
  const q = portfolio.query(
    `SELECT f.statement AS fact, fs.quote FROM fact_source fs JOIN builder_fact f ON f.id = fs.fact_id WHERE fs.fact_id = ? ORDER BY fs.id`,
  );
  return {
    findings: (content, pdf) => [...verifyResume(verifyDb, content, readPdf(pdf)), ...verifyLayout(pdf), ...verifyParse(content, pdf, { docling: true })],
    title: (pdf) => {
      const run = Bun.spawnSync(["pdfinfo", pdf]);
      return run.stdout.toString().match(/^Title:\s*(.*)$/m)?.[1]?.trim() ?? "";
    },
    sources: (facts) => facts.flatMap((f) => q.all(f) as { fact: string; quote: string }[]),
    now: () => new Date().toISOString().replace(/\.\d+Z$/, "Z"),
  };
}

// The first bridged port nothing listens on.
export function freePort(ports = BRIDGE_PORTS): number {
  for (const port of ports) {
    try {
      const probe = Bun.serve({ port, hostname: "127.0.0.1", fetch: () => new Response() });
      probe.stop(true);
      return port;
    } catch {}
  }
  throw new Error(`no free port among ${ports.join(", ")}: the laptop's Chrome reaches only these`);
}

if (import.meta.main) {
  const { openDb, PORTFOLIO_DB } = await import("../data-dir");
  const { dbPath } = await import("../portfolio/write");
  const [folder, portArg] = process.argv.slice(2);
  if (!folder) {
    console.error("usage: bun scripts/documents/review-server.ts <drafts folder> [port]");
    process.exit(1);
  }
  const portfolio = openDb(PORTFOLIO_DB, { readonly: true });
  const verifyDb = openDb(dbPath(), { readonly: true });
  console.log("review: checking the Drafts (verify, layout, parse) …");
  const r = loadReview(folder, realDeps(portfolio, verifyDb));
  const port = portArg ? Number(portArg) : freePort();
  Bun.serve({ port, hostname: "127.0.0.1", fetch: (req) => handle(r, req) });
  process.on("SIGINT", () => { cleanUp(); process.exit(0); });
  console.log(`review: open http://localhost:${port}/ · ${r.plan.lines.length} lines${r.plan.planted ? " + 1 planted" : ""} · press Ctrl+C to stop`);
}
