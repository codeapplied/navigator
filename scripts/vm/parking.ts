#!/usr/bin/env bun
// Parking box (#397): a pane above each Claude chat that has parked something (#394), listing the
// parked items oldest first, crossed out when their issue closes. One file per chat holds the list
// (~/.claude/state/parking/<session id>.json); GitHub holds titles, times and closed state.
// Installed as ~/.config/tmux/parking.ts (docs/vm-setup.md).
//
// Claude, inside its chat (session from CLAUDE_CODE_SESSION_ID, pane from TMUX_PANE):
//   parking.ts add <n> [--parent <m>] [--where chat|pane|board]   park an issue; opens the box
//   parking.ts note <text>                                        a note with no issue yet ("park: …")
//   parking.ts next <n>                                           star it as next ("next: #n")
//   parking.ts where <n> chat|pane|board                          where it is being dealt with
//   parking.ts drop <n> | drop note <k>                           take a row off (k counts from 1)
// tmux and hooks:
//   parking.ts box <session>     the loop running inside the box pane
//   parking.ts toggle <pane>     Ctrl+b P: hide or show the box of the chat holding <pane>
//   parking.ts jump <pane>       Ctrl+b j: go to the pane running that chat's parked item
//   parking.ts resume            SessionStart hook: `claude --resume` brings the box back
//   parking.ts render <session> <width>   print the box once (tests)
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const DIR = process.env.PARKING_DIR ?? join(homedir(), ".claude/state/parking");
const GH_APP = process.env.PARKING_GH ?? join(homedir(), ".local/bin/gh-app");
const BUN = process.execPath;
const SELF = import.meta.path;
const REPO = ["codeapplied", "navigator"];
const GH_EVERY_MS = 60_000;
const TICK_MS = 2_000;
const FOLD_PAST = 10;

export type Where = "chat" | "pane" | "board";
export type Item = { n?: number; note?: string; parent?: number; where: Where; star?: boolean; added: string };
export type State = { session: string; chatPane?: string; chatPid?: number; boxPane?: string; hidden?: boolean; items: Item[] };
export type Issue = { number: number; title: string; state: string; createdAt: string; closedAt: string | null; subs?: Issue[] };
export type GhCache = { at: number; issues: Record<string, Issue> };

// ---- the per-chat file

const file = (session: string) => join(DIR, `${session}.json`);
const ghFile = (session: string) => join(DIR, `${session}.gh.json`);

const writeJson = (path: string, data: unknown) => {
  mkdirSync(DIR, { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 1));
  renameSync(tmp, path); // whole file or nothing, so the box never reads half a list
};
const readJson = <T>(path: string): T | null => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
};
export const load = (session: string): State => readJson<State>(file(session)) ?? { session, items: [] };
export const save = (s: State) => writeJson(file(s.session), s);
const loadGh = (session: string): GhCache => readJson<GhCache>(ghFile(session)) ?? { at: 0, issues: {} };

// ---- rows

export type Row = {
  kind: "issue" | "note" | "fold" | "add";
  depth: number;
  n?: number;
  text: string;
  where?: string;
  times?: string;
  status: "done" | "running" | "waiting";
  star?: boolean;
  note?: number; // index among notes, for drop
  parent?: number;
};

const IST_MS = 5.5 * 3600 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const ist = (iso: string, now: Date) => {
  const d = new Date(new Date(iso).getTime() + IST_MS);
  const today = new Date(now.getTime() + IST_MS);
  if (d.toISOString().slice(0, 10) === today.toISOString().slice(0, 10)) return d.toISOString().slice(11, 16);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
};

export const buildRows = (s: State, gh: Record<string, Issue>, running: Set<number>, now: Date): Row[] => {
  const issueRow = (n: number, depth: number, where: Where, star?: boolean, parent?: number): Row => {
    const g = gh[n];
    const done = g?.state === "CLOSED";
    const run = !done && running.has(n);
    return {
      kind: "issue",
      depth,
      n,
      text: g?.title ?? "…",
      where: run ? "pane" : where === "chat" ? "this chat" : where,
      times: g ? `${ist(g.createdAt, now)}→${g.closedAt ? ist(g.closedAt, now) : ""}` : "",
      status: done ? "done" : run ? "running" : "waiting",
      star,
      parent,
    };
  };
  const parked = new Set(s.items.filter((i) => i.n).map((i) => i.n!));
  const groups: Row[][] = [];
  let noteK = 0;
  for (const it of s.items) {
    if (it.note !== undefined) {
      noteK++;
      groups.push([{ kind: "note", depth: 0, text: `✎ ${it.note}`, times: ist(it.added, now), status: "waiting", star: it.star, note: noteK }]);
      continue;
    }
    if (it.parent && parked.has(it.parent)) continue; // shown under its parent
    const group = [issueRow(it.n!, 0, it.where, it.star)];
    const kids = new Set<number>();
    for (const c of s.items) if (c.n && c.parent === it.n) kids.add(c.n), group.push(issueRow(c.n, 1, c.where, c.star, it.n));
    for (const sub of gh[it.n!]?.subs ?? []) if (!kids.has(sub.number) && !parked.has(sub.number)) group.push(issueRow(sub.number, 1, "board", false, it.n));
    groups.push(group);
  }
  let rows = groups.flat();
  if (rows.length > FOLD_PAST) {
    const done = groups.filter((g) => g.every((r) => r.status === "done"));
    if (done.length) {
      const fold: Row = { kind: "fold", depth: 0, text: `✓ ${done.length} done: ${done.map((g) => `#${g[0].n}`).join(" ")}`, status: "done" };
      rows = [fold, ...groups.filter((g) => !done.includes(g)).flat()];
    }
  }
  return [...rows, { kind: "add", depth: 0, text: "＋ add a note", status: "waiting" }];
};

// ---- drawing

const width = (s: string) => Bun.stringWidth(s);
const seg = new Intl.Segmenter();
export const cut = (s: string, w: number) => {
  if (width(s) <= w) return s;
  let out = "";
  for (const { segment } of seg.segment(s)) {
    if (width(out + segment) > w - 1) break;
    out += segment;
  }
  return out + "…";
};
const pad = (s: string, w: number) => s + " ".repeat(Math.max(0, w - width(s)));
const link = (n: number) => `\x1b]8;;https://github.com/${REPO.join("/")}/issues/${n}\x1b\\#${n}\x1b]8;;\x1b\\`;
const STYLE = { done: "\x1b[9;2m", running: "\x1b[1;32m", waiting: "" };
const RESET = "\x1b[0m";

export type View = { selected?: number; prompt?: string };

// The box as lines, no final newline (a pane sized to its content would scroll its top line away).
export const render = (rows: Row[], cols: number, view: View = {}): string[] => {
  const inner = Math.max(10, cols - 4);
  const issues = rows.filter((r) => r.kind === "issue" || r.kind === "note");
  const count = (st: string) => rows.filter((r) => r.kind === "issue" && r.status === st).length;
  const foldN = rows.find((r) => r.kind === "fold")?.text.match(/✓ (\d+)/)?.[1];
  const done = count("done") + (foldN ? Number(foldN) : 0);
  const head = `─ 📋 Parking lot · ${issues.length + (foldN ? Number(foldN) : 0)} parked · ${done} done · ${count("running")} running `;
  const top = "╭" + cut(head, cols - 2) + "─".repeat(Math.max(0, cols - 2 - width(cut(head, cols - 2)))) + "╮";
  const whereW = Math.max(0, ...rows.map((r) => width(r.where ?? "")));
  const timesW = Math.max(0, ...rows.map((r) => width(r.times ?? "")));
  const rightW = (whereW ? whereW + 2 : 0) + timesW;
  const lines = [top];
  rows.forEach((r, i) => {
    const lead = (r.depth ? "└ " : "") + (r.star ? "★ " : "");
    let left: string;
    let body: string;
    if (r.kind === "add" && view.prompt !== undefined) {
      left = body = cut(`✎ ${view.prompt}▏`, inner);
    } else if (r.kind === "issue") {
      const num = `#${r.n}`;
      const title = cut(r.text, Math.max(1, inner - rightW - 2 - width(lead + num) - 1));
      left = `${lead}${num} ${title}`;
      body = `${lead}${link(r.n!)} ${title}`;
    } else {
      left = body = lead + cut(r.text, Math.max(1, inner - (r.kind === "note" ? rightW + 2 : 0) - width(lead)));
    }
    const right = r.kind === "issue" || r.kind === "note" ? (whereW ? pad(r.where ?? "", whereW) + "  " : "") + pad(r.times ?? "", timesW) : "";
    const gap = " ".repeat(Math.max(1, inner - width(left) - width(right)));
    const style = (view.selected === i ? "\x1b[7m" : "") + STYLE[r.status];
    lines.push(`│ ${style}${body}${gap}${right}${style ? RESET : ""} │`);
  });
  lines.push("╰" + "─".repeat(cols - 2) + "╯");
  return lines;
};

// ---- tmux

const tmux = (...args: string[]) => {
  const p = Bun.spawnSync(["tmux", ...args], { stdin: "ignore", stdout: "pipe", stderr: "pipe" }); // the box pane's keys stay with the box
  return p.exitCode === 0 ? p.stdout.toString().trim() : null;
};
const alive = (pid?: number) => {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e: any) {
    return e.code === "EPERM";
  }
};
const boxAlive = (s: State) => !!s.boxPane && tmux("display", "-p", "-t", s.boxPane, "#{@parking}") === s.session;

// Issue numbers whose worktree (issue-<n>-*) is some pane's folder: that item is running.
export const runningFrom = (paths: string[]) => {
  const out = new Map<number, string>();
  for (const line of paths) {
    const [pane, path] = [line.slice(0, line.indexOf(" ")), line.slice(line.indexOf(" ") + 1)];
    const m = path.match(/\/worktrees\/issue-(\d+)-[^/]*(\/|$)/);
    if (m && !out.has(+m[1])) out.set(+m[1], pane);
  }
  return out;
};
const runningPanes = () => runningFrom((tmux("list-panes", "-a", "-F", "#{pane_id} #{pane_current_path}") ?? "").split("\n").filter(Boolean));

const openBox = (s: State) => {
  if (s.hidden || !s.chatPane || !s.items.length || boxAlive(s)) return;
  const pane = tmux("split-window", "-v", "-b", "-d", "-l", "3", "-t", s.chatPane, "-P", "-F", "#{pane_id}",
    "env", "CLAUDE_PANE=1", `PARKING_DIR=${DIR}`, `PARKING_GH=${GH_APP}`, BUN, SELF, "box", s.session);
  if (!pane) return;
  tmux("set", "-p", "-t", pane, "@parking", s.session);
  tmux("set", "-p", "-t", pane, "pane-border-format", "#(~/.config/tmux/usage-strip.sh)");
  s.boxPane = pane;
  save(s);
};

// ---- GitHub

export const ghQuery = (ns: number[]) =>
  `{repository(owner:"${REPO[0]}",name:"${REPO[1]}"){${ns
    .map((n) => `i${n}:issue(number:${n}){number title state createdAt closedAt subIssues(first:20){nodes{number title state createdAt closedAt}}}`)
    .join(" ")}}}`;

const fetchGh = async (s: State) => {
  const ns = [...new Set(s.items.filter((i) => i.n).map((i) => i.n!))];
  if (!ns.length) return;
  const p = Bun.spawn([GH_APP, "gh", "api", "graphql", "-f", `query=${ghQuery(ns)}`], { stdout: "pipe", stderr: "ignore" });
  const out = await new Response(p.stdout).text();
  if ((await p.exited) !== 0) return;
  const repo = JSON.parse(out)?.data?.repository ?? {};
  const issues: Record<string, Issue> = {};
  for (const v of Object.values<any>(repo)) {
    if (!v) continue;
    issues[v.number] = { ...v, subs: v.subIssues?.nodes ?? [] };
    for (const sub of v.subIssues?.nodes ?? []) issues[sub.number] ??= sub;
  }
  writeJson(ghFile(s.session), { at: Date.now(), issues });
};

// ---- the box loop

// Splits what the terminal sent into keys and left clicks; a sequence cut off at the end waits in
// keys.rest for the next chunk, unless flush says it was a lone Esc.
export const keys = Object.assign(
  (s: string, flush = false) => {
    const out: { key?: string; click?: number }[] = [];
    let i = 0;
    while (i < s.length) {
      if (s[i] !== "\x1b") {
        const ch = String.fromCodePoint(s.codePointAt(i)!);
        out.push({ key: ch });
        i += ch.length;
        continue;
      }
      const m = s.slice(i).match(/^\x1b\[<(\d+);(\d+);(\d+)([Mm])|^\x1b\[[0-9;]*[A-Za-z~]|^\x1bO[A-Za-z]/);
      if (m) {
        if (m[1] !== undefined) {
          if (m[4] === "M" && m[1] === "0") out.push({ click: Number(m[3]) });
        } else out.push({ key: m[0] });
        i += m[0].length;
      } else if (!flush && /^\x1b(\[[0-9;<]*|O)?$/.test(s.slice(i))) break;
      else (out.push({ key: "\x1b" }), i++);
    }
    keys.rest = s.slice(i);
    return out;
  },
  { rest: "" },
);

const boxLoop = (session: string) => {
  const me = process.env.TMUX_PANE;
  const out = process.stdout;
  const view: View = {};
  let rows: Row[] = [];
  let tried = 0; // last GitHub attempt, failed or not: a failure waits its turn too
  out.write("\x1b[?25l\x1b[?1000h\x1b[?1006h"); // cursor off, mouse clicks on (SGR form)
  const quit = () => (out.write("\x1b[?1000l\x1b[?1006l\x1b[?25h"), process.exit(0));
  const toChat = () => {
    const s = load(session);
    if (s.chatPane) tmux("select-pane", "-t", s.chatPane);
  };
  const draw = () => {
    const s = load(session);
    if (!alive(s.chatPid) || s.hidden || !s.items.length) quit();
    const gh = loadGh(session);
    if (Date.now() - Math.max(gh.at, tried) > GH_EVERY_MS) {
      tried = Date.now();
      fetchGh(s).then(draw, () => {});
    }
    rows = buildRows(s, gh.issues, new Set(runningPanes().keys()), new Date());
    const [w, h] = (me && tmux("display", "-p", "-t", me, "#{pane_width} #{pane_height}")?.split(" ").map(Number)) || [out.columns || 80, 0];
    const lines = render(rows, w, view);
    if (me && h !== lines.length) tmux("resize-pane", "-t", me, "-y", String(lines.length));
    out.write("\x1b[H\x1b[2J" + lines.join("\r\n"));
  };
  const edit = (fn: (s: State) => void) => {
    const s = load(session);
    fn(s);
    save(s);
    draw();
  };
  const star = (r?: Row) => {
    if (!r || (r.kind !== "issue" && r.kind !== "note")) return;
    edit((s) => {
      const target = r.kind === "issue" ? s.items.find((i) => i.n === r.n) : s.items.filter((i) => i.note !== undefined)[r.note! - 1];
      const on = !target?.star;
      for (const i of s.items) delete i.star;
      if (target && on) target.star = true;
      else if (!target && r.kind === "issue" && on) s.items.push({ n: r.n, parent: r.parent, where: "board", star: true, added: new Date().toISOString() }); // a sub-issue from GitHub
    });
  };
  const onKey = (k: string) => {
    if (view.prompt !== undefined) {
      if (k === "\r") {
        const note = view.prompt.trim();
        delete view.prompt, delete view.selected;
        if (note) edit((s) => s.items.push({ note, where: "chat", added: new Date().toISOString() }));
        toChat();
      } else if (k === "\x1b") (delete view.prompt, delete view.selected, toChat());
      else if (k === "\x7f") view.prompt = view.prompt.slice(0, -1);
      else if (k >= " ") view.prompt += k;
      return draw();
    }
    if (k === "*") star(rows[view.selected ?? -1]);
    else if (k === "\x1b[A") view.selected = Math.max(0, (view.selected ?? rows.length) - 1);
    else if (k === "\x1b[B") view.selected = Math.min(rows.length - 1, (view.selected ?? -1) + 1);
    else if (k === "n") view.prompt = "";
    else if (k === "j") jump(load(session), rows[view.selected ?? -1]?.n);
    else if (k === "h") edit((s) => (s.hidden = true));
    else if (k === "x" && rows[view.selected ?? -1]?.kind === "note") {
      const k = rows[view.selected!].note!;
      delete view.selected;
      edit((s) => {
        const gone = s.items.filter((i) => i.note !== undefined)[k - 1];
        s.items = s.items.filter((i) => i !== gone);
      });
    } else if (k === "\x1b") (delete view.selected, toChat());
    draw();
  };
  const onClick = (y: number) => {
    const r = rows[y - 2]; // line 1 is the top edge
    if (!r) return;
    view.selected = y - 2;
    if (r.kind === "add") view.prompt = "";
    draw();
  };
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  let pending = "";
  let escTimer: Timer | undefined;
  const feed = (flush = false) => {
    clearTimeout(escTimer);
    for (const t of keys(pending, flush)) {
      if (t.click) onClick(t.click);
      else if (t.key === "\x03") quit();
      else if (t.key) onKey(t.key === "\n" ? "\r" : t.key);
    }
    pending = keys.rest;
    if (pending) escTimer = setTimeout(() => feed(true), 50); // a lone Esc
  };
  process.stdin.on("data", (buf: Buffer) => ((pending += buf.toString()), feed()));
  process.stdin.resume();
  process.on("SIGWINCH", draw);
  process.on("SIGTERM", quit);
  draw();
  setInterval(draw, TICK_MS);
};

const jump = (s: State, n?: number) => {
  const run = runningPanes();
  const order = [n, s.items.find((i) => i.star)?.n, ...s.items.map((i) => i.n)];
  const pick = order.find((x) => x && run.has(x));
  if (!pick) return tmux("display-message", "Parking lot: nothing parked is running in a pane");
  const pane = run.get(pick)!;
  tmux("select-window", "-t", pane);
  tmux("select-pane", "-t", pane);
};

// The chat whose pane (or box pane) is <pane>.
const stateFor = (pane: string) => {
  if (!existsSync(DIR)) return null;
  for (const f of readdirSync(DIR)) {
    if (!f.endsWith(".json") || f.endsWith(".gh.json")) continue;
    const s = readJson<State>(join(DIR, f));
    if (s && (s.chatPane === pane || s.boxPane === pane) && alive(s.chatPid)) return s;
  }
  return null;
};

// The Claude process above this hook: its pid tells the box when the chat has ended.
const claudePid = () => {
  if (process.env.CLAUDE_PID) return Number(process.env.CLAUDE_PID);
  let pid = process.ppid;
  for (let i = 0; i < 6 && pid > 1; i++) {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      if (stat.includes("(claude)")) return pid;
      pid = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
    } catch {
      break;
    }
  }
  return undefined;
};

// ---- commands

const WHERES = ["chat", "pane", "board"];
const chat = () => {
  const session = process.env.CLAUDE_CODE_SESSION_ID;
  if (!session) throw new Error("no CLAUDE_CODE_SESSION_ID: run this from a Claude chat");
  const s = load(session);
  if (process.env.TMUX_PANE) s.chatPane = process.env.TMUX_PANE;
  s.chatPid = claudePid() ?? s.chatPid;
  return s;
};
const num = (v?: string) => {
  const n = Number(String(v ?? "").replace(/^#/, ""));
  if (!Number.isInteger(n) || n < 1) throw new Error(`not an issue number: ${v}`);
  return n;
};
const flag = (args: string[], name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const main = async (argv: string[]) => {
  const [cmd, ...args] = argv;
  if (cmd === "add") {
    const s = chat();
    const n = num(args[0]);
    const where = (flag(args, "--where") ?? "board") as Where;
    if (!WHERES.includes(where)) throw new Error(`--where is chat, pane or board`);
    const parent = flag(args, "--parent") ? num(flag(args, "--parent")) : undefined;
    const old = s.items.find((i) => i.n === n);
    if (old) Object.assign(old, { where, ...(parent ? { parent } : {}) });
    else s.items.push({ n, ...(parent ? { parent } : {}), where, added: new Date().toISOString() });
    save(s);
    openBox(s);
    console.log(`parked #${n} (${s.items.length} in this chat's lot)`);
  } else if (cmd === "note") {
    const note = args.join(" ").trim();
    if (!note) throw new Error("usage: note <text>");
    const s = chat();
    s.items.push({ note, where: "chat", added: new Date().toISOString() });
    save(s);
    openBox(s);
    console.log(`noted: ${note}`);
  } else if (cmd === "next") {
    const s = chat();
    const n = num(args[0]);
    for (const i of s.items) delete i.star;
    const it = s.items.find((i) => i.n === n);
    if (it) it.star = true;
    else s.items.push({ n, where: "board", star: true, added: new Date().toISOString() });
    save(s);
    openBox(s);
    console.log(`#${n} is next`);
  } else if (cmd === "where") {
    const s = chat();
    const n = num(args[0]);
    if (!WHERES.includes(args[1])) throw new Error("usage: where <n> chat|pane|board");
    const it = s.items.find((i) => i.n === n);
    if (!it) throw new Error(`#${n} is not parked in this chat`);
    it.where = args[1] as Where;
    save(s);
  } else if (cmd === "drop") {
    const s = chat();
    if (args[0] === "note") {
      const k = num(args[1]);
      const notes = s.items.filter((i) => i.note !== undefined);
      if (!notes[k - 1]) throw new Error(`no note ${k}`);
      s.items = s.items.filter((i) => i !== notes[k - 1]);
    } else {
      const n = num(args[0]);
      s.items = s.items.filter((i) => i.n !== n);
    }
    save(s);
  } else if (cmd === "box") {
    boxLoop(args[0]);
  } else if (cmd === "toggle") {
    const s = stateFor(args[0]);
    if (!s) return void tmux("display-message", "Parking lot: nothing parked in this chat");
    if (boxAlive(s)) {
      s.hidden = true;
      save(s);
      tmux("kill-pane", "-t", s.boxPane!);
    } else {
      s.hidden = false;
      save(s);
      openBox(s);
    }
  } else if (cmd === "jump") {
    const s = stateFor(args[0]);
    if (!s) return void tmux("display-message", "Parking lot: nothing parked in this chat");
    jump(s);
  } else if (cmd === "resume") {
    const input = readJson<any>("/dev/stdin") ?? {};
    if (!input.session_id || !existsSync(file(input.session_id))) return;
    const s = load(input.session_id);
    if (process.env.TMUX_PANE) s.chatPane = process.env.TMUX_PANE;
    s.chatPid = claudePid() ?? s.chatPid;
    delete s.boxPane;
    save(s);
    openBox(s);
  } else if (cmd === "render") {
    const s = load(args[0]);
    console.log(render(buildRows(s, loadGh(args[0]).issues, new Set(runningPanes().keys()), new Date()), Number(args[1] ?? 80)).join("\n"));
  } else {
    console.error("usage: parking.ts add|note|next|where|drop|box|toggle|jump|resume|render (see the head of this file)");
    process.exit(2);
  }
};

if (import.meta.main) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`parking: ${e.message}`);
    process.exit(1);
  });
}
