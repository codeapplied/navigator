// PROTOTYPE (#1000), throwaway: the Work map's clean-up page (#998 D1: V2 with the V3 key), tried on the
// 20 leftovers of 2026-11-16 before any of it is built. Every action is fake: it reads fixture/ only
// (raw git and GitHub output saved once by capture.sh, plus the 16 Nov record for the 11 already cleared)
// and prints what it would run. Not wired into Ctrl+b W.
//
//   bun popup.ts open <client>          opens it as a tmux pop-up on that client
//   bun popup.ts run                    the page itself, in this terminal
//   bun popup.ts print [--size CxR] [keys...]   one screen as text after the keys: space enter y a u esc j k pgup pgdn
//
// Keys: ↑↓ move · space tick · Enter dry run of the ticked rows · y what would run · a the chat brief
// (a "needs a look" row) · u undo list · Esc back, or close.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";

const FIX = join(import.meta.dir, "fixture");
const read = (f: string) => readFileSync(join(FIX, f), "utf8");
const DAY = "2026-11-16";
const BUNDLES = `~/branch-bundles/${DAY}`;

type Verdict = "safe" | "needs a look" | "blocked";
export interface Row {
  kind: "worktree" | "branch";
  repo: "navigator" | "claude-config";
  name: string;
  branch: string;
  issue: number | null;
  verdict: Verdict;
  reason: string;
  source: string; // "16 Nov record" or "live 17 Nov"
  ignored: string[];
  extra?: boolean; // not one of the 20: shown so a "blocked" row is seen
}

// ---- rows from the fixture ----

// `cherry` output: "## <branch>" then one +/- line per commit; + is a commit whose change main lacks.
function cherry(text: string): Map<string, { plus: number; minus: number }> {
  const m = new Map<string, { plus: number; minus: number }>();
  let cur = "";
  for (const l of text.split("\n")) {
    if (l.startsWith("## ")) { cur = l.slice(3); m.set(cur, { plus: 0, minus: 0 }); }
    else if (l.startsWith("+ ")) m.get(cur)!.plus++;
    else if (l.startsWith("- ")) m.get(cur)!.minus++;
  }
  return m;
}
// `for-each-ref`: refname, sha, date, track, tab-separated.
function refs(text: string): Map<string, { sha: string; date: string; track: string }> {
  return new Map(text.trim().split("\n").map((l) => { const [r, sha, date, track] = l.split("\t"); return [r, { sha, date, track }]; }));
}
const branchesApi = (f: string) => new Map((JSON.parse(read(f)) as { name: string; commit: { sha: string } }[]).map((b) => [b.name, b.commit.sha]));

// The 16 Nov record's hand-checked facts the raw output can't show (issue states, PRs, commit contents).
const NOTES: Record<string, { issue: number | null; why: string }> = {
  "issue-808-review-report": { issue: 808, why: "#808 not planned, PR #810 closed" },
  "issue-808-review-three-questions": { issue: 808, why: "#808 not planned, PR #809 closed" },
  "issue-835-not-planned": { issue: 835, why: "#835 not planned; its 1 commit is the empty claim commit" },
  "issue-960-thinking-other-org": { issue: 960, why: "#960 not planned; its 1 commit is the empty claim commit" },
  "research-measuring-ability": { issue: null, why: "no issue in its name; its doc is on main in a later version (#772)" },
  "scratch-776-probe": { issue: 776, why: "1 empty commit \"probe (#776)\"; GitHub holds the commit, no branch names it" },
  "issue-301-fence-helper-text": { issue: 301, why: "#301 not planned; made before #519" },
  "issue-445-usage-row": { issue: 445, why: "#445 done; merged as one combined commit (cherry: -)" },
  "issue-995-stop-check-navi-url": { issue: 995, why: "#995 done; every commit on main" },
};
const LIVE_EXTRA = new Set(["issue-998-workmap-cleanup", "issue-1000-cleanup-prototype"]);

export function liveRows(): Row[] {
  const out: Row[] = [];
  for (const [repo, file] of [["navigator", "navigator"], ["claude-config", "claude"]] as const) {
    const r = refs(read(`${file}.refs.txt`));
    const ch = cherry(read(`${file}.cherry.txt`));
    const gh = branchesApi(`${file}.branches.json`);
    for (const [ref, v] of r) {
      if (!ref.startsWith("refs/heads/") || ref === "refs/heads/main") continue;
      const b = ref.slice("refs/heads/".length);
      if (LIVE_EXTRA.has(b)) continue;
      const c = ch.get(b) ?? { plus: 0, minus: 0 };
      const held = gh.get(b) === v.sha;
      const note = NOTES[b];
      // commits only on this VM: on no GitHub branch and not on main (cherry +)
      const onlyHere = held ? 0 : c.plus;
      let verdict: Verdict = "safe";
      let reason: string;
      if (onlyHere > 0) { verdict = "blocked"; reason = `${onlyHere} commit(s) only on this VM`; }
      else if (c.plus === 0) reason = held ? `nothing off main; ${note?.why ?? ""}` : `nothing off main, not on GitHub; ${note?.why ?? ""}`;
      else reason = `GitHub keeps all ${c.plus} commit(s) off main; ${note?.why ?? ""}`;
      if (verdict === "safe" && !note?.issue) { verdict = "needs a look"; reason += " · no issue says it's done"; }
      out.push({ kind: "branch", repo, name: b, branch: b, issue: note?.issue ?? null, verdict, reason: reason.replace(/; $/, ""), source: "live 17 Nov", ignored: [] });
    }
  }
  return out;
}

interface RecordRow { kind: "worktree" | "branch"; repo: "navigator" | "claude-config"; name: string; issue: number; issueState: string; ending: string; how: string; ignored?: string[]; unsaved?: string; merged?: boolean; onGitHub?: string }

export function recordRows(): Row[] {
  const rec = JSON.parse(read(`record-${DAY}.json`)) as { rows: RecordRow[] };
  return rec.rows.map((x) => {
    let verdict: Verdict = "safe";
    let reason = `#${x.issue} ${x.issueState}; ${x.how}`;
    if (x.kind === "worktree" && x.unsaved === "not recorded") { verdict = "needs a look"; reason = `#${x.issue} ${x.issueState}; chat killed by a VM stop, unsaved files not checked`; }
    else if (x.ignored?.length) { verdict = "needs a look"; reason = `#${x.issue} ${x.issueState}; ${x.ignored.length} git-ignored item(s) kept (#924, D4)`; }
    else if (x.kind === "branch") reason = `#${x.issue} ${x.issueState}; merged${x.onGitHub === "same" ? ", GitHub still holds the branch" : ""}; ${x.how}`;
    return { kind: x.kind, repo: x.repo, name: x.name, branch: x.name.replace(/^claude-wt\//, ""), issue: x.issue, verdict, reason, source: "16 Nov record", ignored: x.ignored ?? [] };
  });
}

// Two live rows that are not leftovers, so the page shows what "blocked" looks like.
const extras: Row[] = [
  { kind: "worktree", repo: "navigator", name: "issue-1000-cleanup-prototype", branch: "issue-1000-cleanup-prototype", issue: 1000, verdict: "blocked", reason: "a live chat is in it (this build)", source: "live 17 Nov", ignored: ["scratch/"], extra: true },
  { kind: "branch", repo: "navigator", name: "issue-998-workmap-cleanup", branch: "issue-998-workmap-cleanup", issue: 998, verdict: "blocked", reason: "open draft PR #999 holds its claim", source: "live 17 Nov", ignored: [], extra: true },
];

export const allRows = (): Row[] => {
  const order: Record<Verdict, number> = { safe: 0, "needs a look": 1, blocked: 2 };
  const twenty = [...recordRows(), ...liveRows()].sort((a, b) => order[a.verdict] - order[b.verdict] || a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
  return [...twenty, ...extras];
};

// ---- fake actions ----

const repoDir = (r: Row) => (r.repo === "navigator" ? "~/navigator" : "~/.claude");
const wtPath = (r: Row) => (r.repo === "navigator" ? `~/navigator/.claude/worktrees/${r.name}` : `~/${r.name}`);

export function steps(r: Row): string[] {
  const s = [`git -C ${repoDir(r)} bundle create ${BUNDLES}/${r.repo}-${r.branch}.bundle ${r.branch}`];
  if (r.ignored.length) s.push(`cp -a <git-ignored files> ${BUNDLES}/${r.repo}-${r.branch}-ignored/   # ${r.ignored.join(", ")}`);
  if (r.kind === "worktree") s.push(`git -C ${repoDir(r)} worktree remove ${wtPath(r)}`);
  s.push(`git -C ${repoDir(r)} branch -D ${r.branch}   # GitHub's copy, if any, stays`);
  return s;
}
export function undo(r: Row): string[] {
  const s = [`git -C ${repoDir(r)} fetch ${BUNDLES}/${r.repo}-${r.branch}.bundle ${r.branch}:${r.branch}`];
  if (r.kind === "worktree") s.push(`git -C ${repoDir(r)} worktree add ${wtPath(r)} ${r.branch}`);
  if (r.ignored.length) s.push(`cp -a ${BUNDLES}/${r.repo}-${r.branch}-ignored/. ${wtPath(r)}/`);
  return s;
}
export function brief(r: Row): string[] {
  return [
    `Opens a pane "inspect ${r.name}": Claude on Haiku, in ${r.kind === "worktree" ? wtPath(r) : repoDir(r)}, told:`,
    "",
    `  Look inside the leftover ${r.kind} ${r.name} (${r.repo}) before anyone deletes it.`,
    `  The clean-up page's verdict: needs a look, because ${r.reason}.`,
    "  1. Is work live in it? A chat, a pane, an open PR, a claim.",
    `  2. Open boxes on ${r.issue ? `#${r.issue}` : "its issue (none in its name: find one by its commits)"}: any step left undone?`,
    "  3. Anything only here: unpushed commits, unsaved or git-ignored files worth keeping. List each.",
    "  Report what you found in plain words, then ask the job seeker: delete, keep, or move something first.",
    "  Never delete yourself: the job seeker's yes runs the clean-up page's own delete step.",
  ];
}

// ---- state, keys, screens ----

type Screen = "list" | "dry" | "run" | "brief" | "undo";
export interface State { rows: Row[]; sel: number; ticked: Set<number>; screen: Screen; done: number[]; note: string; scroll: number }
export const start = (): State => ({ rows: allRows(), sel: 0, ticked: new Set(), screen: "list", done: [], note: "", scroll: 0 });

const PAGE = 10;

// One key; returns false to close.
export function key(s: State, k: string): boolean {
  s.note = "";
  if (k === "esc") { if (s.screen === "list") return false; s.screen = "list"; return true; }
  if (s.screen !== "list") {
    // text screens scroll; y and u move on; anything else goes back to the list
    if (k === "j" || k === "down") s.scroll++;
    else if (k === "k" || k === "up") s.scroll = Math.max(0, s.scroll - 1);
    else if (k === "pgdn") s.scroll += PAGE;
    else if (k === "pgup") s.scroll = Math.max(0, s.scroll - PAGE);
    else if (s.screen === "dry" && k === "y") { s.done = [...s.ticked].sort((a, b) => a - b); s.ticked.clear(); s.screen = "run"; s.scroll = 0; }
    else if (s.screen === "run" && k === "u") { s.screen = "undo"; s.scroll = 0; }
    else s.screen = "list";
    return true;
  }
  if (k === "j" || k === "down") s.sel = Math.min(s.rows.length - 1, s.sel + 1);
  else if (k === "k" || k === "up") s.sel = Math.max(0, s.sel - 1);
  else if (k === "pgdn") s.sel = Math.min(s.rows.length - 1, s.sel + PAGE);
  else if (k === "pgup") s.sel = Math.max(0, s.sel - PAGE);
  else if (k === "space") {
    const r = s.rows[s.sel];
    if (r.verdict === "blocked") s.note = `can't tick ${r.name}: ${r.reason}`;
    else if (s.ticked.has(s.sel)) s.ticked.delete(s.sel);
    else s.ticked.add(s.sel);
  } else if (k === "enter") { if (s.ticked.size) { s.screen = "dry"; s.scroll = 0; } else s.note = "tick rows with space first"; }
  else if (k === "y") s.note = "y runs from the dry run: tick rows, then Enter";
  else if (k === "a") {
    if (s.rows[s.sel].verdict === "needs a look") { s.screen = "brief"; s.scroll = 0; }
    else s.note = `a is for 👀 rows; ${s.rows[s.sel].name} is ${s.rows[s.sel].verdict}`;
  } else if (k === "u") { s.screen = "undo"; s.scroll = 0; }
  return true;
}

// Width as the terminal draws it (an emoji takes 2 columns).
const W = (t: string) => Bun.stringWidth(t);
const pad = (t: string, n: number) => t + " ".repeat(Math.max(0, n - W(t)));
function cut(t: string, n: number): string {
  if (W(t) <= n) return t;
  let o = "";
  for (const ch of t) { if (W(o + ch) > n - 1) break; o += ch; }
  return o + "…";
}
// Wrapped at word gaps to n columns; later lines start with `indent`.
function wrap(t: string, n: number, indent = ""): string[] {
  const out: string[] = [];
  const lead = t.match(/^ */)![0];
  let line = lead;
  for (const word of t.slice(lead.length).split(" ")) {
    const next = line.trim() ? `${line} ${word}` : line + word;
    if (W(next) > n && line) { out.push(line); line = indent + word; }
    else line = next;
  }
  out.push(line);
  return out.flatMap((l) => (W(l) > n ? [cut(l, n)] : [l]));
}
const icon: Record<Verdict, string> = { safe: "✅", "needs a look": "👀", blocked: "⛔" };
const group: Record<Verdict, string> = { safe: "✅ safe: clear these as they are", "needs a look": "👀 needs a look: press a to hand one to a chat", blocked: "⛔ blocked: can't be ticked" };
const BOLD = (t: string) => `\x1b[1m${t}\x1b[0m`;
const DIM = (t: string) => `\x1b[2m${t}\x1b[0m`;
const REV = (t: string, n: number) => `\x1b[7m${pad(t, n)}\x1b[0m`;

// The list's lines, each with the row it shows (-1: a heading or gap).
function listLines(s: State): { text: string; row: number }[] {
  const out: { text: string; row: number }[] = [];
  const nameW = Math.max(...s.rows.map((r) => W(r.name)));
  let last = "";
  s.rows.forEach((r, i) => {
    const g = r.extra ? "extra" : r.verdict;
    if (g !== last) {
      if (out.length) out.push({ text: "", row: -1 });
      const n = s.rows.filter((x) => (x.extra ? "extra" : x.verdict) === g).length;
      out.push({ text: BOLD(g === "extra" ? `── not leftovers: ${n} live rows, so you see what ⛔ blocked looks like ──` : `${group[r.verdict]}  (${n})`), row: -1 });
      last = g;
    }
    const tick = r.verdict === "blocked" ? "[-]" : s.ticked.has(i) ? "[x]" : "[ ]";
    out.push({ text: `  ${tick} ${icon[r.verdict]} ${pad(r.name, nameW)}   ${pad(r.kind, 8)}   ${pad(r.repo === "navigator" ? "navigator" : "~/.claude", 9)}   ${r.source}`, row: i });
  });
  return out;
}

// Text screens: plain lines, wrapped to fit.
function textLines(s: State, cols: number): string[] {
  const w = (t: string, indent = "      ") => wrap(t, cols, indent);
  if (s.screen === "dry") {
    const rs = [...s.ticked].sort((a, b) => a - b).map((i) => s.rows[i]);
    const out = [BOLD(`Dry run of ${rs.length} row(s): nothing has run yet`), ""];
    for (const r of rs) {
      out.push(`${icon[r.verdict]} ${BOLD(r.name)}`);
      out.push(...w(`   removes: ${r.kind === "worktree" ? "the worktree folder and its branch" : "the branch on this VM (GitHub's copy stays)"}`));
      out.push("   commits only on this VM: 0");
      out.push(...w(`   git-ignored files kept aside first: ${r.ignored.length ? r.ignored.join(", ") : "none"}`));
      out.push("");
    }
    out.push(...w(`Each gets a bundle (a one-file backup of the branch) in ${BUNDLES}/ first. Runs in order, stops at the first failure.`, ""));
    return out;
  }
  if (s.screen === "run") {
    const out = [BOLD("Would run (fake: nothing ran):"), ""];
    s.done.forEach((i, n) => { out.push(BOLD(`${n + 1}. ${s.rows[i].name}`)); for (const l of steps(s.rows[i])) out.push(...w(`   $ ${l}`)); out.push(""); });
    return out;
  }
  if (s.screen === "brief") return [BOLD("The chat it would open (fake: no pane opened)"), "", ...brief(s.rows[s.sel]).flatMap((l) => w(l, "    "))];
  const rs = s.done.length ? s.done.map((i) => s.rows[i]) : [s.rows[s.sel]];
  const out = [BOLD(s.done.length ? "Undo list for what y would have run:" : `Undo list (nothing run yet; shown for ${s.rows[s.sel].name}):`), ""];
  for (const r of rs) { out.push(BOLD(r.name)); for (const l of undo(r)) out.push(...w(`   $ ${l}`)); out.push(""); }
  return out;
}

const KEYS: Record<Screen, string> = {
  list: "↑↓ move · space tick · Enter dry run · a ask a chat (👀) · u undo list · Esc close",
  dry: "↑↓ scroll · y run (fake) · any other key back",
  run: "↑↓ scroll · u undo list · any other key back",
  brief: "↑↓ scroll · any other key back",
  undo: "↑↓ scroll · any other key back",
};

// One screen of exactly `rowsN` lines: the title and keys stay put, the middle scrolls.
export function render(s: State, cols = 120, rowsN = 40): string[] {
  const n = s.rows.filter((r) => !r.extra).length;
  const head = [cut(`🧹 clean-up · PROTOTYPE, nothing runs · ${n} leftovers of ${DAY} · ${s.ticked.size} ticked`, cols), DIM("─".repeat(cols))];
  const foot = [DIM("─".repeat(cols))];
  if (s.screen === "list") {
    const r = s.rows[s.sel];
    foot.push(...wrap(`${icon[r.verdict]} ${r.name} (${r.kind}, ${r.source}): ${r.reason}`, cols, "   ").slice(0, 3));
  }
  if (s.note) foot.push(cut(`⚠ ${s.note}`, cols));
  foot.push(cut(KEYS[s.screen], cols));
  const room = Math.max(1, rowsN - head.length - foot.length);
  let body: string[];
  if (s.screen === "list") {
    const ls = listLines(s);
    const at = ls.findIndex((l) => l.row === s.sel);
    // keep the selected row in view, with its group heading when it fits
    const top = Math.max(0, Math.min(at - Math.floor(room / 2), ls.length - room));
    body = ls.slice(top, top + room).map((l) => (l.row === s.sel ? REV(cut(l.text, cols), cols) : cut(l.text, cols)));
    if (top > 0) body[0] = DIM(`   ↑ ${top} more above`);
    if (top + room < ls.length) body[body.length - 1] = DIM(`   ↓ ${ls.length - top - room + 1} more below`);
  } else {
    const ls = textLines(s, cols);
    s.scroll = Math.max(0, Math.min(s.scroll, ls.length - room));
    body = ls.slice(s.scroll, s.scroll + room);
    if (s.scroll > 0) body[0] = DIM(`   ↑ ${s.scroll} more above`);
    if (s.scroll + room < ls.length) body[body.length - 1] = DIM(`   ↓ ${ls.length - s.scroll - room + 1} more below`);
  }
  return [...head, ...body, ...Array(Math.max(0, room - body.length)).fill(""), ...foot];
}

// ---- terminal ----

const KEYMAP: Record<string, string> = {
  "\x1b": "esc", q: "esc", "\x03": "esc", " ": "space", "\r": "enter", "\n": "enter",
  "\x1b[A": "up", "\x1bOA": "up", "\x1b[B": "down", "\x1bOB": "down", "\x1b[5~": "pgup", "\x1b[6~": "pgdn",
};

function run() {
  const s = start();
  const draw = () => {
    const cols = process.stdout.columns || 120;
    const rowsN = process.stdout.rows || 40;
    // no newline after the last line, so the screen never scrolls
    process.stdout.write("\x1b[?25l\x1b[?7l\x1b[H" + render(s, cols, rowsN).map((l) => l + "\x1b[K").join("\r\n"));
  };
  const quit = () => { process.stdout.write("\x1b[?7h\x1b[?25h\x1b[2J\x1b[H"); process.exit(0); };
  draw();
  process.stdout.on("resize", draw);
  process.stdin.setRawMode?.(true);
  process.stdin.on("data", (d: Buffer) => {
    // keys typed fast arrive together: split them, arrow and page keys kept whole
    for (const raw of d.toString().match(/\x1b\[[0-9]*~|\x1b\[[A-D]|\x1bO[A-D]|\x1b|[^]/g) ?? []) if (!key(s, KEYMAP[raw] ?? raw)) quit();
    draw();
  });
}

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "open" && rest[0]) {
    const me = `${process.execPath} ${import.meta.path} run`;
    const p = spawn("tmux", ["display-popup", "-c", rest[0], "-w", "95%", "-h", "85%", "-T", " clean-up PROTOTYPE (#1000) ", "-E", me], { detached: true, stdio: "ignore" });
    p.on("error", () => {});
    p.unref();
  } else if (cmd === "run") run();
  else if (cmd === "print") {
    // print [--size COLSxROWS] keys...
    let cols = 131, rowsN = 39;
    if (rest[0] === "--size") { [cols, rowsN] = rest[1].split("x").map(Number); rest.splice(0, 2); }
    const s = start();
    for (const k of rest) if (!key(s, k)) break;
    console.log(render(s, cols, rowsN).join("\n").replace(/\x1b\[[0-9;]*m/g, ""));
  } else {
    console.error("usage: popup.ts open <client> | run | print [--size COLSxROWS] [keys...]");
    process.exit(2);
  }
}
