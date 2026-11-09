// The reconciler (#870, parent #865): a missed wake-up makes an answer slow, never lost. Run every 5 min by a
// systemd user timer (scripts/vm/systemd/relay-reconcile.*), it reads GitHub alone and finds every Question the
// job seeker answered that no chat has spent, oldest first, plus the answers that came too late or were refused.
//
//   answered    answered, under 10 min ago: the asking chat's wake-up (wait.ts) has that long to act
//   orphaned    answered, unspent 10 min, issue open, no live chat in issue-<n>'s worktree, worktree saved:
//               the reconciler claims the issue (gh-project start, cap of 5 kept; a dead chat's claim is released
//               first), opens a fresh chat (issue-window.sh open, or a restart of the crashed build pane that waits
//               for r), then posts a relay-reopened marker. Once per Question: the marker is on GitHub; a refused
//               claim or failed open posts none and is tried again next run
//   listed      answered and unspent, but not opened, with why: a live chat holds the issue, the worktree holds
//               unsaved work, the issue is closed, it was already reopened, the cap of 5 is full, the open failed
//   too late    ticked or replied after its end, or answered and left until its end
//   refused     answered, then refused for good (a second answer, a changed question); ask again
//
// Too-late and refused answers stay listed until dismissed (`dismiss`, a bot marker). Every issue with an item
// carries the `answer-waiting` label, and only those. Each run writes the list and its time to STATE, the
// heartbeat what's-waiting reads (`show`): a last run over 15 min old is a stopped checker, never "nothing missed".
//
// "The chat ended" is judged by a visibility timeout (10 min after the answer, unspent), not by how it ended:
// GitHub keeps no board-status history (checked 2026-11-09). The spend (answer.ts) stops a double action.
//
//   bun scripts/relay/reconcile.ts run              one pass: list, label, reopen (the timer's command)
//   bun scripts/relay/reconcile.ts run --dry-run    the same pass, writing nothing anywhere
//   bun scripts/relay/reconcile.ts show             the last run's list, and a warning when it is over 15 min old
//   bun scripts/relay/reconcile.ts dismiss Q-<n>-<k>  drop a too-late or refused answer from the list
//
// Tests: bun test scripts/relay/reconcile.test.ts

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import { ASKER, is, readComment } from "./check.ts";
import { record } from "./record-choices.ts";
import { lifeOf, type State } from "./life.ts";

export const ORPHAN_MS = 10 * 60_000;
export const STALE_MS = 15 * 60_000;
export const LOOKBACK_MS = 25 * 3600_000; // a Question lives at most 24 h
export const LABEL = "answer-waiting";
export const reopenedMarker = (id: string) => `<!-- relay-reopened id=${id} -->`;
export const dismissedMarker = (id: string) => `<!-- relay-dismissed id=${id} -->`;

// --- Reading one issue's Questions ---------------------------------------------------------------------------

export interface QView {
  issue: number;
  q: string;
  state: State;
  answeredAt?: number;   // when the answer that stands now was given
  lateAt?: number;       // a too-late or refused answer: when it was given
  why?: string;          // too late or refused: the life table's reason
  reopenedAt?: number;   // the relay-reopened marker
  dismissed: boolean;
  unreadable?: string;
}

const ID = /\bq=(Q-(\d+)-[A-Za-z0-9]+)\b/g;
// A marker counts only when the builder bot wrote it and nobody edited it (as answer.ts reads its own marks).
function botMarks(record: any, kind: "reopened" | "dismissed"): Map<string, number> {
  const out = new Map<string, number>();
  for (const raw of record?.data?.repository?.issue?.comments?.nodes ?? []) {
    let c;
    try { c = readComment(raw); } catch { continue; }
    if (!is(c.author, ASKER) || c.versions.length !== 1) continue;
    for (const m of c.body.matchAll(new RegExp(`<!-- relay-${kind} id=(Q-\\d+-[A-Za-z0-9]+) -->`, "g"))) out.set(m[1], c.createdAt);
  }
  return out;
}

// The Question IDs asked on issue n: every q= in a choice marker on the record, the issue's own text included.
export function idsOf(record: any, n: number): string[] {
  const issue = record?.data?.repository?.issue;
  const texts = [issue?.body ?? "", ...(issue?.comments?.nodes ?? []).map((c: any) => c.body ?? "")];
  const ids = new Set<string>();
  for (const t of texts) for (const m of String(t).matchAll(ID)) if (m[2] === String(n) && /<!--\s*choice\s/.test(t)) ids.add(m[1]);
  return [...ids].sort();
}

export function viewsOf(record: any, n: number, now: Date): QView[] {
  const reopened = botMarks(record, "reopened");
  const dismissed = botMarks(record, "dismissed");
  return idsOf(record, n).map((q) => {
    const life = lifeOf(record, q, now);
    const v: QView = { issue: n, q, state: life.state, dismissed: dismissed.has(q), ...(reopened.has(q) && { reopenedAt: reopened.get(q) }) };
    if (life.unreadable) return { ...v, unreadable: life.unreadable };
    const answers = life.history.filter((h) => h.event === "tick" || h.event === "reply");
    if (life.state === "answered") {
      const last = [...life.history].reverse().find((h) => h.cell.to === "answered" && h.from !== "answered");
      v.answeredAt = last?.at;
    } else if (life.state === "expired" || life.state === "refused") {
      // Listed only when the job seeker did answer: an unanswered question that ended lost nothing.
      const late = [...life.history].reverse().find((h) => (h.event === "tick" || h.event === "reply") && h.cell.verdict === "refused");
      const ended = life.history.find((h) => h.from === "answered" && h.cell.to === life.state);
      if (late) { v.lateAt = late.at; v.why = late.cell.why; }
      else if (ended && answers.length) { v.lateAt = answers[answers.length - 1].at; v.why = ended.cell.why; }
    }
    return v;
  });
}

// --- What to do with each Question (pure) ----------------------------------------------------------------------

export type Chat = "alive" | "ended" | "crashed";
export interface Facts {
  issueOpen: boolean;
  chat: Chat;                 // alive: a running Claude chat sits in issue-<n>'s worktree
  crashedPane?: string;       // the build pane waiting for r, when chat is crashed
  inProgress: boolean;        // the board says In progress
  worktree: "none" | "clean" | "unsaved";
  unsavedWhy?: string;
}
export type Kind = "answered" | "orphaned" | "listed" | "too late" | "refused" | "unreadable";
export interface Item { issue: number; q: string; kind: Kind; since: number; why: string }
export interface Open { issue: number; q: string; reclaim: boolean; respawn?: string }

// The facts (tmux, worktrees, the board) are read only for an answer past its 10 min on an open issue.
export function decide(v: QView, facts: Facts | (() => Facts), now: number): { item?: Item; open?: Open } {
  const base = { issue: v.issue, q: v.q };
  const fx = () => (typeof facts === "function" ? facts() : facts);
  if (v.unreadable) return { item: { ...base, kind: "unreadable", since: now, why: `record unreadable: ${v.unreadable}` } };
  if (v.state === "answered" && v.answeredAt !== undefined) {
    const since = v.answeredAt;
    const listed = (why: string): { item: Item } => ({ item: { ...base, kind: "listed", since, why } });
    if (now - since < ORPHAN_MS) return { item: { ...base, kind: "answered", since, why: "answered; the asking chat has 10 min to act" } };
    if (v.reopenedAt !== undefined) return listed(`reopened ${ist(v.reopenedAt)}, not spent yet`);
    const f = fx();
    if (!f.issueOpen) return listed("the issue is closed: nothing reopens it");
    if (f.chat === "alive") return listed("a live chat sits in the issue's worktree and has not spent it: ping it");
    if (f.worktree === "unsaved") return listed(`the worktree holds unsaved work (${f.unsavedWhy ?? "uncommitted"}): look before opening`);
    return {
      item: { ...base, kind: "orphaned", since, why: "unspent 10 min, no live chat: reopening" },
      open: { ...base, reclaim: f.inProgress, ...(f.chat === "crashed" && f.crashedPane && { respawn: f.crashedPane }) },
    };
  }
  if (v.lateAt !== undefined && !v.dismissed) {
    return { item: { ...base, kind: v.state === "refused" ? "refused" : "too late", since: v.lateAt, why: v.why ?? v.state } };
  }
  return {};
}

export interface Plan { items: Item[]; opens: Open[]; labelled: Set<number> }
export function plan(views: QView[], facts: (issue: number) => Facts, now: number): Plan {
  const items: Item[] = [];
  const opens: Open[] = [];
  const seen = new Set<number>();
  for (const v of views) {
    let d: ReturnType<typeof decide>;
    try {
      d = decide(v, () => facts(v.issue), now);
    } catch (e) {
      // A failed read of the board or tmux costs this Question one run, never the whole run.
      d = { item: { issue: v.issue, q: v.q, kind: "unreadable", since: v.answeredAt ?? now, why: `facts unreadable: ${(e as Error).message.slice(0, 160)}` } };
    }
    if (d.item) items.push(d.item);
    // One fresh chat per issue per run, however many of its Questions are orphaned.
    if (d.open && !seen.has(v.issue)) { opens.push(d.open); seen.add(v.issue); }
  }
  items.sort((a, b) => a.since - b.since || a.q.localeCompare(b.q));
  return { items, opens, labelled: new Set(items.map((i) => i.issue)) };
}

export const ist = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 16).replace("T", " ") + " IST";
const link = (i: { issue: number; q: string }) => `https://github.com/codeapplied/navigator/issues/${i.issue}`;
export const line = (i: Item) => `${i.kind} ${i.q} · ${ist(i.since)} · ${i.why} · ${link(i)}`;

export function reopenNote(o: Open, answeredAt: number | undefined): string {
  return [
    reopenedMarker(o.q),
    `**Reopened** (#870): ${o.q} was answered${answeredAt ? ` ${ist(answeredAt)}` : ""} and no chat spent it in 10 min, with no live chat on this issue. A fresh chat opens in issue-${o.issue}'s pane; it acts on the answer first (\`bun scripts/relay/wait.ts ${o.issue} --once\`).`,
  ].join("\n\n");
}

// --- The world: GitHub, the board, tmux, the worktrees ----------------------------------------------------------

export interface Deps {
  candidates: (since: Date) => number[];      // issues with a Question comment updated since, or the label
  record: (n: number) => any;
  issue: (n: number) => { open: boolean; title: string; labels: string[] };
  facts: (n: number) => Facts;
  post: (n: number, body: string) => void;
  label: (n: number, on: boolean) => void;
  start: (n: number) => { ok: boolean; why: string };
  release: (n: number) => void;
  open: (n: number) => { ok: boolean; why: string };
  respawn: (pane: string) => { ok: boolean; why: string };
  save: (state: Saved) => void;
  reopened: (o: Open, how: string) => void; // one line in REOPENS per fresh chat, counted against the markers
  now: () => Date;
  log: (s: string) => void;
}
export interface Saved { ranAt: string; items: Item[]; errors: string[] }

export function run(deps: Deps, dryRun = false): Saved {
  const now = deps.now();
  const errors: string[] = [];
  const views: QView[] = [];
  const info = new Map<number, { open: boolean; title: string; labels: string[] }>();
  for (const n of deps.candidates(new Date(now.getTime() - LOOKBACK_MS))) {
    // An issue whose record can't be read keeps its label as it is: a failed read is never "nothing waits".
    try {
      const i = deps.issue(n);
      views.push(...viewsOf(deps.record(n), n, now));
      info.set(n, i);
    } catch (e) {
      errors.push(`#${n}: ${(e as Error).message.slice(0, 200)}`);
    }
  }
  const factCache = new Map<number, Facts>();
  const facts = (n: number) => {
    if (!factCache.has(n)) factCache.set(n, { ...deps.facts(n), issueOpen: info.get(n)?.open ?? false });
    return factCache.get(n)!;
  };
  const p = plan(views, facts, now.getTime());
  for (const o of p.opens) {
    const item = p.items.find((i) => i.q === o.q)!;
    const fail = (why: string) => { item.kind = "listed"; item.why = why; };
    if (dryRun) { deps.log(`would reopen #${o.issue} for ${o.q}${o.respawn ? ` by restarting pane ${o.respawn}` : ""}`); continue; }
    // The marker goes on GitHub only once a chat has opened: a refused claim or a failed open posts none, so the
    // next run tries again. A second open is stopped by the live chat the first one left (the next run lists it)
    // and by issue-window.sh open, which reuses a build pane already open.
    if (o.reclaim) {
      try { deps.release(o.issue); } catch (e) { fail(`release of a dead chat's claim failed: ${(e as Error).message.slice(0, 160)}`); continue; }
    }
    const s = deps.start(o.issue);
    if (!s.ok) { fail(`the claim was refused; the next run tries again: ${s.why}`); continue; }
    const r = o.respawn ? deps.respawn(o.respawn) : deps.open(o.issue);
    if (!r.ok) {
      // No chat holds the claim: free the slot so the cap of 5 doesn't carry an empty one.
      try { deps.release(o.issue); } catch { /* listed below either way */ }
      fail(`the chat did not open (claim released); the next run tries again: ${r.why}`);
      continue;
    }
    item.why = `reopened: ${r.why}`;
    deps.reopened(o, r.why);
    try { deps.post(o.issue, reopenNote(o, views.find((v) => v.q === o.q)?.answeredAt)); } catch (e) { item.why += `; the Reopened marker failed to post (${(e as Error).message.slice(0, 120)}): the open log holds it`; }
    deps.log(`reopened #${o.issue} for ${o.q}: ${r.why}`);
  }
  if (!dryRun) {
    for (const [n, i] of info) {
      const want = p.labelled.has(n);
      if (want !== i.labels.includes(LABEL)) {
        try { deps.label(n, want); } catch (e) { errors.push(`#${n} label: ${(e as Error).message.slice(0, 160)}`); }
      }
    }
  }
  const saved: Saved = { ranAt: now.toISOString(), items: p.items, errors };
  if (!dryRun) deps.save(saved);
  return saved;
}

const NEXT: Record<Kind, (i: Item) => string> = {
  answered: () => "nothing yet: the asking chat acts",
  orphaned: () => "the fresh chat acts on it",
  listed: (i) => (i.why.startsWith("reopened") ? "the fresh chat acts on it" : "Claude looks, then acts or asks the job seeker"),
  "too late": (i) => `ask again with a new ID, or dismiss: bun scripts/relay/reconcile.ts dismiss ${i.q}, on the job seeker's word`,
  refused: (i) => `ask again with a new ID, or dismiss: bun scripts/relay/reconcile.ts dismiss ${i.q}, on the job seeker's word`,
  unreadable: () => "Claude reads the issue by hand",
};

// What's-waiting's view: the last run's list, and a warning when the checker has stopped.
export function show(saved: Saved | null, now: Date): string[] {
  if (!saved) return ["Reconciler: no run recorded yet → check systemctl --user status relay-reconcile.timer"];
  const age = now.getTime() - Date.parse(saved.ranAt);
  const out: string[] = [];
  if (age > STALE_MS) out.push(`Reconciler: last run ${ist(Date.parse(saved.ranAt))}, ${Math.round(age / 60_000)} min ago: answers may be missed → check systemctl --user status relay-reconcile.timer`);
  for (const e of saved.errors) out.push(`Reconciler: could not read ${e} → that issue's answers went unchecked this run`);
  for (const i of saved.items) out.push(`Answer: ${line(i)} → ${NEXT[i.kind](i)}`);
  return out;
}

// --- Wiring for the VM ------------------------------------------------------------------------------------------

const ROOT = process.env.RELAY_ROOT ?? "/home/joy/navigator";
const STATE = process.env.RELAY_STATE ?? `${process.env.HOME}/.cache/relay/reconcile.json`;
const REOPENS = STATE.replace(/[^/]+$/, "reopens.log");
const GH = (process.env.RELAY_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
const GH_PROJECT = process.env.RELAY_GH_PROJECT ?? "/home/joy/.local/bin/gh-project";
const ISSUE_WINDOW = `${ROOT}/scripts/vm/issue-window.sh`;
const SESSIONS = process.env.RELAY_SESSIONS ?? `${process.env.HOME}/.claude/sessions`;
const WINDOW_STATE = `${process.env.HOME}/.cache/issue-window`;
const REPO = "codeapplied/navigator";

function sh(cmd: string[], cwd?: string): { ok: boolean; out: string; err: string } {
  const r = Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  return { ok: r.exitCode === 0, out: r.stdout.toString().trim(), err: r.stderr.toString().trim() };
}
function gh(args: string[]): string {
  const r = sh([...GH, ...args]);
  if (!r.ok) throw new Error(`gh ${args.slice(0, 2).join(" ")}: ${r.err}`);
  return r.out;
}
const pages = (path: string): any[] => JSON.parse(gh(["api", "--paginate", "--slurp", path])).flat();

const worktreesOf = (n: number): string[] => {
  try { return readdirSync(`${ROOT}/.claude/worktrees`).filter((d) => d.startsWith(`issue-${n}-`)); } catch { return []; }
};
const liveCwds = (): string[] => {
  const out: string[] = [];
  let files: string[] = [];
  try { files = readdirSync(SESSIONS).filter((f) => f.endsWith(".json")); } catch { return out; }
  for (const f of files) {
    try {
      const s = JSON.parse(readFileSync(`${SESSIONS}/${f}`, "utf8"));
      if (s.pid && existsSync(`/proc/${s.pid}`)) out.push(String(s.cwd ?? ""));
    } catch { /* half-written */ }
  }
  return out;
};
// Each issue's board Status, read once a run (gh-project items: 1 point per 100 items).
let board: Map<number, string> | null = null;
const boardStatus = () => {
  if (!board) {
    const r = sh([GH_PROJECT, "items"]);
    if (!r.ok) throw new Error(`gh-project items: ${r.err}`);
    board = new Map(r.out.split("\n").filter(Boolean).map((l) => { const [n, s] = l.split("\t"); return [Number(n.slice(1)), s]; }));
  }
  return board;
};
// The build pane of issue n waiting for r after a crash (issue-window.sh run's crashed-<n> marker).
const crashedPane = (n: number): string | undefined => {
  // shell-<n>: the job seeker took the pane as a shell; restarting it would kill their work.
  if (!existsSync(`${WINDOW_STATE}/crashed-${n}`) || existsSync(`${WINDOW_STATE}/shell-${n}`)) return undefined;
  const r = sh(["tmux", "list-panes", "-a", "-F", "#{pane_id} #{pane_start_command}"]);
  return r.out.split("\n").find((l) => new RegExp(`issue-window\\.sh run ${n} `).test(l))?.split(" ")[0];
};

export const vm: Deps = {
  candidates: (since) => {
    const found = new Set<number>();
    for (const c of pages(`repos/${REPO}/issues/comments?since=${since.toISOString()}&per_page=100`)) {
      if (/<!--\s*choice\s[^>]*\bq=Q-\d+-/.test(c.body ?? "")) found.add(Number(String(c.issue_url).split("/").pop()));
    }
    for (const i of pages(`repos/${REPO}/issues?state=all&labels=${LABEL}&per_page=100`)) found.add(i.number);
    return [...found].sort((a, b) => a - b);
  },
  record,
  issue: (n) => {
    const i = JSON.parse(gh(["api", `repos/${REPO}/issues/${n}`]));
    return { open: i.state === "open", title: i.title, labels: i.labels.map((l: any) => l.name) };
  },
  facts: (n) => {
    const wts = worktreesOf(n);
    const cwds = liveCwds();
    const alive = cwds.some((c) => wts.some((w) => c === `${ROOT}/.claude/worktrees/${w}` || c.startsWith(`${ROOT}/.claude/worktrees/${w}/`)));
    const pane = alive ? undefined : crashedPane(n);
    let worktree: Facts["worktree"] = "none";
    let unsavedWhy: string | undefined;
    for (const w of wts) {
      const dir = `${ROOT}/.claude/worktrees/${w}`;
      const dirty = sh(["git", "status", "--porcelain"], dir).out;
      const ahead = sh(["git", "rev-list", "--count", "HEAD", "--not", "--remotes"], dir).out;
      if (dirty || (ahead && ahead !== "0")) {
        worktree = "unsaved";
        unsavedWhy = [dirty && `${dirty.split("\n").length} changed files`, ahead !== "0" && `${ahead} commits not pushed`].filter(Boolean).join(", ") + ` in ${w}`;
      } else if (worktree === "none") worktree = "clean";
    }
    return { issueOpen: true, chat: alive ? "alive" : pane ? "crashed" : "ended", ...(pane && { crashedPane: pane }), inProgress: boardStatus().get(n) === "In progress", worktree, ...(unsavedWhy && { unsavedWhy }) };
  },
  post: (n, body) => { gh(["api", "--write", "-X", "POST", `repos/${REPO}/issues/${n}/comments`, "-f", `body=${body}`]); },
  label: (n, on) => {
    if (on) gh(["api", "--write", "-X", "POST", `repos/${REPO}/issues/${n}/labels`, "-f", `labels[]=${LABEL}`]);
    else gh(["api", "--write", "-X", "DELETE", `repos/${REPO}/issues/${n}/labels/${LABEL}`]);
  },
  start: (n) => {
    const r = sh([GH_PROJECT, "start", String(n)]);
    return { ok: r.ok, why: (r.ok ? r.out : r.err).split("\n").pop() ?? "" };
  },
  release: (n) => {
    const r = sh([GH_PROJECT, "release", String(n)]);
    if (!r.ok) throw new Error(r.err);
  },
  open: (n) => {
    // open needs origin fresh (yaarjoy-git, Repo access) and a slug: the existing worktree's or pushed branch's,
    // else one made from the title.
    sh(["/home/joy/.local/bin/gh-app", "git", "fetch", "navigator", "origin"], ROOT);
    sh(["git", "fetch", "/var/lib/navi-keys/mirrors/navigator.git", "+refs/heads/*:refs/remotes/origin/*"], ROOT);
    const pushed = sh(["git", "for-each-ref", "--format=%(refname:short)", `refs/remotes/origin/issue-${n}-*`], ROOT).out.split("\n").filter(Boolean);
    const existing = worktreesOf(n)[0] ?? (pushed.length === 1 ? pushed[0].replace(/^origin\//, "") : undefined);
    const slug = existing?.replace(`issue-${n}-`, "") ?? slugOf(vm.issue(n).title);
    const r = sh([ISSUE_WINDOW, "open", String(n), slug], ROOT);
    return { ok: r.ok, why: r.ok ? `issue-${n}-${slug} opened` : r.err.split("\n").pop() ?? "" };
  },
  respawn: (pane) => {
    // The crashed pane waits on `read` with no chat in it: a respawn reruns its own start command, a fresh chat.
    const r = sh(["tmux", "respawn-pane", "-k", "-t", pane]);
    return { ok: r.ok, why: r.ok ? `crashed pane ${pane} restarted with a fresh chat` : r.err };
  },
  save: (s) => {
    mkdirSync(STATE.replace(/\/[^/]+$/, ""), { recursive: true });
    writeFileSync(`${STATE}.tmp`, JSON.stringify(s, null, 1) + "\n");
    renameSync(`${STATE}.tmp`, STATE);
  },
  reopened: (o, how) => {
    mkdirSync(STATE.replace(/\/[^/]+$/, ""), { recursive: true });
    appendFileSync(REOPENS, `${new Date().toISOString()} issue=#${o.issue} q=${o.q} ${o.respawn ? `respawn=${o.respawn}` : "open"} ${how}\n`);
  },
  now: () => new Date(),
  log: (s) => console.log(s),
};

export const slugOf = (title: string) =>
  title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w.length > 2).slice(0, 3).join("-") || "reopened";

function readSaved(): Saved | null {
  try { return JSON.parse(readFileSync(STATE, "utf8")); } catch { return null; }
}

if (import.meta.main) {
  const [cmd, arg] = Bun.argv.slice(2);
  if (cmd === "run") {
    const dry = Bun.argv.includes("--dry-run");
    const s = run(vm, dry);
    for (const i of s.items) console.log(line(i));
    for (const e of s.errors) console.log(`error ${e}`);
    console.log(`reconcile ${dry ? "dry run" : "ran"} ${ist(Date.parse(s.ranAt))}: ${s.items.length} listed, ${s.errors.length} errors`);
    if (s.errors.length) process.exit(1);
  } else if (cmd === "show") {
    for (const l of show(readSaved(), new Date())) console.log(l);
  } else if (cmd === "dismiss" && /^Q-\d+-[A-Za-z0-9]+$/.test(arg ?? "")) {
    const n = Number(arg.split("-")[1]);
    vm.post(n, `${dismissedMarker(arg)}\n\n**Dismissed** (#870): ${arg}'s late or refused answer is off the reconciler's list.`);
    console.log(`dismissed ${arg} on #${n}; the next run drops it`);
  } else {
    console.error("usage: bun scripts/relay/reconcile.ts run [--dry-run] | show | dismiss Q-<n>-<k>");
    process.exit(2);
  }
}
