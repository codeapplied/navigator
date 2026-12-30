// docs/README.md, generated (#1085 step two, #1082 D9): every doc with a kind
// label (how-to, reference, explanation, record, source), found by path rule.
// Never hand-edited; no folder moves. A doc no rule covers is listed as
// "unlabelled" and fails --check, so a new folder must get a rule here.
// Kinds: how-to = a procedure an agent follows; reference = facts looked up;
// explanation = why; record = written once, kept as history; source = raw input.
//
// Run: bun scripts/docs-index.ts [--write | --check]
//   no flag: print the index. --write: rewrite docs/README.md.
//   --check: exit 1 when docs/README.md is stale or a doc is unlabelled.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

export const REPO = join(import.meta.dir, "..");
export const KIND_ORDER = ["how-to", "reference", "explanation", "record", "source"] as const;
export type Kind = (typeof KIND_ORDER)[number];

export const KIND_MEANING: Record<Kind, string> = {
  "how-to": "a procedure an agent follows",
  reference: "facts looked up",
  explanation: "why",
  record: "written once, kept as history",
  source: "raw input, never edited",
};

// First match wins. Paths are repo-relative with forward slashes.
export const RULES: { test: RegExp; kind: Kind }[] = [
  { test: /^docs\/agents\//, kind: "how-to" },
  { test: /^docs\/(vm-setup\.md|laptop-setup\.md|azure-vm-guide\.html)$/, kind: "how-to" },
  { test: /^docs\/(vm-anatomy|issue-anatomy|resume-pipeline|fit-playbook)\.md$/, kind: "reference" },
  { test: /^docs\/(specs|role-scorecards)\//, kind: "reference" },
  { test: /^docs\/(research|figures)\//, kind: "explanation" },
  { test: /^docs\/pet-projects\.md$/, kind: "explanation" },
  { test: /^docs\/(adr|slips|audits)\//, kind: "record" },
  { test: /^docs\/archive\//, kind: "record" },
];

// Entry files and source folders outside docs/, listed by hand because they
// are few and named in CLAUDE.md.
export const OUTSIDE: { path: string; kind: Kind; what: string }[] = [
  { path: "CONTEXT.md", kind: "reference", what: "domain language" },
  { path: "portfolio/portfolio.md", kind: "reference", what: "the Portfolio database and its rules" },
  { path: "docs/archive/gig/freelance.md", kind: "reference", what: "the freelance database and its rules" },
  { path: "inbox/", kind: "source", what: "raw career material; the Portfolio's source (header rule: docs/agents/ingestion.md)" },
  { path: "references/", kind: "source", what: "one folder per Reference" },
];

export function kindOf(path: string): Kind | undefined {
  return RULES.find((r) => r.test.test(path))?.kind;
}

export function titleOf(text: string, path: string): string {
  const h = text.match(/^#\s+(.+)$/m) ?? text.match(/<title>([^<]+)<\/title>/i);
  return (h?.[1] ?? path.split("/").pop() ?? path).trim().replace(/\|/g, "\\|");
}

export function docFiles(repo: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, e.name);
      if (e.isDirectory()) walk(abs);
      else if (/\.(md|html)$/i.test(e.name) && relative(repo, abs).replaceAll("\\", "/") !== "docs/README.md") out.push(relative(repo, abs).replaceAll("\\", "/"));
    }
  };
  if (existsSync(join(repo, "docs"))) walk(join(repo, "docs"));
  return out.sort();
}

// The docs git keeps or would keep: tracked ones plus new ones not yet added, minus git-ignored files. --write,
// --check and the real-index test all read this one list (review of PR #1395, rounds 2 and 3), so a doc just
// written shows up at ingestion's Index step, and a new folder with no rule still fails --check before the commit.
// -z keeps names with non-ASCII letters unescaped. Throws when git can't list them.
export function trackedDocFiles(repo: string): string[] {
  const ls = Bun.spawnSync(["git", "-C", repo, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", "docs"]);
  if (ls.exitCode !== 0) throw new Error(`git ls-files failed: ${ls.stderr.toString().trim()}`);
  const kept = new Set(ls.stdout.toString().split("\0").filter(Boolean));
  return docFiles(repo).filter((f) => kept.has(f));
}

// A file two or more folders below its docs/<dir>/ is counted into one row for
// that subfolder, so the index stays readable (docs/research has 6 sources folders).
const rowKey = (path: string) => path.split("/").slice(0, path.split("/").length > 3 ? 3 : undefined).join("/") + (path.split("/").length > 3 ? "/" : "");

export function build(repo: string, files = docFiles(repo)): { markdown: string; unlabelled: string[] } {
  const unlabelled: string[] = [];
  const rows = new Map<Kind, Map<string, { title: string; count: number }>>();
  for (const k of KIND_ORDER) rows.set(k, new Map());
  for (const path of files) {
    const kind = kindOf(path);
    if (!kind) { unlabelled.push(path); continue; }
    const key = rowKey(path);
    const map = rows.get(kind)!;
    const prev = map.get(key);
    if (prev) { prev.count++; continue; }
    const folder = key.endsWith("/");
    map.set(key, { title: folder ? `folder` : titleOf(readFileSync(join(repo, path), "utf8"), path), count: 1 });
  }
  for (const o of OUTSIDE) rows.get(o.kind)!.set(o.path, { title: o.what, count: 0 });

  const lines = [
    "# Docs index",
    "",
    "Generated by `bun scripts/docs-index.ts --write`. Never hand-edited: a new doc gets its kind from a rule in that script (`bun scripts/docs-index.ts --check` fails until it has one). No folder moves (#1082 D9). New file names follow `docs/agents/ingestion.md`, Naming.",
    "",
    "| Kind | Means |",
    "|---|---|",
    ...KIND_ORDER.map((k) => `| ${k} | ${KIND_MEANING[k]} |`),
  ];
  for (const k of KIND_ORDER) {
    lines.push("", `## ${k}`, "", "| Path | What |", "|---|---|");
    for (const [path, v] of [...rows.get(k)!].sort(([a], [b]) => a.localeCompare(b))) {
      const what = v.count > 1 || path.endsWith("/") && v.title === "folder" ? `${v.count} file${v.count === 1 ? "" : "s"}` : v.title;
      lines.push(`| \`${path}\` | ${what} |`);
    }
  }
  if (unlabelled.length) {
    lines.push("", "## unlabelled", "", "No rule covers these; add one in `scripts/docs-index.ts`.", "");
    for (const p of unlabelled) lines.push(`- \`${p}\``);
  }
  return { markdown: lines.join("\n") + "\n", unlabelled };
}

function main(argv: string[]): number {
  const target = join(REPO, "docs", "README.md");
  const { markdown, unlabelled } = build(REPO, trackedDocFiles(REPO));
  if (argv.includes("--write")) { writeFileSync(target, markdown); console.log(`wrote ${target}`); return 0; }
  if (argv.includes("--check")) {
    const current = existsSync(target) ? readFileSync(target, "utf8") : "";
    if (unlabelled.length) { console.log(`unlabelled: ${unlabelled.join(", ")}`); return 1; }
    if (current !== markdown) { console.log("docs/README.md is stale: run bun scripts/docs-index.ts --write"); return 1; }
    return 0;
  }
  process.stdout.write(markdown);
  return 0;
}

if (import.meta.main) process.exit(main(process.argv));
