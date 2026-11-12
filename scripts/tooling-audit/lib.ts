// Tooling audit (#962): the pure counting behind the page, with no network, disk or clock of its own,
// so a test can feed it a few made-up issues. fetch.ts downloads, usage.ts reads saved chats, page.ts draws.

export const DAY = 86_400_000;
const IST = 5.5 * 3600_000;

export interface Issue {
  number: number;
  title: string;
  state: "OPEN" | "CLOSED";
  stateReason?: string | null;
  createdAt: string;
  closedAt?: string | null;
  body: string;
  labels: { nodes: { name: string }[] };
  milestone?: { title: string } | null;
  parent?: { number: number; state: string } | null;
  subIssues: { nodes: { number: number; state: string }[] };
  blockedBy: { nodes: { number: number; state: string }[] };
  blocking: { nodes: { number: number; state: string }[] };
  closedByPullRequestsReferences: { nodes: { number: number; state: string; mergedAt?: string | null }[] };
  projectItems?: { nodes: { fieldValueByName?: { name?: string } | null }[] };
  timelineItems: { nodes: any[] };
  comments: { totalCount: number; nodes: { createdAt: string; body: string }[] };
}
export interface Pr { number: number; title: string; body: string; headRefName: string; mergedAt: string | null; state: string }
export interface Commit { h: string; d: string; s: string; repo: string }
export interface Raw {
  fetchedAt: string;
  issues: Issue[];
  navPRs: Pr[];
  cfgPRs: Pr[];
  commits: Commit[];
  outside: Record<number, { number: number; title: string; state: string }>;
  apps: { id: number; company: string; status: string; applied_at: string | null; created_at: string }[];
  proposals: number;
}

export type Verdict = "Finish" | "Merge" | "Close" | "Kill" | "Keep";
export interface VerdictRow { issue: number; verdict: Verdict; reason: string; date: string }

export const ist = (s: string) => new Date(Date.parse(s) + IST).toISOString().slice(0, 16).replace("T", " ");

// Monday (IST) of the week holding s.
export function week(s: string): string {
  const d = new Date(Date.parse(s) + IST);
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

export const prefix = (t: string) => {
  const m = t.match(/^([^:]{2,40}):/);
  return m ? m[1].trim() : "(no prefix)";
};

const mentions = (text: string, n: number) => new RegExp(`(?:^|[^\\w/&])(?:navigator ?)?#${n}(?!\\d)`).test(text ?? "");
const branchHas = (b: string, n: number) => new RegExp(`(?:^|/)issue-${n}(?:-|$)`).test(b ?? "");

// ---- how each closed issue closed. "linked PR" and "commit" are proven by GitHub's own link; the matches
// by branch name or by "#n" in a PR or commit are inferred; the FLAG rows have no PR to point to.
export interface Evidence { kind: string; ref: string; proven: boolean }
export function closerEvidence(i: Issue, raw: Pick<Raw, "navPRs" | "cfgPRs" | "commits">): Evidence {
  const n = i.number;
  const linked = i.closedByPullRequestsReferences.nodes.filter((p) => p.mergedAt);
  const ce = i.timelineItems.nodes.filter((x) => x.__typename === "ClosedEvent").pop();
  if (linked.length) return { kind: "linked PR", ref: linked.map((p) => "navigator#" + p.number).join(" "), proven: true };
  if (ce?.closer?.__typename === "PullRequest") return { kind: "linked PR", ref: "navigator#" + ce.closer.number, proven: true };
  if (ce?.closer?.__typename === "Commit") return { kind: "commit", ref: ce.closer.oid.slice(0, 7), proven: true };
  const inferred = (kind: string, ref: string[]) => ({ kind, ref: ref.join(" "), proven: false });
  const b = raw.navPRs.filter((p) => p.mergedAt && branchHas(p.headRefName, n)).map((p) => "navigator#" + p.number);
  const c = raw.cfgPRs.filter((p) => p.mergedAt && branchHas(p.headRefName, n)).map((p) => "claude-config#" + p.number);
  if (b.length || c.length) return inferred("PR by branch name", [...b, ...c]);
  const c2 = raw.cfgPRs.filter((p) => mentions(p.title + "\n" + p.body, n)).map((p) => "claude-config#" + p.number);
  const b2 = raw.navPRs.filter((p) => p.mergedAt && mentions(p.title + "\n" + p.body, n)).map((p) => "navigator#" + p.number);
  if (b2.length || c2.length) return inferred("PR naming #n", [...b2, ...c2].slice(0, 3));
  const x = i.timelineItems.nodes.filter((e) => e.__typename === "CrossReferencedEvent" && e.source?.merged);
  if (x.length) return inferred("merged PR cross-ref", x.map((y) => "navigator#" + y.source.number));
  const g = raw.commits.filter((k) => mentions(k.s, n));
  if (g.length) return inferred("commit naming #n", g.slice(0, 2).map((k) => k.repo + "@" + k.h.slice(0, 7)));
  const s = i.comments.nodes.map((k) => k.body).join("\n").match(/Settled by #(\d+)/);
  if (s) return inferred("settled by", ["#" + s[1]]);
  if (i.stateReason === "NOT_PLANNED") return { kind: "not planned", ref: "", proven: false };
  const last = i.comments.nodes.slice(-3).map((k) => k.body).join("\n");
  const sha = last.match(/\b(?:commit|PR|claude-config)\s+#?([0-9a-f]{7,40}|\d+)\b/i);
  const by = last.match(/\b(?:by|in|under|to|for)\s+#(\d+)/i);
  if (sha) return { kind: "FLAG: close comment names a commit/PR", ref: sha[0], proven: false };
  if (by) return { kind: "FLAG: close comment says done by another issue", ref: "#" + by[1], proven: false };
  return { kind: "FLAG: close comment only (settings, test or decision)", ref: "", proven: false };
}

// ---- reversals and follow-ups: only the written convention in an issue body counts, never a comment quoting one.
export type Edge = [from: number, to: number];
export function reverseEdges(issues: Issue[]): Edge[] {
  const out: Edge[] = [];
  for (const i of issues) for (const m of i.body.matchAll(/(?:^|[\s(>|])Reverses #(\d+)/g)) if (+m[1] !== i.number) out.push([+m[1], i.number]);
  return out;
}
export function followEdges(issues: Issue[]): Edge[] {
  const out: Edge[] = [];
  for (const i of issues) for (const m of i.body.matchAll(/Follow-up (?:of|to) #(\d+)/gi)) if (+m[1] !== i.number) out.push([+m[1], i.number]);
  return out;
}
// Chains of 3 or more, longest first: each step reverses (or follows) the one before.
export function chainsOf(edges: Edge[]): number[][] {
  const nx = new Map<number, number[]>();
  const hasPrev = new Set<number>();
  for (const [f, t] of edges) { nx.set(f, [...new Set([...(nx.get(f) ?? []), t])]); hasPrev.add(t); }
  const out: number[][] = [];
  const walk = (n: number, p: number[]) => {
    const k = (nx.get(n) ?? []).filter((x) => !p.includes(x));
    if (!k.length) { if (p.length >= 3) out.push(p); return; }
    for (const x of k) walk(x, [...p, x]);
  };
  for (const n of nx.keys()) if (!hasPrev.has(n)) walk(n, [n]);
  return out.sort((a, b) => b.length - a.length);
}

export const lastActivity = (i: Issue): string =>
  [i.createdAt, ...i.comments.nodes.map((c) => c.createdAt), ...i.timelineItems.nodes.map((x) => x.createdAt)].filter(Boolean).sort().pop()!;

// ---- verdicts: Claude writes them; the run only flags the open issues that have none, or have had activity
// after the day the verdict was written (by IST date, so a verdict written that day and a comment that
// same day do not flag it).
export interface VerdictFlag { issue: number; why: "missing" | "stale"; since?: string }
export function verdictFlags(open: Issue[], verdicts: VerdictRow[]): VerdictFlag[] {
  const by = new Map(verdicts.map((v) => [v.issue, v]));
  const out: VerdictFlag[] = [];
  for (const i of open) {
    const v = by.get(i.number);
    if (!v) { out.push({ issue: i.number, why: "missing" }); continue; }
    const act = lastActivity(i);
    if (act.slice(0, 10) > v.date && ist(act).slice(0, 10) > v.date) out.push({ issue: i.number, why: "stale", since: ist(act) });
  }
  return out;
}

// ---- the whole analysis
export interface Analysis {
  fetchedAt: string;
  totals: { setup: number; open: number; closed: number; completed: number; notPlanned: number };
  flow: { closedCount: number; medianDays: number; p25: number; p75: number; p90: number; max: number; sameDay: number; reopened: number[] };
  evidence: Record<string, number>;
  evidenceAll: Record<number, Evidence>;
  noEvidence: { n: number; title: string; closed: string; kind: string; ref: string }[];
  provenClosed: number;
  weeks: { week: string; opened: number; closed: number; completed: number; dropped: number; navCommits: number; cfgCommits: number; applied: number; prospects: number; skipped: number }[];
  openRows: { n: number; title: string; labels: string[]; ageDays: number; idleDays: number; board: string; parent: number | null; family: number | null; openBlockers: number[]; openSubs: number[]; boxes: number; ticked: number }[];
  families: Tree[];
  critical: number[];
  blockedChains: number[][];
  board: { items: number; by: Record<string, number> };
  rework: { reverses: Edge[]; followUps: Edge[]; revChains: number[][]; fuChains: number[][]; mostReversed: [number, number][]; security: number[]; themes: ThemeRow[] };
  apps: Raw["apps"];
  proposals: number;
}
export interface Tree { n: number; title: string; state: string; subs: Tree[] }
export interface ThemeRow { theme: string; issues: number; open: number; rev: number; fu: number; reopen: number; sec: number; churn: number }

export function analyze(raw: Raw, now: number, themes: Record<string, string> = {}): Analysis {
  const I = raw.issues;
  const byNum = new Map(I.map((i) => [i.number, i]));
  const info = (n: number) => byNum.get(n) ?? raw.outside[n] ?? { number: n, title: "?", state: "?" };
  const closed = I.filter((i) => i.state === "CLOSED");
  const open = I.filter((i) => i.state === "OPEN");

  const evidenceAll: Record<number, Evidence> = {};
  for (const i of closed) evidenceAll[i.number] = closerEvidence(i, raw);
  const evidence: Record<string, number> = {};
  for (const e of Object.values(evidenceAll)) evidence[e.kind] = (evidence[e.kind] ?? 0) + 1;

  // families: every issue with a parent or sub-issues, rooted at the top parent (which may be outside the label)
  const subsOf = (n: number): number[] => (byNum.get(n)?.subIssues.nodes ?? []).map((s) => s.number);
  const tree = (n: number, seen = new Set<number>()): Tree => ({
    n, title: info(n).title, state: info(n).state,
    subs: seen.has(n) ? [] : subsOf(n).map((s) => tree(s, new Set([...seen, n]))),
  });
  const roots = new Set<number>();
  for (const i of I) {
    if (!i.parent && !i.subIssues.nodes.length) continue;
    let top = i.number;
    const seen = new Set<number>();
    while (!seen.has(top)) { seen.add(top); const p = byNum.get(top)?.parent?.number; if (!p) break; top = p; }
    roots.add(top);
  }
  const families = [...roots].map((r) => tree(r)).sort((a, b) => b.n - a.n);
  const famOf = new Map<number, number>();
  (function mark(fs: Tree[], root?: number) { for (const f of fs) { famOf.set(f.n, root ?? f.n); mark(f.subs, root ?? f.n); } })(families);

  // critical path: longest chain of open blockers and open sub-issues
  const deps = new Map<number, number[]>();
  for (const i of open) deps.set(i.number, [...new Set([...i.blockedBy.nodes, ...i.subIssues.nodes].filter((b) => b.state === "OPEN").map((b) => b.number))]);
  const memo = new Map<number, number[]>();
  const longest = (n: number, stack = new Set<number>()): number[] => {
    if (memo.has(n)) return memo.get(n)!;
    if (stack.has(n)) return [n];
    stack.add(n);
    let best: number[] = [];
    for (const d of deps.get(n) ?? []) { const p = longest(d, stack); if (p.length > best.length) best = p; }
    stack.delete(n);
    const r = [...best, n];
    memo.set(n, r);
    return r;
  };
  const paths = open.map((i) => longest(i.number)).sort((a, b) => b.length - a.length);
  const blockedChains = paths.filter((p) => p.length >= 2).filter((p, idx, all) => !all.some((q, j) => j < idx && p.every((x) => q.includes(x))));

  // flow
  const dur = closed.map((i) => (Date.parse(i.closedAt!) - Date.parse(i.createdAt)) / DAY).sort((a, b) => a - b);
  const q = (p: number) => (dur.length ? dur[Math.min(dur.length - 1, Math.floor(p * dur.length))] : 0);
  const reopened = I.filter((i) => i.timelineItems.nodes.some((x) => x.__typename === "ReopenedEvent")).map((i) => i.number);

  const weeks = new Map<string, Analysis["weeks"][number]>();
  const W = (w: string) => { if (!weeks.has(w)) weeks.set(w, { week: w, opened: 0, closed: 0, completed: 0, dropped: 0, navCommits: 0, cfgCommits: 0, applied: 0, prospects: 0, skipped: 0 }); return weeks.get(w)!; };
  for (const i of I) { W(week(i.createdAt)).opened++; if (i.closedAt) { const w = W(week(i.closedAt)); w.closed++; i.stateReason === "NOT_PLANNED" ? w.dropped++ : w.completed++; } }
  for (const c of raw.commits) W(week(c.d))[c.repo === "navigator" ? "navCommits" : "cfgCommits"]++;
  for (const a of raw.apps) {
    if (a.applied_at) W(week(a.applied_at)).applied++;
    if (a.status === "prospect") W(week(a.created_at)).prospects++;
    if (a.status === "skipped") W(week(a.created_at)).skipped++;
  }

  const status = (i: Issue) => i.projectItems?.nodes[0]?.fieldValueByName?.name || "(not on board)";
  const boardBy: Record<string, number> = {};
  for (const i of I) { const k = `${i.state}→${status(i)}`; boardBy[k] = (boardBy[k] ?? 0) + 1; }
  const openRows = open.map((i) => ({
    n: i.number, title: i.title, labels: i.labels.nodes.map((l) => l.name).filter((l) => l !== "setup"),
    ageDays: +((now - Date.parse(i.createdAt)) / DAY).toFixed(1), idleDays: +((now - Date.parse(lastActivity(i))) / DAY).toFixed(1),
    board: status(i), parent: i.parent?.number ?? null, family: famOf.get(i.number) ?? null,
    openBlockers: i.blockedBy.nodes.filter((b) => b.state === "OPEN").map((b) => b.number),
    openSubs: i.subIssues.nodes.filter((b) => b.state === "OPEN").map((b) => b.number),
    boxes: (i.body.match(/^\s*- \[ \]/gm) ?? []).length, ticked: (i.body.match(/^\s*- \[x\]/gim) ?? []).length,
  })).sort((a, b) => b.ageDays - a.ageDays);

  // rework
  const reverses = reverseEdges(I);
  const followUps = followEdges(I);
  const themeOf = (n: number) => themes[n] ?? prefix(info(n).title);
  const security = I.filter((i) => /^Security\b/i.test(i.title) || /security-guidance|security review/i.test(i.body.slice(0, 600))).map((i) => i.number);
  const rows: Record<string, ThemeRow> = {};
  const T = (k: string) => (rows[k] ??= { theme: k, issues: 0, open: 0, rev: 0, fu: 0, reopen: 0, sec: 0, churn: 0 });
  for (const i of I) { const r = T(themeOf(i.number)); r.issues++; if (i.state === "OPEN") r.open++; if (reopened.includes(i.number)) r.reopen++; }
  for (const [, to] of reverses) T(themeOf(to)).rev++;
  for (const [, to] of followUps) T(themeOf(to)).fu++;
  for (const n of security) T(themeOf(n)).sec++;
  const themeRows = Object.values(rows).map((r) => ({ ...r, churn: r.rev + r.fu + r.reopen })).sort((a, b) => b.churn - a.churn || b.issues - a.issues);
  const revCount: Record<number, number> = {};
  for (const [f] of reverses) revCount[f] = (revCount[f] ?? 0) + 1;

  return {
    fetchedAt: raw.fetchedAt,
    totals: { setup: I.length, open: open.length, closed: closed.length, completed: closed.filter((i) => i.stateReason !== "NOT_PLANNED").length, notPlanned: closed.filter((i) => i.stateReason === "NOT_PLANNED").length },
    flow: { closedCount: dur.length, medianDays: +q(0.5).toFixed(2), p25: +q(0.25).toFixed(2), p75: +q(0.75).toFixed(2), p90: +q(0.9).toFixed(2), max: +(dur[dur.length - 1] ?? 0).toFixed(1), sameDay: dur.filter((d) => d < 1).length, reopened },
    evidence, evidenceAll,
    noEvidence: closed.filter((i) => evidenceAll[i.number].kind.startsWith("FLAG")).map((i) => ({ n: i.number, title: i.title, closed: ist(i.closedAt!), kind: evidenceAll[i.number].kind, ref: evidenceAll[i.number].ref })),
    provenClosed: Object.values(evidenceAll).filter((e) => e.proven).length,
    weeks: [...weeks.values()].sort((a, b) => a.week.localeCompare(b.week)),
    openRows, families, critical: paths[0] ?? [], blockedChains,
    board: { items: I.filter((i) => i.projectItems?.nodes.length).length, by: boardBy },
    rework: { reverses, followUps, revChains: chainsOf(reverses), fuChains: chainsOf(followUps), mostReversed: Object.entries(revCount).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([n, c]) => [+n, c]), security, themes: themeRows },
    apps: raw.apps, proposals: raw.proposals,
  };
}

// ---- history: the headline numbers of each run, one JSON line each; the Summary shows the change since the last
export interface Headline {
  at: string; setup: number; open: number; completed: number; notPlanned: number; medianDays: number;
  stuck14: number; appsSent: number; reversalIssues: number; needVerdict: number; unusedFiles: number | null;
}
export function headline(a: Analysis, extra: { needVerdict: number; unusedFiles: number | null }): Headline {
  return {
    at: a.fetchedAt, setup: a.totals.setup, open: a.totals.open, completed: a.totals.completed, notPlanned: a.totals.notPlanned,
    medianDays: a.flow.medianDays, stuck14: a.openRows.filter((r) => r.ageDays > 14 && r.labels.indexOf("pinned") < 0 && r.n !== 469).length,
    appsSent: a.apps.filter((p) => p.applied_at).length, reversalIssues: new Set(a.rework.reverses.map((e) => e[1])).size,
    needVerdict: extra.needVerdict, unusedFiles: extra.unusedFiles,
  };
}
export function parseHistory(text: string): Headline[] {
  return text.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
}
export function delta(prev: Headline | undefined, cur: Headline): { key: keyof Headline; label: string; now: number | string | null; change: string }[] {
  const labels: [keyof Headline, string][] = [
    ["setup", "Tooling issues"], ["open", "Open"], ["completed", "Completed"], ["notPlanned", "Not planned"], ["medianDays", "Median days to close"],
    ["stuck14", "Open over 14 days"], ["appsSent", "Applications sent (ever)"], ["reversalIssues", "Issues that reverse another"], ["needVerdict", "Open issues needing a verdict"], ["unusedFiles", "Files never called"],
  ];
  return labels.map(([key, label]) => {
    const a = cur[key] as number | null, b = prev?.[key] as number | null | undefined;
    const change = !prev ? "first run" : a == null || b == null ? "n/a" : a === b ? "no change" : (a > b ? "+" : "") + +(a - b).toFixed(2);
    return { key, label, now: a, change };
  });
}

// The data as it stood at `iso`: later issues dropped, later closes undone. A run with --as-of uses it to reproduce an
// earlier page's totals (the 12 Nov check). Comments and events after `iso` are left in; only state and counts move.
export function asOf(raw: Raw, iso: string): Raw {
  const t = Date.parse(iso);
  const issues = raw.issues
    .filter((i) => Date.parse(i.createdAt) <= t)
    .map((i) => (i.closedAt && Date.parse(i.closedAt) > t ? { ...i, state: "OPEN" as const, stateReason: null, closedAt: null } : i));
  return { ...raw, fetchedAt: iso, issues };
}
