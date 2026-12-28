// The review companion's case run (#1372): runs the companion agent on every case in
// .claude/code-review/companion/cases.yaml, scores each review (score.ts) and prints the report.
// `claude code-review eval` tests only /code-review, so the companion has this runner of its own (#1372, parent's
// how-pick 2026-12-27).
//
//   bun scripts/review-companion/run.ts [--reps 3] [--jobs 3] [--case pr-1053]... [--model claude-opus-5-5]
//
// Each review gets its own checkout at the case's head (a shared clone in $TMPDIR, removed after) and a headless
// `claude -p --restricted`: no settings files, so no hooks; the file tools confined to the checkout, the snapshot
// and the rules; Bash only for read.sh (below), every other tool call refused. Results go to
// .claude/code-review/companion/results/ (git-ignored). Long: run it in Claude's pane.
// Tests: bun test scripts/review-companion

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { loadCases, type Case } from "./cases.ts";
import { parse, report, score, type Review } from "./score.ts";
import { DIR } from "./snapshot.ts";

const SOURCE = process.env.COMPANION_SOURCE_REPO ?? "/home/joy/navigator";
const CLAUDE = process.env.COMPANION_CLAUDE ?? "claude";
const AGENT = join(import.meta.dir, "../../.claude/agents/yaarjoy-navi-review-companion.md");
const RULES = process.env.COMPANION_RULES ?? join(SOURCE, ".claude/skills/yaarjoy-navi-write/wording.md");

// The only Bash the companion may run: read.sh, whose fixed actions check every argument and refuse every option
// (#1379: raw `git diff:*` let `--output` write a file and `--no-index` read outside the checkout, and `bun`
// run from the checkout would load its bunfig.toml). Claude Code checks each part of a chained command on its own.
export const READ = join(import.meta.dir, "read.sh");
export const ALLOWED = ["Read", "Grep", "Glob", `Bash(${READ}:*)`];

export function agentPrompt(file = AGENT): string {
  const text = readFileSync(file, "utf8");
  const m = text.match(/^---\n[\s\S]*?\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: no frontmatter`);
  return m[1].trim();
}

export function dispatch(c: Case, repo: string, snapshot: string, rules: string): string {
  return [`repo: ${repo}`, `base: ${c.base}`, `snapshot: ${snapshot}`, `rules: ${rules}`, `read: ${READ}`, "", "Review this PR by your steps and give your report."].join("\n");
}

export function claudeArgs(model: string, systemFile: string, dirs: string[], prompt: string): string[] {
  return [
    CLAUDE, "-p", "--restricted", "--no-session-persistence", "--output-format", "json", "--model", model,
    "--tools", "Read,Grep,Glob,Bash", "--allowedTools", ...ALLOWED,
    "--system-prompt-file", systemFile, ...dirs.flatMap((d) => ["--add-dir", d]), "--", prompt,
  ];
}

function sh(cmd: string[], cwd?: string): string {
  const r = Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`${cmd.slice(0, 3).join(" ")} failed: ${r.stderr.toString().slice(0, 300)}`);
  return r.stdout.toString();
}

// A failed headless run, with Claude's own message kept (the 2026-12-27 run cut it off, so the cause was unreadable)
// and the cost it spent before failing.
export function failure(name: string, rep: number, code: number, out: string, err: string): Review {
  let j: any = null;
  try { j = JSON.parse(out); } catch {}
  const said = j ? String(j.result ?? j.error ?? "") : (err || out);
  return { case: name, rep, ok: false, error: `claude exited ${code}: ${said.trim().slice(0, 300) || "(no message)"}`, costUsd: j?.total_cost_usd ?? 0 };
}

// A usage limit ends the run: every review after it would fail too and score nothing.
export const LIMIT = /usage limit|limit reached|hit your [^·]*limit|rate.?limit|resets? (at )?\d|out of (extra )?usage/i;

async function reviewOnce(c: Case, rep: number, model: string, systemFile: string): Promise<Review & { text?: string }> {
  const work = mkdtempSync(join(tmpdir(), `companion-${c.name}-${rep}-`));
  const repo = join(work, "repo");
  try {
    sh(["git", "clone", "-q", "--shared", "--no-checkout", SOURCE, repo]);
    sh(["git", "-C", repo, "checkout", "-q", "--detach", c.head]);
    const snapshot = join(DIR, "snapshots", `${c.name}.md`);
    readFileSync(snapshot);
    const args = claudeArgs(model, systemFile, [dirname(snapshot), dirname(RULES)], dispatch(c, repo, snapshot, RULES));
    const p = Bun.spawn(args, { cwd: repo, stdout: "pipe", stderr: "pipe", env: { ...process.env, COMPANION_REPO: repo, COMPANION_BASE: c.base } });
    const [out, err, code] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text(), p.exited]);
    if (code !== 0) return failure(c.name, rep, code, out, err);
    const j = JSON.parse(out);
    if (j.is_error) return { case: c.name, rep, ok: false, error: `claude: ${String(j.result).slice(0, 300)}`, costUsd: j.total_cost_usd };
    const r = parse(String(j.result ?? ""));
    if (r.summary === null) return { case: c.name, rep, ok: false, error: "no summary line in the report", costUsd: j.total_cost_usd, text: j.result };
    return { case: c.name, rep, ok: true, scored: score(c, r), costUsd: j.total_cost_usd, unparsed: r.unparsed, text: j.result };
  } catch (e) {
    return { case: c.name, rep, ok: false, error: (e as Error).message };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const argv = process.argv.slice(2);
  const opt = (name: string, def: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : def; };
  const only = argv.flatMap((a, i) => (argv[i - 1] === "--case" ? [a] : []));
  const reps = Number(opt("--reps", "3"));
  const cont = opt("--continue", "");
  const jobs = Number(opt("--jobs", "3"));
  const model = opt("--model", "claude-opus-5-5");
  if (!(reps > 0 && jobs > 0)) { console.error("--reps and --jobs must be positive numbers"); process.exit(2); }
  const all = loadCases();
  const cases = only.length ? all.filter((c) => only.includes(c.name)) : all;
  const unknown = only.filter((n) => !all.some((c) => c.name === n));
  if (unknown.length) { console.error(`no such case: ${unknown.join(", ")}`); process.exit(2); }

  const sysDir = mkdtempSync(join(tmpdir(), "companion-agent-"));
  const systemFile = join(sysDir, "agent.md");
  writeFileSync(systemFile, agentPrompt());
  // --continue <results file>: keep its finished reviews and run only the rest, so none is paid for twice.
  const kept: (Review & { text?: string })[] = cont ? (JSON.parse(readFileSync(cont, "utf8")).results as Review[]).filter((r) => r.ok && cases.some((c) => c.name === r.case)) : [];
  const done = new Set(kept.map((r) => `${r.case}#${r.rep}`));
  const queue = cases.flatMap((c) => Array.from({ length: reps }, (_, i) => ({ c, rep: i + 1 }))).filter((j) => !done.has(`${j.c.name}#${j.rep}`));
  if (cont) console.log(`continue: ${kept.length} finished reviews kept from ${cont}`);
  console.log(`run: ${cases.length} cases x ${reps} reviews, ${queue.length} to run, ${jobs} at a time, on ${model}`);
  // Saved after every review, so a stop (a limit, Ctrl+C) keeps every finished one for --continue (the 2026-12-28 stop
  // kept only 10 counts in the pane).
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const resultsDir = join(DIR, "results");
  mkdirSync(resultsDir, { recursive: true });
  const resultsFile = join(resultsDir, `${stamp}.json`);
  const save = () => writeFileSync(resultsFile, JSON.stringify({ model, reps, results }, null, 2));
  const results: (Review & { text?: string })[] = [...kept];
  let stopped = "";
  const worker = async () => {
    for (let job = queue.shift(); job && !stopped; job = queue.shift()) {
      const r = await reviewOnce(job.c, job.rep, model, systemFile);
      if (!r.ok && LIMIT.test(r.error ?? "")) { stopped = r.error!; queue.length = 0; }
      results.push(r);
      save();
      const s = r.scored;
      console.log(`${r.case} rep ${r.rep}: ${r.ok ? `caught ${s!.caught.length}/${job.c.expected.length}, extras ${s!.extras.length}` : `failed: ${r.error}`} ($${(r.costUsd ?? 0).toFixed(2)})`);
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  rmSync(sysDir, { recursive: true, force: true });
  if (stopped) console.log(`\nstopped at the usage limit: ${stopped}\nrun again with --continue <this run's results file> once the limit resets`);

  save();
  console.log("\n" + report(cases, results));
  console.log(`\nsaved: .claude/code-review/companion/results/${stamp}.json`);
}
