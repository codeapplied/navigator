// Picks the tier, and so the review, for a PR (#528, #1392): each changed file gets a tier and the
// PR takes the highest one, so a mixed PR falls to the fuller review. The tiers, lowest first:
//   skip:   every file is a note, a generated map, CONTEXT.md or a plain doc (AUTO, below): tests and no
//           reviewer run (#1391 D2). #1345's helper reads this exact word, so it stays `skip:`.
//   spec:   only edits to existing skills, rules, agents, CLAUDE.md, AGENTS.md or docs/agents/ markdown, and no
//           code: the spec finder and the checker only, since tests can't read meaning (#1391 D4).
//   sonnet: anything else, a new instruction file included (Q-1392-1): both finders and the checker.
//   opus:   a protected place, where a missed bug is costly: both finders and the checker on Opus.
// A script picks, not an agent: routing by a plain rule is the simplest thing that works
// (Anthropic, "Building effective agents"). The protected places come from ~/.claude/rules/safe-execution.md,
// "A protected change" and "A root-owned change", plus gh-app and the keys account (#528);
// the test fails when that rule names a place this list lacks. Paths match in navigator
// (`.claude/skills/...`) and in claude-config (`skills/...` at its root).
//
// Run: bun scripts/review-model.ts [file ...] [--added <file>]...
// With no files it reads the PR's: git diff --name-only --no-renames origin/main...HEAD, so a moved file
// counts at its old place too, as ship land counts it (review of PR #1395).
// Prints one line: `opus: <why>`, `sonnet: <why>`, `spec: <why>` or `skip: <why>`.

export interface Place { place: string; match: (file: string) => boolean }

// `place` is the rule's own words, so the test can match them.
export const RISKY: Place[] = [
  { place: "`~/.claude/hooks`", match: (f) => /(^|\/)hooks\//.test(f) },
  { place: "the settings files", match: (f) => /(^|\/)(managed-)?settings(\.local)?\.json$/.test(f) },
  { place: "`~/.local/bin` helpers", match: (f) => /^scripts\/vm\/(navi-keys-forward|claude-account)$/.test(f) },
  { place: "the work guard", match: (f) => /(^|\/)work-guard\.ts$/.test(f) },
  { place: "the deny and ask rules", match: (f) => /(^|\/)managed-settings\.json$/.test(f) },
  { place: "`gh-app`", match: (f) => /^scripts\/vm\/gh-app$/.test(f) },
  { place: "the keys account", match: (f) => /^scripts\/vm\/(navi-keys[^/]*|gh-public)$/.test(f) },
  // Not in the rule: the review itself. The review agents carry the guard hook and their tool grants in their
  // frontmatter; guard.ts and read.sh/read.ts are that fence; this picker and review-comment.ts decide and
  // enforce the gate (security reviews of #1392).
  { place: "the review and its gate", match: (f) => /(^|\/)agents\/yaarjoy-navi-pr-[^/]+\.md$/.test(f) ||
    /^scripts\/(review\/(guard\.ts|read\.sh|read\.ts)|review-model\.ts|review-comment\.ts)$/.test(f) },
];

// Places the rule names that are actions, not files a PR changes.
export const NOT_FILES = ["git that rewrites the live `~/.claude`"];

// The auto-stamp tier (#1391 D2): files no agent or script acts on as instructions. Each entry is
// tested, so the full review of a change here sees the list.
export const AUTO: Place[] = [
  // Notes: written once, kept as history (#528). Inert file types only: a script kept beside its notes is code
  // (security review of #1392: docs/audits and docs/research hold .ts and .sh files). Data files (json, csv) are
  // left out too, since scripts read some of them (docs/audits/tooling/themes.json feeds the audit page).
  { place: "notes", match: (f) => /^(docs\/research|docs\/slips|references|docs\/audits)\/.+\.(md|txt|pdf|png|jpg)$/.test(f) },
  // Generated maps: a script writes them, and a test checks the real file on every CI run
  // (docs-index.test.ts, "the real docs/README.md is current").
  { place: "a generated map", match: (f) => f === "docs/README.md" },
  // Domain words, one entry each (docs/agents/domain.md).
  { place: "CONTEXT.md", match: (f) => f === "CONTEXT.md" },
  // Plain docs: read by people, not followed by an agent or read by a script. Not the Azure guide: the docs
  // index labels it a how-to, and an HTML page can carry script (review of PR #1395).
  { place: "a plain doc", match: (f) => f === "docs/pet-projects.md" },
];

// The spec tier (#1391 D4): how Claude works, written in words. Markdown only, so a script kept in a
// skill's folder is still code. Only the real instruction folders: navigator's `.claude/` ones and
// claude-config's at its root, never a folder of the same name elsewhere. Piece cards are left out, since
// worker-window.sh reads each card's first line (review of PR #1395).
export const SPEC = (f: string) =>
  /^(\.claude\/)?(CLAUDE|AGENTS)\.md$/.test(f) ||
  /^(\.claude\/)?(skills|rules|agents)\/.+\.md$/.test(f) ||
  (/^docs\/agents\/.+\.md$/.test(f) && !f.startsWith("docs/agents/pieces/"));

// `added`: the files the PR creates (a rename's new path counts). A new instruction file gets the full review,
// since it shapes every later chat; only an edit to an existing one gets spec: (job seeker, Q-1392-1, "A").
export function pickModel(files: string[], added: string[] = []): string {
  if (files.length === 0) return "skip: no changed files";
  const hits = RISKY.flatMap((p) => {
    const f = files.find(p.match);
    return f ? [`${p.place.replaceAll("`", "")} (${f})`] : [];
  });
  if (hits.length > 0) return `opus: touches ${hits.join(", ")}`;
  const auto = (f: string) => AUTO.some((p) => p.match(f));
  if (files.some((f) => !auto(f) && !SPEC(f))) return "sonnet: no protected place touched";
  const fresh = added.find(SPEC);
  if (fresh) return `sonnet: adds a new instruction file (${fresh})`;
  if (files.some(SPEC)) return "spec: skills, rules, agents or agent docs, and no code";
  const kinds = AUTO.filter((p) => files.some(p.match)).map((p) => p.place);
  return `skip: ${kinds.join(", ")} only`;
}

// The places a rule's two lines name, in their own words.
export function rulePlaces(rule: string): string[] {
  return ["A protected change", "A root-owned change"].flatMap((name) => {
    const m = rule.match(new RegExp(`\\*\\*${name}\\*\\* \\(([^)]*)\\)`));
    if (!m) throw new Error(`rule has no "${name}" line`);
    return m[1].split(", ").map((s) => s.trim());
  });
}

// `--added <file>` names a file the PR creates (it counts as changed too); ship land passes them from GitHub's list.
export function parseArgs(argv: string[]): { files: string[]; added: string[] } {
  const files: string[] = [], added: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--added") {
      const f = argv[++i];
      if (!f) throw new Error("--added needs a file");
      added.push(f); files.push(f);
    } else files.push(argv[i]);
  }
  return { files, added };
}

function gitNames(...filter: string[]): string[] {
  const diff = Bun.spawnSync(["git", "diff", "--name-only", "--no-renames", ...filter, "origin/main...HEAD"]);
  if (diff.exitCode !== 0) {
    console.error(diff.stderr.toString().trim());
    process.exit(1);
  }
  return diff.stdout.toString().split("\n").filter(Boolean);
}

if (import.meta.main) {
  let { files, added } = parseArgs(Bun.argv.slice(2));
  if (files.length === 0) {
    files = gitNames();
    added = gitNames("--diff-filter=A");
  }
  console.log(pickModel(files, added));
}
