#!/usr/bin/env bun
// Parking box (#397): a pane above a Claude chat showing that chat's trail: A, the chat's purpose, on
// top, each detour under the line it came from, ◀ on the line the chat is on now. Built only from the
// chat's own conversation record (the 📍 lines in Claude's replies): no file of its own, nothing from
// GitHub or other chats. Its pane state (box pane, hidden) lives in tmux pane options on the chat pane.
// Installed as ~/.config/tmux/parking.ts (docs/vm-setup.md).
//
// 📍 lines, each at the start of a line in a reply, only in a reply where the trail changes:
//   📍 A: <name>                                            the chat's purpose
//   📍 detour <kind> <name> · from <ref> · paused at: <text>  a detour starts; "from" and "paused at" optional
//   📍 done <ref>                                           its task is done; the chat steps back to its parent
//   📍 back to <ref>                                        the chat goes back or switches to <ref>
// <kind>: 🐛 filed as an issue · 🔧 quick fix here · ❓ a question · ↗ handed to its own pane (done here once handed off)
// <name> may start with #<n>, shown as a link; <ref> is A, #<n> or the name.
//
//   parking.ts check     Stop and SessionStart hooks (JSON on stdin): open the box once the chat has a detour
//   parking.ts box <transcript> <chat pane> <chat pid>   the loop inside the box pane
//   parking.ts toggle <pane>    Ctrl+b P: hide or show the box of the chat holding <pane>
//   parking.ts render <transcript> <width>                  print the box once (tests)
import { closeSync, openSync, readSync, fstatSync, readFileSync } from "node:fs";

const REPO = "codeapplied/navigator";
const TICK_MS = 1_000;
const CALM_HIDE_MS = 10 * 60_000;
const FOLD_PAST = 10;
const KINDS = ["🐛", "🔧", "❓", "↗"];

// ---- the chat's record

export type Event = { line: string; at: number };

// Reads the 📍 lines Claude wrote, from byte `from` on; returns them and where the next read starts
// (a half-written last line waits for the next read).
export const readEvents = (path: string, from = 0): { events: Event[]; next: number } => {
  let fd: number;
  try {
    fd = openSync(path, "r");
  } catch {
    return { events: [], next: from };
  }
  try {
    const size = fstatSync(fd).size;
    if (size <= from) return { events: [], next: size < from ? 0 : from };
    const buf = Buffer.alloc(size - from);
    readSync(fd, buf, 0, buf.length, from);
    const text = buf.toString("utf8");
    const end = text.lastIndexOf("\n") + 1;
    const events: Event[] = [];
    for (const raw of text.slice(0, end).split("\n")) {
      if (!raw.includes("📍")) continue;
      let j: any;
      try {
        j = JSON.parse(raw);
      } catch {
        continue;
      }
      if (j.type !== "assistant") continue;
      const at = Date.parse(j.timestamp) || 0;
      for (const part of j.message?.content ?? []) {
        if (part.type !== "text") continue;
        for (const line of String(part.text).split("\n")) if (line.trimStart().startsWith("📍 ")) events.push({ line: line.trim(), at });
      }
    }
    return { events, next: from + Buffer.byteLength(text.slice(0, end)) };
  } finally {
    closeSync(fd);
  }
};

// ---- the trail

export type Node = { name: string; num?: number; kind?: string; parent?: Node; kids: Node[]; marked: boolean; paused?: string };
export type Trail = { root?: Node; nodes: Node[]; current?: Node; last: number };

const node = (name: string, kind?: string, parent?: Node): Node => {
  const m = name.match(/^#(\d+)\b\s*/);
  const n: Node = { name: m ? name.slice(m[0].length) : name, num: m ? Number(m[1]) : undefined, kind, parent, kids: [], marked: false };
  parent?.kids.push(n);
  return n;
};

export const build = (events: Event[]): Trail => {
  const t: Trail = { nodes: [], last: 0 };
  const find = (ref?: string) => {
    if (!ref) return undefined;
    ref = ref.trim();
    if (ref === "A") return t.root;
    const num = ref.match(/^#(\d+)/)?.[1];
    if (num) return t.nodes.find((n) => n.num === Number(num));
    const low = ref.toLowerCase();
    return t.nodes.find((n) => n.name.toLowerCase() === low) ?? t.nodes.find((n) => n.name.toLowerCase().startsWith(low));
  };
  const rootOf = (name: string) => {
    t.root = node(name);
    t.nodes.unshift(t.root);
    t.current ??= t.root;
    return t.root;
  };
  for (const { line, at } of events) {
    const body = line.replace(/^📍\s*/, "").replace(/`/g, "");
    let m: RegExpMatchArray | null;
    if ((m = body.match(/^A:\s*(.+)$/))) {
      if (t.root) Object.assign(t.root, node(m[1].trim()), { kids: t.root.kids });
      else rootOf(m[1].trim());
    } else if ((m = body.match(/^detour\s+(\S+)\s+(.+)$/))) {
      const kind = KINDS.includes(m[1]) ? m[1] : "🔧";
      const rest = KINDS.includes(m[1]) ? m[2] : `${m[1]} ${m[2]}`;
      const [name, ...opts] = rest.split(/\s+·\s+/);
      const from = opts.find((o) => o.startsWith("from "))?.slice(5);
      const paused = opts.find((o) => o.startsWith("paused at:"))?.slice(10).trim();
      const parent = find(from) ?? (from && !t.root ? rootOf(from) : t.current) ?? rootOf("A");
      if (paused) parent.paused = paused;
      const n = node(name.trim(), kind, parent);
      t.nodes.push(n);
      if (kind === "↗") n.marked = true;
      else t.current = n;
    } else if ((m = body.match(/^done\s+(.+)$/))) {
      const n = find(m[1]);
      if (n && n !== t.root) {
        n.marked = true;
        for (let c = t.current; c; c = c.parent) if (c === n) t.current = n.parent;
      }
    } else if ((m = body.match(/^back to\s+(.+)$/))) {
      const n = find(m[1]);
      if (n) t.current = n;
    } else continue;
    t.last = at;
  }
  return t;
};

// Done: its task is done in this chat and so is every child's (#397: a parent waits for its children).
export const isDone = (n: Node): boolean => n.marked && n.kids.every(isDone);
const detours = (t: Trail) => t.nodes.filter((n) => n !== t.root);
export const calm = (t: Trail) => !!t.root && t.current === t.root && detours(t).length > 0 && detours(t).every(isDone);
export const shouldShow = (t: Trail, now = Date.now()) => detours(t).length > 0 && !(calm(t) && now - t.last > CALM_HIDE_MS);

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
const R = "\x1b[0m";
const DONE = "\x1b[9;2m";
const DIM = "\x1b[2m";
const AMBER = "\x1b[38;2;230;200;60m";
const GREEN = "\x1b[38;2;80;200;120m";
const link = (n: number) => `\x1b]8;;https://github.com/${REPO}/issues/${n}\x1b\\#${n}\x1b]8;;\x1b\\`;
const ref = (n: Node) => (n.num ? `#${n.num}` : cut(n.name, 24));

type Line = { plain: string; body: string; style?: string; here?: boolean };

const rowOf = (n: Node, depth: number, t: Trail): Line => {
  const lead = depth === 0 ? "A  " : "  ".repeat(depth - 1) + "└ " + (n.kind ? n.kind + " " : "");
  const num = n.num ? `#${n.num} ` : "";
  return {
    plain: lead + num + n.name,
    body: lead + (n.num ? link(n.num) + " " : "") + n.name,
    style: depth > 0 && isDone(n) ? DONE : undefined,
    here: n === t.current,
  };
};

// The box as lines, the last one without a newline (a pane sized to its content would scroll its top away).
export const render = (t: Trail, cols: number): string[] => {
  const inner = Math.max(10, cols - 4);
  const all = detours(t);
  const done = all.filter(isDone).length;
  const lines: Line[] = [];
  let head: string;
  if (calm(t)) {
    head = `─ 📋 Parking lot · ${GREEN}✓ ${all.length} detour${all.length === 1 ? "" : "s"} done, back on A${R} `;
    lines.push({ ...rowOf(t.root!, 0, t), style: DIM });
  } else {
    head = `─ 📋 Parking lot · ${all.length} detour${all.length === 1 ? "" : "s"} · ${done} done `;
    const walk = (n: Node, depth: number) => {
      lines.push(rowOf(n, depth, t));
      if (n.paused && n !== t.current && !isDone(n)) {
        const pad = depth === 0 ? "   " : "  ".repeat(depth) + "  ";
        const p = `${pad}⏸ paused at: ${n.paused}`;
        lines.push({ plain: p, body: p, style: DIM });
      }
      for (const k of n.kids) walk(k, depth + 1);
    };
    if (t.root) walk(t.root, 0);
    if (lines.length > FOLD_PAST + 1) {
      const holdsCurrent = (n: Node): boolean => n === t.current || n.kids.some(holdsCurrent);
      const groups = t.root!.kids.filter((k) => isDone(k) && !holdsCurrent(k));
      if (groups.length) {
        const keep: Line[] = [];
        const folded = new Set<Node>();
        const mark = (n: Node) => (folded.add(n), n.kids.forEach(mark));
        groups.forEach(mark);
        lines.length = 0;
        lines.push(rowOf(t.root!, 0, t));
        const f = `└ ✓ ${groups.length} done: ${groups.map(ref).join(" ")}`;
        lines.push({ plain: f, body: f, style: DONE });
        const walk2 = (n: Node, depth: number) => {
          for (const k of n.kids) {
            if (folded.has(k)) continue;
            keep.push(rowOf(k, depth + 1, t));
            if (k.paused && k !== t.current && !isDone(k)) {
              const p = `${"  ".repeat(depth + 1)}  ⏸ paused at: ${k.paused}`;
              keep.push({ plain: p, body: p, style: DIM });
            }
            walk2(k, depth + 1);
          }
        };
        walk2(t.root!, 0);
        lines.push(...keep);
      }
    }
  }
  const headPlain = head.replace(/\x1b\[[0-9;]*m/g, "");
  if (width(headPlain) > cols - 2) head = cut(headPlain, cols - 2); // too narrow: no colour
  const out = ["╭" + head + "─".repeat(Math.max(0, cols - 2 - width(head.replace(/\x1b\[[0-9;]*m/g, "")))) + "╮"];
  for (const l of lines) {
    let plain = l.plain;
    let body = l.body;
    if (width(plain) > inner) body = plain = cut(plain, inner); // a cut row loses its link
    const gap = " ".repeat(inner - width(plain));
    const right = l.here ? `${AMBER}◀${R}` : "│";
    out.push(`│ ${l.style ?? ""}${body}${gap}${l.style ? R : ""} ${right}`);
  }
  const back: string[] = [];
  if (!calm(t)) for (let c = t.current?.parent; c; c = c.parent) back.push(c === t.root ? `A ${ref(c)}` : ref(c));
  const foot = back.length ? cut(`─ ↩ when done: ${back.join(" → ")} `, cols - 2) : "";
  out.push("╰" + (foot ? GREEN + foot + R : "") + "─".repeat(Math.max(0, cols - 2 - width(foot))) + "╯");
  return out;
};

// ---- tmux

const tmux = (...args: string[]) => {
  const p = Bun.spawnSync(["tmux", ...args], { stdin: "ignore", stdout: "pipe", stderr: "pipe" }); // the box pane's keys stay with the box
  return p.exitCode === 0 ? p.stdout.toString().trim() : null;
};
const opt = (pane: string, name: string) => tmux("display", "-p", "-t", pane, `#{${name}}`) ?? "";
const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e: any) {
    return e.code === "EPERM";
  }
};
const boxOf = (chat: string) => {
  const box = opt(chat, "@parking-box");
  return box && opt(box, "@parking-chat") === chat ? box : null;
};

const openBox = (chat: string, transcript: string, pid: number) => {
  if (opt(chat, "@parking-hidden") === "1" || boxOf(chat)) return;
  const box = tmux("split-window", "-v", "-b", "-d", "-l", "3", "-t", chat, "-P", "-F", "#{pane_id}",
    "env", "CLAUDE_PANE=1", process.execPath, import.meta.path, "box", transcript, chat, String(pid));
  if (!box) return;
  tmux("set", "-p", "-t", box, "@parking-chat", chat);
  tmux("set", "-p", "-t", box, "pane-border-format", "#(~/.config/tmux/usage-strip.sh)");
  tmux("set", "-p", "-t", chat, "@parking-box", box);
};

// ---- the box loop

const boxLoop = (transcript: string, chat: string, pid: number) => {
  const me = process.env.TMUX_PANE;
  const out = process.stdout;
  let events: Event[] = [];
  let next = 0;
  out.write("\x1b[?25l");
  const quit = () => (out.write("\x1b[?25h"), process.exit(0));
  const draw = () => {
    if (!alive(pid) || opt(chat, "@parking-hidden") === "1") quit();
    const r = readEvents(transcript, next);
    if (r.next < next) events = []; // the record was rewritten: read it again
    events.push(...r.events);
    next = r.next;
    const t = build(events);
    if (!shouldShow(t)) quit(); // calm for 10 minutes: the next detour opens it again
    const [w, h] = (me && tmux("display", "-p", "-t", me, "#{pane_width} #{pane_height}")?.split(" ").map(Number)) || [out.columns || 80, 0];
    const lines = render(t, w);
    if (me && h !== lines.length) tmux("resize-pane", "-t", me, "-y", String(lines.length));
    out.write("\x1b[H\x1b[2J" + lines.join("\r\n"));
  };
  process.on("SIGWINCH", draw);
  process.on("SIGTERM", quit);
  draw();
  setInterval(draw, TICK_MS);
};

// The Claude process above this hook: its pid tells the box when the chat has ended.
const claudePid = () => {
  if (process.env.CLAUDE_PID) return Number(process.env.CLAUDE_PID);
  let pid = process.ppid;
  for (let i = 0; i < 6 && pid > 1; i++) {
    try {
      const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
      if (/\((claude|\d+\.\d+\.\d+)\)/.test(stat)) return pid; // Claude names its process by its version (2.1.292)
      pid = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
    } catch {
      break;
    }
  }
  return undefined;
};

// The chat's pane: TMUX_PANE when the hook has it, else the pane whose own process is an ancestor of
// the Claude process (Claude can run on an inner terminal of its own, a few processes below the pane).
const parentOf = (pid: number) => {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
  } catch {
    return 0;
  }
};
const chatPane = (pid: number) => {
  if (process.env.TMUX_PANE) return process.env.TMUX_PANE;
  const panes = new Map<number, string>();
  for (const line of (tmux("list-panes", "-a", "-F", "#{pane_pid} #{pane_id}") ?? "").split("\n")) {
    const [p, id] = line.split(" ");
    if (id) panes.set(Number(p), id);
  }
  for (let p = pid, i = 0; p > 1 && i < 12; p = parentOf(p), i++) if (panes.has(p)) return panes.get(p);
  return undefined;
};

// ---- commands

const main = async (argv: string[]) => {
  const [cmd, ...args] = argv;
  if (cmd === "check" || cmd === "resume") {
    let input: any = {};
    try {
      input = JSON.parse(await Bun.stdin.text());
    } catch {}
    const pid = claudePid();
    const chat = pid && chatPane(pid);
    if (!chat || !pid || !input.transcript_path) return;
    tmux("set", "-p", "-t", chat, "@parking-transcript", input.transcript_path);
    tmux("set", "-p", "-t", chat, "@parking-pid", String(pid));
    if (shouldShow(build(readEvents(input.transcript_path).events))) openBox(chat, input.transcript_path, pid);
  } else if (cmd === "box") {
    boxLoop(args[0], args[1], Number(args[2]));
  } else if (cmd === "toggle") {
    const chat = opt(args[0], "@parking-chat") || args[0];
    const box = boxOf(chat);
    if (box) {
      tmux("set", "-p", "-t", chat, "@parking-hidden", "1");
      tmux("kill-pane", "-t", box);
      return;
    }
    tmux("set", "-p", "-u", "-t", chat, "@parking-hidden");
    const transcript = opt(chat, "@parking-transcript");
    const pid = Number(opt(chat, "@parking-pid"));
    if (!transcript || !pid || !alive(pid) || !shouldShow(build(readEvents(transcript).events)))
      return void tmux("display-message", "Parking lot: no detour in this chat yet");
    openBox(chat, transcript, pid);
  } else if (cmd === "render") {
    console.log(render(build(readEvents(args[0]).events), Number(args[1] ?? 80)).join("\n"));
  } else {
    console.error("usage: parking.ts check|box|toggle|render (see the head of this file)");
    process.exit(2);
  }
};

if (import.meta.main) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`parking: ${e.message}`);
    process.exit(1);
  });
}
