// Work map (#521): Ctrl+b W opens a tmux pop-up of every tab, then the hidden sessions, each pane with
// the worktree it is in and its Claude chat; one view, by tab (the job seeker's pick, 2026-10-23).
// ↑↓ move, Enter opens the open menu (open-menu.sh, PR #1308), Esc closes. `c` opens the clean-up page (cleanup.ts, #1002): the one
// way the map clears a leftover worktree or branch, through the delete core (#998 D2, reversing #521 D3's
// "it only looks"). Each worktree's issue, PR and size: `bun worktrees.ts list`.
//
//   bun workmap.ts open <client>    Ctrl+b W: opens the pop-up on that tmux client
//   bun workmap.ts popup <client>   what runs inside it, redrawn every 2 s; Enter opens the menu on <client>
//   bun workmap.ts print            the map once, as text, for a chat or a test
//
// Built on worktrees.ts (decision 1): the same rows the bar reads, plus the panes and the chats.
// A chat is a live ~/.claude/sessions file; its "tmux" field names its pane. ⏳ is the waiting
// marker claude-waiting.sh keeps (#253), only read here, never cleared. A tab is a tmux session
// a client shows (decision 5, as changed 2026-10-22); a session no client shows is listed as hidden.

import { readdirSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { focusedTab, notices, NOTICES, type Notice } from "./tabs";
import { inside, machine, refreshIfDue, REPOS, TMUX, width, type Machine, type Pane, type Row, type Session } from "./worktrees";
import { page } from "./cleanup";

const WAITING = process.env.NAVI_WT_WAITING ?? process.env.CLAUDE_WAITING_DIR ?? `${process.env.HOME}/.cache/claude-waiting`;

export interface Line { text: string; target: string | null; key: string } // target: the pane Enter picks; key: kept selected across redraws

// Pane ids with a waiting marker (one file per pane, named by the id without %).
export function waitingPanes(dir = WAITING): Set<string> {
  try { return new Set(readdirSync(dir).filter((f) => /^\d+$/.test(f)).map((f) => `%${f}`)); } catch { return new Set(); }
}

// When each waiting pane started waiting (epoch seconds, the marker's content), for "idle for how long" (#586).
export function waitingSince(dir = WAITING): globalThis.Map<string, number> {
  const out = new globalThis.Map<string, number>();
  for (const p of waitingPanes(dir)) {
    try {
      const t = Number.parseInt(readFileSync(`${dir}/${p.slice(1)}`, "utf8"), 10);
      if (t > 0) out.set(p, t);
    } catch {}
  }
  return out;
}

// A wait in plain words: minutes under an hour, hours under two days, then days.
export function ago(secs: number): string {
  const m = Math.floor(secs / 60);
  if (m < 1) return "<1 min";
  if (m < 60) return `${m} min`;
  if (m < 2880) return `${Math.floor(m / 60)} h`;
  return `${Math.floor(m / 1440)} d`;
}

// The worktree a folder is in: the deepest row holding it, so a worktree wins over its main folder.
export function rowOf(dir: string, rows: Row[]): Row | null {
  return rows.filter((r) => inside(dir, r.path)).sort((a, b) => b.path.length - a.path.length)[0] ?? null;
}

// The chat's name: its pane title without Claude's leading status mark, as the waiting bar shows it.
const chatTitle = (p: Pane | null, s: Session) => p?.title.replace(/^[^\p{L}\p{N}]*/u, "") || s.name || "Claude";

export interface PaneInfo { pane: Pane; row: Row | null; chat: Session | null; status: string; waitSince?: number }
export interface Map { panes: PaneInfo[]; noPane: (Session & { row: Row | null })[]; rows: Row[]; ready: Notice[]; loose?: string[] }

// Local branches no worktree holds, main left out, both repos: the 🌱 line (#1002). Only local git, no
// GitHub and no verdict, since the map redraws every 2 s; the verdicts are the clean-up page's.
export function looseBranches(repos = REPOS): string[] {
  return repos.flatMap((repo) => {
    const g = (...a: string[]) => Bun.spawnSync(["git", "-C", repo, ...a], { stdout: "pipe", stderr: "ignore" });
    const wl = g("worktree", "list", "--porcelain");
    if (wl.exitCode !== 0) return [];
    const held = new Set(wl.stdout.toString().split("\n").filter((l) => l.startsWith("branch refs/heads/")).map((l) => l.slice(18)));
    const tag = repo.replace(/\/+$/, "").endsWith("/.claude") ? " (~/.claude)" : "";
    return g("for-each-ref", "--format=%(refname:short)", "refs/heads").stdout.toString().split("\n")
      .filter((b) => b && b !== "main" && !held.has(b)).map((b) => b + tag);
  });
}

export function buildMap(m: Machine, waiting: Set<string>, since: globalThis.Map<string, number> = new globalThis.Map(), loose: string[] = []): Map {
  const ids = new Set(m.panes.map((p) => p.id));
  const panes = m.panes.map((pane) => {
    const chat = m.sessions.find((s) => s.pane === pane.id) ?? null;
    const status = !chat ? "shell" : waiting.has(pane.id) ? "⏳ you" : "✏️ working";
    return { pane, row: rowOf(pane.dir, m.rows), chat, status, waitSince: since.get(pane.id) };
  });
  const noPane = m.sessions.filter((s) => !s.pane || !ids.has(s.pane)).map((s) => ({ ...s, row: rowOf(s.cwd, m.rows) }));
  // #520: chats opened out of sight (tabs.ts); no crowd note since PR #1308
  return { panes, noPane, rows: m.rows, ready: notices(NOTICES, m.panes, focusedTab()), loose };
}

// A tab is a tmux session a client shows (a VS Code tab); a session no client shows runs hidden, its
// chats still going (closing a VS Code tab only hides its session).
const since = (secs: number) => {
  const d = new Date(secs * 1000);
  return `${d.toLocaleDateString("en-GB", { weekday: "short" })} ${d.getDate()} ${d.toLocaleDateString("en-GB", { month: "short" })}`;
};
const who = (i: PaneInfo) => (i.chat ? `✳ ${chatTitle(i.pane, i.chat)}` : "");

// Columns padded to the widest of the lines given.
function columns(rows: string[][]): string[] {
  const n = Math.max(0, ...rows.map((r) => r.length));
  const w = [...Array(n).keys()].map((i) => Math.max(0, ...rows.map((r) => width(r[i] ?? ""))));
  return rows.map((r) => r.map((c, i) => c + " ".repeat(Math.max(0, w[i] - width(c)))).join("  ").trimEnd());
}

export function lines(map: Map, now = Math.floor(Date.now() / 1000)): Line[] {
  const out: Line[] = [];
  const cells: { cell: string[]; at: number }[] = [];
  const tabs = [...new Set(map.panes.map((p) => p.pane.session))];
  const shown = tabs.filter((t) => map.panes.some((p) => p.pane.session === t && p.pane.shown));
  const hidden = tabs.filter((t) => !shown.includes(t));
  for (const t of [...shown, ...hidden]) {
    const ps = map.panes.filter((p) => p.pane.session === t);
    if (t === hidden[0]) out.push({ text: "🙈 hidden: in no VS Code tab; Enter: where to open one", target: null, key: "hidden" });
    const head = shown.includes(t) ? `▣ VS Code tab ${t} · on screen` : ` ▣ tmux session ${t} · since ${since(ps[0].pane.created)}`;
    out.push({ text: head, target: ps[0].pane.id, key: `tab:${t}` });
    const ready = map.ready.find((n) => n.session === t);
    if (ready) out.push({ text: `   🆕 ${ready.label}`, target: ps[0].pane.id, key: `ready:${t}` });
    ps.forEach((p, i) => {
      const branch = i === ps.length - 1 ? "   └ " : "   ├ ";
      const wt = p.row ? `${p.row.main ? "🏠" : "🌿"} ${p.row.name}` : "📁 other folder";
      cells.push({ cell: [`${branch}pane ${p.pane.where} ${p.pane.id}`, wt, who(p), p.status], at: out.length });
      out.push({ text: "", target: p.pane.id, key: `pane:${p.pane.id}` });
    });
  }
  const idle = map.rows.filter((r) => !r.main && !map.panes.some((p) => p.row === r && p.chat) && !map.noPane.some((s) => s.row === r));
  out.push({ text: `🌿 worktrees with no chat: ${idle.length ? idle.map((r) => r.name + (r.removable ? " 🧹" : "")).join(", ") : "none"}`, target: null, key: "idle" });
  out.push({ text: `🌱 branches with no worktree: ${map.loose?.length ? map.loose.join(", ") : "none"} · c clean up`, target: null, key: "loose" });
  // Sessions nobody looks at, with no Claude in any pane: listed, never closed by themselves (#519).
  const quiet = hidden.filter((t) => map.panes.filter((p) => p.pane.session === t).every((p) => !p.chat));
  if (quiet.length) out.push({ text: `💤 sessions nobody sees, no Claude running: ${quiet.join(", ")}`, target: null, key: "quiet" });
  // Hidden sessions whose every Claude waits on the job seeker: listed with worktree and the shortest wait, to close by hand (#586).
  const idleClaude = hidden.flatMap((t) => {
    const chats = map.panes.filter((p) => p.pane.session === t && p.chat);
    if (!chats.length || chats.some((p) => p.status !== "⏳ you")) return [];
    const wts = [...new Set(chats.map((p) => (p.row ? `${p.row.main ? "🏠" : "🌿"} ${p.row.name}` : "📁 other folder")))];
    const waits = chats.map((p) => p.waitSince).filter((w): w is number => w != null);
    return [`${t} (${[...wts, ...(waits.length ? [ago(now - Math.max(...waits))] : [])].join(", ")})`];
  });
  if (idleClaude.length) out.push({ text: `⏳ sessions nobody sees, Claude idle: ${idleClaude.join(", ")}`, target: null, key: "idleclaude" });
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
export function frame(ls: Line[], sel: number, cols: number, rowsN: number): string[] {
  const title = "Work map ─ by VS Code tab";
  const head = title + " ".repeat(Math.max(1, cols - width(title) - 5)) + clock();
  const room = Math.max(1, rowsN - 3);
  const top = Math.max(0, Math.min(sel - Math.floor(room / 2), ls.length - room));
  const body = ls.slice(top, top + room).map((l, i) => {
    const t = fit(l.text, cols);
    return top + i === sel ? `\x1b[7m${t}${" ".repeat(Math.max(0, cols - width(t)))}\x1b[0m` : t;
  });
  return [head, "", ...body, ...Array(Math.max(0, room - body.length)).fill(""), "↑↓ move   Enter open (t this VS Code tab · n new · h beside · s swap)   c clean up   Esc close"];
}

// The command Enter runs: open-menu.sh (installed beside this file) on the picked line, after the pop-up closes.
export function menuCmd(l: Line, client: string, menu = `${import.meta.dir}/open-menu.sh`): string {
  const q = (s: string) => `'${s.replace(/'/g, "")}'`;
  const target = l.key.startsWith("tab:") ? `=${l.key.slice(4)}:` : (l.target ?? "");
  return `sleep 0.3; ${q(menu)} pick ${q(target)} ${q(client)}`;
}

async function popup(client: string) {
  let ls: Line[] = [];
  let sel = -1;
  let want: string | null = null; // the selected line's key, kept across redraws
  let paging = false; // the clean-up page is up: the map draws nothing
  const pick = (from: number, step: number) => {
    for (let i = from; i >= 0 && i < ls.length; i += step) if (ls[i].target) return i;
    return -1;
  };
  const draw = () => {
    if (paging) return;
    const cols = process.stdout.columns || 80;
    const rowsN = process.stdout.rows || 24;
    const f = frame(ls, sel, cols, rowsN);
    process.stdout.write("\x1b[?25l\x1b[H" + f.map((l) => l + "\x1b[K").join("\r\n") + "\x1b[J");
  };
  const load = async () => {
    refreshIfDue();
    ls = lines(buildMap(await machine(), waitingPanes(), waitingSince(), looseBranches()));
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
  let timer = setInterval(load, 2000);
  process.stdout.on("resize", draw);
  process.stdin.setRawMode?.(true);
  const onData = async (d: Buffer) => {
    const k = d.toString();
    if (k === "c") {
      // the clean-up page takes the pop-up over: no map redraws behind it, no map keys, until its Esc
      clearInterval(timer);
      paging = true;
      process.stdin.off("data", onData);
      process.stdout.off("resize", draw);
      try {
        // a chat asked from the page opens in a window of its own, beside a copy of the page: the pop-up closes
        if ((await page({ client })) === "asked") return quit();
      } finally {
        // the map comes back live even when the page failed
        paging = false;
        process.stdout.on("resize", draw);
        process.stdin.on("data", onData);
        await load();
        timer = setInterval(load, 2000);
      }
      return;
    }
    if (k === "\x1b" || k === "q" || k === "\x03") quit();
    else if (k === "\x1b[A" || k === "\x1bOA" || k === "k") { const i = pick(sel - 1, -1); if (i >= 0) sel = i; }
    else if (k === "\x1b[B" || k === "\x1bOB" || k === "j") { const i = pick(sel + 1, 1); if (i >= 0) sel = i; }
    else if (k === "\r" || k === "\n") {
      // The open menu, as Ctrl+b w's Enter (PR #1308): a tab row picks the tab, any other row its pane.
      // A menu can't draw over a pop-up, so it opens just after this one closes.
      const t = sel >= 0 ? ls[sel].target : null;
      if (t) Bun.spawnSync([...TMUX, "run-shell", "-b", menuCmd(ls[sel], client)]);
      quit();
    } else return;
    want = sel >= 0 ? ls[sel].key : null;
    draw();
  };
  process.stdin.on("data", onData);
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
    console.log(lines(buildMap(await machine(), waitingPanes(), waitingSince(), looseBranches())).map((l) => l.text).join("\n"));
  } else {
    console.error("usage: workmap.ts open <client> | popup <client> | print");
    process.exit(2);
  }
}
