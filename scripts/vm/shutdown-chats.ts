// Shutdown chats (2026-12-26, fast lane): the nightly 01:00 IST Azure shutdown (set 2026-12-21) closes
// every chat still open, with no word. Chats are saved, but nothing said which were open, and reopening
// them was done by hand. This keeps a record of the live chats, warns before the shutdown, and after a
// boot lists or reopens the chats it closed.
//
//   bun shutdown-chats.ts record     write the live chats to the record (every 5 min, shutdown-chats.timer)
//   bun shutdown-chats.ts warn       record, then tell every VS Code tab the VM shuts down soon (00:50 IST,
//                                    shutdown-warn.timer); quiet when Azure has no enabled schedule
//   bun shutdown-chats.ts closed     the chats the last shutdown closed: recorded before this boot, not running now
//   bun shutdown-chats.ts reopen     each closed chat in a tmux session of its own, in no VS Code tab yet:
//                                    the bar counts them and Ctrl+b w opens each (open-menu.sh)
//   bun shutdown-chats.ts bar        tmux bar segment, empty when none: "♻ 3 chats closed at shutdown: reopen chats"
//
// A live chat is a ~/.claude/sessions/<pid>.json whose process still runs. The record lives in
// ~/.cache/navi-shutdown/open-chats.json; NAVI_SESSIONS_DIR, NAVI_SHUTDOWN_DIR and TMUX_CMD let tests use others.
// Tests: bun test scripts/vm/shutdown-chats.test.ts
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";

const HOME = process.env.HOME ?? "/home/joy";
export const SESSIONS = process.env.NAVI_SESSIONS_DIR ?? `${HOME}/.claude/sessions`;
export const DIR = process.env.NAVI_SHUTDOWN_DIR ?? `${HOME}/.cache/navi-shutdown`;
const TMUX = (process.env.TMUX_CMD ?? "tmux").split(" ");

export interface Chat { sessionId: string; name: string; cwd: string; kind: string }
export interface Record { at: number; chats: Chat[]; boot?: number }

// Running, and the same process: after a boot a process number is reused, so its start (field 22 of
// /proc/<pid>/stat, after the name in parentheses) must match the session file's procStart (review of PR #1342).
export function alive(pid: number, procStart?: string): boolean {
  try { process.kill(pid, 0); } catch { return false; }
  if (procStart === undefined) return true;
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19] === String(procStart);
  } catch { return false; }
}

// The chats running now, by their session files. A background job (kind "bg") is no open chat: it is
// left out, so it is never counted or reopened as one (review of PR #1342).
export function liveChats(dir = SESSIONS, isAlive: (pid: number, procStart?: string) => boolean = alive): Chat[] {
  if (!existsSync(dir)) return [];
  const out: Chat[] = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    let o: any;
    try { o = JSON.parse(readFileSync(`${dir}/${f}`, "utf8")); } catch { continue; }
    if (!o?.sessionId || !o?.pid || o.kind === "bg" || !isAlive(o.pid, o.procStart)) continue;
    out.push({ sessionId: o.sessionId, name: o.name ?? o.sessionId.slice(0, 8), cwd: o.cwd ?? HOME, kind: o.kind ?? "interactive" });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

const recordFile = (dir: string) => `${dir}/open-chats.json`;

export function readRecord(dir = DIR): Record | null {
  try { return JSON.parse(readFileSync(recordFile(dir), "utf8")); } catch { return null; }
}

// Written whole to a temporary file, then renamed, so a shutdown mid-write never leaves half a record.
export function writeRecord(r: Record, dir = DIR) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${recordFile(dir)}.tmp`, JSON.stringify(r, null, 1));
  renameSync(`${recordFile(dir)}.tmp`, recordFile(dir));
}

// This boot's start, in ms since 1970, from the kernel (btime in /proc/stat).
export function bootTime(): number {
  const m = /^btime (\d+)$/m.exec(readFileSync("/proc/stat", "utf8"));
  if (!m) throw new Error("shutdown-chats: no btime in /proc/stat");
  return Number(m[1]) * 1000;
}

// The last record before this boot, kept in its own file by the first record after the boot, so the
// 5-min record never overwrites it; "boot" names the boot it was kept for.
const lastFile = (dir: string) => `${dir}/last-shutdown.json`;
export function readLast(dir = DIR): Record | null {
  try { return JSON.parse(readFileSync(lastFile(dir), "utf8")); } catch { return null; }
}
export function writeLast(r: Record, dir = DIR) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${lastFile(dir)}.tmp`, JSON.stringify(r, null, 1));
  renameSync(`${lastFile(dir)}.tmp`, lastFile(dir));
}

// record: the chats running now; a record left from before this boot moves to last-shutdown.json first.
export function record(boot: number, live: Chat[], dir = DIR, now = Date.now()) {
  const r = readRecord(dir);
  if (r && r.at < boot) writeLast({ ...r, boot }, dir);
  writeRecord({ at: now, chats: live }, dir);
}

// What the shutdown before this boot left: last-shutdown.json kept for this boot, else a record not yet moved.
export function beforeBoot(boot: number, dir = DIR): Record | null {
  const last = readLast(dir);
  if (last?.boot === boot) return last;
  const r = readRecord(dir);
  return r && r.at < boot ? r : null;
}

// The chats a shutdown closed: recorded before this boot, not running now.
export function closedChats(r: Record | null, boot: number, live: Chat[]): Chat[] {
  if (!r || r.at >= boot) return [];
  const running = new Set(live.map((c) => c.sessionId));
  return r.chats.filter((c) => !running.has(c.sessionId));
}

export const barText = (closed: Chat[]) =>
  closed.length ? `♻ ${closed.length} chat${closed.length === 1 ? "" : "s"} closed at shutdown: reopen chats · ` : "";

// A tmux session name: tmux reads -s as a format, so a chat name holding #{…} or #(…) would run as tmux
// code (security review of PR #1342): only letters, digits, space, _, · and - are kept; tmux also
// refuses ":" and "." in a name, and the name must be new.
export function sessionName(name: string, taken: Set<string>): string {
  const base = `♻ ${name.replace(/[^\p{L}\p{N} _·-]/gu, "-")}`.slice(0, 40);
  let n = base, i = 2;
  while (taken.has(n)) n = `${base}-${i++}`;
  return n;
}

const tmux = (...a: string[]) => {
  const p = Bun.spawnSync([...TMUX, ...a], { stdout: "pipe", stderr: "pipe" });
  return { ok: p.exitCode === 0, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
};
const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

// Each closed chat in a detached tmux session; the record then says they were reopened, so the bar clears.
export function reopen(closed: Chat[]): string[] {
  const taken = new Set(tmux("list-sessions", "-F", "#{session_name}").out.split("\n").filter(Boolean));
  const done: string[] = [];
  for (const c of closed) {
    const s = sessionName(c.name, taken);
    // No -c: tmux reads it as a format too; the quoted cd in the command (never read as one) does it.
    if (!/^[0-9a-f-]{8,64}$/.test(c.sessionId)) throw new Error(`shutdown-chats: ${c.name}: session id ${c.sessionId} is not one`);
    const cmd = `bash -lc ${q(`cd ${q(c.cwd)} && claude --resume ${c.sessionId}; exec bash -l`)}`;
    const r = tmux("new-session", "-d", "-s", s, cmd);
    if (!r.ok) throw new Error(`shutdown-chats: could not open ${c.name}: ${r.err}`);
    taken.add(s);
    done.push(s);
  }
  return done;
}

// Azure's auto-shutdown schedule for the VM, as "HH:MM IST", or null when none is enabled.
export function scheduleIST(): string | null {
  const p = Bun.spawnSync([`${HOME}/.local/bin/az`, "resource", "show", "-g", "navigator-rg", "-n", "shutdown-computevm-navigator-vm",
    "--resource-type", "Microsoft.DevTestLab/schedules", "--query", "[properties.status, properties.dailyRecurrence.time, properties.timeZoneId]", "-o", "tsv"],
    { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) return null;
  const [status, hhmm, tz] = p.stdout.toString().trim().split(/\s+/);
  if (status !== "Enabled" || !/^\d{4}$/.test(hhmm ?? "")) return null;
  if (tz !== "UTC") return `${hhmm.slice(0, 2)}:${hhmm.slice(2)} ${tz}`;
  const mins = (Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(2)) + 330) % 1440;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")} IST`;
}

if (import.meta.main) {
  const cmd = process.argv[2];
  if (cmd === "record") record(bootTime(), liveChats());
  else if (cmd === "warn") {
    record(bootTime(), liveChats());
    const at = scheduleIST();
    if (!at) { console.log("no enabled shutdown schedule: no warning"); process.exit(0); }
    const n = liveChats().length;
    const msg = `⏰ The VM shuts down at ${at} (Azure schedule). ${n} open chat${n === 1 ? "" : "s"} will close; they are saved. After the boot, ask Claude: reopen chats`;
    const clients = tmux("list-clients", "-F", "#{client_name}").out.split("\n").filter(Boolean);
    for (const c of clients) tmux("display-message", "-c", c, "-d", "120000", msg);
    console.log(`warned ${clients.length} VS Code tab(s): ${msg}`);
  } else if (cmd === "closed" || cmd === "bar" || cmd === "reopen") {
    const boot = bootTime();
    const closed = closedChats(beforeBoot(boot), boot, liveChats());
    if (cmd === "bar") process.stdout.write(barText(closed));
    else if (cmd === "closed") console.log(closed.length ? closed.map((c) => `${c.name}  ${c.sessionId}  ${c.cwd}`).join("\n") : "none");
    else {
      const opened = reopen(closed);
      record(boot, liveChats());
      writeLast({ at: 0, chats: [], boot }); // handled: the bar clears
      console.log(opened.length ? `reopened ${opened.length}, each in no VS Code tab yet (Ctrl+b w opens them): ${opened.join(", ")}` : "none to reopen");
    }
  } else {
    console.error("usage: shutdown-chats.ts record | warn | closed | reopen | bar");
    process.exit(2);
  }
}
