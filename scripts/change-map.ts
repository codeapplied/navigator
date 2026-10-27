// Gathers what a piece of work changed, for the change map Claude posts when an issue closes (#446):
// the PRs that finish it or are part of it, their files, the ~/.claude commits behind it, its
// sub-issues and the issues filed while it was open. Prints the facts sorted by kind, and whether the
// map is small (a table) or big (the #413 layout); Claude adds the plain words and posts the comment.
// Usage: bun scripts/change-map.ts <issue>
// Read-only. GitHub goes through gh-app (CHANGE_MAP_GH overrides it); ~/.claude is CHANGE_MAP_CLAUDE_DIR.
// Closing step: .claude/skills/yaarjoy-navi-issue-start/SKILL.md, Closing it.

import { homedir } from "node:os";
import { join } from "node:path";

export type Kind = "mod" | "rule" | "skill" | "setting" | "script" | "doc";
export const KINDS: { kind: Kind; label: string }[] = [
  { kind: "mod", label: "🧩 Mods (what you see on screen)" },
  { kind: "rule", label: "📜 Rules (how Claude behaves)" },
  { kind: "skill", label: "🛠 Skills (step lists)" },
  { kind: "setting", label: "⚙️ Settings and installs" },
  { kind: "script", label: "🔧 Scripts and hooks" },
  { kind: "doc", label: "📄 Docs" },
];

export type PR = { number: number; title: string; body: string; state: string; files: string[] };
export type ClaudeCommit = { hash: string; subject: string; files: string[] };
export type Ref = { number: number; title: string; state: string; createdAt: string; isPR: boolean };
export type OpenIssue = { number: number; title: string; body: string };
export type Change ={ kind: Kind; path: string; records: string[]; undo: string };

export interface Source {
  issue(n: number): { title: string; createdAt: string; comments: string[] };
  prs(n: number): PR[];
  subIssues(n: number): Ref[];
  references(n: number): Ref[];
  claudeCommits(n: number): ClaudeCommit[];
  claudeCommit(id: string): ClaudeCommit | null;
  openIssues(): OpenIssue[];
}

// A PR is part of issue n when its body says Closes/Fixes/Resolves/Part of #n, or its title names (#n).
export function prRole(pr: Pick<PR, "title" | "body">, n: number): "part" | "mention" | null {
  const said = new RegExp(`\\b(close[sd]?|fix(e[sd])?|resolve[sd]?|part of)\\s+#${n}\\b`, "i");
  if (said.test(pr.body) || new RegExp(`\\(#${n}\\)`).test(pr.title)) return "part";
  return new RegExp(`#${n}\\b`).test(`${pr.title}\n${pr.body}`) ? "mention" : null;
}

// Commit ids written in issue text: 7 to 40 hex characters holding a letter and a digit, so issue
// and comment numbers are left out.
export function commitIds(text: string): string[] {
  return [...new Set([...text.matchAll(/\b[0-9a-f]{7,40}\b/g)].map((m) => m[0])
    .filter((id) => /[a-f]/.test(id) && /\d/.test(id)))];
}

// Paths from ~/.claude start with "~/.claude/"; the rest are navigator paths.
export function kindOf(path: string): Kind {
  const p = path.replace(/^~\/\.claude\//, "");
  if (/^plugins\//.test(path)) return "mod";
  if (/(^|\/)skills\//.test(p)) return "skill";
  if (/(^|\/)(rules|output-styles)\//.test(p) || /(^|\/)(AGENTS|CLAUDE)\.md$/.test(p)) return "rule";
  if (/(^|\/)settings(\.local)?\.json$/.test(p) || /(^|\/)installs\.md$/.test(p)
    || /^\.[^/]+$/.test(p) || /\.toml$/.test(p)) return "setting";
  if (/(^|\/)(scripts|hooks)\//.test(p) || /\.(ts|js|sh|py)$/.test(p)) return "script";
  return "doc";
}

// Small: at most one PR and three changed files, shown as a table only.
export function layout(prCount: number, changeCount: number): "small" | "big" {
  return prCount <= 1 && changeCount <= 3 ? "small" : "big";
}

export type Gathered = {
  n: number; title: string; layout: "small" | "big";
  prs: PR[]; mentions: PR[]; commits: ClaudeCommit[];
  changes: Change[]; subIssues: Ref[]; filed: Ref[];
  maybeSettled: { issue: OpenIssue; paths: string[] }[];
};

// Open issues whose body names a path the work changed (#669). A path with no folder (AGENTS.md) is
// named by too many issues to mean anything; ~/.claude paths are matched without their prefix.
export function maybeSettled(changes: Change[], open: OpenIssue[], skip: Set<number>) {
  const paths = changes.map((c) => c.path.replace(/^~\/\.claude\//, "")).filter((p) => p.includes("/"));
  return open.filter((i) => !skip.has(i.number))
    .map((issue) => ({ issue, paths: paths.filter((p) => issue.body.includes(p)) }))
    .filter((m) => m.paths.length)
    .sort((a, b) => a.issue.number - b.issue.number);
}

export function gather(n: number, src: Source): Gathered {
  const issue = src.issue(n);
  const subIssues = src.subIssues(n);
  const work = [n, ...subIssues.map((s) => s.number)];

  const prs = new Map<number, PR>();
  const mentions = new Map<number, PR>();
  const commits = new Map<string, ClaudeCommit>();
  for (const w of work) {
    for (const pr of src.prs(w)) {
      // A closed PR that never merged changed nothing.
      if (pr.state === "CLOSED") continue;
      const role = prRole(pr, w);
      if (role === "part") prs.set(pr.number, pr);
      else if (role === "mention" && w === n) mentions.set(pr.number, pr);
    }
    for (const c of src.claudeCommits(w)) commits.set(c.hash, c);
  }
  for (const pr of prs.keys()) mentions.delete(pr);
  for (const id of commitIds(issue.comments.join("\n"))) {
    if ([...commits.keys()].some((h) => h.startsWith(id) || id.startsWith(h))) continue;
    const c = src.claudeCommit(id);
    if (c) commits.set(c.hash, c);
  }

  const byPath = new Map<string, { records: string[]; prs: PR[]; hashes: string[] }>();
  const at = (path: string) => byPath.get(path) ?? byPath.set(path, { records: [], prs: [], hashes: [] }).get(path)!;
  for (const pr of [...prs.values()].sort((a, b) => a.number - b.number))
    for (const f of pr.files) { const e = at(f); e.records.push(`#${pr.number}`); e.prs.push(pr); }
  for (const c of commits.values())
    for (const f of c.files) { const e = at(`~/.claude/${f}`); e.records.push(c.hash); e.hashes.push(c.hash); }

  const changes: Change[] = [...byPath.entries()].map(([path, e]) => {
    const undo: string[] = [];
    const merged = e.prs.filter((p) => p.state === "MERGED").map((p) => `#${p.number}`);
    const open = e.prs.filter((p) => p.state !== "MERGED").map((p) => `#${p.number}`);
    if (merged.length) undo.push(`revert PR ${merged.join(" ")}`);
    if (open.length) undo.push(`not merged yet: ${open.join(" ")}`);
    if (e.hashes.length) undo.push(`git -C ~/.claude revert ${e.hashes.join(" ")}`);
    return { kind: kindOf(path), path, records: e.records, undo: undo.join("; ") };
  }).sort((a, b) => KINDS.findIndex((k) => k.kind === a.kind) - KINDS.findIndex((k) => k.kind === b.kind)
    || a.path.localeCompare(b.path));

  const skip = new Set([n, ...work, ...prs.keys()]);
  const filed = src.references(n)
    .filter((r) => !r.isPR && !skip.has(r.number) && r.createdAt >= issue.createdAt)
    .sort((a, b) => a.number - b.number);

  return {
    n, title: issue.title, layout: layout(prs.size, changes.length),
    prs: [...prs.values()].sort((a, b) => a.number - b.number),
    mentions: [...mentions.values()].sort((a, b) => a.number - b.number),
    commits: [...commits.values()], changes, subIssues, filed,
    maybeSettled: maybeSettled(changes, src.openIssues(), skip),
  };
}

const state = (s: string) => (s.toLowerCase() === "closed" ? "done" : s.toLowerCase());

export function render(g: Gathered): string {
  const out = [`Change map facts for #${g.n} ${g.title}`, ""];
  out.push(g.layout === "small"
    ? "Layout: SMALL (one PR, up to 3 changes): a table only (Kind · What it does, in plain words · Where · Record · Undo)."
    : "Layout: BIG: the #413 sample (issuecomment-6259856124): a Mermaid diagram by kind, the table (Kind · What it does, in plain words · Where · Record · Undo), What changed from the plan (═ box), Filed along the way (table).");
  out.push("Heading: ## Change map (<date IST>).", "");

  out.push(`PRs (${g.prs.length}):`);
  for (const p of g.prs) out.push(`  #${p.number} ${p.state.toLowerCase()} ${p.title}`);
  if (!g.prs.length) out.push("  none say Closes/Part of #n or (#n) in their title");
  if (g.mentions.length) {
    out.push("PRs that only mention it (check; add their files by hand if they are part of the work):");
    for (const p of g.mentions) out.push(`  #${p.number} ${p.state.toLowerCase()} ${p.title}`);
  }
  out.push(`~/.claude commits (${g.commits.length}, private repo codeapplied/claude-config):`);
  for (const c of g.commits) out.push(`  ${c.hash} ${c.subject}`);
  out.push("");

  out.push(`Changes by kind (${g.changes.length} files):`);
  for (const { kind, label } of KINDS) {
    const rows = g.changes.filter((c) => c.kind === kind);
    if (!rows.length) continue;
    out.push(`  ${label}`);
    for (const c of rows) out.push(`    ${c.path} · ${c.records.join(" ")} · undo: ${c.undo}`);
  }
  if (!g.changes.length) out.push("  none found: say so in the comment, with what was checked");
  out.push("");

  out.push(`Sub-issues (${g.subIssues.length}):`);
  for (const s of g.subIssues) out.push(`  #${s.number} ${state(s.state)} ${s.title}`);
  out.push(`Issues that name #${g.n}, opened after it (${g.filed.length}; keep the ones filed from this work):`);
  for (const r of g.filed) out.push(`  #${r.number} ${state(r.state)} ${r.title}`);
  out.push(`Open issues whose body names a changed file (${g.maybeSettled.length}; comment "may be settled by #${g.n}" on each the work really touches, never close one):`);
  for (const m of g.maybeSettled) out.push(`  #${m.issue.number} ${m.issue.title} · ${m.paths.join(" ")}`);
  out.push("", "Claude adds: one plain line per change, merged into rows by purpose; the decisions that changed the plan (the body's Decisions, or an older issue's rewrite comment, and later ones).");
  return out.join("\n");
}

// --- GitHub and git I/O ------------------------------------------------------

const REPO = "codeapplied/navigator";

export function liveSource(gh: string[], claudeDir: string): Source {
  const run = (args: string[]) => {
    const r = Bun.spawnSync([...gh, ...args], { stdout: "pipe", stderr: "pipe" });
    if (r.exitCode !== 0) throw new Error(`gh ${args.join(" ")}: ${r.stderr.toString().trim()}`);
    return JSON.parse(r.stdout.toString() || "null");
  };
  const pages = (path: string) => {
    const all: any[] = [];
    for (let page = 1; ; page++) {
      const batch: any[] = run(["api", `${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`]);
      all.push(...batch);
      if (batch.length < 100) return all;
    }
  };
  const git = (args: string[]) => {
    const r = Bun.spawnSync(["git", "-C", claudeDir, ...args], { stdout: "pipe", stderr: "pipe" });
    return r.exitCode === 0 ? r.stdout.toString() : null;
  };
  const files = (hash: string) => (git(["show", "--name-only", "--format=", hash]) ?? "").split("\n").filter(Boolean);
  const toRef = (i: any): Ref => ({ number: i.number, title: i.title, state: i.state, createdAt: i.created_at, isPR: !!i.pull_request });

  return {
    issue(n) {
      const i = run(["api", `repos/${REPO}/issues/${n}`]);
      const comments = pages(`repos/${REPO}/issues/${n}/comments`).map((c) => c.body ?? "");
      return { title: i.title, createdAt: i.created_at, comments: [i.body ?? "", ...comments] };
    },
    prs(n) {
      const list: any[] = run(["pr", "list", "--repo", REPO, "--state", "all", "--search", String(n), "--limit", "100",
        "--json", "number,title,body,state,files"]);
      return list.map((p) => ({ number: p.number, title: p.title, body: p.body ?? "", state: p.state, files: (p.files ?? []).map((f: any) => f.path) }));
    },
    subIssues: (n) => pages(`repos/${REPO}/issues/${n}/sub_issues`).map(toRef),
    references: (n) => pages(`repos/${REPO}/issues/${n}/timeline`)
      .filter((e) => e.event === "cross-referenced" && e.source?.issue).map((e) => toRef(e.source.issue)),
    openIssues: () => pages(`repos/${REPO}/issues?state=open`).filter((i) => !i.pull_request)
      .map((i) => ({ number: i.number, title: i.title, body: i.body ?? "" })),
    claudeCommits(n) {
      const log = git(["log", "--format=%h%x1f%s", "-E", `--grep=navigator #${n}([^0-9]|$)`]) ?? "";
      return log.split("\n").filter(Boolean).map((l) => {
        const [hash, subject] = l.split("\x1f");
        return { hash, subject, files: files(hash) };
      });
    },
    claudeCommit(id) {
      if (git(["cat-file", "-t", id])?.trim() !== "commit") return null;
      const [hash, subject] = (git(["log", "-1", "--format=%h%x1f%s", id]) ?? "").trim().split("\x1f");
      return { hash, subject, files: files(hash) };
    },
  };
}

if (import.meta.main) {
  const n = Number(process.argv[2]);
  if (!Number.isInteger(n) || n <= 0) {
    console.error("usage: bun scripts/change-map.ts <issue>");
    process.exit(2);
  }
  const gh = (process.env.CHANGE_MAP_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
  const claudeDir = process.env.CHANGE_MAP_CLAUDE_DIR ?? join(homedir(), ".claude");
  console.log(render(gather(n, liveSource(gh, claudeDir))));
}
