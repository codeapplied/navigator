// Replays the saved chats of every build pane (a chat in an issue-<n>-* worktree)
// and scores each candidate waiting check against what really happened (#826).
// Free: no Claude usage. The pane states are written down in docs/agents/pane-states.md.
//
// What really happened, rebuilt from the build chat's own record:
//   working   Claude is running a turn
//   you       waiting on the job seeker: the turn ended and no helper is running
//             (or the reply asked something, or the helper itself waits for them:
//             a Lavish poll, a watch for their presses), or a permission box or
//             AskUserQuestion is open
//   blocked   waiting on the job seeker, held by something on the screen: the turn
//             ended, and a message queued for the chat sat unread over 30 s (a confirm
//             box such as /ultrareview's held it, 2026-11-06)
//   helper    the turn ended while a background helper Claude started still runs,
//             and the reply asked nothing: Claude wakes when it ends
// A chat's last idle stretch has no recorded end (the pane may have closed), so it
// is left out of the scores.
//
// The candidates:
//   now  measured: what `issue-window.sh watch` reported, read from the launching
//        chats; a watch that ends with state S said its <last> argument until then
//   B    measured: the waiting alert also set by a Stop hook, cleared by the next
//        prompt; so it flags every idle stretch and every permission box
//   A    modeled: reading the pane's screen, assumed to tell the prompt box, a
//        confirm box and the background-helper line apart, but not which helper
//        waits on the job seeker. No pane screens are saved, so A's score here is
//        an upper bound; #828's trial measures it.
//
// Scores: a waiting episode (you or blocked, 5 min or more) is caught when the
// candidate flags it within 5 min of its start; a false alarm is a flag over
// working or helper time lasting 5 min or more.
//
// Run: bun scripts/pane-replay.ts [--days N] [--list | --json]

import { readFileSync, existsSync } from "node:fs";
import { chatFiles, PROJECTS } from "./slips.ts";
import { asks } from "./waits.ts";

const MIN = 60_000;
const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;
export const WINDOW_DAYS = 14;
export const EPISODE_MIN = 5 * MIN; // shortest wait scored
export const CATCH_WITHIN = 5 * MIN; // a flag later than this is a miss
export const STUCK_QUEUE = 30_000; // a queued message unread this long while idle: blocked

export type State = "working" | "you" | "blocked" | "helper";
export interface Span { from: number; to: number; state: State; why: string }

const textOf = (c: unknown): string =>
  typeof c === "string" ? c : Array.isArray(c) ? c.filter((x: any) => x?.type === "text").map((x: any) => x.text).join("\n") : "";
const DONE = /<status>(completed|failed|killed|stopped|cancelled)<\/status>/;

// A helper that waits on the job seeker: a Lavish poll for their Send, or a watch
// for their presses or answer, told by its command or its description.
export const waitsOnYou = (command: string, what: string) =>
  /lavish-axi\b[^\n]*\bpoll\b/.test(command) || /\b(you|your|job seeker)\b|\bpress(es)?\b|\bSend\b/i.test(what);

// The pane's true states, in time order, from one build chat's saved record.
export function paneStates(jsonl: string): Span[] {
  const rows: any[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    try {
      const j = JSON.parse(line);
      if (j.isSidechain || Number.isNaN(Date.parse(j.timestamp))) continue;
      rows.push(j);
    } catch { /* a torn last line */ }
  }
  rows.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  const spans: Span[] = [];
  let state: State | null = null;
  let since = 0;
  let why = "";
  const go = (at: number, next: State, reason: string) => {
    if (state === next && why === reason) return;
    if (state !== null && at > since) spans.push({ from: since, to: at, state, why });
    state = next; since = at; why = reason;
  };

  let idle = false;
  let lastText = "";
  const helpers = new Map<string, string>(); // id -> what it does, "" for a helper that waits on nobody
  const forYou = () => [...helpers.values()].find((w) => w);
  const queued = new Map<number, number>(); // index -> enqueue time, while unread
  let qn = 0;
  const uses = new Map<string, { at: number; name: string; command: string; what: string }>();

  const idleState = (at: number) => {
    const stuck = [...queued.values()].some((t) => at - t >= STUCK_QUEUE);
    if (stuck) return go(at, "blocked", "a queued message sat unread: a box held the chat");
    const via = forYou();
    if (via) return go(at, "you", `a helper waits for you: ${via}`);
    if (helpers.size && !asks(lastText)) return go(at, "helper", `${helpers.size} helper(s) running`);
    go(at, "you", helpers.size ? "the reply asked something" : "turn ended, no helper running");
  };

  for (const j of rows) {
    const at = Date.parse(j.timestamp);
    // Before each row, a queue that has sat unread long enough turns an idle pane blocked.
    if (idle && state !== "blocked") {
      const first = Math.min(...queued.values());
      if (queued.size && at - first >= STUCK_QUEUE) go(first + STUCK_QUEUE, "blocked", "a queued message sat unread: a box held the chat");
    }
    const content = j.message?.content;
    if (j.type === "queue-operation") {
      if (j.operation === "enqueue") {
        queued.set(qn++, at);
        const c = String(j.content ?? "");
        const id = /<task-id>([^<]+)<\/task-id>/.exec(c)?.[1];
        if (id && DONE.test(c)) helpers.delete(id);
      } else if (j.operation === "dequeue" || j.operation === "remove") {
        const oldest = [...queued.keys()][0];
        if (oldest !== undefined) queued.delete(oldest);
      }
      if (idle) idleState(at);
      continue;
    }
    if (j.type === "system" && (j.subtype === "stop_hook_summary" || j.subtype === "turn_duration")) {
      idle = true;
      idleState(at);
      continue;
    }
    if (j.type === "assistant") {
      idle = false;
      queued.clear();
      const t = textOf(content);
      if (t.trim()) lastText = t;
      if (Array.isArray(content)) for (const p of content)
        if (p?.type === "tool_use") uses.set(p.id, { at, name: p.name, command: String(p.input?.command ?? ""), what: String(p.input?.description ?? p.input?.command ?? p.name).slice(0, 80) });
      go(at, "working", "");
      continue;
    }
    if (j.type !== "user") continue;
    const r = j.toolUseResult;
    if (r && typeof r === "object") {
      const id = r.backgroundTaskId ?? (r.agentId && r.status === "async_launched" ? r.agentId : null);
      const use = Array.isArray(content) ? uses.get(content.find((p: any) => p?.type === "tool_result")?.tool_use_id) : undefined;
      if (id) helpers.set(id, use && waitsOnYou(use.command, use.what) ? use.what : "");
    }
    const tn = textOf(content) || (typeof content === "string" ? content : "");
    if (j.origin?.kind === "task-notification") {
      const id = /<task-id>([^<]+)<\/task-id>/.exec(tn)?.[1];
      if (id && DONE.test(tn)) helpers.delete(id);
    }
    if (Array.isArray(content)) for (const p of content) {
      if (p?.type !== "tool_result") continue;
      const use = uses.get(p.tool_use_id);
      if (!use) continue;
      const asked = use.name === "AskUserQuestion" || (typeof j.permissionDecision?.source === "string" && j.permissionDecision.source.startsWith("user"));
      if (asked && at - use.at > 1000) {
        // The box was open from the call to its answer: overwrite that stretch of working.
        if (state === "working" && since <= use.at) {
          go(use.at, "you", use.name === "AskUserQuestion" ? "an AskUserQuestion box" : `a permission box: ${use.what}`);
          go(at, "working", "");
        }
      }
    }
    if (j.origin || Array.isArray(content)) {
      // A prompt (human, a peer, a task notification) or a tool result: Claude runs.
      if (idle && (j.origin?.kind || content)) { idle = false; queued.clear(); go(at, "working", ""); }
    }
  }
  return spans; // the last stretch, open-ended, is never pushed
}

// --- what the watch said ---------------------------------------------------

export interface Claim { issue: number; from: number; to: number; said: string; chat: string }

const WATCH = /issue-window\.sh watch (\d+) (\S+) (?:"([^"]+)"|'([^']+)'|(\S+))/;

// Each watch run in a launching chat: from its start to its end it said <last>.
// Its end is its task notification; a run with no end recorded is dropped.
export function watchClaims(jsonl: string, chat: string): Claim[] {
  const runs = new Map<string, { issue: number; from: number; said: string; task?: string }>();
  const byTask = new Map<string, string>();
  const out: Claim[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.includes("issue-window") && !line.includes("task-notification") && !line.includes("backgroundTaskId")) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.isSidechain) continue;
    const at = Date.parse(j.timestamp);
    if (j.type === "assistant" && Array.isArray(j.message?.content)) {
      for (const p of j.message.content) {
        if (p?.type !== "tool_use" || p.name !== "Bash") continue;
        const m = WATCH.exec(String(p.input?.command ?? ""));
        if (m) runs.set(p.id, { issue: Number(m[1]), from: at, said: m[3] ?? m[4] ?? m[5] });
      }
      continue;
    }
    if (j.type === "user" && Array.isArray(j.message?.content)) {
      const task = j.toolUseResult?.backgroundTaskId;
      for (const p of j.message.content)
        if (p?.type === "tool_result" && task && runs.has(p.tool_use_id)) byTask.set(task, p.tool_use_id);
    }
    const c = j.type === "queue-operation" && j.operation === "enqueue" ? String(j.content ?? "") : "";
    for (const m of c.matchAll(/<task-id>([^<]+)<\/task-id>[\s\S]*?<\/task-notification>/g)) {
      if (!DONE.test(m[0])) continue;
      const use = byTask.get(m[1]);
      const run = use && runs.get(use);
      if (!run) continue;
      out.push({ issue: run.issue, from: run.from, to: at, said: run.said, chat });
      runs.delete(use!);
    }
  }
  return out;
}

// --- scoring -----------------------------------------------------------------

export type Flagger = (spans: Span[], claims?: Claim[]) => { from: number; to: number }[];

const waiting = (s: Span) => s.state === "you" || s.state === "blocked";

// B: a Stop hook sets the alert at every turn end; permission boxes keep theirs.
export const stopHook: Flagger = (spans) => spans.filter((s) => s.state !== "working");
// A, modeled: the screen shows the prompt box, a confirm or permission box, and the
// background-helper line; it can't tell a helper that waits on the job seeker (a
// Lavish poll) from one that doesn't, so it reads both as "waiting on a helper".
export const viaHelper = (s: Span) => s.why.startsWith("a helper waits for you");
export const screenRead: Flagger = (spans) => spans.filter((s) => waiting(s) && !viaHelper(s));
// now: the watch's own words.
export const watchSaid: Flagger = (_s, claims = []) => claims.filter((c) => /waiting on you/.test(c.said));

export interface Episode { from: number; to: number; state: State; why: string; caughtAfter: Record<string, number | null> }
export interface Score { caught: number; missed: number; scored: number; falseAlarms: number; falseMin: number }

// Merge neighbouring waiting spans into one episode.
export function episodes(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const s of spans) {
    if (!waiting(s)) continue;
    const prev = out.at(-1);
    if (prev && prev.to === s.from) { prev.to = s.to; if (s.state === "blocked") { prev.state = "blocked"; prev.why = s.why; } }
    else out.push({ ...s });
  }
  return out.filter((e) => e.to - e.from >= EPISODE_MIN);
}

// The moment a check is judged: CATCH_WITHIN into the episode, or its last moment if shorter.
const judgedAt = (ep: { from: number; to: number }) => Math.min(ep.from + CATCH_WITHIN, ep.to - 1);

// Caught: a flag covers the judged moment; returned as how long after the start that
// flag began. A flag that ends before then (a stale one from the wait before) is no catch.
export function caughtAfter(ep: { from: number; to: number }, flags: { from: number; to: number }[]): number | null {
  const t = judgedAt(ep);
  const hit = flags.find((f) => f.from <= t && f.to > t);
  if (!hit) return null;
  // Pieces that touch are one flag: walk back to where it began.
  let from = hit.from;
  for (let prev = flags.find((f) => f.to === from && f.from < from); prev; prev = flags.find((f) => f.to === from && f.from < from)) from = prev.from;
  return Math.max(from, ep.from) - ep.from;
}

export function falseAlarms(spans: Span[], flags: { from: number; to: number }[]): { count: number; ms: number } {
  let count = 0, ms = 0;
  for (const s of spans) {
    if (waiting(s)) continue;
    for (const f of flags) {
      const o = Math.min(s.to, f.to) - Math.max(s.from, f.from);
      if (o >= EPISODE_MIN) { count++; ms += o; }
    }
  }
  return { count, ms };
}

// A watch was running at the episode's judged moment.
const covered = (from: number, to: number, claims: Claim[]) => {
  const t = judgedAt({ from, to });
  return claims.some((c) => c.from <= t && c.to > t);
};

export interface PaneReport { issue: number; chat: string; spans: Span[]; episodes: Episode[]; claims: Claim[] }

export function scorePane(issue: number, chat: string, spans: Span[], claims: Claim[]): PaneReport {
  const mine = claims.filter((c) => c.issue === issue && c.to > (spans[0]?.from ?? 0) && c.from < (spans.at(-1)?.to ?? 0));
  const eps = episodes(spans).map((e) => ({
    ...e,
    caughtAfter: {
      now: covered(e.from, e.to, mine) ? caughtAfter(e, watchSaid(spans, mine)) : undefined as any,
      B: caughtAfter(e, stopHook(spans)),
      A: caughtAfter(e, screenRead(spans)),
    },
  }));
  return { issue, chat, spans, episodes: eps, claims: mine };
}

export function totals(panes: PaneReport[], key: "now" | "A" | "B"): Score {
  const s: Score = { caught: 0, missed: 0, scored: 0, falseAlarms: 0, falseMin: 0 };
  for (const p of panes) {
    for (const e of p.episodes) {
      const c = e.caughtAfter[key];
      if (c === undefined) continue; // the watch wasn't running then
      s.scored++;
      if (c === null) s.missed++; else s.caught++;
    }
    let spans = p.spans;
    if (key === "now") {
      // Only the time a watch ran counts for the current alert.
      spans = spans.flatMap((sp) => p.claims.filter((c) => c.to > sp.from && c.from < sp.to)
        .map((c) => ({ ...sp, from: Math.max(sp.from, c.from), to: Math.min(sp.to, c.to) })));
    }
    const flags = key === "now" ? watchSaid(spans, p.claims) : key === "B" ? stopHook(p.spans) : screenRead(p.spans);
    const f = falseAlarms(spans, flags);
    s.falseAlarms += f.count;
    s.falseMin += Math.round(f.ms / MIN);
  }
  return s;
}

// --- the command ---------------------------------------------------------------

const ist = (t: number) => new Date(t + IST).toISOString().slice(5, 16).replace("T", " ");
const mins = (ms: number) => Math.round(ms / MIN);

export function load(days: number, root = PROJECTS): PaneReport[] {
  const since = Date.now() - days * DAY;
  const files = chatFiles(root, since).filter((f) => !f.path.includes("/subagents/"));
  // A build chat can watch another issue's pane too (#586 watched #600's).
  const claims = files.flatMap((f) => watchClaims(readFileSync(f.path, "utf8"), f.chat));
  const out: PaneReport[] = [];
  // A resumed chat's file repeats its parent's history: count each stretch once.
  const seen = new Set<string>();
  for (const f of files) {
    const m = /worktrees-issue-(\d+)-[^/]*\/[0-9a-f-]{36}\.jsonl$/.exec(f.path);
    if (!m || !existsSync(f.path)) continue;
    const spans = paneStates(readFileSync(f.path, "utf8")).filter((s) => {
      const k = `${m[1]}:${s.from}:${s.state}`;
      if (s.to < since || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (spans.length) out.push(scorePane(Number(m[1]), f.chat, spans, claims));
  }
  return out;
}

const said = (c: number | null | undefined) => c === undefined ? "no watch" : c === null ? "missed" : `${mins(c)} min`;

export function render(panes: PaneReport[], list: boolean): string[] {
  const lines: string[] = [];
  const eps = panes.flatMap((p) => p.episodes.map((e) => ({ p, e })));
  lines.push(`${panes.length} build chats, ${eps.length} waits of ${mins(EPISODE_MIN)} min or more, ${eps.filter(({ e }) => e.state === "blocked").length} of them held by a box`);
  lines.push("", "| Check | Source | Waits scored | Caught | Missed | False alarms (5 min+) | False-alarm minutes |", "|---|---|---|---|---|---|---|");
  for (const [k, src] of [["now", "measured: watch reports"], ["B", "measured: turn ends"], ["A", "modeled, upper bound"]] as const) {
    const t = totals(panes, k);
    lines.push(`| ${k} | ${src} | ${t.scored} | ${t.caught} | ${t.missed} | ${t.falseAlarms} | ${t.falseMin} |`);
  }
  const helperMin = mins(panes.flatMap((p) => p.spans).filter((s) => s.state === "helper").reduce((a, s) => a + s.to - s.from, 0));
  lines.push("", `Time in "waiting on a helper": ${helperMin} min (B flags all of it)`);
  if (list) {
    lines.push("", "| Started (IST) | Issue | Chat | Waited | State | Why | now | B | A |", "|---|---|---|---|---|---|---|---|---|");
    for (const { p, e } of eps.sort((a, b) => a.e.from - b.e.from))
      lines.push(`| ${ist(e.from)} | #${p.issue} | ${p.chat.slice(0, 8)} | ${mins(e.to - e.from)} min | ${e.state} | ${e.why} | ${said(e.caughtAfter.now)} | ${said(e.caughtAfter.B)} | ${said(e.caughtAfter.A)} |`);
  }
  return lines;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const d = args.indexOf("--days");
  const days = d >= 0 ? Number(args[d + 1]) : WINDOW_DAYS;
  const panes = load(days);
  if (args.includes("--json")) console.log(JSON.stringify(panes.map(({ spans, ...p }) => p), null, 1));
  else console.log(render(panes, args.includes("--list")).join("\n"));
}
