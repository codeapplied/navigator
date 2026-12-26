// gh-dora (#968): #830's GitHub-use numbers for any window, counted the way #830 counted them on 2026-11-07
// with one-off code, so Proof 3 on #830 and the checks of #836 and #849 compare like with like.
//
// Run: bun scripts/gh-dora.ts [--since D] [--until D] [--nav-ref R] [--cc-ref R]   (default: the last 14 days; refs default to origin/main)
//   D is YYYY-MM-DD, read in IST: --since from 00:00, --until to 23:59:59. A full ISO time is used as given,
//   e.g. --until 2026-11-07T15:40:00+05:30 for #830's own window. Fetch origin/main first: git is read there.
// GitHub goes through gh-app (GH_DORA_GH overrides it); saved chats are read from ~/.claude/projects
// (GH_DORA_CHATS overrides it). Reads only.
//
// The measures (#830, "How it was counted"; quantiles are a[floor(n·f)] of the sorted list, as on 7 Nov):
//   merges to main     merge commits on origin/main, first parent, committed in the window; per day over the window's length
//   commit→merge       strict lead time: a merge's branch (h^1..h^2), its first authored commit → the merge.
//                      After #938 a branch opens with an empty claim commit ("claimed: draft PR opened at the start"):
//                      it is skipped, so the clock starts at the first commit of real work (#968 D2)
//   claim→merge        real lead time: the issue's claim → the merge of a PR for it (issue from the branch's
//                      issue-<n>, else the first issue it closes). The claim is the first `gh-project start <n>` in
//                      the saved chats, or, for a PR opened from #938's merge on, the draft PR's creation, whichever
//                      is first (#968 D2). A merged PR with no claim before its merge is left out
//   filed→closed       issues closed as completed in the window: filed → closed
//   change fail rate   PRs merged in the window that a fix PR follows: a merged PR on the same issue, within 72 h,
//                      titled fix / review / pointer / follow. A proxy: a break filed as a new issue is not caught
//   restore            the failing PR's merge → its fix PR's merge
//   reverts            commits on origin/main in the window whose subject starts "Revert"
//   failed steps       Bash results marked is_error in the window whose command runs git, gh, gh-app, gh-project
//                      or ship: top-level saved chats only (no subagents), files last written before the window skipped
//   how-to words       `wc -w` of #830's file list as it stood on origin/main at the window's end
// A window holding #938's merge (2026-11-12 12:06 IST) mixes the two claim rules: its two lead times say so.

import { readdirSync, readFileSync, statSync } from "node:fs";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const IST = 5.5 * HOUR;
export const CUT_938 = Date.parse("2026-11-12T06:36:40Z"); // PR #943, #938's merge
const CLAIM_COMMIT = /claimed: draft PR opened at the start/;
const FIX_TITLE = /fix|review|pointer|follow/i;
const GIT_CMD = /(^|[\s;&|(])(git|gh-app|gh-project|gh|ship|scripts\/vm\/ship)\s/;

// #830's file list (its "Limits" note), navigator's and claude-config's.
export const WORD_FILES = [
  "AGENTS.md",
  "docs/agents/issue-tracker.md",
  "docs/agents/triage-labels.md",
  ".claude/skills/yaarjoy-navi-issue-start/SKILL.md",
  ".claude/skills/yaarjoy-navi-issue-watch/SKILL.md",
  ".claude/skills/yaarjoy-navi-issue-close/SKILL.md",
  ".claude/skills/yaarjoy-navi-issue-file/SKILL.md",
  ".claude/skills/yaarjoy-navi-handoff/SKILL.md",
  "docs/issue-anatomy.md",
  "docs/agents/github.md",
];
export const CLAUDE_WORD_FILES = ["skills/yaarjoy-git/SKILL.md"];
export const WORD_BASELINE = 14_523;
// #842's Check: the files it changed plus github.md, at most half the 4 files' 14,165 at its claim (#842 D1).
export const PAGE_FILES = ["docs/agents/issue-tracker.md", "docs/agents/triage-labels.md", "docs/issue-anatomy.md", "docs/agents/github.md", "~/.claude/skills/yaarjoy-git/SKILL.md"];
export const PAGE_BAR = 7_083;

export interface Window { since: number; until: number }
export interface Commit { at: number; subject: string }
export interface Merge { at: number; commits: Commit[] }
export interface Pr { number: number; title: string; createdAt: string; mergedAt: string | null; headRefName: string; closes: number[] }
export interface Issue { number: number; createdAt: string; closedAt: string | null; stateReason: string | null }
export interface Fail { cmd: string; out: string }
export interface Words { file: string; words: number | null }
export interface Inputs {
  merges: Merge[];
  reverts: number;
  prs: Pr[];
  issues: Issue[];
  starts: Record<number, number>; // issue → first `gh-project start` in the saved chats
  fails: Fail[];
  words: Words[];
}

export function parseWindow(since?: string, until?: string, now = Date.now()): Window {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const u = until === undefined ? now : day.test(until) ? Date.parse(`${until}T23:59:59.999+05:30`) : Date.parse(until);
  const s = since === undefined ? u - 14 * DAY : day.test(since) ? Date.parse(`${since}T00:00:00+05:30`) : Date.parse(since);
  if (Number.isNaN(s) || Number.isNaN(u)) throw new Error(`gh-dora: can't read the window: --since ${since} --until ${until}`);
  if (s >= u) throw new Error("gh-dora: --since must come before --until");
  return { since: s, until: u };
}

const inWin = (t: number, w: Window) => t >= w.since && t <= w.until;
export const spans938 = (w: Window) => inWin(CUT_938, w);

// The 7 Nov quantile: the sorted list's element at floor(n·f); p50 is a[n>>1].
export function quantile(xs: number[], f: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(s.length * f))];
}

export function issueOf(pr: Pr): number | null {
  const m = pr.headRefName.match(/issue-(\d+)/);
  return m ? +m[1] : (pr.closes[0] ?? null);
}

// Strict lead time per merge in the window, claim commits skipped.
export function strictLeads(merges: Merge[], w: Window): number[] {
  const out: number[] = [];
  for (const m of merges) {
    if (!inWin(m.at, w)) continue;
    const work = m.commits.filter((c) => !CLAIM_COMMIT.test(c.subject));
    if (!work.length) continue;
    out.push(m.at - Math.min(...work.map((c) => c.at)));
  }
  return out;
}

// Each issue's claim: the first chat `gh-project start`, or the first draft PR opened from #938 on.
export function claims(prs: Pr[], starts: Record<number, number>): Map<number, number> {
  const out = new Map<number, number>(Object.entries(starts).map(([k, v]) => [+k, v]));
  for (const p of prs) {
    const t = Date.parse(p.createdAt);
    const i = issueOf(p);
    if (i === null || t < CUT_938) continue;
    if (!out.has(i) || t < out.get(i)!) out.set(i, t);
  }
  return out;
}

const mergedIn = (prs: Pr[], w: Window) => prs.filter((p) => p.mergedAt && inWin(Date.parse(p.mergedAt), w));

export function claimLeads(prs: Pr[], starts: Record<number, number>, w: Window): number[] {
  const c = claims(prs, starts);
  const out: number[] = [];
  for (const p of mergedIn(prs, w)) {
    const i = issueOf(p);
    const t = i === null ? undefined : c.get(i);
    const m = Date.parse(p.mergedAt!);
    if (t !== undefined && t < m) out.push(m - t);
  }
  return out;
}

export function filedClosed(issues: Issue[], w: Window): number[] {
  return issues
    .filter((i) => i.closedAt && i.stateReason === "COMPLETED" && inWin(Date.parse(i.closedAt), w))
    .map((i) => Date.parse(i.closedAt!) - Date.parse(i.createdAt));
}

export interface ChangeFail { pr: number; fix: number; restore: number }
export function changeFails(prs: Pr[], w: Window): { merged: number; fails: ChangeFail[] } {
  const merged = prs.filter((p) => p.mergedAt).sort((a, b) => Date.parse(a.mergedAt!) - Date.parse(b.mergedAt!));
  const inW = mergedIn(merged, w);
  const fails: ChangeFail[] = [];
  for (const p of inW) {
    const i = issueOf(p);
    if (i === null) continue;
    const m = Date.parse(p.mergedAt!);
    const fix = merged.find((y) => {
      const d = Date.parse(y.mergedAt!) - m;
      return y !== p && issueOf(y) === i && d > 0 && d < 72 * HOUR && FIX_TITLE.test(y.title);
    });
    if (fix) fails.push({ pr: p.number, fix: fix.number, restore: Date.parse(fix.mergedAt!) - m });
  }
  return { merged: inW.length, fails };
}

// #830's failed-step buckets (7 Nov, 10:19); an unnamed failure falls into "rest".
export function failKind(f: Fail): string | null {
  const o = f.out;
  if (/--body-file.*not allowed/.test(o)) return "gh-app refuses --body-file";
  if (/did you mean/.test(o)) return "gh-app missing its gh word";
  if (/403|Write access/.test(o)) return /git (push|fetch|pull)/.test(f.cmd) ? "plain git push/fetch 403" : "403 on GitHub (other)";
  for (const tool of ["gh-app", "gh-project", "ship"]) {
    const named = o.match(new RegExp(`${tool}:[^.;]{0,60}`));
    if (named) return named[0].trim();
  }
  if (/Blocked: sleep/.test(o)) return "sleep-then-poll blocked";
  return null;
}

export function failTable(fails: Fail[], top = 6): [string, number][] {
  const c = new Map<string, number>();
  for (const f of fails) {
    const k = failKind(f);
    if (k) c.set(k, (c.get(k) ?? 0) + 1);
  }
  const rows = [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, top);
  return [...rows, ["rest", fails.length - rows.reduce((s, r) => s + r[1], 0)]];
}

// `wc -w`: runs of non-space.
export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

export const dur = (ms: number | null) =>
  ms === null ? "-" : ms < HOUR ? `${Math.round(ms / 60_000)} min` : `${(ms / HOUR).toFixed(1)} h`;
export const ist = (t: number) => new Date(t + IST).toISOString().slice(0, 16).replace("T", " ");

export function report(x: Inputs, w: Window): string {
  const days = (w.until - w.since) / DAY;
  const merges = x.merges.filter((m) => inWin(m.at, w)).length;
  const strict = strictLeads(x.merges, w);
  const claim = claimLeads(x.prs, x.starts, w);
  const fc = filedClosed(x.issues, w);
  const cf = changeFails(x.prs, w);
  const rs = cf.fails.map((f) => f.restore);
  const mark = spans938(w) ? "  spans #938" : "";
  const rows: [string, string][] = [
    ["merges to main", `${merges}`],
    [" per day", `${(merges / days).toFixed(1)}`],
    ["commit→merge p50", dur(quantile(strict, 0.5)) + mark],
    ["commit→merge p90", dur(quantile(strict, 0.9)) + mark],
    ["claim→merge p50", dur(quantile(claim, 0.5)) + mark],
    ["claim→merge p90", dur(quantile(claim, 0.9)) + mark],
    ["filed→closed p50", dur(quantile(fc, 0.5))],
    ["change fail rate", cf.merged ? `${((100 * cf.fails.length) / cf.merged).toFixed(1)}%` : "-"],
    [" (fails/merges)", `${cf.fails.length}/${cf.merged}`],
    ["restore p50", dur(quantile(rs, 0.5))],
    ["restore max", dur(rs.length ? Math.max(...rs) : null)],
    ["reverts", `${x.reverts}`],
  ];
  const total = x.words.reduce((s, f) => s + (f.words ?? 0), 0);
  const page = x.words.filter((f) => PAGE_FILES.includes(f.file)).reduce((s, f) => s + (f.words ?? 0), 0);
  const out = [
    `gh-dora: ${ist(w.since)} – ${ist(w.until)} IST (${days.toFixed(1)} days)`,
    "",
    "## The four DORA measures",
    ...rows.map(([k, v]) => `${k.padEnd(18)} ${v}`),
    "",
    `claim→merge counts ${claim.length} of ${cf.merged} merged PRs (the rest had no claim before the merge)`,
    `change fails: ${cf.fails.map((f) => `#${f.pr}→#${f.fix} ${dur(f.restore)}`).join(", ") || "none"}`,
  ];
  if (spans938(w)) out.push(`spans #938: claims before ${ist(CUT_938)} IST are chat \`gh-project start\` lines, after it draft PRs; strict lead skips the claim commit`);
  out.push(
    "",
    `## Failed git/gh steps: ${x.fails.length}, ${merges ? (x.fails.length / merges).toFixed(1) : "-"} per merge`,
    ...failTable(x.fails).map(([k, n]) => `${String(n).padStart(5)}  ${k}`),
    "",
    `## How-to words: ${total} (#830's baseline ${WORD_BASELINE})`,
    ...x.words.map((f) => `${String(f.words ?? "missing").padStart(7)}  ${f.file}`),
    `#842's five: ${page} (bar ${PAGE_BAR}, ${page <= PAGE_BAR ? "passes" : "over"})`,
  );
  return out.join("\n");
}

// ---------- reading git, GitHub and the saved chats ----------

function run(cmd: string[], cwd?: string): string {
  const r = Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`gh-dora: ${cmd.slice(0, 3).join(" ")} failed: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}

const lines = (s: string) => s.split("\n").filter(Boolean);

// Dates are filtered here, not by git's --since: git reads a bare date as that day at the current time of day,
// so 7 Nov's `--since=2026-10-10` dropped the 07:01 and 12:07 IST merges of 10 Oct (#968).
function readMerges(w: Window): Merge[] {
  return lines(run(["git", "log", "origin/main", "--first-parent", "--merges", "--format=%H %cI"]))
    .map((l) => l.split(" "))
    .filter(([, d]) => inWin(Date.parse(d), w))
    .map(([h, d]) => ({
      at: Date.parse(d),
      commits: lines(run(["git", "log", "--format=%aI%x09%s", `${h}^1..${h}^2`])).map((l) => {
        const [a, ...s] = l.split("\t");
        return { at: Date.parse(a), subject: s.join("\t") };
      }),
    }));
}

function readReverts(w: Window): number {
  return lines(run(["git", "log", "origin/main", "--format=%cI %s"]))
    .filter((l) => inWin(Date.parse(l.slice(0, l.indexOf(" "))), w) && /^ Revert/.test(l.slice(l.indexOf(" ")))).length;
}

function readGitHub(w: Window): { prs: Pr[]; issues: Issue[] } {
  const gh = (process.env.GH_DORA_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
  const prs: Pr[] = JSON.parse(run([...gh, "pr", "list", "--state", "all", "--limit", "5000",
    "--json", "number,title,createdAt,mergedAt,headRefName,closingIssuesReferences"]))
    .map((p: any) => ({ ...p, closes: (p.closingIssuesReferences ?? []).map((c: any) => c.number) }));
  const issues: Issue[] = JSON.parse(run([...gh, "issue", "list", "--state", "all", "--limit", "5000",
    "--json", "number,createdAt,closedAt,stateReason"]));
  // The 7 Nov caps (400 PRs, 900 issues) would cut an early window short: refuse rather than undercount.
  for (const [what, xs] of [["PR", prs], ["issue", issues]] as const) {
    const oldest = Math.min(...xs.map((x) => Date.parse(x.createdAt)));
    if (!(oldest < w.since)) throw new Error(`gh-dora: the oldest ${what} read is from ${ist(oldest)} IST, after the window opens`);
  }
  return { prs, issues };
}

// One pass over the top-level saved chats: every `gh-project start <n>` (any date) and the window's failed steps.
export function readChats(root: string, w: Window): { starts: Record<number, number>; fails: Fail[] } {
  const starts: Record<number, number> = {};
  const fails: Fail[] = [];
  for (const d of readdirSync(root)) {
    let files: string[] = [];
    try { files = readdirSync(`${root}/${d}`).filter((f) => f.endsWith(".jsonl")); } catch { continue; }
    for (const f of files) {
      const p = `${root}/${d}/${f}`;
      const recent = statSync(p).mtimeMs >= w.since;
      const uses = new Map<string, string>();
      for (const line of readFileSync(p, "utf8").split("\n")) {
        if (!line.includes('"tool_')) continue;
        let j: any;
        try { j = JSON.parse(line); } catch { continue; }
        const c = j.message?.content;
        if (!Array.isArray(c)) continue;
        const ts = Date.parse(j.timestamp ?? ""); // a line with no timestamp counts nowhere
        if (Number.isNaN(ts)) continue;
        for (const b of c) {
          if (b.type === "tool_use" && b.name === "Bash") {
            const cmd = String(b.input?.command ?? "");
            uses.set(b.id, cmd);
            const m = cmd.match(/gh-project start (\d+)/);
            if (m && !(starts[+m[1]] <= ts)) starts[+m[1]] = ts;
          }
          if (!recent || b.type !== "tool_result" || !b.is_error || !inWin(ts, w)) continue;
          const cmd = uses.get(b.tool_use_id);
          if (!cmd || !GIT_CMD.test(cmd)) continue;
          const text = typeof b.content === "string" ? b.content : (b.content ?? []).map((x: any) => x.text ?? "").join("\n");
          fails.push({ cmd: cmd.slice(0, 160), out: text.slice(0, 400).replace(/\s+/g, " ") });
        }
      }
    }
  }
  return { starts, fails };
}

// --nav-ref / --cc-ref count a branch before it merges (#842); the default is origin/main at the window's end.
function readWords(w: Window, navRef?: string, ccRef?: string): Words[] {
  const at = (repo: string) => run(["git", "-C", repo, "rev-list", "-1", "--first-parent", `--before=${new Date(w.until).toISOString()}`, "origin/main"]).trim();
  const count = (repo: string, rev: string, file: string, label: string): Words => {
    const r = Bun.spawnSync(["git", "-C", repo, "show", `${rev}:${file}`], { stdout: "pipe", stderr: "pipe" });
    return { file: label, words: r.exitCode === 0 ? wordCount(r.stdout.toString()) : null };
  };
  const nav = process.cwd();
  const cc = `${process.env.HOME}/.claude`;
  const navRev = navRef ?? at(nav);
  const ccRev = ccRef ?? at(cc);
  return [
    ...WORD_FILES.map((f) => count(nav, navRev, f, f)),
    ...CLAUDE_WORD_FILES.map((f) => count(cc, ccRev, f, `~/.claude/${f}`)),
  ];
}

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

if (import.meta.main) {
  try {
    const w = parseWindow(arg("--since"), arg("--until"));
    const { prs, issues } = readGitHub(w);
    const { starts, fails } = readChats(process.env.GH_DORA_CHATS ?? `${process.env.HOME}/.claude/projects`, w);
    console.log(report({ merges: readMerges(w), reverts: readReverts(w), prs, issues, starts, fails, words: readWords(w, arg("--nav-ref"), arg("--cc-ref")) }, w));
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
