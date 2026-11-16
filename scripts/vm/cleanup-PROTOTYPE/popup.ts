// PROTOTYPE (#1000), throwaway: the Work map's clean-up page (#998 D1: V2 with the V3 key), tried on the
// 20 leftovers of 2026-11-16 before any of it is built. Every action is fake: it reads fixture/ only
// (raw git and GitHub output saved once by capture.sh, plus the 16 Nov record for the 11 already cleared)
// and prints what it would run. Not wired into Ctrl+b W.
//
//   bun popup.ts open <client>          opens it as a tmux pop-up on that client
//   bun popup.ts run                    the page itself, in this terminal
//   bun popup.ts print [keys...]        one screen as text after the keys, for a test: space enter y a u esc j k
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
export interface State { rows: Row[]; sel: number; ticked: Set<number>; screen: Screen; done: number[]; note: string }
export const start = (): State => ({ rows: allRows(), sel: 0, ticked: new Set(), screen: "list", done: [], note: "" });

// One key; returns false to close.
export function key(s: State, k: string): boolean {
  s.note = "";
  if (k === "esc") { if (s.screen === "list") return false; s.screen = "list"; return true; }
  const through = (s.screen === "dry" && k === "y") || (s.screen === "run" && k === "u");
  if (s.screen !== "list" && !through) { s.screen = "list"; return true; }
  if (k === "j" || k === "down") s.sel = Math.min(s.rows.length - 1, s.sel + 1);
  else if (k === "k" || k === "up") s.sel = Math.max(0, s.sel - 1);
  else if (k === "space") {
    const r = s.rows[s.sel];
    if (r.verdict === "blocked") s.note = `can't tick ${r.name}: ${r.reason}`;
    else if (s.ticked.has(s.sel)) s.ticked.delete(s.sel);
    else s.ticked.add(s.sel);
  } else if (k === "enter") { s.screen = s.ticked.size ? "dry" : "list"; if (!s.ticked.size) s.note = "tick rows with space first"; }
  else if (k === "y") {
    if (s.screen !== "dry") { s.note = "y runs from the dry run: Enter first"; return true; }
    s.done = [...s.ticked].sort((a, b) => a - b); s.ticked.clear(); s.screen = "run";
  } else if (k === "a") {
    if (s.rows[s.sel].verdict === "needs a look") s.screen = "brief";
    else s.note = `a is for "needs a look" rows; ${s.rows[s.sel].name} is ${s.rows[s.sel].verdict}`;
  } else if (k === "u") s.screen = "undo";
  return true;
}

const W = (t: string) => [...t].length;
const pad = (t: string, n: number) => t + " ".repeat(Math.max(0, n - W(t)));
const mark: Record<Verdict, string> = { safe: "✅ safe", "needs a look": "👀 needs a look", blocked: "⛔ blocked" };

export function render(s: State, cols = 120): string[] {
  const head = `🧹 clean-up · PROTOTYPE, nothing runs · leftovers of ${DAY}`;
  if (s.screen === "list") {
    const out = [head, ""];
    const nameW = Math.max(...s.rows.map((r) => W(r.name)));
    s.rows.forEach((r, i) => {
      if (r.extra && !s.rows[i - 1]?.extra) out.push("", "── not leftovers: two live rows, so you see \"blocked\" ──");
      const tick = r.verdict === "blocked" ? "[-]" : s.ticked.has(i) ? "[x]" : "[ ]";
      const line = `${tick} ${pad(r.name, nameW)}  ${pad(r.kind, 8)}  ${pad(r.repo === "navigator" ? "navigator" : "~/.claude", 9)}  ${pad(mark[r.verdict], 15)}  ${r.reason}  · ${r.source}`;
      const cut = W(line) > cols ? [...line].slice(0, cols - 1).join("") + "…" : line;
      out.push(i === s.sel ? `\x1b[7m${pad(cut, cols)}\x1b[0m` : cut);
    });
    const n = s.rows.filter((r) => !r.extra).length;
    out.push("", `${n} leftovers · ${s.ticked.size} ticked · bundles → ${BUNDLES}/`);
    if (s.note) out.push(`⚠ ${s.note}`);
    out.push("↑↓ move · space tick · Enter dry run · a ask a chat (👀 rows) · u undo list · Esc close");
    return out;
  }
  if (s.screen === "dry") {
    const rs = [...s.ticked].sort((a, b) => a - b).map((i) => s.rows[i]);
    const out = [head, "", "Dry run: nothing has run yet", ""];
    out.push(`${pad("row", 32)}${pad("removes", 22)}${pad("only on VM", 12)}git-ignored kept`);
    for (const r of rs) out.push(`${pad(r.name, 32)}${pad(r.kind === "worktree" ? "worktree + branch" : "local branch", 22)}${pad("0", 12)}${r.ignored.length ? r.ignored.join(", ") : "none"}`);
    out.push("", `Each gets a bundle (a one-file backup of the branch) in ${BUNDLES}/ first.`, "Runs in order, stops at the first failure.", "", "y run · any other key back");
    return out;
  }
  if (s.screen === "run") {
    const out = [head, "", "Would run (fake: nothing ran):", ""];
    s.done.forEach((i, n) => { out.push(`${n + 1}. ${s.rows[i].name}`); for (const l of steps(s.rows[i])) out.push(`   $ ${l}`); });
    out.push("", "u undo list · any key back");
    return out;
  }
  if (s.screen === "brief") return [head, "", ...brief(s.rows[s.sel]), "", "(fake: no pane opened) · any key back"];
  const rs = s.done.length ? s.done.map((i) => s.rows[i]) : [s.rows[s.sel]];
  const out = [head, "", s.done.length ? "Undo list for what y would have run:" : `Undo list (nothing run yet; shown for ${s.rows[s.sel].name}):`, ""];
  for (const r of rs) { out.push(r.name); for (const l of undo(r)) out.push(`   $ ${l}`); }
  out.push("", "any key back");
  return out;
}

// ---- terminal ----

function run() {
  const s = start();
  const draw = () => {
    const cols = process.stdout.columns || 120;
    process.stdout.write("\x1b[?25l\x1b[H" + render(s, cols).map((l) => l + "\x1b[K").join("\r\n") + "\x1b[J");
  };
  const quit = () => { process.stdout.write("\x1b[?25h\x1b[2J\x1b[H"); process.exit(0); };
  draw();
  process.stdout.on("resize", draw);
  process.stdin.setRawMode?.(true);
  process.stdin.on("data", (d: Buffer) => {
    const raw = d.toString();
    const k = ({ "\x1b": "esc", q: "esc", "\x03": "esc", " ": "space", "\r": "enter", "\n": "enter", "\x1b[A": "up", "\x1bOA": "up", "\x1b[B": "down", "\x1bOB": "down" } as Record<string, string>)[raw] ?? raw;
    if (!key(s, k)) quit();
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
    const s = start();
    for (const k of rest) if (!key(s, k)) break;
    console.log(render(s, 200).join("\n").replace(/\x1b\[[0-9;]*m/g, ""));
  } else {
    console.error("usage: popup.ts open <client> | run | print [keys...]");
    process.exit(2);
  }
}
