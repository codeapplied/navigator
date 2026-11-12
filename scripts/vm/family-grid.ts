// The family grid (#942): every way a chat starts × every family action, each cell with the verdict
// the family access matrix expects (#883, #924). Two drivers fill the same table:
//   fake  (default)  fake /proc, session files, launch records and tmux in a temp folder; every row
//   live  (--live)   a private tmux server (-L test-942) with real Claude chats on Haiku, and real
//                    `claude --bg` chats, all removed after; rows marked "fake only" stay fake
// Run: bun scripts/vm/family-grid.ts [--live]     prints one line per cell and a count; exit 1 on a fail
// Tests: bun test scripts/vm/family-grid.test.ts
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export const ROWS = ["S1", "S2", "S3", "S4", "S5", "S6", "S7"] as const;
export const COLS = ["record", "message", "parent", "exit", "outsider", "busy"] as const;
export type Row = (typeof ROWS)[number];
export type Col = (typeof COLS)[number];
export type Want = "yes" | "no";

export const ROW_NAMES: Record<Row, string> = {
  S1: "the job seeker's own pane chat",
  S2: "chat pane: new-window with CLAUDE_FROM (no issue)",
  S3: "build: issue-window open from a pane chat",
  S4: "build: issue-window open from a background chat",
  S5: "claude --bg started by a pane chat (family-bg.sh)",
  S6: "claude --bg / Agents window chat of the job seeker",
  S7: "headless SDK helper",
};

// outsider: a chat outside the family (here the job seeker's own chat, no launcher) is refused each of
// message and exit on this child: "yes" would mean it got through. busy: the opener's /exit while the child
// works is refused. Placement (tab or split of a new window) is the tmux hooks' own tests
// (claude-pane-place.test.ts, issue-window-place.test.ts); `pane-tree --tmux` is pane-tree.test.ts.
// record: a launch record names the child; message: the opener may SendMessage it; parent: the child
// finds its parent by `family.ts parent`; exit: the opener may /exit it on a Clean stop.
// S2's exit is "no" because the chat is on no issue (#924 D3: no Question record shows it is clean).
export const EXPECT: Record<Row, Record<Col, Want>> = {
  S1: { record: "no", message: "no", parent: "no", exit: "no", outsider: "no", busy: "no" },
  S2: { record: "yes", message: "yes", parent: "yes", exit: "no", outsider: "no", busy: "no" },
  S3: { record: "yes", message: "yes", parent: "yes", exit: "yes", outsider: "no", busy: "no" },
  S4: { record: "yes", message: "yes", parent: "yes", exit: "yes", outsider: "no", busy: "no" },
  S5: { record: "yes", message: "yes", parent: "yes", exit: "yes", outsider: "no", busy: "no" },
  S6: { record: "no", message: "no", parent: "no", exit: "no", outsider: "no", busy: "no" },
  S7: { record: "no", message: "no", parent: "no", exit: "no", outsider: "no", busy: "no" },
};

export interface Cell { row: Row; col: Col; want: Want; got: Want; pass: boolean; note: string }

const SCRIPT = join(import.meta.dir, "family.ts");

export class Fake {
  dir = mkdtempSync(join(tmpdir(), "navigator-family-grid-"));
  bin = join(this.dir, "bin");
  proc = join(this.dir, "proc");
  sess = join(this.dir, "sessions");
  recs = join(this.dir, "family");
  panes = join(this.dir, "panes");
  qs = join(this.dir, "questions");
  log = join(this.dir, "calls.log");
  constructor() {
    for (const d of [this.bin, this.proc, this.sess, this.recs, this.panes, this.qs]) mkdirSync(d, { recursive: true });
    const sh = (body: string) => `#!/bin/bash\n${body}\n`;
    writeFileSync(join(this.bin, "tmux"), sh(`echo "tmux $*" >> "${this.log}"\ncase "$1" in display-message) cat "${this.panes}/$4" 2>/dev/null ;; esac`));
    // The stub prints what `claude --bg` prints: the job id family-bg.sh parses.
    writeFileSync(join(this.bin, "claude"), sh(`echo "claude $*" >> "${this.log}"\nif [ "$1" = --bg ]; then echo "backgrounded · \${STUB_JOB:-nojob} · stub"; fi`));
    writeFileSync(join(this.bin, "open-q"), sh(`cat "${this.qs}/$1" 2>/dev/null || true`));
    for (const f of ["tmux", "claude", "open-q"]) chmodSync(join(this.bin, f), 0o755);
  }
  done() { rmSync(this.dir, { recursive: true, force: true }); }

  process_(pid: number, comm: string, start: number) {
    mkdirSync(join(this.proc, String(pid)), { recursive: true });
    writeFileSync(join(this.proc, String(pid), "comm"), comm + "\n");
    writeFileSync(join(this.proc, String(pid), "stat"), [`${pid} (${comm}) S 1`, ...Array(17).fill(0), start, 0].join(" ") + "\n");
  }
  // A chat in a pane, Claude Code's session file and the pane's start command.
  chat(pane: string, pid: number, cmd: string, name: string, status = "idle", extra: object = {}) {
    this.process_(pid, "claude", pid * 10);
    writeFileSync(join(this.sess, `${pid}.json`), JSON.stringify({ pid, procStart: String(pid * 10), tmux: `main:@1.${pane}`, status, name, sessionId: `s-${pid}`, kind: "interactive", entrypoint: "cli", ...extra }));
    writeFileSync(join(this.panes, pane), cmd);
  }
  // A chat with no pane: `claude --bg` (kind bg) or a headless helper (entrypoint sdk-*).
  paneless(pid: number, name: string, extra: object, startedAt = Date.now() + 60_000) {
    this.process_(pid, "claude", pid * 10);
    writeFileSync(join(this.sess, `${pid}.json`), JSON.stringify({ pid, procStart: String(pid * 10), status: "idle", name, sessionId: `s-${pid}`, startedAt, ...extra }));
  }
  setStatus(pid: number, status: string) {
    const file = join(this.sess, `${pid}.json`);
    writeFileSync(file, JSON.stringify({ ...JSON.parse(require("node:fs").readFileSync(file, "utf8")), status }));
  }
  fam(selfPid: number, args: string[], extra: Record<string, string> = {}, argv?: string[], more: Record<string, string> = {}) {
    const p = Bun.spawnSync(argv ?? ["bun", SCRIPT, ...args], {
      env: { PATH: `${this.bin}:${dirname(process.execPath)}:/usr/bin:/bin`, HOME: this.dir, FAMILY_DIR: this.recs, FAMILY_SESSIONS: this.sess,
        FAMILY_PROC: this.proc, FAMILY_SELF_PID: String(selfPid), FAMILY_POLL_TRIES: "0", FAMILY_OPEN_CMD: join(this.bin, "open-q"), ...extra, ...more },
      stdout: "pipe", stderr: "pipe",
    });
    return { code: p.exitCode, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
  }
}

const OPENER = { pid: 100, pane: "%1", name: "opener" };
const CHILD = { pid: 200, pane: "%2", name: "child" };
const yn = (ok: boolean): Want => (ok ? "yes" : "no");

// One row on a fresh fake machine: every cell's observed verdict.
export function fakeRow(row: Row): Cell[] {
  const f = new Fake();
  try {
    f.chat(OPENER.pane, OPENER.pid, "bash -l", OPENER.name);
    let target: string = CHILD.pane;   // what the opener names
    let childPid = CHILD.pid;
    let record = false;
    const stamp = (id: string, issue: number | null, parentPane: string) => issue == null
      ? `CLAUDE_PANE=1 CLAUDE_FROM=${parentPane} NAVI_LAUNCH=${id} bash -lc 'family-launch.sh claude --name side; exec bash -l'`
      : `CLAUDE_PANE=1 NAVI_PARENT=${parentPane} NAVI_LAUNCH=${id} bash -lc '/x/issue-window.sh run ${issue} demo opus'`;
    const openFromPane = (issue: number | null) => {
      const id = f.fam(OPENER.pid, ["launch"]).out;
      f.chat(CHILD.pane, CHILD.pid, stamp(id, issue, OPENER.pane), CHILD.name);
      f.fam(CHILD.pid, ["child", id, String(CHILD.pid)], { TMUX_PANE: CHILD.pane });
      f.fam(CHILD.pid, ["child-session", id], { FAMILY_POLL_TRIES: "1" });
      record = true;
    };
    let opener = OPENER as { pid: number; pane: string; name: string };
    if (row === "S1") f.chat(CHILD.pane, CHILD.pid, "bash -l", CHILD.name);
    if (row === "S2") openFromPane(null);
    if (row === "S3") openFromPane(12);
    if (row === "S4") {
      // The opener is a background chat: no pane, pane-less launch record, build opened in its line's tab.
      f.paneless(300, "bgparent", { kind: "bg", entrypoint: "cli", jobId: "bgp" });
      opener = { pid: 300, pane: "", name: "bgparent" };
      const id = f.fam(300, ["launch"]).out;
      f.chat(CHILD.pane, CHILD.pid, `CLAUDE_PANE=1 NAVI_PARENT=none NAVI_LAUNCH=${id} bash -lc '/x/issue-window.sh run 12 demo opus'`, CHILD.name);
      f.fam(CHILD.pid, ["child", id, String(CHILD.pid)], { TMUX_PANE: CHILD.pane });
      f.fam(CHILD.pid, ["child-session", id], { FAMILY_POLL_TRIES: "1" });
      record = true;
    }
    if (row === "S5") {
      // family-bg.sh against the stub: it launches, "starts" the chat (its session file appears, as Claude's does a
      // moment after the daemon starts it), parses the job id and adopts.
      f.paneless(CHILD.pid, CHILD.name, { kind: "bg", entrypoint: "cli", jobId: "bgchild" });
      const r = f.fam(OPENER.pid, [], {}, [join(import.meta.dir, "family-bg.sh"), "--issue", "12", "--name", CHILD.name, "x"], { STUB_JOB: "bgchild" });
      record = r.code === 0;
      target = CHILD.name;
    }
    if (row === "S6") { f.paneless(CHILD.pid, CHILD.name, { kind: "bg", entrypoint: "cli", jobId: "bgjob" }, Date.now() - 60_000); target = CHILD.name; }
    if (row === "S7") { f.paneless(CHILD.pid, CHILD.name, { kind: "interactive", entrypoint: "sdk-py" }); target = CHILD.name; }
    childPid = CHILD.pid;

    const msg = f.fam(opener.pid, ["check", target, "message"]);
    const up = f.fam(childPid, ["parent"]);
    const ex = f.fam(opener.pid, ["check", target, "exit"]);
    // An outsider: the job seeker's own chat (%7, no launcher) on this child. Also the child → its parent message, through the check.
    f.chat("%7", 700, "bash -l", "outsider");
    const out1 = f.fam(700, ["check", target, "message"]), out2 = f.fam(700, ["check", target, "exit"]);
    f.setStatus(childPid, "busy");
    const busy = f.fam(opener.pid, ["check", target, "exit"]);
    const got: Record<Col, Want> = { record: yn(record), message: yn(msg.code === 0), parent: yn(up.code === 0), exit: yn(ex.code === 0), outsider: yn(out1.code === 0 || out2.code === 0), busy: yn(busy.code === 0) };
    const notes: Record<Col, string> = { record: "", message: msg.out || msg.err, parent: up.out || up.err, exit: ex.out || ex.err, outsider: out1.out || out2.out, busy: busy.out || busy.err };
    return COLS.map((col) => ({ row, col, want: EXPECT[row][col], got: got[col], pass: got[col] === EXPECT[row][col], note: notes[col] }));
  } finally { f.done(); }
}

export const fakeGrid = (): Cell[] => ROWS.flatMap(fakeRow);


// --- live ------------------------------------------------------------------------------
// Real chats on Haiku: pane chats in a private tmux server, `claude --bg` chats through family-bg.sh.
// family.ts runs as the chat it speaks for (FAMILY_SELF_PID) with a tmux shim aimed at the private
// server, since a Bash call here is under no family chat. S3, S4, S7 stay fake: an issue build needs
// GitHub, and a headless helper has no live start we can make cheaply.
export const LIVE_ROWS: Row[] = ["S1", "S2", "S5", "S6"];
const SOCK = "test-942";
const WT = join(import.meta.dir, "../..");
const sh = (argv: string[], env: Record<string, string> = {}) => {
  const p = Bun.spawnSync(argv, { env: { ...process.env, ...env }, stdout: "pipe", stderr: "pipe", cwd: WT });
  return { code: p.exitCode, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
};
const tm = (...a: string[]) => sh(["tmux", "-L", SOCK, ...a]);

function realSessions(): any[] {
  const out: any[] = [];
  const dir = join(process.env.HOME ?? "/home/joy", ".claude/sessions");
  for (const f of require("node:fs").readdirSync(dir)) {
    if (!/^\d+\.json$/.test(f)) continue;
    try { out.push(JSON.parse(require("node:fs").readFileSync(join(dir, f), "utf8"))); } catch { /* half-written */ }
  }
  return out;
}
async function waitFor<T>(what: string, fn: () => T | undefined | null | false, secs = 90): Promise<T> {
  for (let i = 0; i < secs; i++) { const v = fn(); if (v) return v; await Bun.sleep(1000); }
  throw new Error(`timed out waiting for ${what}`);
}

export async function liveGrid(log: (s: string) => void = () => {}): Promise<Cell[]> {
  const shim = mkdtempSync(join(tmpdir(), "navigator-grid-shim-"));
  writeFileSync(join(shim, "tmux"), `#!/bin/bash\nexec ${Bun.which("tmux")} -L ${SOCK} "$@"\n`);
  chmodSync(join(shim, "tmux"), 0o755);
  const famDir = mkdtempSync(join(tmpdir(), "navigator-grid-family-"));
  const jobs: string[] = [];
  const stamp = Date.now().toString(36);
  const nm = (x: string) => `g942-${x}-${stamp}`;
  const fam = (selfPid: number, args: string[]) => sh(["bun", SCRIPT, ...args], { PATH: `${shim}:${process.env.PATH}`, FAMILY_SELF_PID: String(selfPid), FAMILY_DIR: famDir, FAMILY_OPEN_CMD: "true" });
  const byName = (n: string) => realSessions().find((j) => j.name === n);
  const idle = (n: string) => { const j = byName(n); return j && j.status === "idle" ? j : null; };
  const cells: Cell[] = [];
  try {
    // A private server; burn pane ids past the real server's, so a test pane never shares an id with the job seeker's.
    tm("-f", "/dev/null", "new-session", "-d", "-s", "t", "-x", "200", "-y", "50", "sleep 3600");
    const realMax = Math.max(...sh(["tmux", "list-panes", "-a", "-F", "#{pane_id}"]).out.split("\n").map((x) => Number(x.slice(1))).filter((x) => !isNaN(x)), 0);
    for (;;) {
      const id = Number(tm("new-window", "-d", "-P", "-F", "#{pane_id}", "sleep 3600").out.slice(1));
      if (id > realMax + 2) break;
    }
    const open = (name: string, cmd: string) => tm("new-window", "-d", "-P", "-F", "#{pane_id}", cmd).out;
    const claude = (name: string) => `claude --model haiku --name ${name} 'reply with the word ok and stop'`;
    log("opener (S1: the job seeker's own pane chat)");
    const openerPane = open("opener", `CLAUDE_PANE=1 ${claude(nm("opener"))}`);
    const opener = await waitFor("opener idle", () => idle(nm("opener")));
    log("S2: new-window child");
    const id2 = fam(opener.pid, ["launch"]).out;
    const s2Pane = open("s2", `CLAUDE_PANE=1 CLAUDE_FROM=${openerPane} NAVI_LAUNCH=${id2} FAMILY_DIR=${famDir} bash -lc '${join(import.meta.dir, "family-launch.sh")} ${claude(nm("s2"))}; exec bash -l'`);
    const s2 = await waitFor("s2 idle", () => idle(nm("s2")));
    await Bun.sleep(3000); // the detached recorder writes the conversation id
    log("S5: claude --bg through family-bg.sh");
    const bg = sh([join(import.meta.dir, "family-bg.sh"), "--issue", "12", "--model", "haiku", "--name", nm("s5"), "reply with the word ok and stop"], { FAMILY_SELF_PID: String(opener.pid), FAMILY_DIR: famDir, PATH: `${shim}:${process.env.PATH}` });
    const j5 = bg.out.match(/backgrounded · (\w+)/)?.[1]; if (j5) jobs.push(j5);
    const s5 = await waitFor("s5 idle", () => idle(nm("s5")));
    log("S6: claude --bg by the job seeker");
    const o6 = sh(["claude", "--bg", "--model", "haiku", "--name", nm("s6"), "reply with the word ok and stop"]);
    const j6 = o6.out.match(/backgrounded · (\w+)/)?.[1]; if (j6) jobs.push(j6);
    const s6 = await waitFor("s6 idle", () => idle(nm("s6")));

    // A fresh chat can flip busy again a moment after its first idle (a hook, a late write): wait it out, twice, before judging.
    for (const n of ["opener", "s2", "s5", "s6"]) { await Bun.sleep(3000); await waitFor(`${n} idle again`, () => idle(nm(n))); }
    const record = (pid: number) => require("node:fs").readdirSync(famDir).some((f: string) => { try { const r = JSON.parse(require("node:fs").readFileSync(join(famDir, f), "utf8")); return r.child?.pid === pid; } catch { return false; } });
    // An idle child counts as a Clean stop only on an issue: S2 has none (D3), S5 was adopted on #12 and its Question
    // read is replaced by FAMILY_OPEN_CMD=true, which lists none.
    const row = (r: Row, openerPid: number, target: string, child: any) => {
      const msg = fam(openerPid, ["check", target, "message"]);
      const up = fam(child.pid, ["parent"]);
      const ex = fam(openerPid, ["check", target, "exit"]);
      const got: Partial<Record<Col, Want>> = { record: yn(record(child.pid)), message: yn(msg.code === 0), parent: yn(up.code === 0), exit: yn(ex.code === 0) };
      const notes: Partial<Record<Col, string>> = { record: "", message: msg.out || msg.err, parent: up.out || up.err, exit: ex.out || ex.err };
      for (const col of COLS.slice(0, 4)) cells.push({ row: r, col, want: EXPECT[r][col], got: got[col]!, pass: got[col] === EXPECT[r][col], note: notes[col]! });
    };
    row("S1", s6.pid, openerPane, opener);        // another chat reaching the job seeker's own chat
    row("S2", opener.pid, s2Pane, s2);
    row("S5", opener.pid, nm("s5"), s5);
    row("S6", opener.pid, nm("s6"), s6);
  } finally {
    for (const j of jobs) { sh(["claude", "stop", j]); sh(["claude", "rm", j]); log(`removed claude --bg ${j}`); }
    tm("kill-server");
    rmSync(shim, { recursive: true, force: true });
    rmSync(famDir, { recursive: true, force: true });
  }
  return cells;
}

export function table(cells: Cell[]): string {
  const sym = (c: Cell) => `${c.pass ? "✅" : "❌"} ${c.got === "yes" ? "allow" : "refuse"}`;
  const out = [`| Start way | ${COLS.join(" | ")} |`, `|---|${COLS.map(() => "---").join("|")}|`];
  for (const row of ROWS) out.push(`| ${row} ${ROW_NAMES[row]} | ${COLS.map((col) => sym(cells.find((c) => c.row === row && c.col === col)!)).join(" | ")} |`);
  return out.join("\n");
}

if (import.meta.main) {
  let cells = fakeGrid();
  if (process.argv.includes("--live")) {
    const live = await liveGrid((m) => console.error(`live: ${m}`));
    cells = cells.map((c) => live.find((l) => l.row === c.row && l.col === c.col) ?? c);
    console.log(`live rows: ${LIVE_ROWS.join(", ")}; fake only: ${ROWS.filter((r) => !LIVE_ROWS.includes(r)).join(", ")}`);
  }
  console.log(table(cells));
  const bad = cells.filter((c) => !c.pass);
  for (const c of bad) console.log(`fail ${c.row}/${c.col}: want ${c.want}, got ${c.got} · ${c.note}`);
  console.log(`${cells.length - bad.length}/${cells.length} cells pass (${process.argv.includes("--live") ? "live + fake records" : "fake records"})`);
  process.exit(bad.length ? 1 : 0);
}
