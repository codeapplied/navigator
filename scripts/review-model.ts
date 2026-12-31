// Picks the tier, and so the review, for a PR (#528, #1392): each changed file gets a tier and the
// PR takes the highest one, so a mixed PR falls to the fuller review. The tiers, lowest first:
//   skip:   every file is a note, a generated map, a plain doc (AUTO, below) or wording: an edit to an existing
//           skill, rule, CLAUDE.md, AGENTS.md, CONTEXT.md or docs/agents/ markdown (SPEC). Tests and no reviewer
//           run; a wrong wording is undone by git (#1425 D3, #1427, reversing #528's every-PR review and #1391
//           D4's spec finder for rewordings). #1345's helper reads this exact word, so it stays `skip:`.
//   light:  anything else: code, a new instruction file (Q-1392-1, kept by #1427 D2), any agent file, and any
//           skill whose frontmatter grants tools or hooks, read from git, not the folder (#1396 D2, kept by #1427
//           D3). The light review: /code-review at high, plus our spec finder, no checker (#1428 D4, the job
//           seeker's Q-1428-3 "C"; its own word by Q-1429-3 "B"). It was `sonnet:` until #1429.
//   opus-light: a protected place where every protected file's edit is text-only (textOnlyEdit, below): our code
//           finder and spec finder on Opus, no checker (#1425 D8, Q-1429-2 "A").
//   opus:   a protected place, where a missed bug is costly: both finders and the checker on Opus.
//   The `spec` and `sonnet` words stay in review-comment.ts's tier order so reviews written before #1427 and #1429
//   still read, but this picker no longer prints them (#1427 D4, #1429).
// A script picks, not an agent: routing by a plain rule is the simplest thing that works
// (Anthropic, "Building effective agents"). The protected places come from ~/.claude/rules/safe-execution.md,
// "A protected change" and "A root-owned change", plus gh-app and the keys account (#528);
// the test fails when that rule names a place this list lacks. Paths match in navigator
// (`.claude/skills/...`) and in claude-config (`skills/...` at its root).
//
// Run: bun scripts/review-model.ts [file ...] [--added <file>]... [--head <commit>]
// With no files it reads the PR's: git diff --name-only --no-renames origin/main...HEAD, so a moved file
// counts at its old place too, as ship land counts it (review of PR #1395).
// A skill file's frontmatter is read at --head (default HEAD; ship land passes the PR's head) and at origin/main,
// so adding or removing a grant both count; a copy that can't be read at either counts as a grant (#1396).
// Prints one line: `opus: <why>`, `opus-light: <why>`, `light: <why>` or `skip: <why>`.
// `--mixed [file ...]` instead prints whether protected and plain files share the PR (mixed, below).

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
  // Not in the rule: the rule itself. Wording skips the review since #1427 because every write and send waits for
  // the job seeker's yes; this file is where that yes is written, so a change to it keeps the full review (#1427 D5,
  // the job seeker's Q3 "a"). Navigator's copy would sit in .claude/rules, claude-config's at its root.
  { place: "the ask-before-acting rule", match: (f) => /^(\.claude\/)?rules\/safe-execution\.md$/.test(f) },
  // Not in the rule: the review itself. The review agents carry the guard hook and their tool grants in their
  // frontmatter; guard.ts and read.sh/read.ts are that fence; this picker and review-comment.ts decide and
  // enforce the gate (security reviews of #1392); runs.ts is loaded with the gate, which gh-app runs as the keys account (#1345).
  { place: "the review and its gate", match: (f) => /(^|\/)agents\/yaarjoy-navi-pr-[^/]+\.md$/.test(f) ||
    /^scripts\/(review\/(guard\.ts|read\.sh|read\.ts|runs\.ts)|review-model\.ts|review-comment\.ts)$/.test(f) },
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
  // Plain docs: markdown under docs/ that no script reads as data (#1427: "docs and notes → skip:"). Markdown
  // only: not the Azure guide, since an HTML page can carry script (review of PR #1395). Not the files a script
  // parses: vm-setup.md (keys-expiring.ts reads its key dates), the writing-eval set (writing-eval.ts) and the
  // piece cards (worker-window.sh reads each card's first line).
  { place: "a plain doc", match: (f) => /^docs\/.+\.md$/.test(f) && !/^docs\/(research|slips|audits)\//.test(f) && f !== "docs/vm-setup.md" && f !== "docs/README.md" &&
    !f.startsWith("docs/writing-eval/") && !f.startsWith("docs/agents/pieces/") },
];

// Wording (#1391 D4, skip: since #1427): how Claude works, written in words. CONTEXT.md is here: #1396 D1 gave it
// the spec finder since agents act on its words; #1427 reverses that (#1425 D3), so an edit to it gets tests only. Agent files are not: their
// frontmatter grants tools and hooks, which only the code finder reads (#1396 D2, reverses #1391 D4 in part). Markdown only, so a script kept in a
// skill's folder is still code. Only the real instruction folders: navigator's `.claude/` ones and
// claude-config's at its root, never a folder of the same name elsewhere. Piece cards are left out, since
// worker-window.sh reads each card's first line (review of PR #1395).
export const SPEC = (f: string) =>
  /^(\.claude\/)?(CLAUDE|AGENTS)\.md$/.test(f) || f === "CONTEXT.md" ||
  /^(\.claude\/)?(skills|rules)\/.+\.md$/.test(f) ||
  (/^docs\/agents\/.+\.md$/.test(f) && !f.startsWith("docs/agents/pieces/"));

// Agent files: navigator's .claude/agents and claude-config's agents/ at its root (Explore.md among them).
export const AGENT = (f: string) => /^(\.claude\/)?agents\/.+\.md$/.test(f);
export const SKILL = (f: string) => /^(\.claude\/)?skills\/.+\.md$/.test(f);

// The frontmatter keys that hand a skill powers, not words: tool grants and hooks.
const GRANT_KEYS = ["allowed-tools", "tools", "hooks"];

// Whether a markdown file's frontmatter sets a grant key, read by a YAML parser so quoted keys and flow mappings
// count (security review of #1396). A file that opens with --- but whose block can't be closed, parsed or read as
// a plain mapping counts as granting: unknown gets the fuller review.
export function grantsTools(text: string): boolean {
  const body = text.replace(/^\uFEFF/, "");
  if (!/^\s*---/.test(body)) return false;
  // A fence with anything after the three dashes (a trailing space too) is not the strict form, and readers may
  // differ on where such a block ends, so it counts as granting (review of PR #1404, code-1).
  if (!/^---\r?\n/.test(body)) return true;
  const m = body.match(/^---\r?\n(?:([\s\S]*?)\r?\n)?(---[ \t]*)(\r?\n|$)/);
  if (!m || m[2] !== "---") return true;
  let data: unknown;
  try { data = Bun.YAML.parse(m[1] ?? ""); } catch { return true; }
  if (data === null || data === undefined) return false;
  if (typeof data !== "object" || Array.isArray(data)) return true;
  return Object.keys(data).some((k) => GRANT_KEYS.includes(k.trim().toLowerCase()));
}

// `added`: the files the PR creates (a rename's new path counts). A new instruction file gets the full review,
// since it shapes every later chat; only an edit to an existing one gets skip: (job seeker, Q-1392-1, "A";
// kept by #1427 D2).
// `grants`: the changed skill files whose frontmatter grants tools or hooks (skillGrants, below).
// `textOnly`: the changed protected files whose edit is text-only (textOnlyFiles, below).
export function pickModel(files: string[], added: string[] = [], grants: string[] = [], textOnly: string[] = []): string {
  if (files.length === 0) return "skip: no changed files";
  const hits = RISKY.flatMap((p) => {
    const f = files.find(p.match);
    return f ? [`${p.place.replaceAll("`", "")} (${f})`] : [];
  });
  if (hits.length > 0) {
    const risky = files.filter(isRisky);
    if (risky.every((f) => textOnly.includes(f))) return `opus-light: text-only edits in ${hits.join(", ")}`;
    return `opus: touches ${hits.join(", ")}`;
  }
  const agent = files.find(AGENT);
  if (agent) return `light: an agent file (${agent})`;
  const grant = files.find((f) => grants.includes(f));
  if (grant) return `light: a skill whose frontmatter grants tools or hooks (${grant})`;
  const auto = (f: string) => AUTO.some((p) => p.match(f));
  if (files.some((f) => !auto(f) && !SPEC(f))) return "light: no protected place touched";
  const fresh = added.find(SPEC);
  if (fresh) return `light: adds a new instruction file (${fresh})`;
  const kinds = AUTO.filter((p) => files.some(p.match)).map((p) => p.place);
  if (files.some(SPEC)) kinds.push("wording (edits to skills, rules, CONTEXT.md or agent docs)");
  return `skip: ${kinds.join(", ")} only`;
}

// A text-only edit in a protected file (#1425 D8, the job seeker's Q-1429-2 "A": "only prose strings or comment lines
// change") gets the light shape on Opus. Claude's reading, fail closed (#1429): a settings file whose JSON differs only
// in autoMode.environment, the prose list; or a script where two checks both pass (review of PR #1440, rounds 1 and 2,
// after three rounds of holes in a line-by-line comment check). (1) The language's own parser prints the same code for
// both copies: Bun's built-in transpiler for TypeScript, `bash --pretty-print` (bash 5.2 or later; it parses and runs
// nothing) for a script whose first line, at both ends, is a sh or bash shebang. A parser sees what a line filter can't:
// a block comment a `//` line closes, a lone CR or U+2028 ending a comment, a `//` line inside a template string, a `#`
// line after a backslash or inside a heredoc or a multi-line string. (2) The lines that are not whole comment lines
// are the same, so a change the parser erases (a type, an unused import) still counts as code. A parse error on either
// copy is not text-only. Shell scripts join only while SHELL_TEXT_ONLY is on (PR #1440 round 2, finding 5, the job
// seeker's choice). Any other file kind is never text-only: a sudoers file, whose `#include` lines are rules; markdown
// in a protected place (safe-execution.md, the review agents), whose words are the power (#1427 D5). A copy that can't
// be read at the head or the base, a new or deleted file, a link or submodule ("other"), or JSON that doesn't parse is
// not text-only.
export const SHELL_TEXT_ONLY = false;
const SHEBANG = /^#!\s*\/(usr\/)?bin\/((ba)?sh|env\s+(-\S+\s+|\S+=\S*\s+)*(\/(usr\/)?bin\/)?(ba)?sh)(\s|$)/;
const transpiler = new Bun.Transpiler({ loader: "ts" });
const parsed: Record<"ts" | "sh", (t: string) => string | null> = {
  ts: (t) => { try { return transpiler.transformSync(t); } catch { return null; } },
  sh: (t) => {
    const r = Bun.spawnSync(["bash", "--pretty-print"], { stdin: Buffer.from(t), stdout: "pipe", stderr: "pipe", env: { PATH: "/usr/bin:/bin" } });
    return r.exitCode === 0 ? r.stdout.toString() : null;
  },
};
export function textOnlyEdit(file: string, before: string | null | "other", after: string | null | "other", shell = SHELL_TEXT_ONLY): boolean {
  if (before === null || after === null || before === "other" || after === "other" || before === after) return false;
  if (/(^|\/)(managed-)?settings(\.local)?\.json$/.test(file)) {
    const prose = (t: string) => {
      const o = JSON.parse(t);
      if (o?.autoMode && typeof o.autoMode === "object") delete o.autoMode.environment;
      return JSON.stringify(o);
    };
    try { return prose(before) === prose(after); } catch { return false; }
  }
  const kind = /\.ts$/.test(file) ? "ts" : shell && SHEBANG.test(before) && SHEBANG.test(after) ? "sh" : null;
  if (!kind) return false;
  const a = parsed[kind](before), b = parsed[kind](after);
  if (a === null || b === null || a !== b) return false;
  // `///` in TypeScript and `#!` in a script are directives, so they count as code.
  const comment = kind === "ts" ? /^\s*\/\/(?!\/)/ : /^\s*#(?!!)/;
  const code = (t: string) => t.split(/\r\n|\r|\n|\u2028|\u2029/).filter((l) => l.trim() && !comment.test(l)).join("\n");
  return code(before) === code(after);
}

// The changed protected files whose edit is text-only (textOnlyEdit), read from git at the head and at the base. A head
// this clone lacks reads as no copy, so nothing is text-only and the full review stays. The base is main's tip, as in
// gh-app, whose one-commit fetch can't read a merge base; ship land refreshes origin/main before it picks, so both read
// the same main (review of PR #1440, finding 4).
export function textOnlyFiles(files: string[], head: string, show: Show = gitShow, base = "origin/main",
  has: (rev: string) => boolean = gitHas): string[] {
  const risky = files.filter(isRisky);
  if (!risky.length || !has(head)) return [];
  return risky.filter((f) => textOnlyEdit(f, show(base, f), show(head, f)));
}

// A protected file ships alone, in its own PR, with the full review; the rest gets the light one (#1425 D7, #1429).
// Protected files may share a PR with each other and with their own tests (`x.test.ts` beside `x.ts` or `x`), since a
// script split from its test can't be tested: Claude's reading of "holds only that file" (#1429). Returns null when the
// PR is not mixed, else the two lists, so ship open can name the files to split out.
export const isRisky = (f: string) => RISKY.some((p) => p.match(f));
const testOf = (t: string, files: string[]) => {
  const m = t.match(/^(.+)\.test\.ts$/);
  return !!m && files.some((f) => isRisky(f) && (f === `${m[1]}.ts` || f === m[1]));
};
export function mixed(files: string[]): { risky: string[]; plain: string[] } | null {
  const risky = files.filter(isRisky);
  const plain = files.filter((f) => !isRisky(f) && !testOf(f, files));
  return risky.length && plain.length ? { risky, plain } : null;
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
// `--head` is HEAD or a full commit id, given once; after `--` every word is a file, so a file named like an option
// can't steer the pick (security review of #1396).
export function parseArgs(argv: string[]): { files: string[]; added: string[]; head: string } {
  const files: string[] = [], added: string[] = [];
  let head: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--") { files.push(...argv.slice(i + 1)); break; }
    if (argv[i] === "--head") {
      if (head !== undefined) throw new Error("--head given twice");
      head = argv[++i];
      if (!head || !/^(HEAD|[0-9a-f]{40})$/.test(head)) throw new Error(`--head needs HEAD or a 40-character commit id, not ${head ?? "nothing"}`);
    } else if (argv[i] === "--added") {
      const f = argv[++i];
      if (!f) throw new Error("--added needs a file");
      added.push(f); files.push(f);
    } else files.push(argv[i]);
  }
  return { files, added, head: head ?? "HEAD" };
}

// A file's text at a commit; null when git has no such file there; "other" when the entry is not a plain file
// (a symlink or a submodule), whose text says nothing about what loads (security review of #1396).
export type Show = (rev: string, file: string) => string | null | "other";

const gitHas = (rev: string) => Bun.spawnSync(["git", "cat-file", "-e", `${rev}^{commit}`]).exitCode === 0;

const gitShow: Show = (rev, file) => {
  const tree = Bun.spawnSync(["git", "ls-tree", "--full-tree", rev, "--", file]);
  if (tree.exitCode !== 0) return null;
  const entry = tree.stdout.toString().trim();
  if (!entry) return null;
  if (!/^100(644|755) blob /.test(entry)) return "other";
  const r = Bun.spawnSync(["git", "show", `${rev}:${file}`]);
  return r.exitCode === 0 ? r.stdout.toString() : null;
};

// The changed skill files that grant tools or hooks at the head or at the base: removing a grant changes power too.
// A head this clone lacks stops the run (ship land fetches it first). A file the head doesn't hold (deleted) counts
// as a grant: unknown gets the fuller review.
export function skillGrants(files: string[], head: string, show: Show = gitShow, base = "origin/main",
  has: (rev: string) => boolean = gitHas): string[] {
  const skills = files.filter(SKILL);
  if (skills.length && !has(head)) throw new Error(`no commit ${head} in this clone, so a skill's frontmatter can't be read: git fetch origin ${head}`);
  return skills.filter((f) => {
    const now = show(head, f);
    if (now === null || now === "other") return true;
    const before = show(base, f);
    return grantsTools(now) || before === "other" || (before !== null && grantsTools(before));
  });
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
  // `--mixed [file ...]`: prints `mixed: ...` and exits 1 when protected and plain files share the PR (ship open, #1429).
  if (Bun.argv[2] === "--mixed") {
    const given = Bun.argv.slice(3).filter((a) => a !== "--");
    const m = mixed(given.length ? given : gitNames());
    if (m) {
      console.log(`mixed: protected ${m.risky.join(", ")} with plain ${m.plain.join(", ")}`);
      process.exit(1);
    }
    console.log("not mixed");
    process.exit(0);
  }
  let { files, added, head } = parseArgs(Bun.argv.slice(2));
  if (files.length === 0) {
    files = gitNames();
    added = gitNames("--diff-filter=A");
  }
  try {
    console.log(pickModel(files, added, skillGrants(files, head), textOnlyFiles(files, head)));
  } catch (e) {
    console.error((e as Error).message);
    process.exit(1);
  }
}
