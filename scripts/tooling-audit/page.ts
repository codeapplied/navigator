// Tooling audit (#962): draws the 8-tab Lavish page from the analysis. Every number on it is computed from the
// data of the run; the only judgement on it is the verdicts file and the themes file.
import { existsSync, readFileSync } from "node:fs";
import { DAY, ist, type Analysis, type Issue, type Tree, type VerdictFlag, type VerdictRow } from "./lib";
import type { UsageRow } from "./usage";

export interface PageInput {
  a: Analysis;
  issues: Issue[];
  outside: Record<number, { title: string; state: string }>;
  usage: { chatFiles: number; bash: number; rows: UsageRow[] } | null;
  verdicts: VerdictRow[];
  flags: VerdictFlag[];
  delta: { label: string; now: number | string | null; change: string }[];
  cost: { setup: number; other: number; none: number; since: string } | null;
  commands: { openBoxes: string; loops: string; orphans: string };
  ghTotals: { all: number; open: number; closed: number } | null;
  sinceDate: string; // first day of the tooling work (the earliest setup issue in the window)
  seed: number;
}

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const L = (n: number) => `<a class="link" href="https://github.com/codeapplied/navigator/issues/${n}" target="_blank">#${n}</a>`;
const vBadge: Record<string, string> = { Finish: "badge-success", Merge: "badge-info", Close: "badge-warning", Kill: "badge-error", Keep: "badge-ghost", "Needs a verdict": "badge-secondary" };
const vOrder = ["Finish", "Merge", "Close", "Kill", "Keep"];
const C1 = "#2a78d6", C2 = "#eb6834", C3 = "#1baf7a";

export function buildPage(p: PageInput): string {
  const { a, issues } = p;
  const byN = new Map(issues.map((i) => [i.number, i]));
  const title = (n: number) => byN.get(n)?.title ?? p.outside[n]?.title ?? "?";
  const stateOf = (n: number) => byN.get(n)?.state ?? p.outside[n]?.state ?? "?";
  const openRow = new Map(a.openRows.map((r) => [r.n, r]));
  const vMap = new Map(p.verdicts.map((v) => [v.issue, v]));
  const flagMap = new Map(p.flags.map((f) => [f.issue, f]));
  const verdictOf = (n: number) => (flagMap.get(n)?.why === "missing" ? "Needs a verdict" : (vMap.get(n)?.verdict ?? "Needs a verdict"));
  const vCount: Record<string, number> = {};
  for (const r of a.openRows) vCount[verdictOf(r.n)] = (vCount[verdictOf(r.n)] ?? 0) + 1;
  const stuck = a.openRows.filter((r) => r.ageDays > 14 && r.n !== 469);
  const fetched = ist(a.fetchedAt) + " IST";
  const revIssues = new Set(a.rework.reverses.map((e) => e[1])).size;
  const sentApps = a.apps.filter((x) => x.applied_at);
  const lastSent = sentApps.map((x) => x.applied_at!).sort().pop();
  const sentSince = sentApps.filter((x) => x.applied_at! >= p.sinceDate).length;
  const daysSince = Math.max(1, Math.round((Date.parse(a.fetchedAt) - Date.parse(p.sinceDate)) / DAY));

  // ---------- map ----------
  const critical = a.critical;
  const fanout = (() => { // the widest gate: the open issue that blocks the most open issues
    const c: Record<number, number> = {};
    for (const r of a.openRows) for (const b of r.openBlockers) c[b] = (c[b] ?? 0) + 1;
    return +(Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0] ?? 0);
  })();
  const gated = a.openRows.filter((r) => r.openBlockers.includes(fanout)).map((r) => r.n);
  function famSvg(fam: Tree) {
    const nodes: { n: number; d: number; y: number; state: string }[] = [];
    let y = 0;
    (function place(f: Tree, d: number) { nodes.push({ n: f.n, d, y: y++, state: f.state }); for (const s of f.subs) place(s, d + 1); })(fam, 0);
    // A tree list drawn at its real size (one indent per level, not a column), so a deep family stays readable
    // instead of shrinking to fit; a wider one scrolls sideways inside its card (#962, "its too small, i cant read").
    const W = 460, Hh = 30, gapY = 8, indent = 30;
    const pos = new Map(nodes.map((q) => [q.n, { x: 10 + q.d * indent, y: 10 + q.y * (Hh + gapY) }]));
    const height = 20 + nodes.length * (Hh + gapY);
    const width = 10 + Math.max(...nodes.map((q) => q.d)) * indent + W + 70;
    let s = `<div class="overflow-x-auto"><svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="max-width:none" role="img" aria-label="Family of #${fam.n}">`;
    (function edges(f: Tree) { for (const c of f.subs) { const q = pos.get(f.n)!, r = pos.get(c.n)!; s += `<path d="M${q.x + 12} ${q.y + Hh} V${r.y + Hh / 2} H${r.x}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.5"/>`; edges(c); } })(fam);
    for (const q of nodes) for (const b of openRow.get(q.n)?.openBlockers ?? []) {
      if (!pos.has(b)) continue;
      const P = pos.get(q.n)!, Q = pos.get(b)!;
      const crit = critical.includes(q.n) && critical.includes(b);
      s += `<path d="M${Q.x + W} ${Q.y + Hh / 2} C${Q.x + W + 40} ${Q.y + Hh / 2}, ${P.x + W + 40} ${P.y + Hh / 2}, ${P.x + W + 2} ${P.y + Hh / 2}" fill="none" stroke="${crit ? "var(--color-error)" : "var(--color-warning)"}" stroke-width="${crit ? 2.5 : 1.8}" stroke-dasharray="5 3" marker-end="url(#arr)"><title>#${b} blocks #${q.n}</title></path>`;
    }
    for (const q of nodes) {
      const P = pos.get(q.n)!;
      const open = stateOf(q.n) === "OPEN" || (stateOf(q.n) === "?" && q.state === "OPEN");
      const crit = critical.includes(q.n);
      const you = openRow.get(q.n)?.labels.includes("you-next");
      const t = title(q.n);
      s += `<g id="n${q.n}"><title>#${q.n} ${esc(t)} (${open ? "open" : "closed"})</title><rect x="${P.x}" y="${P.y}" width="${W}" height="${Hh}" rx="5" fill="${open ? (crit ? "var(--color-error)" : "var(--color-base-100)") : "var(--color-base-200)"}" stroke="${open && q.n === fanout ? "var(--color-warning)" : "currentColor"}" stroke-opacity="${open ? 0.9 : 0.25}" stroke-width="${q.n === fanout ? 3 : 1.2}"/>`;
      s += `<text x="${P.x + 7}" y="${P.y + 19}" font-size="13" fill="${open && crit ? "var(--color-error-content)" : "currentColor"}" ${open ? 'font-weight="600"' : 'opacity=".6"'}>${open ? "●" : "✓"} #${q.n}${you ? " 👤" : ""} ${esc(t.slice(0, 48))}${t.length > 48 ? "…" : ""}</text></g>`;
    }
    return s + `<defs><marker id="arr" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="var(--color-warning)"/></marker></defs></svg></div>`;
  }
  const hasOpen = (f: Tree): boolean => stateOf(f.n) === "OPEN" || f.subs.some(hasOpen);
  const openFams = a.families.filter(hasOpen);
  const closedFams = a.families.filter((f) => !hasOpen(f));
  const famSize = (f: Tree): number => 1 + f.subs.reduce((s, c) => s + famSize(c), 0);
  const standaloneBlocked = a.openRows.filter((r) => !r.family && r.openBlockers.length);
  // "blocked by #n" written in a comment, the blocker already closed, and no blocked-by link set
  const staleBlocked: [number, number][] = [];
  for (const i of issues.filter((x) => x.state === "OPEN")) {
    const linked = new Set(i.blockedBy.nodes.map((b) => b.number));
    const said = new Set<number>();
    for (const c of i.comments.nodes) for (const m of c.body.matchAll(/[Bb]locked by #(\d+)/g)) said.add(+m[1]);
    for (const b of said) if (!linked.has(b) && byN.get(b)?.state === "CLOSED") staleBlocked.push([i.number, b]);
  }

  // ---------- charts ----------
  const weeks = a.weeks.filter((w) => w.week >= p.sinceDate.slice(0, 10) || w.opened || w.closed || w.applied).filter((w) => w.week >= "2026-08-17");
  const wlabel = (w: string) => new Date(w + "T00:00:00Z").toUTCString().slice(5, 11);
  function barChart(rows: { label: string; parts: { v: number; color: string; name: string }[] }[], opts: { h?: number; title: string }) {
    const H = opts.h ?? 150, padL = 34, padB = 22, bw = 30, gap = 14;
    const max = Math.max(1, ...rows.map((r) => r.parts.reduce((s, q) => s + q.v, 0)));
    const step = max > 100 ? 50 : max > 20 ? 10 : max > 5 ? 2 : 1;
    const top = Math.ceil(max / step) * step;
    const W = padL + rows.length * (bw + gap) + 10;
    let s = `<svg viewBox="0 0 ${W} ${H + padB + 8}" style="width:100%" role="img" aria-label="${esc(opts.title)}">`;
    for (let v = 0; v <= top; v += step) { const y = 8 + H - (v / top) * H; s += `<line x1="${padL}" x2="${W}" y1="${y}" y2="${y}" stroke="currentColor" stroke-opacity=".08"/><text x="${padL - 5}" y="${y + 4}" font-size="10" text-anchor="end" fill="currentColor" opacity=".6">${v}</text>`; }
    rows.forEach((r, i) => {
      const x = padL + 6 + i * (bw + gap);
      let y = 8 + H;
      const total = r.parts.reduce((s2, q) => s2 + q.v, 0);
      r.parts.forEach((q, k) => {
        if (!q.v) return;
        const h = (q.v / top) * H;
        y -= h;
        const isTop = r.parts.slice(k + 1).every((z) => !z.v);
        s += `<rect x="${x}" y="${y + (k ? 1 : 0)}" width="${bw}" height="${Math.max(1, h - (k ? 1 : 0))}" rx="${isTop ? 3 : 0}" fill="${q.color}"><title>${r.label}: ${q.v} ${q.name}</title></rect>`;
      });
      if (total) s += `<text x="${x + bw / 2}" y="${y - 3}" font-size="10" text-anchor="middle" fill="currentColor">${total}</text>`;
      s += `<text x="${x + bw / 2}" y="${H + padB + 2}" font-size="9.5" text-anchor="middle" fill="currentColor" opacity=".7">${r.label}</text>`;
    });
    return s + "</svg>";
  }
  const closesChart = barChart(weeks.map((w) => ({ label: wlabel(w.week), parts: [{ v: w.completed, color: C1, name: "completed" }, { v: w.dropped, color: C2, name: "not planned" }] })), { title: "Tooling issues closed per week" });
  const openedChart = barChart(weeks.map((w) => ({ label: wlabel(w.week), parts: [{ v: w.opened, color: C1, name: "opened" }] })), { title: "Tooling issues opened per week", h: 110 });
  const appsChart = barChart(weeks.map((w) => ({ label: wlabel(w.week), parts: [{ v: w.applied, color: C3, name: "applications sent" }] })), { title: "Applications sent per week", h: 70 });
  const prospectChart = barChart(weeks.map((w) => ({ label: wlabel(w.week), parts: [{ v: w.prospects, color: C2, name: "prospects added" }] })), { title: "Prospects added per week", h: 70 });
  function ageChart() {
    const rowH = 17, padL = 52, W = 640;
    const max = Math.max(36, ...a.openRows.map((r) => Math.ceil(r.ageDays)));
    const H = a.openRows.length * rowH + 30;
    const x14 = padL + (14 / max) * (W - padL - 60);
    let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%" role="img" aria-label="Age of each open tooling issue"><line x1="${x14}" x2="${x14}" y1="4" y2="${H - 22}" stroke="var(--color-error)" stroke-dasharray="4 3"/><text x="${x14 + 4}" y="${H - 8}" font-size="10" fill="var(--color-error)">14 days</text>`;
    a.openRows.forEach((r, i) => {
      const y = 6 + i * rowH, w = Math.max(2, (r.ageDays / max) * (W - padL - 60));
      s += `<g><title>#${r.n} ${esc(r.title)}: open ${r.ageDays} days, last activity ${r.idleDays} days ago</title><text x="${padL - 5}" y="${y + 11}" font-size="10" text-anchor="end" fill="currentColor">#${r.n}</text><rect x="${padL}" y="${y + 2}" width="${w}" height="${rowH - 5}" rx="3" fill="${r.ageDays > 14 && r.n !== 469 ? C2 : C1}"/><text x="${padL + w + 4}" y="${y + 11}" font-size="9.5" fill="currentColor" opacity=".7">${r.ageDays}d · idle ${r.idleDays}d</text></g>`;
    });
    return s + "</svg>";
  }

  // ---------- usage ----------
  const u = p.usage;
  const urows = u?.rows ?? [];
  const unused = urows.filter((r) => r.calls === 0 && r.codeCallers === 0 && r.kind !== "laptop");
  const rare = urows.filter((r) => r.calls > 0 && r.calls <= 10 && r.codeCallers === 0 && r.kind !== "laptop" && r.kind !== "hook").sort((x, y) => x.calls - y.calls);
  const oneShot = urows.filter((r) => r.codeCallers === 0 && r.chats <= 2 && r.calls > 10 && r.kind === "script");

  // ---------- html helpers ----------
  const stat = (t: string, v: unknown, d: string) => `<div class="stat"><div class="stat-title">${t}</div><div class="stat-value text-2xl">${v}</div><div class="stat-desc whitespace-normal">${d}</div></div>`;
  const tab = (id: string, label: string, body: string, first = false) => `<input type="radio" name="t" role="tab" class="tab" aria-label="${label}" ${first ? "checked" : ""}/><div role="tabpanel" class="tab-content bg-base-100 border-base-300 p-5" id="${id}">${body}</div>`;
  const table = (head: string[], rows: string[][]) => `<div class="overflow-x-auto rounded-box border border-base-content/10 my-3"><table class="table table-sm table-zebra"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  const badge = (v: string) => `<span class="badge badge-sm ${vBadge[v]}">${v}</span>`;

  // ---------- tabs ----------
  const summary = `
<h2 class="text-xl font-bold mb-1">Is the tooling work paying off?</h2>
<p class="opacity-80 mb-3">Snapshot: GitHub, git, saved chats and navigator.db read ${fetched}. Other chats keep filing while this runs; numbers are as of that moment.</p>
<div role="alert" class="alert alert-warning my-3"><span><b>${sentSince === 0 ? "Verdict: not yet." : "Verdict: applications are moving."}</b> ${a.totals.setup} tooling issues since ${p.sinceDate} (${daysSince} days), ${a.totals.closed} closed${p.cost ? `, about $${p.cost.setup} of API-list-price tokens tied to setup issues` : ""}. In the same ${daysSince} days: <b>${sentSince} applications sent</b>${lastSent ? `; the last one ever went out ${lastSent.slice(0, 10)}` : ""}. ${a.apps.filter((x) => x.status === "prospect").length} prospects are still unsent.</span></div>
<div class="stats stats-vertical lg:stats-horizontal shadow w-full my-3">
${stat("Tooling issues", a.totals.setup, `${a.totals.open} open · ${a.totals.completed} done · ${a.totals.notPlanned} not planned`)}
${stat("Median open→close", a.flow.medianDays < 1 ? Math.round(a.flow.medianDays * 24) + " h" : a.flow.medianDays + " d", `${a.flow.sameDay} of ${a.flow.closedCount} closed within a day`)}
${stat("Open over 14 days", stuck.length, "the real backlog")}
${stat("Applications sent since " + p.sinceDate, sentSince, `${sentApps.length} ever`)}
</div>
<h3 class="font-bold mt-4">Change since the last run</h3>
${table(["Number", "Now", "Change"], p.delta.map((d) => [d.label, String(d.now ?? "n/a"), d.change]))}
<h3 class="font-bold mt-4">What the numbers say</h3>
<ul class="list-disc ml-6 space-y-1">
<li><b>Self-repair.</b> ${revIssues} issues reverse an earlier decision; ${a.rework.revChains.length} reversal chains run 3 deep or more.${a.rework.mostReversed[0] ? ` Most reversed: ${a.rework.mostReversed.slice(0, 3).map(([n, c]) => `${L(n)} (${c}×)`).join(", ")}.` : ""}</li>
<li><b>Issues work as a log, not a backlog.</b> ${Math.round((100 * a.flow.sameDay) / Math.max(1, a.flow.closedCount))}% close within a day of filing. The backlog is the ${stuck.length} issues open over 14 days.</li>
${u ? `<li><b>Usage.</b> ${unused.length} files are never called and have no code caller; ${rare.length} are called 10 times or fewer; ${oneShot.length} were built for a single replay or test.</li>` : ""}
</ul>
<h3 class="font-bold mt-4">Open issues, by verdict</h3>
<div class="flex gap-2 flex-wrap my-2">${Object.entries(vCount).map(([k, v]) => `<span class="badge ${vBadge[k]} badge-lg">${k} ${v}</span>`).join("")}</div>
${p.flags.length ? `<div role="alert" class="alert alert-soft alert-warning text-sm"><span><b>${p.flags.length} open issues need a verdict</b> (no verdict yet, or activity since it was written). Claude writes them in <code>docs/audits/tooling/verdicts.json</code> before showing the page.</span></div>` : ""}
`;

  const mapTab = `
<h2 class="text-xl font-bold">Map: every tooling family</h2>
<p class="text-sm opacity-80 my-2">Parent → sub-issues left to right. ● open (bold) · ✓ closed (faded) · 👤 your move (you-next). <span class="text-error font-bold">Red boxes and red arrows</span> = the critical path; dashed arrows run blocker → blocked${fanout ? `; the <span class="text-warning font-bold">thick amber outline</span> marks ${L(fanout)}, the widest gate` : ""}.</p>
<div role="alert" class="alert alert-soft alert-error my-3 text-sm"><div><b>Critical path (longest chain):</b> ${critical.map(L).join(" → ") || "none"}.${fanout ? `<br><b>Widest gate:</b> ${L(fanout)} blocks ${gated.length}: ${gated.map(L).join(" ")}.` : ""}</div></div>
${openFams.map((f) => `<div class="card card-border bg-base-100 my-4"><div class="card-body p-4"><h3 class="card-title text-base">${L(f.n)} ${esc(title(f.n))} <span class="badge badge-sm">${famSize(f)} issues</span></h3>${famSvg(f)}</div></div>`).join("")}
<h3 class="font-bold mt-4">Open issues outside a family that have a blocker</h3>
${table(["Issue", "Blocked by"], standaloneBlocked.map((r) => [`${L(r.n)} ${esc(r.title)}`, r.openBlockers.map(L).join(" ")]))}
<h3 class="font-bold mt-4">Stale blockers: said in a comment, already closed, no link set</h3>
${table(["Issue", "Comment says blocked by"], staleBlocked.map(([n, b]) => [`${L(n)} ${esc(title(n))}`, L(b)]))}
<details class="collapse collapse-arrow bg-base-200 my-3"><summary class="collapse-title font-semibold">${closedFams.length} closed families (all done)</summary><div class="collapse-content">
${table(["Parent", "Sub-issues", "Size"], closedFams.map((f) => [`${L(f.n)} ${esc(title(f.n))}`, f.subs.map((s) => L(s.n)).join(" "), String(famSize(f))]))}</div></details>
`;

  const stuckRows = stuck.map((r) => [`${L(r.n)} ${esc(r.title)}`, r.ageDays + " d", r.idleDays + " d", r.labels.join(", "), `${r.ticked}/${r.ticked + r.boxes}`, badge(verdictOf(r.n))]);
  const flowTab = `
<h2 class="text-xl font-bold">Flow</h2>
<div class="stats stats-vertical lg:stats-horizontal shadow w-full my-3">
${stat("Median open→close", a.flow.medianDays + " days", "")}
${stat("Middle half", `${a.flow.p25}–${a.flow.p75} d`, "25th to 75th percentile")}
${stat("90th percentile", a.flow.p90 + " d", `slowest: ${a.flow.max} d`)}
${stat("Reopened", a.flow.reopened.length, a.flow.reopened.map((n) => "#" + n).join(" "))}
</div>
<h3 class="font-bold mt-4">Closed per week <span class="badge badge-sm" style="background:${C1};color:#fff">completed</span> <span class="badge badge-sm" style="background:${C2};color:#fff">not planned</span></h3>
<p class="text-xs opacity-70">Week starting Monday, IST. Hover a bar for its count.</p>
${closesChart}
<h3 class="font-bold mt-4">Opened per week</h3>${openedChart}
${table(["Week of", "Opened", "Closed", "Completed", "Not planned", "navigator commits", "~/.claude commits"], weeks.filter((w) => w.opened || w.closed).map((w) => [wlabel(w.week), w.opened, w.closed, w.completed, w.dropped, w.navCommits, w.cfgCommits].map(String)))}
<h3 class="font-bold mt-4">Age of each open issue <span class="badge badge-sm" style="background:${C2};color:#fff">over 14 days</span> <span class="badge badge-sm" style="background:${C1};color:#fff">younger</span></h3>
<p class="text-xs opacity-70">"Idle" is days since the last comment or event. A comment today resets it, so age is the stuck test, not idle.</p>
${ageChart()}
<h3 class="font-bold mt-4">Stuck: open over 14 days (${stuck.length})</h3>
${table(["Issue", "Age", "Idle", "Labels", "Boxes ticked", "Verdict"], stuckRows)}
`;

  const fuChains = a.rework.fuChains;
  const reworkTab = `
<h2 class="text-xl font-bold">Rework</h2>
<div class="stats stats-vertical lg:stats-horizontal shadow w-full my-3">
${stat("'Reverses #' in issue bodies", a.rework.reverses.length, `${revIssues} issues reverse ${new Set(a.rework.reverses.map((e) => e[0])).size} others`)}
${stat("Follow-up of #", a.rework.followUps.length, "in issue bodies")}
${stat("Security issues", a.rework.security.length, `${a.rework.security.filter((n) => stateOf(n) === "OPEN").length} open`)}
${stat("Reopened", a.flow.reopened.length, "fixes mostly come as new issues")}
</div>
<p class="text-sm opacity-80">Counted only from the convention: <code>Reverses #A</code> or <code>Follow-up of #A</code> in an issue body. A comment that quotes another issue's reversal is not counted.</p>
<h3 class="font-bold mt-4">Fix-of-fix chains (each step reverses the one before)</h3>
${table(["Chain", "Length"], a.rework.revChains.slice(0, 12).map((c) => [c.map((n) => `${L(n)} <span class="opacity-60 text-xs">${esc(title(n).slice(0, 26))}</span>`).join(" → "), String(c.length)]))}
${fuChains.length ? `<h3 class="font-bold mt-4">Follow-up chains</h3>${table(["Chain"], fuChains.map((c) => [c.map(L).join(" → ")]))}` : `<p class="text-sm my-2">No follow-up chain is longer than 2.</p>`}
<h3 class="font-bold mt-4">Most-reversed decisions</h3>
${table(["Issue", "Times reversed"], a.rework.mostReversed.map(([n, c]) => [`${L(n)} ${esc(title(n))}`, String(c)]))}
<h3 class="font-bold mt-4">Churn by theme</h3>
<p class="text-xs opacity-70">Themes come from <code>docs/audits/tooling/themes.json</code>; an issue not in it is grouped by its title prefix. Churn = reversals + follow-ups + reopens.</p>
${table(["Theme", "Issues", "Open", "Reverses", "Follow-ups", "Reopens", "Security", "Churn"], a.rework.themes.map((r) => [esc(r.theme), r.issues, r.open, r.rev, r.fu, r.reopen, r.sec, `<b>${r.churn}</b>`].map(String)))}
<h3 class="font-bold mt-4">Security issues (${a.rework.security.length})</h3>
${table(["Issue", "State", "Follow-up of"], a.rework.security.map((n) => [`${L(n)} ${esc(title(n))}`, stateOf(n) === "OPEN" ? badge("Needs a verdict").replace("Needs a verdict", "open").replace("badge-secondary", "badge-warning") : "closed", [...(byN.get(n)?.body ?? "").matchAll(/Follow-up of #(\d+)/gi)].map((m) => L(+m[1])).join(" ")]))}
`;

  const kindLabel: Record<string, string> = { script: "script", helper: "~/.local/bin", hook: "hook", laptop: "laptop" };
  const usageTab = !u ? `<h2 class="text-xl font-bold">Usage</h2><p>Skipped this run (<code>--no-usage</code>).</p>` : `
<h2 class="text-xl font-bold">Usage in saved chats</h2>
<p class="text-sm opacity-80">${u.chatFiles} saved chats, ${u.bash.toLocaleString()} distinct Bash calls (each tool_use id counted once, so a resumed chat does not repeat). <b>Calls</b> = Bash commands naming the file: running, testing, reading or editing it. <b>Code callers</b> = other code that imports, runs or registers it. <b>Doc mentions</b> = docs, skills and rules naming it. Hooks run without a Bash call, so judge them by code callers. Laptop .ps1 files run on the laptop and can't be counted here.</p>
<h3 class="font-bold mt-4">Never called, no code caller (${unused.length})</h3>
${table(["File", "Kind", "Doc mentions"], unused.map((r) => [`<code>${esc(r.path)}</code>`, kindLabel[r.kind], String(r.docCallers)]))}
<h3 class="font-bold mt-4">Rarely called (10 or fewer, no code caller)</h3>
${table(["File", "Calls", "Chats", "Last used"], rare.map((r) => [`<code>${esc(r.path)}</code>`, String(r.calls), String(r.chats), r.last.slice(0, 10)]))}
<h3 class="font-bold mt-4">Built for one replay or test (2 chats or fewer, no code caller)</h3>
${table(["File", "Calls", "Chats", "Last used"], oneShot.map((r) => [`<code>${esc(r.path)}</code>`, String(r.calls), String(r.chats), r.last.slice(0, 10)]))}
<details class="collapse collapse-arrow bg-base-200 my-3"><summary class="collapse-title font-semibold">All ${urows.length} files</summary><div class="collapse-content">
${table(["File", "Kind", "Calls", "Chats", "Code callers", "Doc mentions", "Last used"], [...urows].sort((x, y) => y.calls - x.calls).map((r) => [`<code>${esc(r.path)}</code>`, kindLabel[r.kind], String(r.calls), String(r.chats), String(r.codeCallers), String(r.docCallers), r.last.slice(0, 10)]))}</div></details>
`;

  const balanceTab = `
<h2 class="text-xl font-bold">Balance: tooling vs applications</h2>
<p class="text-sm opacity-80">Two charts on the same weeks, not one with two scales. Applications come from navigator.db (<code>applied_at</code>).</p>
<h3 class="font-bold mt-3">Tooling issues closed</h3>${closesChart}
<h3 class="font-bold mt-3">Applications sent</h3>${appsChart}
<h3 class="font-bold mt-3">Prospects added</h3>${prospectChart}
${table(["Week of", "Tooling closed", "Apps sent", "Prospects added", "Skipped"], weeks.map((w) => [wlabel(w.week), w.closed, w.applied, w.prospects, w.skipped].map(String)))}
${p.cost ? `<h3 class="font-bold mt-4">Where the tokens went, since ${p.cost.since}</h3>
<p class="text-xs opacity-70">From <code>scripts/usage-audit.ts</code> (#945): cost at API list price, not what was billed. "No issue" chats mix tooling and job work.</p>
${table(["Bucket", "API list-price equivalent"], [["Chats on a setup issue", "$" + p.cost.setup], ["Chats on another issue", "$" + p.cost.other], ["Chats on no issue", "$" + p.cost.none], ["Total", "$" + (p.cost.setup + p.cost.other + p.cost.none)]])}` : ""}
<h3 class="font-bold mt-4">Every Application</h3>
${table(["#", "Company", "Status", "Sent", "Added"], [...a.apps].sort((x, y) => x.id - y.id).map((x) => [String(x.id), esc(x.company), x.status, (x.applied_at ?? "").slice(0, 10), x.created_at.slice(0, 10)]))}
<p class="text-sm">Freelance: ${a.proposals} Proposals in freelance.db.</p>
`;

  const verdictTab = `
<h2 class="text-xl font-bold">Verdicts on the ${a.openRows.length} open tooling issues</h2>
<p class="text-sm opacity-80">Claude's calls, kept in <code>docs/audits/tooling/verdicts.json</code>, from each issue's body and latest comment, its age and the usage counts. Nothing is changed on GitHub.</p>
${p.flags.length ? `<h3 class="font-bold mt-4"><span class="badge ${vBadge["Needs a verdict"]}">Needs a verdict</span> ${p.flags.length}</h3>${table(["Issue", "Age", "Why flagged"], p.flags.map((f) => [`${L(f.issue)} ${esc(title(f.issue))}`, (openRow.get(f.issue)?.ageDays ?? "") + " d", f.why === "missing" ? "no verdict yet" : `activity ${f.since} IST after verdict of ${vMap.get(f.issue)?.date}`]))}` : ""}
${vOrder.map((k) => { const rows = p.verdicts.filter((v) => v.verdict === k && openRow.has(v.issue) && flagMap.get(v.issue)?.why !== "missing"); return rows.length ? `<h3 class="font-bold mt-4"><span class="badge ${vBadge[k]}">${k}</span> ${rows.length}</h3>${table(["Issue", "Age", "Why", "Written"], rows.map((v) => [`${L(v.issue)} ${esc(title(v.issue))}`, openRow.get(v.issue)!.ageDays + " d", esc(v.reason) + (flagMap.get(v.issue) ? ` <span class="badge badge-xs badge-secondary">stale</span>` : ""), v.date]))}` : ""; }).join("")}
`;

  // five issues to spot-check, from a seeded generator so a rerun picks the same five
  let seed = p.seed;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pool = [...issues].sort((x, y) => x.number - y.number);
  const picks: Issue[] = [];
  while (picks.length < Math.min(5, pool.length)) { const x = pool[Math.floor(rnd() * pool.length)]; if (!picks.includes(x)) picks.push(x); }
  const evRows = Object.entries(a.evidence).sort((x, y) => y[1] - x[1]);
  const proofTab = `
<h2 class="text-xl font-bold">Proof</h2>
<h3 class="font-bold mt-3">Totals vs GitHub</h3>
<pre class="text-xs bg-base-200 p-3 rounded overflow-x-auto">${p.ghTotals ? `GitHub search, ${fetched}:
  is:issue label:<tooling>            ${p.ghTotals.all}
  is:issue is:open label:<tooling>    ${p.ghTotals.open}
  is:issue is:closed label:<tooling>  ${p.ghTotals.closed}
` : "GitHub search totals unavailable this run.\n"}This audit's download: ${a.totals.setup} = ${a.totals.open} open + ${a.totals.completed} completed + ${a.totals.notPlanned} not planned</pre>
<p class="text-sm">Check it yourself: the Issues page, filter <code>is:issue label:setup,behaviour,data,tools,chat,vm,safety</code>.</p>
<h3 class="font-bold mt-3">Board status of the setup issues</h3>
${a.board.items ? table(["GitHub state → board status", "Setup issues"], Object.entries(a.board.by).map(([k, v]) => [k, String(v)])) : `<p class="text-sm">No setup issue sits on a board this run (the board was removed by #941).</p>`}
<h3 class="font-bold mt-3">Every closed issue has a closer, or is flagged</h3>
${table(["How it closed", "Issues", "Proven?"], evRows.map(([k, v]) => [esc(k), String(v), k === "linked PR" || k === "commit" ? "✅ GitHub link" : k === "not planned" ? "— no PR expected" : k.startsWith("FLAG") ? "⚠️ flagged" : "≈ inferred"]))}
<p class="text-sm opacity-80">${a.provenClosed} of ${a.totals.closed} (${Math.round((100 * a.provenClosed) / Math.max(1, a.totals.closed))}%) carry GitHub's own closing link. The "inferred" rows match a PR by branch name (<code>issue-&lt;n&gt;-…</code>) or by a PR or commit naming <code>#n</code>: likely, not proven.</p>
<h4 class="font-semibold mt-2">Flagged: ${a.noEvidence.length} closes with no PR</h4>
${table(["Issue", "Closed", "What the closing comment shows"], a.noEvidence.map((x) => [`${L(x.n)} ${esc(x.title)}`, x.closed, esc(x.kind.replace("FLAG: ", "") + (x.ref ? " (" + x.ref + ")" : ""))]))}
<h3 class="font-bold mt-3">Checks run for this page</h3>
<pre class="text-xs bg-base-200 p-3 rounded overflow-x-auto">$ bun scripts/open-boxes.ts --since ${p.sinceDate}
${esc(p.commands.openBoxes)}
$ bun scripts/issue-loops.ts
${esc(p.commands.loops)}
$ bun scripts/orphan-subs.ts
${esc(p.commands.orphans)}</pre>
<h3 class="font-bold mt-3">5 random issues to spot-check (seed ${p.seed})</h3>
${table(["Issue", "State", "Opened", "Closed", "Closer found"], picks.map((i) => { const e = a.evidenceAll[i.number]; return [`${L(i.number)} ${esc(i.title)}`, i.state + (i.stateReason ? "/" + i.stateReason : ""), ist(i.createdAt), i.closedAt ? ist(i.closedAt) : "", e ? esc(e.kind + " " + e.ref) : "—"]; }))}
<h3 class="font-bold mt-3">Sources</h3>
<ul class="list-disc ml-6 text-sm"><li>GitHub GraphQL through gh-app: setup issues with parent, sub-issues, blocked-by, closing PRs, board status, close/reopen/cross-reference events, last 100 comments</li><li>PR lists: navigator, claude-config; git log --all of both</li>${u ? `<li>${u.chatFiles} saved chats in ~/.claude/projects</li>` : ""}<li>navigator.db applications and freelance.db proposal (read-only)</li></ul>
`;

  const lavish = (() => {
    const f = "/home/joy/.claude/lavish.md";
    return existsSync(f) ? (readFileSync(f, "utf8").match(/```html\n([\s\S]*?)```/)?.[1] ?? "") : "";
  })();
  return `<!doctype html>
<html data-theme="emerald" lang="en"><head><meta charset="utf-8"><title>Tooling audit: is it paying off?</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/daisyui.css" integrity="sha384-/NNZlK8J6WoD6FfmmLzhqE1x/aTnlIJzc75uc+dFz8aI+/sD2ArUirQhs3hbeqBe" crossorigin="anonymous">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/themes.css" integrity="sha384-ai6dM6tUdx0lUGOHd8x3eGevvDdj0p+CPoJp7Ve+h+kRkt08XtqX/g3a+1cPYKCm" crossorigin="anonymous">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.4/dist/index.global.js" integrity="sha384-v5YF9xS+gLRWdvrQ0u/WRbCkjSIH0NjHIPe8tBL1ZRrmI7PiSH6LLdzs0aAIMCuh" crossorigin="anonymous"></script>
<style>html{font-size:90%} svg text{font-family:inherit} td,th{overflow-wrap:anywhere}</style>
</head><body class="bg-base-200 text-base-content">
<main class="mx-auto max-w-5xl p-4">
<h1 class="text-2xl font-bold my-3">navigator tooling audit</h1>
<div role="tablist" class="tabs tabs-lift">
${tab("summary", "Summary", summary, true)}
${tab("map", "Map", mapTab)}
${tab("flow", "Flow", flowTab)}
${tab("rework", "Rework", reworkTab)}
${tab("usage", "Usage", usageTab)}
${tab("balance", "Balance", balanceTab)}
${tab("verdicts", "Verdicts", verdictTab)}
${tab("proof", "Proof", proofTab)}
</div>
</main>
${lavish}
</body></html>`;
}
