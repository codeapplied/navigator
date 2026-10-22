// Work map (#521): Ctrl+b W opens a tmux pop-up showing every worktree with the tabs, windows, panes
// and Claude chats working in it, or (Tab) every tab with the worktree each pane is in. ↑↓ move,
// Enter jumps to the pane, Esc closes. It only looks: closing and removing stay in #519 (decision 3).
//
//   bun workmap.ts open <client>    Ctrl+b W: opens the pop-up on that tmux client
//   bun workmap.ts popup <client>   what runs inside it, redrawn every 2 s; Enter switches <client>
//   bun workmap.ts print [tab]      the map once, as text, for a chat or a test
//
// Built on worktrees.ts (decision 1): the same rows the bar reads, plus the panes and the chats.
// A chat is a live ~/.claude/sessions file; its "tmux" field names its pane. ⏳ is the waiting
// marker claude-waiting.sh keeps (#253), only read here, never cleared. A tab is a tmux session
// a client shows (decision 5, as changed 2026-10-22); a session no client shows is listed as hidden.

import { readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { inside, machine, prText, refreshIfDue, size, state, claimText, TMUX, width, type Machine, type Pane, type Row, type Session } from "./worktrees";

const WAITING = process.env.NAVI_WT_WAITING ?? process.env.CLAUDE_WAITING_DIR ?? `${process.env.HOME}/.cache/claude-waiting`;

export type View = "worktree" | "tab";
export interface Line { text: string; target: string | null; key: string } // target: the pane Enter jumps to; key: kept selected across redraws

// Pane ids with a waiting marker (one file per pane, named by the id without %).
export function waitingPanes(dir = WAITING): Set<string> {
  try { return new Set(readdirSync(dir).filter((f) => /^\d+$/.test(f)).map((f) => `%${f}`)); } catch { return new Set(); }
}

// The worktree a folder is in: the deepest row holding it, so a worktree wins over its main folder.
export function rowOf(dir: string, rows: Row[]): Row | null {
  return rows.filter((r) => inside(dir, r.path)).sort((a, b) => b.path.length - a.path.length)[0] ?? null;
}

// The chat's name: its pane title without Claude's leading status mark, as the waiting bar shows it.
const chatTitle = (p: Pane | null, s: Session) => p?.title.replace(/^[^\p{L}\p{N}]*/u, "") || s.name || "Claude";

export interface PaneInfo { pane: Pane; row: Row | null; chat: Session | null; status: string }
export interface Map { panes: PaneInfo[]; noPane: (Session & { row: Row | null })[]; rows: Row[] }

export function buildMap(m: Machine, waiting: Set<string>): Map {
  const ids = new Set(m.panes.map((p) => p.id));
  const panes = m.panes.map((pane) => {
    const chat = m.sessions.find((s) => s.pane === pane.id) ?? null;
    const status = !chat ? "shell" : waiting.has(pane.id) ? "⏳ you" : "✏️ working";
    return { pane, row: rowOf(pane.dir, m.rows), chat, status };
  });
  const noPane = m.sessions.filter((s) => !s.pane || !ids.has(s.pane)).map((s) => ({ ...s, row: rowOf(s.cwd, m.rows) }));
  return { panes, noPane, rows: m.rows };
}

// A tab is a tmux session a client shows (a VS Code tab); a session no client shows runs hidden, its
// chats still going (closing a VS Code tab only hides its session).
const tabName = (p: Pane) => (p.shown ? `tab ${p.session}` : `🙈 session ${p.session}`);
const loc = (p: Pane) => `${tabName(p)} › win ${p.window} "${p.windowName}" › pane ${p.where}`;
const since = (secs: number) => {
  const d = new Date(secs * 1000);
  return `${d.toLocaleDateString("en-GB", { weekday: "short" })} ${d.getDate()} ${d.toLocaleDateString("en-GB", { month: "short" })}`;
};
const who = (i: PaneInfo) => (i.chat ? `✳ ${chatTitle(i.pane, i.chat)}` : "");

function header(r: Row, chats: number): string {
  const bits = [
    r.main ? "" : state(r),
    prText(r.pr),
    r.main ? "" : size(r.bytes),
    r.unsaved ? "● unsaved" : "",
    claimText(r.claim),
    chats ? "" : "no chat",
    r.removable ? "🧹" : "",
  ].filter(Boolean);
  return `${r.main ? "🏠" : "🌿"} ${r.name}${r.main ? `  ${state(r)}` : ""}${bits.length ? `  ${bits.join(" · ")}` : ""}`;
}

// Columns padded to the widest of the lines given; a line whose last cell is empty isn't padded,
// so a ☁ chat's "no pane" sits right after its name.
function columns(rows: string[][]): string[] {
  const n = Math.max(0, ...rows.map((r) => r.length));
  const w = [...Array(n).keys()].map((i) => Math.max(0, ...rows.filter((r) => r.at(-1)).map((r) => width(r[i] ?? ""))));
  return rows.map((r) => (r.at(-1) ? r.map((c, i) => c + " ".repeat(Math.max(0, w[i] - width(c)))) : r).join("  ").trimEnd());
}

export function lines(map: Map, view: View): Line[] {
  const out: Line[] = [];
  const cells: { cell: string[]; target: string | null; at: number }[] = [];
  const push = (cell: string[], target: string | null, key: string) => { cells.push({ cell, target, at: out.length }); out.push({ text: "", target, key }); };
  const cloud = (s: Session) => `☁ ${s.name || s.id.slice(0, 8)}`;

  if (view === "worktree") {
    const groups = [...map.rows.map((r) => r as Row | null), null];
    for (const r of groups) {
      const ps = map.panes.filter((p) => p.row === r);
      const cs = map.noPane.filter((s) => s.row === r);
      if (!r && !ps.length && !cs.length) continue;
      const chats = ps.filter((p) => p.chat).length + cs.length;
      out.push({ text: r ? header(r, chats) : "📁 other folders", target: ps[0]?.pane.id ?? null, key: `wt:${r?.path ?? ""}` });
      const kids = [...ps.map((p) => ({ p, s: null as Session | null })), ...cs.map((s) => ({ p: null as PaneInfo | null, s }))];
      kids.forEach((k, i) => {
        const branch = i === kids.length - 1 ? "   └ " : "   ├ ";
        if (k.p) push([branch + loc(k.p.pane), who(k.p), k.p.status], k.p.pane.id, `pane:${k.p.pane.id}`);
        else push([branch + cloud(k.s!), "no pane", ""], null, `chat:${k.s!.id}`);
      });
    }
  } else {
    const tabs = [...new Set(map.panes.map((p) => p.pane.session))];
    const shown = tabs.filter((t) => map.panes.some((p) => p.pane.session === t && p.pane.shown));
    const hidden = tabs.filter((t) => !shown.includes(t));
    for (const t of [...shown, ...hidden]) {
      const ps = map.panes.filter((p) => p.pane.session === t);
      if (t === hidden[0]) out.push({ text: "🙈 hidden: no tab shows these; Enter shows one in this tab", target: null, key: "hidden" });
      const head = shown.includes(t) ? `▣ tab ${t} · on screen` : ` ▣ session ${t} · since ${since(ps[0].pane.created)}`;
      out.push({ text: head, target: ps[0].pane.id, key: `tab:${t}` });
      ps.forEach((p, i) => {
        const branch = i === ps.length - 1 ? "   └ " : "   ├ ";
        const wt = p.row ? `${p.row.main ? "🏠" : "🌿"} ${p.row.name}` : "📁 other folder";
        push([`${branch}win ${p.pane.window} "${p.pane.windowName}" › pane ${p.pane.where}`, wt, who(p), p.status], p.pane.id, `pane:${p.pane.id}`);
      });
    }
    const idle = map.rows.filter((r) => !r.main && !map.panes.some((p) => p.row === r && p.chat) && !map.noPane.some((s) => s.row === r));
    out.push({ text: `🌿 worktrees with no chat: ${idle.length ? idle.map((r) => r.name + (r.removable ? " 🧹" : "")).join(", ") : "none"}`, target: null, key: "idle" });
  }
  const done = columns(cells.map((c) => c.cell));
  cells.forEach((c, i) => (out[c.at].text = done[i]));
  out.push({ text: `☁ chats with no pane: ${map.noPane.length ? map.noPane.map((s) => `${s.name || s.id.slice(0, 8)}${s.row ? ` (${s.row.name})` : ""}`).join(", ") : "none"}`, target: null, key: "cloud" });
  return out;
}

// Cut to n columns, an … where it was cut.
export function fit(s: string, n: number): string {
  if (width(s) <= n) return s;
  let o = "";
  for (const ch of s) {
    if (width(o + ch) > n - 1) break;
    o += ch;
  }
  return o + "…";
}

const clock = () => new Date().toTimeString().slice(0, 5);

// One screen: title, the lines (selected one in reverse video, scrolled to stay in view), the keys.
export function frame(ls: Line[], view: View, sel: number, cols: number, rowsN: number): string[] {
  const title = `Work map ─ ${view === "worktree" ? "by worktree ─ [Tab] by tab" : "by tab ─ [Tab] by worktree"}`;
  const head = title + " ".repeat(Math.max(1, cols - width(title) - 5)) + clock();
  const room = Math.max(1, rowsN - 3);
  const top = Math.max(0, Math.min(sel - Math.floor(room / 2), ls.length - room));
  const body = ls.slice(top, top + room).map((l, i) => {
    const t = fit(l.text, cols);
    return top + i === sel ? `\x1b[7m${t}${" ".repeat(Math.max(0, cols - width(t)))}\x1b[0m` : t;
  });
  return [head, "", ...body, ...Array(Math.max(0, room - body.length)).fill(""), "↑↓ move   Enter jump   Tab switch view   Esc close"];
}

async function popup(client: string) {
  let view: View = "worktree";
  let ls: Line[] = [];
  let sel = -1;
  let want: string | null = null; // the selected line's key, kept across redraws
  const pick = (from: number, step: number) => {
    for (let i = from; i >= 0 && i < ls.length; i += step) if (ls[i].target) return i;
    return -1;
  };
  const draw = () => {
    const cols = process.stdout.columns || 80;
    const rowsN = process.stdout.rows || 24;
    const f = frame(ls, view, sel, cols, rowsN);
    process.stdout.write("\x1b[?25l\x1b[H" + f.map((l) => l + "\x1b[K").join("\r\n") + "\x1b[J");
  };
  const load = async () => {
    refreshIfDue();
    ls = lines(buildMap(await machine(), waitingPanes()), view);
    const again = want ? ls.findIndex((l) => l.key === want && l.target) : -1;
    sel = again >= 0 ? again : pick(0, 1);
    want = sel >= 0 ? ls[sel].key : null;
    draw();
  };
  const quit = (code = 0) => {
    process.stdout.write("\x1b[?25h");
    process.exit(code);
  };
  await load();
  setInterval(load, 2000);
  process.stdout.on("resize", draw);
  process.stdin.setRawMode?.(true);
  process.stdin.on("data", (d: Buffer) => {
    const k = d.toString();
    if (k === "\x1b" || k === "q" || k === "\x03") quit();
    else if (k === "\x1b[A" || k === "\x1bOA" || k === "k") { const i = pick(sel - 1, -1); if (i >= 0) sel = i; }
    else if (k === "\x1b[B" || k === "\x1bOB" || k === "j") { const i = pick(sel + 1, 1); if (i >= 0) sel = i; }
    else if (k === "\t") { view = view === "worktree" ? "tab" : "worktree"; void load(); return; }
    else if (k === "\r" || k === "\n") {
      const t = sel >= 0 ? ls[sel].target : null;
      if (t) Bun.spawnSync([...TMUX, "switch-client", "-c", client, "-t", t, ";", "select-window", "-t", t, ";", "select-pane", "-t", t]);
      quit();
    } else return;
    want = sel >= 0 ? ls[sel].key : null;
    draw();
  });
}

if (import.meta.main) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "open" && arg) {
    // display-popup expands no formats in its command, so the client is written in here; it waits
    // for the pop-up to close, so it is left running and this returns at once
    const me = `${process.execPath} ${import.meta.path} popup '${arg.replace(/'/g, "")}'`;
    const p = spawn(TMUX[0], [...TMUX.slice(1), "display-popup", "-c", arg, "-w", "90%", "-h", "80%", "-T", " Work map (Ctrl+b W) ", "-E", me], { detached: true, stdio: "ignore" });
    p.on("error", () => {});
    p.unref();
  } else if (cmd === "popup" && arg) {
    await popup(arg);
  } else if (cmd === "print") {
    console.log(lines(buildMap(await machine(), waitingPanes()), arg === "tab" ? "tab" : "worktree").map((l) => l.text).join("\n"));
  } else {
    console.error("usage: workmap.ts open <client> | popup <client> | print [tab]");
    process.exit(2);
  }
}
