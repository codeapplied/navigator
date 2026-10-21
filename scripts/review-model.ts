// Picks the model for a PR's fresh-eyes review (#528): Opus when the PR touches a protected
// place, where a missed bug is costly; Sonnet otherwise; no review when it touches only notes.
// A script picks, not an agent: routing by a plain rule is the simplest thing that works
// (Anthropic, "Building effective agents"). The places come from ~/.claude/rules/safe-execution.md,
// "A protected change" and "A root-owned change", plus gh-app and the keys account (#528);
// the test fails when that rule names a place this list lacks.
//
// Run: bun scripts/review-model.ts [file ...]
// With no files it reads the PR's: git diff --name-only origin/main...HEAD
// Prints one line: `opus: <why>`, `sonnet: <why>` or `skip: <why>`.

export interface Place { place: string; match: (file: string) => boolean }

// `place` is the rule's own words, so the test can match them.
export const RISKY: Place[] = [
  { place: "`~/.claude/hooks`", match: (f) => /(^|\/)hooks\//.test(f) },
  { place: "the settings files", match: (f) => /(^|\/)(managed-)?settings(\.local)?\.json$/.test(f) },
  { place: "`~/.local/bin` helpers", match: (f) => /^scripts\/vm\/(navi-keys-forward|claude-account)$/.test(f) },
  { place: "the work guard", match: (f) => /(^|\/)work-guard\.ts$/.test(f) },
  { place: "the deny and ask rules", match: (f) => /(^|\/)managed-settings\.json$/.test(f) },
  { place: "`gh-app`", match: (f) => /^scripts\/vm\/gh-app$/.test(f) },
  { place: "the keys account", match: (f) => /^scripts\/vm\/(navi-keys[^/]*|gh-project|gh-public)$/.test(f) },
];

// Places the rule names that are actions, not files a PR changes.
export const NOT_FILES = ["git that rewrites the live `~/.claude`"];

// Notes: a PR touching only these gets no review (#528, Decisions).
export const NOTES = /^(docs\/research\/|docs\/slips\/|references\/)/;

export function pickModel(files: string[]): string {
  if (files.length === 0) return "skip: no changed files";
  if (files.every((f) => NOTES.test(f))) return "skip: notes only (docs/research, docs/slips, references)";
  const hits = RISKY.flatMap((p) => {
    const f = files.find(p.match);
    return f ? [`${p.place.replaceAll("`", "")} (${f})`] : [];
  });
  if (hits.length > 0) return `opus: touches ${hits.join(", ")}`;
  return "sonnet: no protected place touched";
}

// The places a rule's two lines name, in their own words.
export function rulePlaces(rule: string): string[] {
  return ["A protected change", "A root-owned change"].flatMap((name) => {
    const m = rule.match(new RegExp(`\\*\\*${name}\\*\\* \\(([^)]*)\\)`));
    if (!m) throw new Error(`rule has no "${name}" line`);
    return m[1].split(", ").map((s) => s.trim());
  });
}

if (import.meta.main) {
  let files = Bun.argv.slice(2);
  if (files.length === 0) {
    const diff = Bun.spawnSync(["git", "diff", "--name-only", "origin/main...HEAD"]);
    if (diff.exitCode !== 0) {
      console.error(diff.stderr.toString().trim());
      process.exit(1);
    }
    files = diff.stdout.toString().split("\n").filter(Boolean);
  }
  console.log(pickModel(files));
}
