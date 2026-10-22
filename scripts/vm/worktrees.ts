// Worktree state (#547): one row per git worktree of navigator and ~/.claude (~/claude-wt), saying
// its issue open or closed (or, with no issue in its name, its branch merged), the tmux pane it is in,
// ● unsaved, the work guard's claim 🔒 live or gone, its size, and 🧹 removable: issue closed (or
// branch merged), nothing unsaved, no commit off origin/main. "Stale" is retired (decision 3).
//
//   bun worktrees.ts menu <client>   Ctrl+b W: a tmux menu of every worktree; Enter jumps to its pane
//   bun worktrees.ts bar             tmux bar: "🧹 removable: <name> (<size>), +n", empty when none
//   bun worktrees.ts list            the rows as text, for a chat (#521 reuses it)
//   bun worktrees.ts refresh         rebuild the caches now (the bar and menu start it themselves)
//
// The menu and bar never wait on GitHub or du: issue states come through gh-app at most once a
// minute (decision 5) and sizes every 10 min, both cached in ~/.cache/navi-worktrees by a background
// refresh behind flock, which also saves the rows the bar and disk-space.ts read.
// Every outside path is an env override, so the tests never touch the real tmux, claims or worktrees.

import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { basename, dirname, join } from "node:path";

const HOME = process.env.HOME ?? "/home/joy";
const env = process.env;
export const REPOS = (env.NAVI_WT_REPOS ?? `${HOME}/navigator:${HOME}/.claude`).split(":").filter(Boolean);
const CLAIMS = env.NAVI_WT_CLAIMS ?? `${HOME}/.claude/state/claims.json`;
const SESSIONS = env.NAVI_WT_SESSIONS ?? `${HOME}/.claude/sessions`;
export const CACHE = env.NAVI_WT_CACHE ?? `${HOME}/.cache/navi-worktrees`;
const GH = env.NAVI_WT_GH ?? `${HOME}/.local/bin/gh-app`;
const TMUX = env.NAVI_WT_TMUX_SOCKET ? ["tmux", "-L", env.NAVI_WT_TMUX_SOCKET] : ["tmux"];
const ISSUES_EVERY = 60_000;
const SIZES_EVERY = 10 * 60_000;
const ROWS_EVERY = 60_000;

export type Claim = "live" | "gone" | null;
export interface Row {
  name: string; // shown name: issue-<n>, or the folder name, with claude-wt/ for ~/claude-wt
  path: string;
  branch: string; // "" when detached
  issue: number | null;
  issueState: "open" | "closed" | null; // null: not known yet
  merged: boolean; // no commit off origin/main
  unsaved: boolean;
  panes: { id: string; where: string }[];
  claim: Claim;
  bytes: number | null;
  removable: boolean;
}

// ---- pure parts ----

export interface Worktree { path: string; branch: string }

// `git worktree list --porcelain`, the main folder and folders already gone (prunable) left out.
export function parseWorktrees(porcelain: string): Worktree[] {
  const blocks = porcelain.trim().split(/\n\n+/).filter(Boolean);
  return blocks.slice(1).flatMap((b) => {
    const lines = b.split("\n");
    const path = lines.find((l) => l.startsWith("worktree "))?.slice(9);
    if (!path || lines.some((l) => l.startsWith("prunable"))) return [];
    const ref = lines.find((l) => l.startsWith("branch "))?.slice(7) ?? "";
    return [{ path, branch: ref.replace(/^refs\/heads\//, "") }];
  });
}

export const issueOf = (folder: string) => {
  const m = /^issue-(\d+)(?:-|$)/.exec(folder);
  return m ? Number(m[1]) : null;
};

// The name shown: issue-<n> for an issue's worktree, the folder name otherwise, and the parent folder
// before it when that is not navigator's own .claude/worktrees (so ~/claude-wt rows say claude-wt/).
export function shownName(path: string): string {
  const folder = basename(path);
  const n = issueOf(folder);
  const short = n === null ? folder : `issue-${n}`;
  const parent = dirname(path);
  return parent.endsWith("/.claude/worktrees") ? short : `${basename(parent)}/${short}`;
}

export const isRemovable = (r: Pick<Row, "issue" | "issueState" | "merged" | "unsaved">) =>
  !r.unsaved && r.merged && (r.issue === null || r.issueState === "closed");

// Panes whose folder is the worktree or inside it; paths compared with a trailing / so issue-52
// never matches issue-524.
export function panesIn(path: string, panes: { id: string; where: string; dir: string }[]) {
  return panes.filter((p) => p.dir === path || p.dir.startsWith(path + "/")).map(({ id, where }) => ({ id, where }));
}

// A claim is live while its session's Claude process runs.
export function claimOf(folder: string, claims: Record<string, { session: string }>, liveSessions: Set<string>): Claim {
  const c = claims[folder];
  if (!c) return null;
  return liveSessions.has(c.session) ? "live" : "gone";
}

export function size(b: number | null): string {
  if (b === null) return "…";
  const MB = 1024 ** 2;
  return b >= 1024 * MB ? `${(b / 1024 / MB).toFixed(1)} GB` : `${Math.max(1, Math.round(b / MB))} MB`;
}

// Terminal columns: the emoji marks (🌿 🔒 🔓 🧹) take two, everything else here one.
export const width = (s: string) => [...s].reduce((n, ch) => n + ((ch.codePointAt(0) ?? 0) >= 0x1f000 ? 2 : 1), 0);

const esc = (s: string) => s.replace(/#/g, "##"); // tmux reads menu text and #() output as formats

function state(r: Row): string {
  if (r.issue === null) return r.merged ? "merged" : "not merged";
  return `#${r.issue} ${r.issueState ?? "?"}`;
}

// One menu line per row, columns padded to the widest; the marks after the size.
export function menuLines(rows: Row[]): string[] {
  const cols = rows.map((r) => [
    `🌿 ${r.name}`,
    state(r),
    r.panes.length ? `pane ${r.panes[0].where}${r.panes.length > 1 ? ` +${r.panes.length - 1}` : ""}` : "no pane",
    r.claim === "live" ? "🔒 live" : r.claim === "gone" ? "🔓 claim gone" : "",
    r.unsaved ? "● unsaved" : "",
    size(r.bytes),
    r.removable ? "🧹" : "",
  ]);
  const w = cols[0]?.map((_, i) => Math.max(...cols.map((c) => width(c[i])))) ?? [];
  return cols.map((c) => c.map((x, i) => x + " ".repeat(w[i] - width(x))).join("  ").trimEnd());
}

// display-menu arguments: a row with a pane jumps there, one without is shown dimmed (a leading -).
export function menuArgs(rows: Row[], client: string): string[] {
  const args = ["display-menu", "-c", client, "-T", "#[align=centre] Worktrees (Ctrl+b W) ", "-x", "C", "-y", "C"];
  const lines = menuLines(rows);
  rows.forEach((r, i) => {
    const key = i < 9 ? String(i + 1) : "";
    if (r.panes.length) {
      const p = r.panes[0].id;
      args.push(esc(lines[i]), key, `switch-client -c ${client} -t ${p} ; select-window -t ${p} ; select-pane -t ${p}`);
    } else args.push(`-${esc(lines[i])}`, key, "");
  });
  if (!rows.length) args.push("-no worktrees", "", "");
  args.push("", "", "", "-Enter: go to its pane     Esc: close", "", "");
  return args;
}

// The bar: up to 2 removable worktrees, biggest first, then how many more.
export function barText(rows: Row[]): string {
  const rm = rows.filter((r) => r.removable).sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0));
  if (!rm.length) return "";
  const shown = rm.slice(0, 2).map((r) => `${r.name} (${size(r.bytes)})`).join(", ");
  return esc(`🧹 removable: ${shown}${rm.length > 2 ? `, +${rm.length - 2}` : ""} `);
}

// ---- reading the machine ----

async function out(cmd: string[], cwd?: string): Promise<{ ok: boolean; text: string }> {
  try {
    const p = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "ignore", env: { ...env, GIT_OPTIONAL_LOCKS: "0" } });
    const text = await new Response(p.stdout).text();
    return { ok: (await p.exited) === 0, text };
  } catch {
    return { ok: false, text: "" };
  }
}
const git = (dir: string, ...a: string[]) => out(["git", "-c", "core.fsmonitor=false", "-C", dir, ...a]);

const readJson = <T>(file: string, fallback: T): T => {
  try { return JSON.parse(readFileSync(file, "utf8")); } catch { return fallback; }
};
const writeJson = (file: string, data: unknown) => {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data));
  renameSync(tmp, file);
};
const age = (file: string) => { try { return Date.now() - statSync(file).mtimeMs; } catch { return Infinity; } };
const real = (p: string) => { try { return realpathSync(p); } catch { return p; } };

function liveSessions(): Set<string> {
  const live = new Set<string>();
  let files: string[] = [];
  try { files = readdirSync(SESSIONS).filter((f) => f.endsWith(".json")); } catch { return live; }
  for (const f of files) {
    const s = readJson<{ pid?: number; sessionId?: string }>(join(SESSIONS, f), {});
    if (s.pid && s.sessionId && existsSync(`/proc/${s.pid}`)) live.add(s.sessionId);
  }
  return live;
}

async function tmuxPanes() {
  const r = await out([...TMUX, "list-panes", "-a", "-F", "#{pane_id}\t#{session_name}:#{window_index}.#{pane_index}\t#{pane_current_path}"]);
  return r.text.split("\n").filter(Boolean).map((l) => {
    const [id, where, dir] = l.split("\t");
    return { id, where, dir: real(dir) };
  });
}

// Every worktree of every repo, with the cheap facts read now and the slow ones from the caches.
export async function rows(): Promise<Row[]> {
  const issues = readJson<{ states?: Record<string, string> }>(join(CACHE, "issues.json"), {}).states ?? {};
  const sizes = readJson<{ bytes?: Record<string, number> }>(join(CACHE, "sizes.json"), {}).bytes ?? {};
  const claims = readJson<Record<string, { session: string }>>(CLAIMS, {});
  const [panes, live] = [await tmuxPanes(), liveSessions()];
  const lists = await Promise.all(REPOS.map((r) => git(r, "worktree", "list", "--porcelain")));
  const wts = lists.flatMap((l) => (l.ok ? parseWorktrees(l.text) : []));
  return Promise.all(wts.map(async (w): Promise<Row> => {
    const path = real(w.path);
    const folder = basename(path);
    const [st, off] = await Promise.all([
      git(path, "status", "--porcelain"),
      git(path, "rev-list", "--count", "origin/main..HEAD"),
    ]);
    const issue = issueOf(folder);
    const s = issue === null ? undefined : issues[String(issue)];
    const r: Row = {
      name: shownName(path),
      path,
      branch: w.branch,
      issue,
      issueState: s === "OPEN" ? "open" : s === "CLOSED" ? "closed" : null,
      merged: off.ok && off.text.trim() === "0",
      unsaved: !st.ok || st.text.trim() !== "",
      panes: panesIn(path, panes),
      // claims name navigator's .claude/worktrees folders only
      claim: dirname(path).endsWith("/.claude/worktrees") ? claimOf(folder, claims, live) : null,
      bytes: sizes[path] ?? null,
      removable: false,
    };
    r.removable = isRemovable(r);
    return r;
  }));
}

// The background refresh: issue states once a minute, sizes every 10 min (and for any new
// worktree), then the rows the bar reads.
export async function refresh() {
  let rs = await rows();
  const issuesFile = join(CACHE, "issues.json");
  const nums = rs.filter((r) => r.issue !== null);
  if (nums.length && (age(issuesFile) > ISSUES_EVERY || nums.some((r) => r.issueState === null))) {
    if (age(issuesFile) > 15_000) { // a failing gh-app is tried again at most every 15 s
      const r = await out([GH, "gh", "issue", "list", "-R", "codeapplied/navigator", "--state", "all", "--limit", "1000", "--json", "number,state"]);
      let states: Record<string, string> | null = null;
      try { states = Object.fromEntries((JSON.parse(r.text) as { number: number; state: string }[]).map((i) => [i.number, i.state])); } catch {}
      if (r.ok && states) writeJson(issuesFile, { at: new Date().toISOString(), states });
    }
  }
  const sizesFile = join(CACHE, "sizes.json");
  if (age(sizesFile) > SIZES_EVERY || rs.some((r) => r.bytes === null)) {
    const bytes: Record<string, number> = {};
    await Promise.all(rs.map(async (r) => {
      const d = await out(["du", "-s", "-B1", r.path]);
      const n = Number(d.text.split("\t")[0]);
      if (d.text && Number.isFinite(n)) bytes[r.path] = n;
    }));
    writeJson(sizesFile, { at: new Date().toISOString(), bytes });
  }
  rs = await rows();
  writeJson(join(CACHE, "rows.json"), { at: new Date().toISOString(), rows: rs });
  return rs;
}

// The rows saved by the last refresh, for the bar and disk-space.ts; [] before the first one.
export const savedRows = (): Row[] => readJson<{ rows?: Row[] }>(join(CACHE, "rows.json"), {}).rows ?? [];

// Starts a refresh in the background when a cache is due; flock keeps it to one at a time, since
// every client draws the bar every 5 s.
export function refreshIfDue() {
  if (age(join(CACHE, "rows.json")) < ROWS_EVERY) return;
  mkdirSync(CACHE, { recursive: true });
  const p = spawn("flock", ["-n", join(CACHE, "lock"), process.execPath, import.meta.path, "refresh"], { detached: true, stdio: "ignore" });
  p.on("error", () => {});
  p.unref();
}

if (import.meta.main) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "bar") {
    refreshIfDue();
    process.stdout.write(barText(savedRows()));
  } else if (cmd === "menu") {
    if (!arg) { console.error("usage: worktrees.ts menu <client>"); process.exit(2); }
    refreshIfDue();
    const rs = await rows();
    // tmux's display-menu waits for the menu to close: leave it running, so this returns at once
    const p = spawn(TMUX[0], [...TMUX.slice(1), ...menuArgs(rs, arg)], { detached: true, stdio: "ignore" });
    p.on("error", () => {});
    p.unref();
  } else if (cmd === "list") {
    console.log(menuLines(await rows()).join("\n") || "no worktrees");
  } else if (cmd === "refresh") {
    await refresh();
  } else {
    console.error("usage: worktrees.ts menu <client> | bar | list | refresh");
    process.exit(2);
  }
}
