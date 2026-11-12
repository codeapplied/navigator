// Which chat may reach which, by the family access matrix (#883). A chat opens a child chat in a
// pane; the child may open its own. A chat types into another chat's pane only into its own child, and only
// two things: /exit on a Clean stop (same chat, idle, no open Question of its own; #924), and the resume line
// after an account switch (#946, below); work words travel by SendMessage,
// and only up or down the family line, never to a sibling or the job seeker's own chat.
//
// The resume line (#946, Q-945-2 A): Esc, then `<parent-resume account="<name>"/> continue`, into an own child
// paused at the usage limit, once the signed-in account has room. Three live checks: the child's screen shows
// "Usage limit reached · Continuing automatically at …" near its bottom, its saved chat's last turn is that
// limit error (limit-replay.ts, so a chat quoting the line is not paused), and the newest usage reading since
// the last swap is the signed-in account's (not the paused window's) and under the alert line. The line opens
// with "<", so the signer never signs it (signer.ts NOT_TYPED): it never stands as the job seeker's words, and
// carries no decision, only "carry on". Nothing here swaps accounts (#945 D1, #927 D8).
//
// Identity, checked live right before each send, never trusted from a name or a pane id alone:
//   tree     the target pane's start command: NAVI_PARENT=<pane> (issue-window.sh open) or
//            CLAUDE_FROM=<pane> (yaarjoy-claude-pane's new chat), and NAVI_LAUNCH=<id>
//   launch   $FAMILY_DIR/<id>.json: the parent Claude's pane, process id and start time, written by
//            `launch` in the parent's own tool call; the child's, written once by family-launch.sh
//            just before it execs Claude, so a pane restarted with the same command (the reconciler's
//            respawn, an r resume) holds a chat the record doesn't name
//   live     ~/.claude/sessions/<pid>.json (Claude Code's own record of a running chat: its tmux
//            pane and status) and /proc/<pid>/stat's start time; tmux's pane_current_command reads
//            bash while Claude runs, so it is never used
// Limit: every chat runs as the same Linux user and can write a fake record; this stops accidents,
// not a hijacked chat. A faked record now gets a paused chat Esc and "continue" as well as /exit (#946).
//
// Run: bun scripts/vm/family.ts launch                   in the parent's tool call: write the
//                                                        parent half, print the launch id; a chat with no
//                                                        pane (a background chat) is recorded too, pane "" (#920)
//      bun scripts/vm/family.ts child <id> <pid>         family-launch.sh: write the child half, once; a detached
//                                                        child-session <id> then records its conversation id
//      bun scripts/vm/family.ts adopt <id> <job> [--issue n]
//                                                        family-bg.sh: the parent writes the child half of a `claude --bg`
//                                                        chat (no pane, no NAVI_LAUNCH) from its session file, by job id (#942)
//      bun scripts/vm/family.ts check <pane|name> exit|message|resume
//                                                        the verdict for this chat; exit 0 allowed, 2 refused
//      bun scripts/vm/family.ts exit <pane>              check, then type /exit into that pane
//      bun scripts/vm/family.ts resume <pane>            check, then type Esc and the resume line into that pane (#946)
//      bun scripts/vm/family.ts parent                   this chat's parent, checked live: "<name> <pane>" (#898)
// Tests: bun test scripts/vm/family.test.ts; the whole start-way × action grid: bun scripts/vm/family-grid.ts [--live]

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

const HOME = process.env.HOME ?? "/home/joy";
const DIR = process.env.FAMILY_DIR ?? join(HOME, ".cache/claude-family");
const SESSIONS = process.env.FAMILY_SESSIONS ?? join(HOME, ".claude/sessions");
const PROC = process.env.FAMILY_PROC ?? "/proc";

// --- the decision ----------------------------------------------------------------
export type Rel = "own child" | "grandchild" | "parent" | "sibling" | "root" | "other";
export type Kind = "exit" | "message" | "keys" | "resume";
// What the resume check read (#946): each null/absent when not read.
export interface Paused {
  screen: string | null;   // the reset the child's screen names ("2:40pm"), null when no limit line near its bottom
  saved: boolean | null;   // its saved chat's last turn is the limit error; null when the saved chat could not be found
  room: { ok: boolean; account: string; why: string };
}
export interface Facts {
  rel: Rel;
  tree: string;          // what was checked, named in every verdict
  broken?: string;       // an identity check that failed: the target is not who the tree says
  openQuestion?: string | null; // own child's issue: "" none open, "Q-n-k, ..." open, null/absent not read
  issue?: number | null; // own child's issue, null for a chat on no issue
  idle?: boolean;        // own child's chat waits for input
  status?: string;       // own child's status as Claude Code records it, named in a resume verdict
  paused?: Paused;
}
export interface Verdict { ok: boolean; line: string; account?: string }

export function verdict(kind: Kind, f: Facts): Verdict {
  const no = (why: string): Verdict => ({ ok: false, line: `refused: ${why} · tree: ${f.tree}` });
  const yes = (why: string): Verdict => ({ ok: true, line: `allowed: ${why} · tree: ${f.tree}` });
  if (f.broken) return no(f.broken);
  if (kind === "keys") return no("no chat types into another chat's pane but a parent's /exit or resume line; send work words by SendMessage");
  if (kind === "resume") {
    if (f.rel !== "own child") return no(`the resume line goes only into your own child, and this is ${f.rel === "grandchild" ? "a grandchild: its own parent resumes it" : f.rel === "other" ? "not in your family line" : f.rel === "root" ? "a chat no chat opened" : `your ${f.rel}`}`);
    const p = f.paused;
    if (!p) return no("the child's pause was not read");
    if (!p.screen) return no("the child's screen shows no \"Usage limit reached · Continuing automatically at …\" near its bottom");
    if (p.saved !== true) return no(p.saved === null ? "the child's saved chat could not be found, so its pause is unconfirmed" : "the child's saved chat does not end on the limit error: a chat quoting the line is not paused");
    if (!p.room.ok) return no(p.room.why);
    return { ...yes(`the resume line into your own child, paused until ${p.screen} (status ${f.status || "unknown"}); ${p.room.why}`), account: p.room.account };
  }
  if (kind === "message") {
    if (f.rel === "own child" || f.rel === "grandchild" || f.rel === "parent") return yes(`SendMessage to your ${f.rel}`);
    if (f.rel === "sibling") return no("a sibling: ask your parent to pass it on");
    if (f.rel === "root") return no("the job seeker's own chat, which no chat opened: tell the job seeker in your reply");
    return no("not in your family line");
  }
  if (f.rel === "grandchild") return no("a grandchild: its own parent closes it");
  if (f.rel === "parent") return no("a child never types into its parent");
  if (f.rel !== "own child") return no(`/exit goes only into your own child, and this is ${f.rel === "other" ? "not in your family line" : `a ${f.rel === "root" ? "chat no chat opened" : f.rel}`}`);
  if (f.issue == null) return no("your child is on no issue, so no Question record shows it is clean: ask the job seeker");
  if (f.idle === false) return no("your child's chat is busy; typed keys would queue behind its work");
  if (f.openQuestion == null) return no(`#${f.issue}'s open Questions could not be read`);
  if (f.openQuestion) return no(`#${f.issue} has an open Question (${f.openQuestion}): its answer is the child's to spend, and a fresh chat would lose the context`);
  return yes(`/exit into your own child, #${f.issue} is a Clean stop (same chat, idle, no open Question)`);
}

// --- live reads --------------------------------------------------------------------
export interface Proc { pid: number; start: string }
interface Stat { ppid: number; start: string }
function stat(pid: number): Stat | null {
  try {
    const s = readFileSync(join(PROC, String(pid), "stat"), "utf8");
    const f = s.slice(s.lastIndexOf(")") + 2).split(" "); // fields from 3 (state) on
    return { ppid: Number(f[1]), start: f[19] };
  } catch { return null; }
}
const comm = (pid: number) => { try { return readFileSync(join(PROC, String(pid), "comm"), "utf8").trim(); } catch { return ""; } };
export const alive = (p: Proc) => stat(p.pid)?.start === p.start;

// Claude Code's session record of a running chat, with its start time matching the process (#920).
function hasSessionRecord(pid: number, start: string): boolean {
  try { return String(JSON.parse(readFileSync(join(SESSIONS, `${pid}.json`), "utf8")).procStart) === start; } catch { return false; }
}

// The Claude process this command runs under: the nearest ancestor with a session record, or named
// claude. A background chat's process is named by its version, and the `claude daemon run` above it is
// named claude: the record is what tells the chat from the daemon (#920).
export function myClaude(from = Number(process.env.FAMILY_SELF_PID ?? process.pid)): Proc | null {
  for (let pid = from, i = 0; pid > 1 && i < 64; i++) {
    const s = stat(pid);
    if (!s) return null;
    if (hasSessionRecord(pid, s.start) || comm(pid) === "claude") return { pid, start: s.start };
    pid = s.ppid;
  }
  return null;
}

// Some chats' records carry no tmux field (#933's build, pid 3179776): the pane is then the
// process's own TMUX_PANE, read from its environment (#924).
function paneFromEnviron(pid: number): string | undefined {
  try {
    const v = readFileSync(join(PROC, String(pid), "environ"), "utf8").split("\0").find((e) => e.startsWith("TMUX_PANE="));
    return v?.slice("TMUX_PANE=".length).match(/^(%\d+)$/)?.[1];
  } catch { return undefined; }
}

export interface Session { pid: number; pane: string; status: string; name: string; start: string; session: string; job?: string; at?: number }
// Claude Code's own records of running chats, kept only while their process runs. `loose` also lists
// the chats with no pane (pane ""): `claude --bg` chats and headless helpers (#942).
export function sessions(loose = false): Session[] {
  let files: string[] = [];
  try { files = readdirSync(SESSIONS).filter((f) => /^\d+\.json$/.test(f)); } catch { return []; }
  const out: Session[] = [];
  for (const f of files) {
    try {
      const j = JSON.parse(readFileSync(join(SESSIONS, f), "utf8"));
      const pane = String(j.tmux ?? "").match(/(%\d+)$/)?.[1] ?? paneFromEnviron(Number(j.pid));
      if (!pane && !loose) continue;
      const s = { pid: Number(j.pid), pane: pane ?? "", status: String(j.status ?? ""), name: String(j.name ?? ""), start: String(j.procStart ?? ""), session: String(j.sessionId ?? ""), ...(j.jobId ? { job: String(j.jobId) } : {}), ...(j.startedAt ? { at: Number(j.startedAt) } : {}) };
      if (alive(s)) out.push(s);
    } catch { /* a half-written file: skip */ }
  }
  return out;
}

function tmux(...a: string[]): string {
  const p = Bun.spawnSync(["tmux", ...a], { stdout: "pipe", stderr: "pipe" });
  return p.exitCode === 0 ? p.stdout.toString().trim() : "";
}
export const startCmd = (pane: string) => !pane ? "" : tmux("display-message", "-p", "-t", pane, "#{pane_start_command}");
export const parentIn = (cmd: string) => cmd.match(/(?:NAVI_PARENT|CLAUDE_FROM)=(%\d+)/)?.[1] ?? null;
export const launchIn = (cmd: string) => cmd.match(/NAVI_LAUNCH=([a-z0-9]+)/)?.[1] ?? null;
export const issueIn = (cmd: string) => { const m = cmd.match(/issue-window\.sh run (\d+) /); return m ? Number(m[1]) : null; };

// A parent with no pane (a background chat) is recorded with pane "" and its conversation (#920).
export interface Launch { id: string; at: string; parent: { pane: string; session?: string; name?: string } & Proc; child?: { pane: string; at: string; session?: string; job?: string; issue?: number } & Proc }
const recPath = (id: string) => join(DIR, `${id}.json`);
export function readLaunch(id: string | null): Launch | null {
  if (!id || !/^[a-z0-9]+$/.test(id)) return null;
  try { return JSON.parse(readFileSync(recPath(id), "utf8")); } catch { return null; }
}

// --- the tree, checked live ----------------------------------------------------------
interface Me { pane: string; proc: Proc; session?: string }
const who = (pane: string, p?: Proc | null) => (p ? `${pane} (claude ${p.pid})` : `${pane} (no claude)`);

// The launch behind a pane holds, live: the record names this parent and this pane, and the chat in
// the pane now is the one recorded at its start.
function holds(pane: string, cmd: string, parent: Proc, live: Session[]): string | null {
  const rec = readLaunch(launchIn(cmd));
  if (!rec) return `${pane} has no launch record`;
  if (rec.parent.pid !== parent.pid || rec.parent.start !== parent.start) return `${pane}'s launch record names another chat as its parent`;
  if (!rec.child || rec.child.pane !== pane) return `${pane}'s launch record has no chat started in it`;
  const now = live.find((s) => s.pane === pane);
  if (!now) return `no Claude runs in ${pane} now (a bare shell or a closed chat)`;
  if (now.pid !== rec.child.pid || now.start !== rec.child.start) return `the chat in ${pane} (claude ${now.pid}) is not the one its parent started (claude ${rec.child.pid}): the pane was restarted or resumed`;
  // The same process may hold another conversation (/resume, /clear): the one recorded at its start must still run.
  if (!rec.child.session) return `${pane}'s chat never had its conversation recorded`;
  if (now.session !== rec.child.session) return `the chat in ${pane} switched to another conversation since its parent started it`;
  return null;
}

export function relation(me: Me, target: string): Facts {
  const live = sessions();
  const there = live.find((s) => s.pane === target) ?? null;
  const tCmd = startCmd(target);
  const tParent = parentIn(tCmd);
  const meCmd = startCmd(me.pane);
  const myParent = parentIn(meCmd);
  const base = (rel: Rel, tree: string, broken?: string | null): Facts => ({ rel, tree, ...(broken ? { broken } : {}) });

  if (target === me.pane) return base("other", `${who(me.pane, me.proc)} is this chat`, "that pane is this chat's own");
  // A chat with no pane (a background chat) opens children stamped NAVI_PARENT=none: only the launch
  // record, naming this chat's process and start time, makes the pane its child (#924).
  const rec = me.pane ? null : readLaunch(launchIn(tCmd));
  const byRecord = !!rec && rec.parent.pane === "" && rec.parent.pid === me.proc.pid && rec.parent.start === me.proc.start;
  if (tParent === me.pane || byRecord) {
    const tree = `${who(me.pane, me.proc)} → ${who(target, there)}`;
    const f = base("own child", tree, holds(target, tCmd, me.proc, live));
    return { ...f, issue: issueIn(tCmd), idle: there ? there.status === "idle" : undefined, status: there?.status };
  }
  // A child with no pane to name its parent (a background chat, or a build a background chat opened): the record
  // that names this chat's process says who (#942).
  const asChild = myParent ? undefined : there && launchedBy(me.proc, there);
  if (asChild) {
    const tree = `${who(target, there)} → ${who(me.pane || "no pane", me.proc)}`;
    return base("parent", tree, asChild.child?.session && asChild.child.session === sessions(true).find((x) => x.pid === me.proc.pid)?.session ? null : "the conversation here is not the one the launch recorded");
  }
  if (myParent === target) {
    const tree = `${who(target, there)} → ${who(me.pane, me.proc)}`;
    if (!there) return base("parent", tree, `no Claude runs in ${target} now`);
    return base("parent", tree, holds(me.pane, meCmd, there, live));
  }
  if (tParent) {
    // A grandchild or deeper ("A can interact with B, C, D all"): the chain up from the target reaches
    // this chat, and every link in it holds.
    const chain = [{ pane: target, cmd: tCmd }];
    for (let p: string | null = tParent; p && p !== me.pane && chain.length < 8; ) {
      const cmd = startCmd(p);
      chain.unshift({ pane: p, cmd });
      p = parentIn(cmd);
      if (p === me.pane) {
        const tree = [who(me.pane, me.proc), ...chain.map((c) => who(c.pane, live.find((s) => s.pane === c.pane)))].join(" → ");
        let up: Proc = me.proc, broken: string | null = null;
        for (const c of chain) {
          broken = holds(c.pane, c.cmd, up, live);
          if (broken) break;
          up = live.find((s) => s.pane === c.pane)!;
        }
        return base("grandchild", tree, broken);
      }
    }
    if (myParent && tParent === myParent) return base("sibling", `${tParent} → ${me.pane} and ${tParent} → ${target}`);
    return base("other", `${tParent} → ${who(target, there)}; ${myParent ?? "no launcher"} → ${me.pane}`);
  }
  if (!there) return base("other", `${who(target, null)}`, `no Claude runs in ${target}`);
  return base("root", `no launcher → ${who(target, there)}`);
}

// Every launch record on disk.
function launches(): Launch[] {
  let files: string[] = [];
  try { files = readdirSync(DIR).filter((f) => /^[a-z0-9]+\.json$/.test(f)); } catch { return []; }
  return files.map((f) => readLaunch(f.slice(0, -5))).filter((r): r is Launch => !!r);
}

// The launch that made this chat a child, when it names `parent` (by process and start time) as the parent.
const launchedBy = (child: Proc, parent: Proc) => launches().find((r) => r.child && r.child.pid === child.pid && r.child.start === child.start && r.parent.pid === parent.pid && r.parent.start === parent.start);

// A chat with no pane (`claude --bg`): its parent is whoever's launch record names it, adopted by
// `family.ts adopt` (a daemon starts it, so no NAVI_LAUNCH reaches it, #942).
export function relationLoose(me: Me, s: Session): Facts {
  const lb = launchedBy(me.proc, s);
  if (lb?.child?.session && lb.child.session === me.session) return { rel: "parent", tree: `${s.name || s.pid} (claude ${s.pid}, no pane) → ${who(me.pane || "no pane", me.proc)}` };
  const rec = launches().find((r) => r.child && r.child.pid === s.pid && r.child.start === s.start);
  if (!rec) return { rel: "root", tree: `no launcher → ${s.name || s.pid} (claude ${s.pid}, no pane)` };
  const tree = `${who(me.pane || "no pane", me.proc)} → ${s.name || s.pid} (claude ${s.pid}, no pane)`;
  if (rec.parent.pid !== me.proc.pid || rec.parent.start !== me.proc.start) return { rel: "other", tree, broken: "that chat's launch record names another chat as its parent" };
  if (!rec.child?.session || s.session !== rec.child.session) return { rel: "own child", tree, broken: "the chat there is not the conversation its parent adopted" };
  return { rel: "own child", tree, issue: rec.child.issue ?? null, idle: s.status === "idle" };
}

// A pane id, or a chat's name as SendMessage addresses it; a name held by two running chats is refused.
export function resolve(to: string): { pane: string; loose?: Session } | { error: string } {
  if (/^%\d+$/.test(to)) return { pane: to };
  const hits = sessions(true).filter((s) => s.name === to);
  if (hits.length === 1) return hits[0].pane ? { pane: hits[0].pane } : { pane: "", loose: hits[0] };
  return { error: hits.length ? `the name ${to} is held by ${hits.length} running chats (${hits.map((h) => h.pane).join(", ")}): name the pane` : `no running chat is named ${to}` };
}

// The Questions of issue n still waiting on the job seeker (asked, nudged, or answered and not yet spent), read
// live from GitHub by `wait.ts <n> --open`: "" none, "Q-n-k, ..." some, null when the read failed.
// FAMILY_OPEN_CMD replaces the command (tests).
function openQuestions(n: number): string | null {
  const argv = process.env.FAMILY_OPEN_CMD ? [process.env.FAMILY_OPEN_CMD, String(n)] : ["bun", join(import.meta.dir, "../relay/wait.ts"), String(n), "--open"];
  const p = Bun.spawnSync(argv, { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) return null;
  return p.stdout.toString().split("\n").map((l) => l.match(/^open (Q-\d+-\w+)/)?.[1]).filter(Boolean).join(", ");
}

// --- the resume reads (#946) -----------------------------------------------------------
// Claude Code's line while a chat waits out its usage limit, as the #938 pane showed it (2026-11-12). Read only in
// the last LIMIT_TAIL non-blank lines of the pane's visible area: the input box and status rows sit under it.
export const LIMIT_SCREEN = /Usage limit reached · Continuing automatically at (\d{1,2}(?::\d\d)?\s*[ap]m)/i;
const LIMIT_TAIL = 15;
export function screenReset(screen: string): string | null {
  const tail = screen.split("\n").filter((l) => l.trim()).slice(-LIMIT_TAIL);
  for (const l of tail.reverse()) { const m = l.match(LIMIT_SCREEN); if (m) return m[1].replace(/\s+/g, "").toLowerCase(); }
  return null;
}

// Its saved chat ends on the limit error: limit-replay.ts --at-limit exits 0 while the reset is ahead, 2 once it
// passed with no carry-on (both paused), 1 not at the limit. null: no saved chat found for the conversation.
function savedAtLimit(session: string): boolean | null {
  if (!/^[A-Za-z0-9-]+$/.test(session)) return null;
  const root = process.env.FAMILY_PROJECTS ?? join(HOME, ".claude/projects");
  let dirs: string[] = [];
  try { dirs = readdirSync(root); } catch { return null; }
  const file = dirs.map((d) => join(root, d, `${session}.jsonl`)).find((f) => existsSync(f));
  if (!file) return null;
  const argv = process.env.FAMILY_LIMIT_CMD ? [process.env.FAMILY_LIMIT_CMD, file] : ["bun", join(import.meta.dir, "../limit-replay.ts"), "--at-limit", file];
  const code = Bun.spawnSync(argv, { stdout: "pipe", stderr: "pipe" }).exitCode;
  return code === 0 || code === 2;
}

// "2:40pm" in IST, from a time in seconds since 1970: how Claude Code names a reset on screen.
export const istClock = (sec: number) => {
  const d = new Date(sec * 1000 + 330 * 60000);
  const h = d.getUTCHours(), m = d.getUTCMinutes();
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
};
const sameClock = (a: string, b: string) => a.replace(/:00(?=[ap]m)/, "") === b.replace(/:00(?=[ap]m)/, "");

export interface RoomIn {
  account: string;   // claude-account current, read live
  line: number;      // account-alert at; "off" counts as 90: the alert is off, the limit is not
  alerts: string;    // alerts.log: "<YYYY-MM-DD HH:MM> IST  swapped  Claude moved to <to> (was <from>)…"
  usage: string;     // the status line's rate-limits.log: "<ISO> <session> <5h %> <5h reset s> <7d %> <7d reset s>"
  paused: string;    // the reset the child's screen names: a reading on that window is the paused account's
  now: number;       // ms
}
// Does the signed-in account have room? The usage log names no account, so a reading counts as the signed-in
// one's only when written after the last swap, on another 5-hour window than the one the account before it was on
// at the swap and than the one the child is paused on. A reply begun before a swap still lands on the old account
// (the account mod's ownerOf, #927), hence the window test. No such reading: refused, and the next check retries.
export function roomOf(i: RoomIn): { ok: boolean; account: string; why: string } {
  const no = (why: string) => ({ ok: false, account: i.account, why });
  if (!/^[A-Za-z0-9._+-]+$/.test(i.account)) return no("no signed-in account could be read (claude-account current)");
  let swapAt = 0, swapTo = "";
  for (const l of i.alerts.split("\n")) {
    const m = l.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d) IST\s+swapped\s+Claude moved to (\S+) \(was (\S+)\)/);
    if (m) { swapAt = Date.parse(`${m[1]}T${m[2]}:00+05:30`); swapTo = m[3]; }
  }
  if (swapTo && swapTo !== i.account) return no(`the signed-in account is ${i.account}, but the last swap on record went to ${swapTo}: no reading can be told apart`);
  const rows = i.usage.split("\n").map((l) => l.trim().split(/\s+/)).filter((r) => r.length >= 4 && !isNaN(Date.parse(r[0])))
    .map((r) => ({ at: Date.parse(r[0]), pct: Number(r[2]), reset: Number(r[3]) })).filter((r) => !isNaN(r.pct) && r.reset > 0);
  const before = rows.filter((r) => r.at < swapAt).at(-1);
  // Only the newest reading counts: an older one on another window says nothing of the account now (review of #946).
  const mine = rows.filter((r) => r.at >= swapAt).at(-1);
  const passed = !!mine && mine.reset * 1000 <= i.now;
  const old = !!mine && (mine.reset === before?.reset || sameClock(istClock(mine.reset), i.paused));
  if (!mine || (old && !passed)) return no(`no usage reading on ${i.account} since ${swapAt ? "the swap" : "the pause"} yet: the next check retries once any chat replies`);
  const pct = passed ? 0 : mine.pct;
  if (pct >= i.line) return no(`${i.account} is at ${pct}% of its 5-hour limit, at or over the ${i.line}% line`);
  return { ok: true, account: i.account, why: `${i.account} is at ${pct}% of its 5-hour limit, under the ${i.line}% line` };
}

function out(argv: string[]): string {
  try { const p = Bun.spawnSync(argv, { stdout: "pipe", stderr: "pipe" }); return p.exitCode === 0 ? p.stdout.toString().trim() : ""; } catch { return ""; }
}
const readOr = (f: string) => { try { return readFileSync(f, "utf8"); } catch { return ""; } };
function roomNow(paused: string) {
  const at = out([process.env.FAMILY_ALERT_CMD ?? "account-alert", "at"]);
  return roomOf({
    account: out([process.env.FAMILY_ACCOUNT_CMD ?? "claude-account", "current"]),
    line: /^\d+$/.test(at) ? Number(at) : 90,
    alerts: readOr(process.env.FAMILY_ALERTS_LOG ?? join(HOME, ".local/state/claude-accounts/alerts.log")),
    usage: readOr(process.env.FAMILY_USAGE_LOG ?? join(HOME, ".cache/claude-usage/rate-limits.log")),
    paused, now: Date.now(),
  });
}

function pausedNow(pane: string, session: string): Paused {
  const screen = screenReset(tmux("capture-pane", "-p", "-t", pane));
  if (!screen) return { screen, saved: null, room: { ok: false, account: "", why: "not read" } };
  const saved = savedAtLimit(session);
  return { screen, saved, room: saved ? roomNow(screen) : { ok: false, account: "", why: "not read" } };
}

// This chat's Claude and, when it has none, no pane: `launch` records a background chat all the same (#920).
function selfLoose(): { pane: string; proc: Proc; session?: string; name?: string } | { error: string } {
  const proc = myClaude();
  if (!proc) return { error: "this command runs under no Claude chat" };
  const live = sessions().find((s) => s.pid === proc.pid);
  if (live) return { pane: live.pane, proc, session: live.session, name: live.name };
  // A background chat: Claude Code's session file has no tmux field, and the file's start time must match.
  let j: any = null;
  try { j = JSON.parse(readFileSync(join(SESSIONS, `${proc.pid}.json`), "utf8")); } catch { /* no file: unrecorded session */ }
  const own = j && String(j.procStart ?? proc.start) === proc.start;
  return { pane: process.env.TMUX_PANE ?? "", proc, session: own ? String(j.sessionId ?? "") || undefined : undefined, name: own ? String(j.name ?? "") || undefined : undefined };
}

function self(): Me | { error: string } {
  const proc = myClaude();
  if (!proc) return { error: "this command runs under no Claude chat" };
  // No pane is a background chat: its children are found by their launch record (#924).
  const mine = sessions(true).find((s) => s.pid === proc.pid);
  return { pane: mine?.pane ?? process.env.TMUX_PANE ?? "", proc, session: mine?.session };
}

export function check(to: string, kind: Kind): Verdict {
  const me = self();
  if ("error" in me) return { ok: false, line: `refused: ${me.error}` };
  const t = resolve(to);
  if ("error" in t) return { ok: false, line: `refused: ${t.error}` };
  const f = t.loose ? relationLoose(me, t.loose) : relation(me, t.pane);
  if (kind === "exit" && f.rel === "own child" && !f.broken && f.issue != null) f.openQuestion = openQuestions(f.issue);
  if (kind === "resume" && f.rel === "own child" && !f.broken) f.paused = pausedNow(t.pane, sessions().find((s) => s.pane === t.pane)?.session ?? "");
  return verdict(kind, f);
}

// --- commands -------------------------------------------------------------------------
if (import.meta.main) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "launch") {
    const me = selfLoose();
    if ("error" in me) { console.error(`family: ${me.error}`); process.exit(2); }
    mkdirSync(DIR, { recursive: true });
    const id = randomBytes(6).toString("hex");
    const rec: Launch = { id, at: new Date().toISOString(), parent: { pane: me.pane, ...me.proc, ...(me.session ? { session: me.session } : {}), ...(me.name ? { name: me.name } : {}) } };
    writeFileSync(recPath(id), JSON.stringify(rec) + "\n");
    console.log(id);
  } else if (cmd === "child") {
    // Once per launch: a pane restarted with the same command keeps the first chat's record.
    const rec = readLaunch(a ?? null);
    const pid = Number(b);
    const st = stat(pid);
    const pane = process.env.TMUX_PANE;
    if (!rec || rec.child || !st || !pane) process.exit(0);
    rec.child = { pane, pid, start: st.start, at: new Date().toISOString() };
    writeFileSync(recPath(rec.id), JSON.stringify(rec) + "\n");
    // Claude writes its session file only once started: a detached helper waits for it and records the conversation.
    Bun.spawn(["setsid", "bun", import.meta.path, "child-session", rec.id], { stdio: ["ignore", "ignore", "ignore"] }).unref();
  } else if (cmd === "adopt") {
    // `claude --bg` starts its chat under a daemon, so NAVI_LAUNCH never reaches it: its parent writes the
    // child half from the chat's own session file, found by the job id `claude --bg` printed (#942).
    // family-bg.sh runs launch, `claude --bg`, then this. Once per launch, by the launch's own parent.
    const me = selfLoose();
    if ("error" in me) { console.error(`family: ${me.error}`); process.exit(2); }
    const rec = readLaunch(a ?? null);
    const issue = process.argv.includes("--issue") ? Number(process.argv[process.argv.indexOf("--issue") + 1]) : undefined;
    if (!rec || rec.child) { console.error("family: no such unclaimed launch"); process.exit(2); }
    if (rec.parent.pid !== me.proc.pid || rec.parent.start !== me.proc.start) { console.error("family: that launch names another chat as its parent"); process.exit(2); }
    const s = sessions(true).find((x) => x.job === b && !x.pane);
    if (!s || !s.session) { console.error(`family: no running background chat has job id ${b}`); process.exit(2); }
    // Only a chat started after this launch, and by no other launch: a job id alone (`claude agents` lists them) is not a claim.
    if (s.at == null || s.at < Date.parse(rec.at) - 1000) { console.error("family: that background chat started before this launch, so it is not this launch's child"); process.exit(2); }
    if (launches().some((r) => r.child && r.child.pid === s.pid && r.child.start === s.start)) { console.error("family: that background chat is already some launch's child"); process.exit(2); }
    rec.child = { pane: "", pid: s.pid, start: s.start, session: s.session, job: s.job, ...(issue ? { issue } : {}), at: new Date().toISOString() };
    writeFileSync(recPath(rec.id), JSON.stringify(rec) + "\n");
    console.log(`adopted ${s.name || s.job} (claude ${s.pid})`);
  } else if (cmd === "child-session") {
    // Once: the first conversation seen in the child's process, within FAMILY_POLL_TRIES seconds (120).
    const tries = Number(process.env.FAMILY_POLL_TRIES ?? 120);
    for (let i = 0; i < tries; i++) {
      const rec = readLaunch(a ?? null);
      if (!rec?.child || rec.child.session) break;
      const s = sessions().find((x) => x.pid === rec.child!.pid && x.start === rec.child!.start && x.session);
      if (s) { rec.child.session = s.session; writeFileSync(recPath(rec.id), JSON.stringify(rec) + "\n"); break; }
      await Bun.sleep(Number(process.env.FAMILY_POLL_MS ?? 1000));
    }
  } else if (cmd === "parent") {
    // The chat this one sends its questions up to (#898): its name, as SendMessage addresses it, and its pane.
    const me = self();
    if ("error" in me) { console.error(`family: ${me.error}`); process.exit(2); }
    const up = parentIn(startCmd(me.pane));
    if (!up) {
      // No pane to name a parent (a background child, or a build a background chat opened): the launch
      // record that names this chat's process says who, and that parent's process must still run (#942).
      const rec = launches().find((r) => r.child && r.child.pid === me.proc.pid && r.child.start === me.proc.start);
      const p = rec?.parent;
      const ps = p && sessions(true).find((x) => x.pid === p.pid && x.start === p.start);
      if (rec && p && ps && rec.child?.session && sessions(true).find((x) => x.pid === me.proc.pid)?.session === rec.child.session) { console.log(`${ps.name || ps.pane || p.pid} ${ps.pane || "-"}`); process.exit(0); }
    }
    if (!up) { console.error("family: no parent: this chat was not launched by another chat (the job seeker's own chat asks in its pane)"); process.exit(2); }
    const f = relation(me, up);
    const s = sessions().find((x) => x.pane === up);
    if (f.rel !== "parent" || f.broken || !s) { console.error(`family: parent ${up} does not hold: ${f.broken ?? f.tree}`); process.exit(2); }
    console.log(`${s.name || up} ${up}`);
  } else if ((cmd === "check" && a && (b === "exit" || b === "message" || b === "resume")) || ((cmd === "exit" || cmd === "resume") && a)) {
    const v = check(a!, cmd === "check" ? (b as Kind) : cmd);
    console.log(v.line);
    if (!v.ok) process.exit(2);
    if (cmd !== "check") {
      // -l types the text as is; Enter goes on its own, so a slash menu has the whole word first.
      const t = resolve(a!) as { pane: string; loose?: Session };
      if (t.loose) {
        // A background chat has no pane to type into: `claude stop` ends it the way /exit would.
        const stop = Bun.spawnSync(["claude", "stop", t.loose.job ?? t.loose.name], { stderr: "pipe" });
        if (stop.exitCode !== 0) { console.error(`family: claude stop failed: ${stop.stderr}`); process.exit(1); }
        console.log(`stopped ${t.loose.name || t.loose.job}`);
        process.exit(0);
      }
      const send = (...k: string[]) => Bun.spawnSync(["tmux", "send-keys", "-t", t.pane, ...k], { stderr: "pipe" });
      // The resume line names the account the check found room on (#946).
      const text = cmd === "exit" ? "/exit" : `<parent-resume account="${v.account}"/> continue`;
      const steps: string[][] = cmd === "exit" ? [["-l", text], ["Enter"]] : [["Escape"], ["-l", text], ["Enter"]];
      for (const k of steps) {
        const r = send(...k);
        if (r.exitCode !== 0) { console.error(`family: tmux could not type into ${t.pane}: ${r.stderr}`); process.exit(1); }
      }
      console.log(`typed ${cmd === "exit" ? "/exit" : `Esc and ${text}`} into ${t.pane}`);
    }
  } else {
    console.error("usage: family.ts launch | child <id> <pid> | check <pane|name> exit|message|resume | exit <pane> | resume <pane> | parent");
    process.exit(2);
  }
}
