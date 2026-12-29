// Worktree state (#547): one row per git worktree of navigator and ~/.claude (~/claude-wt), saying
// its issue open or closed (or, with no issue in its name, its branch merged), the tmux pane it is in,
// ● unsaved, the work guard's claim 🔒 live or gone, its size, and 🧹 removable: issue closed (or
// branch merged), nothing unsaved, no commit off origin/main, and no live chat in it (#521). "Stale"
// is retired (decision 3). Its branch's latest PR and checks come along (#521, decision 4).
//
//   bun worktrees.ts bar             tmux bar: "🧹 removable: <name> (<size>), +n", empty when none
//   bun worktrees.ts list            the rows as text, for a chat
//   bun worktrees.ts refresh         rebuild the caches now (the bar and the Work map start it themselves)
//
// The Work map (workmap.ts, Ctrl+b W, #521) reads the same rows. Nothing here waits on GitHub or
// du: issue, PR and check states come through gh-app at most once a minute (decision 5) and sizes
// every 10 min, all cached in ~/.cache/navi-worktrees by a background refresh behind flock, which
// also saves the rows the bar and disk-space.ts read.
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
export const TMUX = env.NAVI_WT_TMUX_SOCKET ? ["tmux", "-L", env.NAVI_WT_TMUX_SOCKET] : ["tmux"];
const ISSUES_EVERY = 60_000;
const SIZES_EVERY = 10 * 60_000;
const ROWS_EVERY = 60_000;

export type Claim = "live" | "gone" | null;
export type Checks = "pass" | "fail" | "running" | null; // null: no checks
export interface Pr { number: number; state: "open" | "merged" | "closed"; checks: Checks }
export interface Row {
  name: string; // shown name: issue-<n>, or the folder name, with claude-wt/ for ~/claude-wt
  path: string;
  repo: string; // the main folder it belongs to
  main: boolean; // the repo's main folder itself: never removable
  branch: string; // "" when detached
  issue: number | null;
  issueState: "open" | "closed" | null; // null: not known yet
  merged: boolean; // no commit off origin/main
  unsaved: boolean;
  panes: { id: string; where: string }[];
  claim: Claim;
  chat: boolean; // a live Claude chat started in it, a pane or not
  pr: Pr | null;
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

// A live claim or a live chat keeps it: ~/claude-wt folders have no claims, so the chat counts too.
export const isRemovable = (r: Pick<Row, "issue" | "issueState" | "merged" | "unsaved" | "claim" | "chat"> & { main?: boolean }) =>
  !r.main && !r.unsaved && r.merged && r.claim !== "live" && !r.chat && (r.issue === null || r.issueState === "closed");

// A folder is the path or inside it; compared with a trailing / so issue-52 never matches issue-524.
export const inside = (dir: string, path: string) => dir === path || dir.startsWith(path + "/");

// Panes whose folder is the worktree or inside it; a main folder leaves out its worktrees' panes.
export function panesIn(path: string, panes: { id: string; where: string; dir: string }[], skip: string[] = []) {
  return panes
    .filter((p) => inside(p.dir, path) && !skip.some((s) => s !== path && inside(s, path) && inside(p.dir, s)))
    .map(({ id, where }) => ({ id, where }));
}

// GitHub's check list for a PR, as one state: any failure fails, then any still running.
export function checksOf(rollup: { status?: string; conclusion?: string; state?: string }[] | null | undefined): Checks {
  if (!rollup?.length) return null;
  const bad = new Set(["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED", "STARTUP_FAILURE"]);
  if (rollup.some((c) => bad.has(c.conclusion ?? "") || bad.has(c.state ?? ""))) return "fail";
  if (rollup.some((c) => (c.status && c.status !== "COMPLETED") || c.state === "PENDING" || c.state === "EXPECTED")) return "running";
  return "pass";
}

// "owner/name" from a GitHub remote URL, null for anything else.
export const slugOf = (url: string) => /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(url.trim())?.[1] ?? null;

// A claim is live while its session's Claude process runs.
export function claimOf(folder: string, claims: Record<string, { session: string }>, liveSessions: Set<string>): Claim {
  const c = claims[folder];
  if (!c) return null;
  return liveSessions.has(c.session) ? "live" : "gone";
}

// The work guard's claim on a .claude/worktrees folder is held by a running chat (clear.ts blocks on it, #1394).
export function liveClaimOn(path: string): boolean {
  if (!dirname(path).endsWith("/.claude/worktrees")) return false;
  const claims = readJson<Record<string, { session: string }>>(CLAIMS, {});
  return claimOf(basename(path), claims, new Set(sessions().map((s) => s.id))) === "live";
}

export function size(b: number | null): string {
  if (b === null) return "…";
  const MB = 1024 ** 2;
  return b >= 1024 * MB ? `${(b / 1024 / MB).toFixed(1)} GB` : `${Math.max(1, Math.round(b / MB))} MB`;
}

// Terminal columns: the emoji marks take two, everything else here one (✏️ is two by its trailing U+FE0F).
const WIDE = new Set([0x23f3, 0x231b, 0x2705, 0x274c]);
export const width = (s: string) => [...s].reduce((n, ch) => { const c = ch.codePointAt(0) ?? 0; return n + (c >= 0x1f000 || WIDE.has(c) ? 2 : 1); }, 0);

const esc = (s: string) => s.replace(/#/g, "##"); // tmux reads #() output as formats

export function state(r: Row): string {
  if (r.main) return r.branch || "detached";
  if (r.issue === null) return r.merged ? "merged" : "not merged";
  return `#${r.issue} ${r.issueState ?? "?"}`;
}

const CHECK_MARK = { pass: " ✅", fail: " ❌", running: " 🟡" } as const;
export function prText(pr: Pr | null): string {
  if (!pr) return "";
  return pr.state === "open" ? `PR #${pr.number}${pr.checks ? CHECK_MARK[pr.checks] : ""}` : `PR #${pr.number} ${pr.state}`;
}

export const claimText = (c: Claim) => (c === "live" ? "🔒 live" : c === "gone" ? "🔓 claim gone" : "");

// One line per row, columns padded to the widest; the marks after the size.
export function listLines(rows: Row[]): string[] {
  const cols = rows.map((r) => [
    `${r.main ? "🏠" : "🌿"} ${r.name}`,
    state(r),
    prText(r.pr),
    r.panes.length ? `pane ${r.panes[0].where}${r.panes.length > 1 ? ` +${r.panes.length - 1}` : ""}` : "no pane",
    claimText(r.claim),
    r.unsaved ? "● unsaved" : "",
    size(r.bytes),
    r.removable ? "🧹" : "",
  ]);
  const w = cols[0]?.map((_, i) => Math.max(...cols.map((c) => width(c[i])))) ?? [];
  return cols.map((c) => c.map((x, i) => x + " ".repeat(w[i] - width(x))).join("  ").trimEnd());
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

// A live Claude chat: its session file names a running process. tmux is "<session>:@<window>.%<pane>"
// when it started in a tmux pane.
export interface Session { id: string; name: string; cwd: string; pane: string | null }
export function sessions(): Session[] {
  const live: Session[] = [];
  let files: string[] = [];
  // Sorted by file name (the chat's pid): readdir's order differs between disks, and lists built from this follow it.
  try { files = readdirSync(SESSIONS).filter((f) => f.endsWith(".json")).sort((a, b) => a.localeCompare(b, "en", { numeric: true })); } catch { return live; }
  for (const f of files) {
    const s = readJson<{ pid?: number; sessionId?: string; name?: string; cwd?: string; tmux?: string }>(join(SESSIONS, f), {});
    if (!s.pid || !s.sessionId || !existsSync(`/proc/${s.pid}`)) continue;
    const pane = /(%\d+)$/.exec(s.tmux ?? "")?.[1] ?? null;
    live.push({ id: s.sessionId, name: s.name ?? "", cwd: s.cwd ? real(s.cwd) : "", pane });
  }
  return live;
}

// shown: a tmux client (a VS Code tab) shows its session; created: the session's start, Unix seconds
export interface Pane { id: string; where: string; session: string; shown: boolean; created: number; dir: string; title: string; line?: string }
export async function tmuxPanes(): Promise<Pane[]> {
  const f = ["#{pane_id}", "#{session_name}:#{window_index}.#{pane_index}", "#{session_name}", "#{session_attached}", "#{session_created}", "#{pane_current_path}", "#{@line}", "#{pane_title}"];
  const r = await out([...TMUX, "list-panes", "-a", "-F", f.join("\t")]);
  return r.text.split("\n").filter(Boolean).map((l) => {
    const [id, where, session, attached, created, dir, line, ...title] = l.split("\t");
    return { id, where, session, shown: Number(attached) > 0, created: Number(created), dir: real(dir), line, title: title.join("\t") };
  });
}

export interface Machine { rows: Row[]; panes: Pane[]; sessions: Session[] }

// Every worktree of every repo, the main folders first, with the cheap facts read now and the slow
// ones from the caches; the panes and chats come along for the Work map.
export async function machine(): Promise<Machine> {
  const issues = readJson<{ states?: Record<string, string> }>(join(CACHE, "issues.json"), {}).states ?? {};
  const prs = readJson<{ prs?: Record<string, Pr> }>(join(CACHE, "prs.json"), {}).prs ?? {};
  const sizes = readJson<{ bytes?: Record<string, number> }>(join(CACHE, "sizes.json"), {}).bytes ?? {};
  const claims = readJson<Record<string, { session: string }>>(CLAIMS, {});
  const [panes, chats] = [await tmuxPanes(), sessions()];
  const live = new Set(chats.map((c) => c.id));
  const repos = REPOS.map(real);
  const lists = await Promise.all(repos.map((r) => git(r, "worktree", "list", "--porcelain")));
  const mains = await Promise.all(repos.map(async (repo, i) => ({
    path: repo, repo, main: true, branch: (await git(repo, "branch", "--show-current")).text.trim(), ok: lists[i].ok,
  })));
  const wts = [
    ...mains.filter((m) => m.ok),
    ...repos.flatMap((repo, i) => (lists[i].ok ? parseWorktrees(lists[i].text).map((w) => ({ ...w, path: real(w.path), repo, main: false })) : [])),
  ];
  const allPaths = wts.map((w) => w.path);
  const rows = await Promise.all(wts.map(async (w): Promise<Row> => {
    const path = w.path;
    const folder = basename(path);
    const [st, off] = w.main ? [{ ok: true, text: "" }, { ok: false, text: "" }] : await Promise.all([
      git(path, "status", "--porcelain"),
      git(path, "rev-list", "--count", "origin/main..HEAD"),
    ]);
    const issue = w.main ? null : issueOf(folder);
    const s = issue === null ? undefined : issues[String(issue)];
    // a chat counts where it started; a main folder holds those not in one of its worktrees
    const own = (dir: string) => inside(dir, path) && !allPaths.some((p) => p !== path && inside(p, path) && inside(dir, p));
    const r: Row = {
      name: w.main ? basename(path) : shownName(path),
      path,
      repo: w.repo,
      main: w.main,
      branch: w.branch,
      issue,
      issueState: s === "OPEN" ? "open" : s === "CLOSED" ? "closed" : null,
      merged: off.ok && off.text.trim() === "0",
      unsaved: !st.ok || st.text.trim() !== "",
      panes: panesIn(path, panes, allPaths),
      // claims name navigator's .claude/worktrees folders only
      claim: !w.main && dirname(path).endsWith("/.claude/worktrees") ? claimOf(folder, claims, live) : null,
      chat: chats.some((c) => own(c.cwd)),
      pr: w.main || !w.branch ? null : prs[`${w.repo}\t${w.branch}`] ?? null,
      bytes: w.main ? null : sizes[path] ?? null,
      removable: false,
    };
    r.removable = isRemovable(r);
    return r;
  }));
  return { rows, panes, sessions: chats };
}

// The worktrees alone, main folders left out: the bar, the list and disk-space.ts.
export const rows = async (): Promise<Row[]> => (await machine()).rows.filter((r) => !r.main);

// Each repo's PRs, newest first, as "<repo>\t<branch>" → its latest PR; a repo whose fetch fails
// keeps its states from the last one.
async function fetchPrs(repos: string[], old: Record<string, Pr>): Promise<Record<string, Pr>> {
  const prs: Record<string, Pr> = {};
  for (const repo of repos) {
    const slug = slugOf((await git(repo, "remote", "get-url", "origin")).text);
    if (!slug) continue;
    const r = await out([GH, "gh", "pr", "list", "-R", slug, "--state", "all", "--limit", "200", "--json", "number,headRefName,state,statusCheckRollup"]);
    let list: { number: number; headRefName: string; state: string; statusCheckRollup?: [] }[] | null = null;
    try { list = r.ok ? JSON.parse(r.text) : null; } catch {}
    if (!Array.isArray(list)) {
      for (const [k, v] of Object.entries(old)) if (k.startsWith(`${repo}\t`)) prs[k] = v;
      continue;
    }
    for (const p of list.sort((a, b) => b.number - a.number)) {
      const key = `${repo}\t${p.headRefName}`;
      if (prs[key]) continue;
      prs[key] = { number: p.number, state: p.state.toLowerCase() as Pr["state"], checks: checksOf(p.statusCheckRollup) };
    }
  }
  return prs;
}

// The background refresh: issue, PR and check states once a minute, sizes every 10 min (and for any
// new worktree), then the rows the bar reads.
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
  const prsFile = join(CACHE, "prs.json");
  if (rs.length && age(prsFile) > ISSUES_EVERY) {
    const old = readJson<{ prs?: Record<string, Pr> }>(prsFile, {}).prs ?? {};
    writeJson(prsFile, { at: new Date().toISOString(), prs: await fetchPrs(REPOS.map(real), old) });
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
// Up to a minute old, so 🧹 is checked again against the chats and claims live now (#521).
export function savedRows(): Row[] {
  const saved = readJson<{ rows?: Row[] }>(join(CACHE, "rows.json"), {}).rows ?? [];
  const chats = sessions();
  const claims = readJson<Record<string, { session: string }>>(CLAIMS, {});
  const live = new Set(chats.map((c) => c.id));
  return saved.map((r) => {
    const chat = r.chat || chats.some((c) => inside(c.cwd, r.path));
    const claim = dirname(r.path).endsWith("/.claude/worktrees") ? claimOf(basename(r.path), claims, live) : null;
    const now = { ...r, chat, claim };
    return { ...now, removable: r.removable && isRemovable(now) };
  });
}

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
  const [cmd] = process.argv.slice(2);
  if (cmd === "bar") {
    refreshIfDue();
    process.stdout.write(barText(savedRows()));
  } else if (cmd === "list") {
    console.log(listLines(await rows()).join("\n") || "no worktrees");
  } else if (cmd === "refresh") {
    await refresh();
  } else {
    console.error("usage: worktrees.ts bar | list | refresh");
    process.exit(2);
  }
}
