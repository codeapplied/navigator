// The clean-up page (#1002, #998 D1, D6): `c` in the Work map (Ctrl+b W) swaps the map for every leftover
// worktree and local branch of navigator and ~/.claude, grouped by the delete core's verdict (✅ safe,
// 👀 needs a look, ⛔ blocked), the selected row's full reason under the list. Space ticks a row (never a
// blocked one), Enter shows the dry run of the ticked rows, y clears them in order through clear.ts (the
// one delete step, #998 D2), stopping at the first one kept. u lists recent clears from the log, and y there
// restores the selected one from its bundle. a on a 👀 row asks a Haiku chat to look inside it (look.ts, #1003),
// its verdict shown on the row once given. Esc goes back to the map. The screen is #1000's prototype as
// the job seeker kept it (`ba45185`): title and keys fixed, the middle scrolling.
//
//   bun cleanup.ts run [--select <repo>:<branch>]       the page alone, in this terminal, on that row
//   bun cleanup.ts print [--size CxR] [keys...]         one screen as text after the keys (space enter y u
//                                                       esc j k pgup pgdn); y really runs, as on the page
//
// Every path is clear.ts's (NAVI_CLEAR_*), so the tests run it on throwaway repos.
// Tests: bun test scripts/vm/cleanup.test.ts

import { basename, join } from "node:path";
import { DIR, clear, clears, fetchOrigin, list, restore, REPOS, type ClearEntry, type Verdict } from "./clear";
import { ask, lookKey, verdicts, type LookVerdict } from "./look";

const HOME = process.env.HOME ?? "/home/joy";

export interface Row {
  repo: string; // the repo's main folder
  where: string; // "navigator" or "~/.claude"
  name: string; // the branch, or the worktree's folder when it has no branch
  branch: string; // "" for a worktree on no branch
  worktree: string | null;
  verdict: Verdict;
  reasons: string[];
  ignored: string[];
  look?: LookVerdict; // what an asked chat said (look.ts)
}

const ORDER: Record<Verdict, number> = { safe: 0, "needs a look": 1, blocked: 2 };

// clear.ts's list as the page's rows: the main branch of each repo is left out (never a leftover).
export function rowsOf(listed: ReturnType<typeof list>): Row[] {
  return listed.filter((r) => !r.main).map((r) => ({
    repo: r.repo,
    where: basename(r.repo) === ".claude" ? "~/.claude" : "navigator",
    name: r.branch || basename(r.worktree ?? "?"),
    branch: r.branch,
    worktree: r.worktree,
    verdict: r.verdict,
    reasons: r.reasons,
    ignored: r.ignored,
  })).sort((a, b) => ORDER[a.verdict] - ORDER[b.verdict] || Number(!a.worktree) - Number(!b.worktree) || a.name.localeCompare(b.name));
}

// ---- state and keys ----

type Screen = "list" | "dry" | "run" | "undo";
export interface Done { name: string; ok: boolean; lines: string[] }
export interface State {
  rows: Row[]; sel: number; ticked: Set<number>; screen: Screen; done: Done[]; note: string; scroll: number;
  undo: ClearEntry[]; usel: number; title: string;
}
export const start = (rows: Row[], note = ""): State =>
  ({ rows, sel: 0, ticked: new Set(), screen: "list", done: [], note, scroll: 0, undo: [], usel: 0, title: "" });

export type Action = "close" | "run" | "restore" | "undo" | "ask" | null;
const PAGE = 10;

// One key: changes the state, and names what the caller must do (close, run the ticked rows, restore the
// selected clear, read the log for the undo list).
export function key(s: State, k: string): Action {
  s.note = "";
  if (k === "esc") {
    if (s.screen === "list") return "close";
    s.screen = "list";
    return null;
  }
  if (s.screen === "undo") {
    if (k === "j" || k === "down") s.usel = Math.min(s.undo.length - 1, s.usel + 1);
    else if (k === "k" || k === "up") s.usel = Math.max(0, s.usel - 1);
    else if (k === "pgdn") s.usel = Math.min(s.undo.length - 1, s.usel + PAGE);
    else if (k === "pgup") s.usel = Math.max(0, s.usel - PAGE);
    else if (k === "y") {
      const e = s.undo[s.usel];
      if (!e) s.note = "nothing cleared yet";
      else if (e.restored) s.note = `${e.branch} was already restored`;
      else return "restore";
    } else s.screen = "list";
    return null;
  }
  if (s.screen !== "list") {
    // text screens scroll; y in the dry run runs; u from the results opens the undo list; anything else goes back
    if (k === "j" || k === "down") s.scroll++;
    else if (k === "k" || k === "up") s.scroll = Math.max(0, s.scroll - 1);
    else if (k === "pgdn") s.scroll += PAGE;
    else if (k === "pgup") s.scroll = Math.max(0, s.scroll - PAGE);
    else if (s.screen === "dry" && k === "y") return "run";
    else if (k === "u") return "undo";
    else s.screen = "list";
    return null;
  }
  if (!s.rows.length) {
    if (k === "u") return "undo";
    return null;
  }
  if (k === "j" || k === "down") s.sel = Math.min(s.rows.length - 1, s.sel + 1);
  else if (k === "k" || k === "up") s.sel = Math.max(0, s.sel - 1);
  else if (k === "pgdn") s.sel = Math.min(s.rows.length - 1, s.sel + PAGE);
  else if (k === "pgup") s.sel = Math.max(0, s.sel - PAGE);
  else if (k === "space") {
    const r = s.rows[s.sel];
    if (r.verdict === "blocked") s.note = `can't tick ${r.name}: ${r.reasons.join("; ")}`;
    else if (s.ticked.has(s.sel)) s.ticked.delete(s.sel);
    else s.ticked.add(s.sel);
  } else if (k === "enter") {
    if (s.ticked.size) { s.screen = "dry"; s.scroll = 0; } else s.note = "tick rows with space first";
  } else if (k === "a") {
    const r = s.rows[s.sel];
    if (r.verdict === "needs a look") return "ask";
    s.note = `a asks a chat only on 👀 rows: ${r.name} is ${r.verdict}`;
  } else if (k === "y") s.note = "y runs from the dry run: tick rows, then Enter";
  else if (k === "u") return "undo";
  return null;
}

// The ticked rows in list order.
export const tickedRows = (s: State) => [...s.ticked].sort((a, b) => a - b).map((i) => s.rows[i]);

// Clears the ticked rows in order through the delete core, stopping at the first one kept. `each` is told
// before each row, so the page can say which one is running (clear() blocks while it fetches).
export function runTicked(s: State, doClear = clear, each: (k: number, n: number, r: Row) => void = () => {}): Done[] {
  const rs = tickedRows(s);
  const out: Done[] = [];
  for (const [i, r] of rs.entries()) {
    each(i + 1, rs.length, r);
    const c = doClear(r.repo, r.branch, { lookOk: r.verdict === "needs a look" });
    out.push({ name: r.name, ok: c.ok, lines: c.ok ? c.lines : [...c.lines, `kept (${c.verdict}): ${c.reasons.join("; ")}`] });
    if (!c.ok) break;
  }
  const left = rs.length - out.length;
  if (left) out.push({ name: `${left} more`, ok: false, lines: ["not run: the clean-up stops at the first row kept"] });
  s.done = out;
  s.ticked.clear();
  s.screen = "run";
  s.scroll = 0;
  return out;
}

export function restoreSelected(s: State, doRestore = restore): Done {
  const e = s.undo[s.usel];
  const r = doRestore(e);
  const d = { name: `restore ${e.branch}`, ok: r.ok, lines: r.lines };
  s.done = [d];
  s.screen = "run";
  s.scroll = 0;
  return d;
}

// ---- drawing ----

const W = (t: string) => Bun.stringWidth(t);
const pad = (t: string, n: number) => t + " ".repeat(Math.max(0, n - W(t)));
export function cut(t: string, n: number): string {
  if (W(t) <= n) return t;
  let o = "";
  for (const ch of t) { if (W(o + ch) > n - 1) break; o += ch; }
  return o + "…";
}
// Wrapped at word gaps to n columns; later lines start with `indent`.
export function wrap(t: string, n: number, indent = ""): string[] {
  const out: string[] = [];
  const lead = t.match(/^ */)![0];
  let line = lead;
  for (const word of t.slice(lead.length).split(" ")) {
    const next = line.trim() ? `${line} ${word}` : line + word;
    if (W(next) > n && line.trim()) { out.push(line); line = indent + word; }
    else line = next;
  }
  out.push(line);
  return out.flatMap((l) => (W(l) > n ? [cut(l, n)] : [l]));
}
const icon: Record<Verdict, string> = { safe: "✅", "needs a look": "👀", blocked: "⛔" };
const group: Record<Verdict, string> = {
  safe: "✅ safe: clear these as they are",
  "needs a look": "👀 needs a look: read the reason below; ticking one is your yes, its git-ignored files copied aside first",
  blocked: "⛔ blocked: can't be ticked",
};
const BOLD = (t: string) => `\x1b[1m${t}\x1b[0m`;
const DIM = (t: string) => `\x1b[2m${t}\x1b[0m`;
const REV = (t: string, n: number) => `\x1b[7m${pad(t, n)}\x1b[0m`;
const tilde = (p: string) => (p.startsWith(HOME + "/") ? "~" + p.slice(HOME.length) : p);
const ist = (iso: string) => new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(0, 16).replace("T", " ");

// The list's lines, each with the row it shows (-1: a heading or gap).
function listLines(s: State): { text: string; row: number }[] {
  const out: { text: string; row: number }[] = [];
  if (!s.rows.length) return [{ text: "  nothing left over: every worktree and branch is in use or main", row: -1 }];
  const nameW = Math.max(...s.rows.map((r) => W(r.name)));
  let last: Verdict | "" = "";
  s.rows.forEach((r, i) => {
    if (r.verdict !== last) {
      if (out.length) out.push({ text: "", row: -1 });
      out.push({ text: BOLD(`${group[r.verdict]}  (${s.rows.filter((x) => x.verdict === r.verdict).length})`), row: -1 });
      last = r.verdict;
    }
    const tick = r.verdict === "blocked" ? "[-]" : s.ticked.has(i) ? "[x]" : "[ ]";
    out.push({ text: `  ${tick} ${icon[r.verdict]} ${pad(r.name, nameW)}   ${pad(r.worktree ? "worktree" : "branch", 8)}   ${pad(r.where, 9)}${r.look ? `   💬 ${saidOf(r.look)}` : ""}`, row: i });
  });
  return out;
}

// The chat's verdict as the row shows it.
const saidOf = (l: LookVerdict) => (l.said ? `chat: ${l.said}` : "chat looking …") + (l.stale ? " (stale: the branch moved since)" : "");

// What clearing one row does, for the dry run.
export function plan(r: Row): string[] {
  const day = ist(new Date().toISOString()).slice(0, 10);
  const out = [`checks again right before: GitHub refreshed, the verdict worked out anew; anything changed and it is kept`];
  out.push(`saves a git bundle of its commits off main to ${tilde(join(DIR, day))}/ (none when every commit is in main)`);
  if (r.worktree && r.ignored.length) out.push(`copies its git-ignored files aside first: ${r.ignored.join(" ")}`);
  if (r.worktree) out.push(`removes the folder ${tilde(r.worktree)}`);
  out.push(`deletes the branch ${r.branch} on this VM; GitHub's copy, if any, stays`);
  out.push(`logs it in ${tilde(join(DIR, "clear.log"))} with its undo (u)`);
  return out;
}

function textLines(s: State, cols: number): string[] {
  const w = (t: string, indent = "      ") => wrap(t, cols, indent);
  if (s.screen === "dry") {
    const rs = tickedRows(s);
    const out = [BOLD(`Dry run of ${rs.length} row(s): nothing has run yet. y clears them in this order, stopping at the first one kept.`), ""];
    rs.forEach((r, n) => {
      out.push(`${n + 1}. ${icon[r.verdict]} ${BOLD(r.name)} (${r.worktree ? "worktree" : "branch"}, ${r.where})`);
      for (const l of plan(r)) out.push(...w(`   · ${l}`));
      out.push("");
    });
    return out;
  }
  const out: string[] = [];
  for (const d of s.done) {
    out.push(`${d.ok ? "✅" : "❌"} ${BOLD(d.name)}`);
    for (const l of d.lines) out.push(...w(`   ${l}`));
    out.push("");
  }
  return out;
}

function undoLines(s: State): { text: string; row: number }[] {
  if (!s.undo.length) return [{ text: "  nothing cleared yet: the log is empty", row: -1 }];
  return s.undo.map((e, i) => ({
    text: `  ${e.restored ? "↩" : "🧹"} ${ist(e.when)}  ${pad(e.branch, 36)}  ${e.worktree ? "worktree" : "branch  "}  ${basename(e.repo) === ".claude" ? "~/.claude" : "navigator"}${e.restored ? `  restored ${ist(e.restored)}` : ""}`,
    row: i,
  }));
}

const KEYS: Record<Screen, string> = {
  list: "↑↓ move · space tick · Enter dry run · a ask a chat · u undo list · Esc map",
  dry: "↑↓ scroll · y clear them · any other key back",
  run: "↑↓ scroll · u undo list · any other key back",
  undo: "↑↓ move · y restore the selected one · any other key back",
};

// Keeps line `at` in view in a window of `room` lines, with "more above/below" marks.
function scrolled(ls: { text: string; row: number }[], at: number, sel: number, room: number, cols: number): string[] {
  const top = Math.max(0, Math.min(at - Math.floor(room / 2), ls.length - room));
  const body = ls.slice(top, top + room).map((l) => (l.row === sel && l.row >= 0 ? REV(cut(l.text, cols), cols) : cut(l.text, cols)));
  if (top > 0) body[0] = DIM(`   ↑ ${top} more above`);
  if (top + room < ls.length) body[body.length - 1] = DIM(`   ↓ ${ls.length - top - room + 1} more below`);
  return body;
}

// One screen of exactly `rowsN` lines: the title and keys stay put, the middle scrolls.
export function render(s: State, cols = 120, rowsN = 40): string[] {
  const counts = (["safe", "needs a look", "blocked"] as Verdict[]).map((v) => `${icon[v]} ${s.rows.filter((r) => r.verdict === v).length}`).join(" ");
  const title = s.title || `🧹 clean-up · ${s.rows.length} worktrees and branches, both repos · ${counts} · ${s.ticked.size} ticked`;
  const head = [cut(title, cols), DIM("─".repeat(cols))];
  const foot = [DIM("─".repeat(cols))];
  if (s.screen === "list" && s.rows.length) {
    const r = s.rows[s.sel];
    foot.push(...wrap(`${icon[r.verdict]} ${r.name} (${r.worktree ? `worktree ${tilde(r.worktree)}` : "branch"}, ${r.where}): ${r.reasons.join("; ")}`, cols, "   ").slice(0, 3));
    if (r.look) foot.push(...wrap(`💬 ${saidOf(r.look)}: ${r.look.reason}`, cols, "   ").slice(0, 2));
  }
  if (s.screen === "undo" && s.undo[s.usel]) foot.push(...wrap(`undo: ${s.undo[s.usel].undo}`, cols, "   ").slice(0, 3));
  if (s.note) foot.push(cut(`⚠ ${s.note}`, cols));
  foot.push(cut(KEYS[s.screen], cols));
  const room = Math.max(1, rowsN - head.length - foot.length);
  let body: string[];
  if (s.screen === "list") {
    const ls = listLines(s);
    body = scrolled(ls, Math.max(0, ls.findIndex((l) => l.row === s.sel)), s.sel, room, cols);
  } else if (s.screen === "undo") {
    const ls = [{ text: BOLD("Recent clears, newest first: y puts the selected one back (branch, folder, git-ignored files)"), row: -1 }, { text: "", row: -1 }, ...undoLines(s)];
    body = scrolled(ls, s.usel + 2, s.usel, room, cols);
  } else {
    const ls = textLines(s, cols);
    s.scroll = Math.max(0, Math.min(s.scroll, ls.length - room));
    body = ls.slice(s.scroll, s.scroll + room);
    if (s.scroll > 0) body[0] = DIM(`   ↑ ${s.scroll} more above`);
    if (s.scroll + room < ls.length) body[body.length - 1] = DIM(`   ↓ ${ls.length - s.scroll - room + 1} more below`);
  }
  return [...head, ...body, ...Array(Math.max(0, room - body.length)).fill(""), ...foot];
}

// ---- loading ----

// Every row, read fresh: GitHub's branches refreshed first, then the verdicts.
export function load(): { rows: Row[]; note: string } {
  const failed = REPOS.filter((r) => !fetchOrigin(r)).map((r) => basename(r));
  return { rows: withLooks(rowsOf(list())), note: failed.length ? `GitHub's branches couldn't be refreshed for ${failed.join(", ")}; y checks again anyway` : "" };
}

// Each row with what its newest asked chat said; cheap (local files only), so the page re-reads it on a timer.
export function withLooks(rows: Row[], said = verdicts()): Row[] {
  for (const r of rows) r.look = said.get(lookKey(r.repo, r.branch));
  return rows;
}

// Where the page runs: in its own pane (the chat splits beside it), or in the Work map's pop-up, which no pane
// can sit beside, so the chat opens in a new window beside a copy of the page, and the pop-up closes.
export interface Where { pane?: string; client?: string }
let where: Where = { pane: process.env.TMUX_PANE };

// What a key's action does, outside the pure state: runs, restores, reads the log, reloads.
export function act(s: State, a: Action, say: (s: State) => void = () => {}, asker = ask): Action {
  if (a === "ask") {
    const r = s.rows[s.sel];
    s.title = `🧹 preparing ${r.name}'s brief and opening a chat beside the page …`;
    say(s);
    const l = asker(r.repo, r.branch, where);
    s.title = "";
    if (typeof l === "string") { s.note = `no chat: ${l}`; return null; }
    withLooks(s.rows);
    s.note = `a Haiku chat is looking at ${r.name} in the pane beside; its verdict shows here`;
    return where.pane ? null : "close";
  }
  if (a === "run") {
    runTicked(s, clear, (k, n, r) => { s.title = `🧹 clearing ${k} of ${n}: ${r.name} …`; say(s); });
    reload(s, say);
  } else if (a === "restore") {
    s.title = `🧹 restoring ${s.undo[s.usel].branch} …`;
    say(s);
    restoreSelected(s);
    reload(s, say);
  } else if (a === "undo") {
    s.undo = clears().slice(0, 50);
    s.usel = 0;
    s.screen = "undo";
  }
  return null;
}

function reload(s: State, say: (s: State) => void) {
  s.title = "🧹 reading every worktree and branch again …";
  say(s);
  const l = load();
  s.rows = l.rows;
  s.ticked.clear(); // ticks are row numbers: on new rows they would point at others (a 👀 row never picked)
  s.sel = Math.min(s.sel, Math.max(0, s.rows.length - 1));
  s.title = "";
  if (l.note) s.note = l.note;
}

// ---- terminal ----

const KEYMAP: Record<string, string> = {
  "\x1b": "esc", q: "esc", "\x03": "esc", " ": "space", "\r": "enter", "\n": "enter",
  "\x1b[A": "up", "\x1bOA": "up", "\x1b[B": "down", "\x1bOB": "down", "\x1b[5~": "pgup", "\x1b[6~": "pgdn",
};
// Keys typed fast arrive together: split them, arrow and page keys kept whole.
export const keysOf = (d: string) => (d.match(/\x1b\[[0-9]*~|\x1b\[[A-D]|\x1bO[A-D]|\x1b|[^]/g) ?? []).map((raw) => KEYMAP[raw] ?? raw);

// Takes over the terminal until Esc on the list (or a chat opened from the pop-up), then resolves with which;
// the Work map's pop-up calls it on `c`, naming its client.
export function page(at: Where = where, select = ""): Promise<"closed" | "asked"> {
  where = at;
  const draw = (s: State) => {
    const cols = process.stdout.columns || 120;
    const rowsN = process.stdout.rows || 40;
    // no newline after the last line, so the screen never scrolls
    process.stdout.write("\x1b[?25l\x1b[?7l\x1b[H" + render(s, cols, rowsN).map((l) => l + "\x1b[K").join("\r\n"));
  };
  const s = start([]);
  s.title = "🧹 reading every worktree and branch, both repos …";
  draw(s);
  return new Promise((done) => {
    // after the first frame is out: list() blocks while it reads git and GitHub
    setTimeout(() => {
      let l: { rows: Row[]; note: string };
      try { l = load(); } catch (err) { l = { rows: [], note: `the leftovers couldn't be read: ${err}` }; }
      Object.assign(s, start(l.rows, l.note));
      if (select) s.sel = Math.max(0, s.rows.findIndex((r) => `${r.repo}:${r.branch}` === select));
      draw(s);
      const onResize = () => draw(s);
      // an asked chat's verdict shows up without a reload (which would fetch GitHub)
      const timer = setInterval(() => { if (s.screen === "list" && !s.title) { withLooks(s.rows); draw(s); } }, 3000);
      const close = (why: "closed" | "asked") => {
        clearInterval(timer);
        process.stdin.off("data", onData);
        process.stdout.off("resize", onResize);
        process.stdout.write("\x1b[?7h\x1b[2J\x1b[H");
        done(why);
      };
      const onData = (d: Buffer) => {
        for (const k of keysOf(d.toString())) {
          const a = key(s, k);
          if (a === "close") return close("closed");
          let next: Action = null;
          try { next = act(s, a, draw); } catch (err) { s.title = ""; s.note = `stopped: ${err}`; }
          if (next === "close") return close("asked");
        }
        draw(s);
      };
      process.stdout.on("resize", onResize);
      process.stdin.on("data", onData);
    }, 30);
  });
}

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "run") {
    process.stdin.setRawMode?.(true);
    await page({ pane: process.env.TMUX_PANE }, rest[0] === "--select" ? rest[1] ?? "" : "");
    process.stdout.write("\x1b[?25h");
    process.exit(0);
  } else if (cmd === "print") {
    let cols = 131, rowsN = 39;
    if (rest[0] === "--size") { [cols, rowsN] = rest[1].split("x").map(Number); rest.splice(0, 2); }
    const l = load();
    const s = start(l.rows, l.note);
    for (const k of rest) {
      const a = key(s, k);
      if (a === "close") break;
      act(s, a);
    }
    console.log(render(s, cols, rowsN).join("\n").replace(/\x1b\[[0-9;]*m/g, ""));
  } else {
    console.error("usage: cleanup.ts run | print [--size COLSxROWS] [keys...]");
    process.exit(2);
  }
}
