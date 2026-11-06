// The Resume review report page (#808), drawn by a small server for the
// laptop's Chrome. It replaces the Lavish review page and its Send/poll
// (#230, #686).
//
//   bun scripts/documents/review-report-server.ts <drafts folder> [port]
//
// The drafts folder holds both Drafts (Navaneeth-Joypal-Resume-I-draft and
// -G-draft, .pdf and .json) and, written by Claude before the page opens:
//   review-runs/run-<n>.md   each cold reviewer report, word for word (3 runs)
//   review-fixes.json        Claude's fix for each steady finding (Fix[])
// The job seeker's answers go to review-fix-answers.json beside them.
//
// Run it in Claude's pane, never in the background (safe-execution.md): it
// prints one `review: ...` line per press, which pane-watch.sh wakes Claude
// on. Approving a fix never approves the Resume: "Approve both versions" is
// its own press, bound to exactly the PDFs and Selection JSON the page was
// drawn with (#783, #786), and it writes approval.json (saveApproval), the
// press finalize() reads. It opens only once every fix is answered and no
// approved fix waits to be written in; Claude never asks for it (#709).
import type { Database } from "bun:sqlite";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { saveApproval, type Approval, type ResumeContent } from "../../resume/build";
import { claimsOf } from "../../resume/verify";
import { sha256File } from "../portfolio/inbox-status";
import { ANNOYS_SERVER_BLOCK } from "../annoys-block";
import { jsStr } from "./page-parts";
import { BANDS, keywordMatch, keywordScore, mergeRuns, parseReport, score, topProblems, type Fix, type FixAnswer, type NeedRow, type RunReport } from "./review-report";

export const RUNS_DIR = "review-runs";
export const FIXES_FILE = "review-fixes.json";
export const ANSWERS_FILE = "review-fix-answers.json";
// The laptop's Chrome reaches only these VM ports (scripts/laptop/browser-bridge.ps1);
// Lavish chats share them, so the server takes the first one free.
export const BRIDGE_PORTS = [4903, 4904, 4905, 4900];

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
  now: () => string;
  token: string; // new per launch, written into the page; every press must carry it
}

const draftPath = (folder: string, m: Market, ext: string) => join(folder, `Navaneeth-Joypal-Resume-${SUFFIX[m]}-draft.${ext}`);

export function loadReport(folder: string, needs: Needs, now = () => new Date().toISOString().replace(/\.\d+Z$/, "Z")): Report {
  const dir = join(folder, RUNS_DIR);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => /^run-\d+\.md$/.test(f)).sort() : [];
  if (files.length < 3) throw new Error(`${dir} holds ${files.length} reviewer reports; the report needs 3 (run-1.md, run-2.md, run-3.md)`);
  const runs = files.map((f) => parseReport(readFileSync(join(dir, f), "utf8")));
  const drafts = (["india", "international"] as Market[]).map((market) => {
    const pdf = draftPath(folder, market, "pdf"), json = draftPath(folder, market, "json");
    return { market, pdf, json, pdfSha: sha256File(pdf), jsonSha: sha256File(json), content: JSON.parse(readFileSync(json, "utf8")) as ResumeContent };
  });
  const fixesFile = join(folder, FIXES_FILE);
  const fixes = existsSync(fixesFile) ? (JSON.parse(readFileSync(fixesFile, "utf8")) as Fix[]) : [];
  const answersFile = join(folder, ANSWERS_FILE);
  const answers = existsSync(answersFile) ? JSON.parse(readFileSync(answersFile, "utf8")) : {};
  return { folder, runs, drafts, fixes, answers, needs, now, token: crypto.randomUUID() };
}

// Everything the page shows, worked out from the files.
export function reportView(r: Report) {
  const findings = mergeRuns(r.runs);
  const lines = r.drafts.flatMap((d) => claimsOf(d.content).map((c) => c.text));
  const cited = new Set(r.drafts.flatMap((d) => claimsOf(d.content).flatMap((c) => c.facts)));
  const keywords: NeedRow[] = keywordMatch(r.needs.onList, r.needs.postings, r.needs.map, cited);
  const s = score(r.runs, findings, keywordScore(keywords));
  // A fix's answer counts while its line still reads as it did; an approved fix whose old line is still on a Draft waits to be written in.
  const problems = topProblems(findings, r.fixes).map((p) => {
    const a = p.fix ? r.answers[p.key] : undefined;
    // A fix whose after reads as its before keeps the line (no Fact backs a change): approving it writes nothing in.
    const pending = a?.answer === "approve" && !!p.fix && p.fix.after !== p.fix.before && lines.includes(p.fix.before);
    return { ...p, answer: a ?? null, pending };
  });
  const unanswered = problems.filter((p) => p.fix && !p.answer).length;
  const pending = problems.filter((p) => p.pending).length;
  return {
    score: s,
    bands: BANDS.map((b) => ({ min: b.min, name: b.name })),
    problems,
    steadyCount: findings.filter((f) => f.steady).length,
    unsureCount: findings.filter((f) => !f.steady).length,
    keywords,
    postings: r.needs.postings,
    mapFrom: r.needs.mapFrom,
    sixSecond: r.runs.map((x) => x.sixSecond),
    approve: { ready: unanswered === 0 && pending === 0, unanswered, pending },
  };
}

export const pressOf = (r: Report): Approval["pdfs"] =>
  r.drafts.map((d) => ({ name: basename(d.pdf), sha256: d.pdfSha, json: { name: basename(d.json), sha256: d.jsonSha } }));

const oneLine = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 400);
const say = (event: string) => console.log(`review: ${oneLine(event)}`);
const json = (body: unknown, status = 200) => Response.json(body, { status });

// Only the page itself may use the server (security review, #811): the Host
// must be the local one, so a rebinding DNS name can't reach it, and a press
// must come from the same origin, as JSON (a form post from another site
// can't send that without a preflight), with this launch's token.
const LOCAL_HOST = /^(localhost|127\.0\.0\.1):\d+$/;
export function refused(r: Report, req: Request): string | null {
  const host = req.headers.get("host") ?? "";
  if (!LOCAL_HOST.test(host)) return "host";
  if (req.method === "GET") return null;
  if (req.headers.get("origin") !== `http://${host}`) return "origin";
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return "content-type";
  if (req.headers.get("x-review-token") !== r.token) return "token";
  return null;
}

export async function handle(r: Report, req: Request): Promise<Response> {
  const path = new URL(req.url).pathname;
  const why = refused(r, req);
  if (why) return json({ error: `refused: ${why}` }, 403);
  if (req.method === "GET" && path === "/") return new Response(renderReport(r), { headers: { "content-type": "text/html; charset=utf-8" } });
  if (req.method === "GET" && path === "/api/view") return json(reportView(r));
  const file = path.match(/^\/file\/(I|G)\.pdf$/);
  if (req.method === "GET" && file) {
    const d = r.drafts.find((x) => SUFFIX[x.market] === file[1])!;
    return new Response(Bun.file(d.pdf), { headers: { "content-type": "application/pdf" } });
  }
  if (req.method !== "POST") return new Response("not found", { status: 404 });
  const body = (await req.json().catch(() => ({}))) as Record<string, any>;

  if (path === "/api/fix") {
    const p = reportView(r).problems.find((x) => x.key === body.key);
    if (!p?.fix) return json({ error: "no fix for that problem" }, 404);
    if (!["approve", "reject"].includes(body.answer)) return json({ error: "answer is approve or reject" }, 400);
    const note = oneLine(String(body.note ?? ""));
    r.answers[p.key] = { answer: body.answer, ...(note ? { note } : {}), at: r.now() };
    writeFileSync(join(r.folder, ANSWERS_FILE), JSON.stringify(r.answers, null, 2));
    say(`fix ${body.answer} · ${p.rule} · ${p.line.slice(0, 80)}${note ? ` · ${note}` : ""}`);
    return json(reportView(r));
  }
  if (path === "/api/approve") {
    const v = reportView(r);
    if (!v.approve.ready) return json({ error: `not yet: ${v.approve.unanswered} fixes to answer, ${v.approve.pending} approved fixes to write in` }, 409);
    const press = pressOf(r);
    if (JSON.stringify(body.pdfs) !== JSON.stringify(press)) return json({ error: "the page is older than the Drafts: reload it" }, 409);
    for (const d of r.drafts) if (sha256File(d.pdf) !== d.pdfSha || sha256File(d.json) !== d.jsonSha) return json({ error: `${basename(d.pdf)} changed since the page opened: reload it` }, 409);
    const at = r.now();
    saveApproval(r.folder, { pdfs: press, pressedAt: at });
    say(`approved both versions · ${press.map((p) => `${p.name} ${p.sha256.slice(0, 8)}`).join(" · ")}`);
    return json({ ok: true, at });
  }
  if (path === "/api/annoys") {
    say(`annoys · ${oneLine(String(body.text ?? ""))} · section: ${oneLine(String(body.section ?? ""))} · selection: ${oneLine(String(body.selection ?? ""))}`);
    return json({ ok: true });
  }
  return new Response("not found", { status: 404 });
}

// ---------- the page ----------

const CSS = `
:root{--ink:#1f2937;--soft:#4b5563;--line:#e5e7eb;--accent:#047857;--fatal:#991b1b;--costly:#92400e;--polish:#374151}
*{box-sizing:border-box}html{font-size:90%}body{margin:0;font:1rem/1.5 system-ui,sans-serif;color:var(--ink);background:#f3f4f6}
main{max-width:60rem;margin:0 auto;padding:1rem}h1{font-size:1.3rem;margin:.2rem 0 .8rem}h2{font-size:1.1rem;margin:1.4rem 0 .5rem}
.card{background:#fff;border:1px solid var(--line);border-radius:.6rem;padding:1rem;margin-bottom:.8rem}
.total{display:flex;gap:1.2rem;align-items:center}.big{font-size:3rem;font-weight:700;line-height:1}.band{font-weight:600;text-transform:capitalize}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:.4rem .5rem;border-top:1px solid var(--line);vertical-align:top}th{font-weight:600;color:var(--soft)}
.bar{height:.5rem;background:var(--line);border-radius:.3rem;min-width:6rem}.bar i{display:block;height:100%;border-radius:.3rem;background:var(--accent)}
.tag{display:inline-block;padding:0 .45rem;border-radius:.3rem;color:#fff;font-size:.85rem}.fatal{background:var(--fatal)}.costly{background:var(--costly)}.polish{background:var(--polish)}
.quote{font-family:Georgia,serif;margin:.4rem 0}.before{background:#fee2e2;padding:.4rem;border-radius:.3rem}.after{background:#d1fae5;padding:.4rem;border-radius:.3rem}
.soft{color:var(--soft)}.row{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;margin-top:.6rem}
button{font:inherit;padding:.4rem .9rem;border-radius:.4rem;border:1px solid #9ca3af;background:#fff;cursor:pointer}button.go{background:var(--accent);color:#fff;border-color:var(--accent)}
button:disabled{opacity:.45;cursor:not-allowed}button.picked{outline:3px solid var(--accent)}input[type=text]{font:inherit;padding:.35rem .5rem;border:1px solid #9ca3af;border-radius:.4rem;flex:1;min-width:12rem}
.unsure{color:var(--costly);font-weight:600}
`;

export function renderReport(r: Report): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Resume review report</title><link rel="icon" href="data:,"><style>${CSS}</style></head>
<body><main>
<h1>Resume review report</h1>
<section class="card" aria-labelledby="h-score"><h2 id="h-score" style="margin-top:0">Score</h2><div id="score"></div></section>
<section aria-labelledby="h-problems"><h2 id="h-problems">Top problems</h2><p class="soft">Most serious first, by the rule each one breaks (fatal, costly, polish). That is rule severity, not a measured callback cost: there are 4 outcomes so far. Each was found by at least 2 of 3 cold reviews.</p><div id="problems"></div></section>
<section aria-labelledby="h-keywords"><h2 id="h-keywords">Keyword match</h2><div class="card" id="keywords"></div></section>
<section aria-labelledby="h-approve"><h2 id="h-approve">Approve</h2><div class="card"><div id="six"></div>
  <div class="row"><a href="/file/I.pdf" target="_blank">India PDF</a> · <a href="/file/G.pdf" target="_blank">International PDF</a></div>
  <div class="row"><button class="go" id="approve" type="button">Approve both versions</button><span id="approveNote" role="status"></span></div></div></section>
</main>
<script>
const PRESS = ${jsStr(JSON.stringify(pressOf(r)))};
window.REVIEW_TOKEN = ${jsStr(r.token)};
let V = null;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
async function call(path, body) {
  const res = await fetch(path, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-review-token': window.REVIEW_TOKEN }, body: JSON.stringify(body) } : {});
  const out = await res.json();
  if (!res.ok) throw new Error(out.error || res.statusText);
  return out;
}
function draw() {
  const s = V.score;
  $('score').innerHTML = '<div class="total"><div class="big">' + s.total + '</div><div><div class="band">' + esc(s.band) + '</div><div class="soft">out of 100 · a guide, not a callback forecast</div></div></div>' +
    '<table><thead><tr><th>Part</th><th>Score</th><th></th><th>What this band means</th></tr></thead><tbody>' + s.parts.map((p) =>
      '<tr><td>' + esc(p.name) + ' <span class="soft">(' + p.weight + '%)</span></td><td><b>' + p.score + '</b> <span class="band">' + esc(p.band) + '</span>' +
      (p.unsure ? '<br><span class="unsure">unsure: the 3 reviews gave ' + p.runScores.join(', ') + '</span>' : '') + '</td>' +
      '<td><div class="bar" role="img" aria-label="' + p.score + ' of 100"><i style="width:' + p.score + '%"></i></div></td><td>' + esc(p.example) + '</td></tr>').join('') + '</tbody></table>';
  $('problems').innerHTML = V.problems.length ? V.problems.map((p) => '<div class="card"><div><span class="tag ' + p.tag + '">' + p.tag + '</span> <b>' + esc(p.rule) + '</b> ' + esc(p.rule_name) + ' <span class="soft">· ' + p.holds + ' of ' + p.runs + ' reviews</span></div>' +
    '<div class="quote">"' + esc(p.line) + '"</div><div class="soft">' + esc(p.what) + '</div>' +
    (p.fix ? (p.fix.after === p.fix.before
      ? '<div class="row" style="display:block"><div class="soft">Claude\\'s fix: keep the line as it is</div><div class="soft">' + esc(p.fix.why) + '</div></div>'
      : '<div class="row" style="display:block"><div class="soft">Claude\\'s fix</div><div class="quote before">' + esc(p.fix.before) + '</div><div class="quote after">' + (p.fix.after ? esc(p.fix.after) : '<i>cut the line</i>') + '</div><div class="soft">' + esc(p.fix.why) + '</div></div>') +
      '<div class="row" data-key="' + esc(p.key) + '"><button type="button" data-answer="approve"' + (p.answer && p.answer.answer === 'approve' ? ' class="picked" aria-pressed="true"' : ' aria-pressed="false"') + '>' + (p.fix.after === p.fix.before ? 'Agree' : 'Approve fix') + '</button>' +
      '<button type="button" data-answer="reject"' + (p.answer && p.answer.answer === 'reject' ? ' class="picked" aria-pressed="true"' : ' aria-pressed="false"') + '>Reject</button>' +
      '<input type="text" aria-label="Why, or what to write instead (optional)" placeholder="why, or what to write instead (optional)" value="' + esc(p.answer && p.answer.note) + '">' +
      (p.pending ? '<span class="soft">approved: Claude writes it in and rebuilds</span>' : '') + '</div>'
    : '<div class="soft">No fix written yet.</div>') + '</div>').join('') : '<div class="card">No problem found by 2 of 3 reviews.</div>';
  const order = { 'shown': 0, 'backed, not shown': 1, 'not backed': 2, 'not mapped': 3 };
  $('keywords').innerHTML = '<p class="soft" style="margin-top:0">What ' + V.postings + ' postings in your target families ask for, matched to the Resume through the Facts behind each line (Requirement map of ' + esc(V.mapFrom) + ').</p>' +
    '<table><thead><tr><th>Need</th><th>Asked by</th><th>On the Resume</th></tr></thead><tbody>' + V.keywords.slice().sort((a, b) => order[a.state] - order[b.state] || b.count - a.count).map((k) =>
      '<tr><td>' + esc(k.need) + '</td><td>' + k.count + ' of ' + k.postings + '</td><td>' + esc(k.state) + '</td></tr>').join('') + '</tbody></table>';
  $('six').innerHTML = '<div class="soft">How the 3 cold reviews read the page in a few seconds</div><ul>' + V.sixSecond.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>';
  $('approve').disabled = !V.approve.ready;
  $('approveNote').textContent = V.approve.ready ? '' : 'Opens once every fix is answered' + (V.approve.pending ? ' and the approved ones are written in' : '') + '.';
}
$('problems').onclick = async (e) => {
  const b = e.target.closest('[data-answer]'); if (!b) return;
  const row = b.closest('[data-key]');
  try { V = await call('/api/fix', { key: row.dataset.key, answer: b.dataset.answer, note: row.querySelector('input').value }); draw(); } catch (err) { alert(err.message); }
};
$('approve').onclick = async () => {
  const b = $('approve');
  if (b.dataset.armed !== '1') { b.dataset.armed = '1'; b.textContent = 'Press again to approve'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'Approve both versions'; }, 5000); return; }
  try { await call('/api/approve', { pdfs: JSON.parse(PRESS) }); $('approveNote').textContent = 'Approved ✓'; b.disabled = true; } catch (err) { $('approveNote').textContent = err.message; }
};
call('/api/view').then((v) => { V = v; draw(); });
</script>
${ANNOYS_SERVER_BLOCK}
</body></html>`;
}

// ---------- running it ----------

export function realNeeds(nav: Database, tally: (db: Database) => { postings: number; onList: { need: string; count: number }[] }): Needs {
  const t = tally(nav);
  const base = nav.query("SELECT id, created_at, requirement_map FROM sent_document WHERE kind = 'resume' AND requirement_map IS NOT NULL ORDER BY id DESC LIMIT 1").get() as { id: number; created_at: string; requirement_map: string };
  return { onList: t.onList.map((n) => ({ need: n.need, count: n.count })), postings: t.postings, map: JSON.parse(base.requirement_map), mapFrom: `Base Resume #${base.id}, ${base.created_at.slice(0, 10)}` };
}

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
  const { openDb, NAVIGATOR_DB } = await import("../data-dir");
  const { tally } = await import("../job-needs/job-needs");
  const [folder, portArg] = process.argv.slice(2);
  if (!folder) {
    console.error("usage: bun scripts/documents/review-report-server.ts <drafts folder> [port]");
    process.exit(1);
  }
  const nav = openDb(NAVIGATOR_DB, { readonly: true });
  const r = loadReport(folder, realNeeds(nav, tally));
  const port = portArg ? Number(portArg) : freePort();
  Bun.serve({ port, hostname: "127.0.0.1", fetch: (req) => handle(r, req) });
  const v = reportView(r);
  console.log(`review: open http://localhost:${port}/ · score ${v.score.total} · ${v.problems.length} top problems · press Ctrl+C to stop`);
}
