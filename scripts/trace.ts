// Lists the commits behind a file, or some of its lines, and the issues, chats and decision
// records each one names, so a change can be checked against what earlier work decided (#248).
// Usage: bun scripts/trace.ts <file> [start[,end]]
// Works on any git repo (navigator, ~/.claude). Read-only. Rule: ~/.claude/rules/look-back.md.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { homedir } from "node:os";

const SEP = "\x1e";
const MAX = 15;

export type Commit = { hash: string; date: string; subject: string; body: string };
export type Refs = { issues: number[]; sessions: string[]; records: string[] };

function git(cwd: string, args: string[]): { ok: boolean; out: string } {
  const r = Bun.spawnSync(["git", "-C", cwd, ...args], { stdout: "pipe", stderr: "pipe" });
  return { ok: r.exitCode === 0, out: r.stdout.toString() };
}

// Issue numbers, chat ids and decision records a commit message names.
// "Merge pull request #n" is a pull request, not an issue, so it is left out.
export function parseRefs(text: string): Refs {
  const clean = text.replace(/Merge pull request #\d+/g, "");
  const issues = [...new Set([...clean.matchAll(/#(\d+)/g)].map((m) => Number(m[1])))];
  // "session ab12cd34", or a list: "sessions ab12cd34, 93a68e0a".
  const sessions = [...new Set([...text.matchAll(/\bsessions? ([^\n]*)/g)]
    .flatMap((m) => [...m[1].matchAll(/\b[0-9a-f]{8}\b/g)].map((s) => s[0])))];
  const records = [...new Set([
    ...[...text.matchAll(/ADR[ -]?(\d{4})/g)].map((m) => `ADR ${m[1]}`),
    ...[...text.matchAll(/spec decision (\d+)/gi)].map((m) => `spec decision ${m[1]}`),
  ])];
  return { issues, sessions, records };
}

// The issues a chat worked on, read from the issue-<n> worktrees in its saved chat file.
export function chatIssues(session: string, projectsDir: string): number[] | null {
  if (!existsSync(projectsDir)) return null;
  for (const folder of readdirSync(projectsDir)) {
    const dir = join(projectsDir, folder);
    let files: string[];
    try { files = readdirSync(dir); } catch { continue; }
    const file = files.find((f) => f.startsWith(session) && f.endsWith(".jsonl"));
    if (!file) continue;
    const text = readFileSync(join(dir, file), "utf8");
    return [...new Set([...text.matchAll(/worktrees\/issue-(\d+)/g)].map((m) => Number(m[1])))].sort((a, b) => a - b);
  }
  return null;
}

export function trace(fileArg: string, range: string | undefined, projectsDir: string): string {
  const file = resolve(fileArg);
  const dir = dirname(file);
  if (!existsSync(dir)) return `${fileArg}: no such folder`;
  const top = git(dir, ["rev-parse", "--show-toplevel"]);
  if (!top.ok) return `${fileArg}: not in a git repo, no history to trace`;
  const root = top.out.trim();
  const rel = file.slice(root.length + 1);
  if (git(root, ["check-ignore", "-q", "--", rel]).ok)
    return `${rel}: git ignores this file, no history to trace (navigator #249)`;
  if (!git(root, ["ls-files", "--error-unmatch", "--", rel]).ok)
    return `${rel}: new file, nothing to trace`;

  const format = `--format=${SEP}%h%x1f%ad%x1f%s%x1f%b`;
  const args = range
    ? ["log", "--no-merges", "--date=short", format, "-s", `-L${range}:${rel}`]
    : ["log", "--no-merges", "--date=short", format, "--follow", "--", rel];
  const log = git(root, args);
  if (!log.ok) return `${rel}: git log failed (check the line range)`;
  const commits: Commit[] = log.out.split(SEP).filter((c) => c.trim()).map((c) => {
    const [hash, date, subject, body] = c.split("\x1f");
    return { hash, date, subject, body: (body ?? "").trim() };
  });
  if (!commits.length) return `${rel}: no commits found`;

  const lines = [`${basename(root)}/${rel}${range ? ` lines ${range}` : ""}: ${commits.length} commit(s), newest first`];
  const allIssues = new Set<number>();
  const allRecords = new Set<string>();
  const unnamed: string[] = [];
  for (const c of commits.slice(0, MAX)) {
    const refs = parseRefs(`${c.subject}\n${c.body}`);
    const parts: string[] = [];
    if (refs.issues.length) parts.push(`issues ${refs.issues.map((n) => `#${n}`).join(" ")}`);
    for (const s of refs.sessions) {
      if (refs.issues.length) continue;
      const found = chatIssues(s, projectsDir);
      if (found === null) parts.push(`chat ${s}: saved chat not found`);
      else if (!found.length) parts.push(`chat ${s}: worked on no issue worktree`);
      else { parts.push(`chat ${s} worked on ${found.map((n) => `#${n}`).join(" ")}`); found.forEach((n) => allIssues.add(n)); }
    }
    if (refs.records.length) parts.push(refs.records.join(", "));
    refs.issues.forEach((n) => allIssues.add(n));
    refs.records.forEach((r) => allRecords.add(r));
    if (!parts.length) { parts.push("names no issue: read the commit itself"); unnamed.push(c.hash); }
    lines.push(`  ${c.hash} ${c.date} ${c.subject}`, `      ${parts.join(" · ")}`);
  }
  if (commits.length > MAX) lines.push(`  ... ${commits.length - MAX} older commit(s) not shown`);
  lines.push("", "Read before changing:");
  if (allIssues.size) lines.push(`  issues: ${[...allIssues].sort((a, b) => a - b).map((n) => `#${n}`).join(" ")} (gh-app gh issue view <n> --comments; the Decisions in its body; on an older issue, in a "Rewrite of the issue above" comment)`);
  if (allRecords.size) lines.push(`  records: ${[...allRecords].join(", ")} (docs/adr, docs/specs)`);
  if (unnamed.length) lines.push(`  commits: git show ${unnamed.join(" ")}`);
  return lines.join("\n");
}

if (import.meta.main) {
  const [file, range] = process.argv.slice(2);
  if (!file) {
    console.error("usage: bun scripts/trace.ts <file> [start[,end]]");
    process.exit(2);
  }
  console.log(trace(file, range, process.env.TRACE_PROJECTS_DIR ?? join(homedir(), ".claude/projects")));
}
