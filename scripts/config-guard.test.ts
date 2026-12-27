import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { contextNote } from "../plugins/catch-tray/hooks/tray";
import { alwaysLoadedRuleBytes, budgetFor, bytes, hookPromptSample, isAlwaysLoaded, missingPaths, permissionPaths, textBytes } from "./config-guard";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
// CLAUDE_HOME points the user-side checks at another copy of ~/.claude, such as a claude-config worktree before its PR merges.
const userClaude = process.env.CLAUDE_HOME ?? join(homedir(), ".claude");

// Budgets: the slimmed size (after #1084, measured 2026-12-03) plus 10%. A size past its budget is a
// warning, never a failure (PR #1310, the job seeker 2026-12-25, reversing #1087 D14's "fails"): the size
// stands in for the real pain, rules Claude misses, which the weekly slips review counts (docs/agents/slips.md).
// Over budget: prune (move history out, merge repeats, move a rule to a skill or a check), never just raise it.
const PROJECT_SLIMMED = 11673; // CLAUDE.md 8138 + AGENTS.md 3535, after #1362 (was 16063 after #1084)
// After #1362 D4 the user-side figure weighs all three kinds of always-read text: ~/.claude CLAUDE.md 5425 + its six rules 21598
// (the six have no paths:) + the reply format 5851 + the catch tray hook's prompt text 315 (a fixed sample, see hookPromptSample).
const USER_SLIMMED = 33189;
const PROJECT_BUDGET = budgetFor(PROJECT_SLIMMED);
const USER_BUDGET = budgetFor(USER_SLIMMED);

let tmp: string;
beforeEach(() => { tmp = mkdtempSync(join(tmpdir(), "config-guard-")); });
afterEach(() => { rmSync(tmp, { recursive: true, force: true }); });

test("budget is the slimmed size plus 10%, rounded up to 100 bytes", () => {
  expect(budgetFor(16063)).toBe(17700);
  expect(budgetFor(1000)).toBe(1100);
});

test("a rule with a paths: front matter is not always loaded", () => {
  expect(isAlwaysLoaded("---\npaths:\n  - \"a/**\"\n---\n# x")).toBe(false);
  expect(isAlwaysLoaded("# no front matter")).toBe(true);
  expect(isAlwaysLoaded("---\ndescription: x\n---\n# x")).toBe(true);
});

test("always-loaded rule bytes skip path-scoped and non-md files", () => {
  writeFileSync(join(tmp, "a.md"), "12345");
  writeFileSync(join(tmp, "b.md"), "---\npaths:\n  - x\n---\n999999");
  writeFileSync(join(tmp, "c.txt"), "xxxxxxxx");
  expect(alwaysLoadedRuleBytes(tmp)).toBe(5);
  expect(alwaysLoadedRuleBytes(join(tmp, "missing"))).toBe(0);
});

test("permission paths: absolute commands, globs, // and ~ forms, none for plain commands", () => {
  expect(permissionPaths("Bash(/home/x/bin/gh-app gh issue list*)")).toEqual(["/home/x/bin/gh-app"]);
  expect(permissionPaths("Read(//home/x/**)")).toEqual(["/home/x"]);
  expect(permissionPaths("Bash(git -C /home/x/repo worktree remove .claude/worktrees/*)")).toEqual(["/home/x/repo"]);
  expect(permissionPaths("Read(~/notes/**)")).toEqual([join(homedir(), "notes")]);
  expect(permissionPaths("Bash(gh repo create foo --private*)")).toEqual([]);
  expect(permissionPaths("WebFetch(domain:example.com)")).toEqual([]);
});

test("a permission naming a missing path is reported, an existing one is not", () => {
  const present = join(tmp, "tool.sh");
  writeFileSync(present, "");
  const settings = JSON.stringify({
    permissions: { allow: [`Bash(${present} *)`, `Bash(${tmp}/gone.sh *)`, `Read(/${tmp}/nope/**)`] },
  });
  expect(missingPaths(settings).map((m) => m.path)).toEqual([`${tmp}/gone.sh`, `${tmp}/nope`]);
});

// The size, and a warning line when it is past the budget; the test itself passes.
const report = (what: string, total: number, budget: number) => {
  expect(total).toBeGreaterThan(0); // the files were found and measured
  if (total > budget) console.warn(`⚠ size budget: ${what} ${total} bytes, budget ${budget} (+${total - budget}): time to prune`);
};

test("CLAUDE.md plus AGENTS.md: measured, a warning past the project budget", () => {
  report("CLAUDE.md + AGENTS.md", bytes(join(repo, "CLAUDE.md")) + bytes(join(repo, "AGENTS.md")), PROJECT_BUDGET);
});

test("the project's always-loaded rules: measured, a warning past the project budget", () => {
  report("project always-loaded", bytes(join(repo, "CLAUDE.md")) + bytes(join(repo, "AGENTS.md")) + alwaysLoadedRuleBytes(join(repo, ".claude/rules")), PROJECT_BUDGET);
});

test("the hook prompt text is measured on a fixed sample: the same figure every run", () => {
  const once = textBytes(contextNote(hookPromptSample as never, [], true));
  expect(once).toBeGreaterThan(0);
  expect(textBytes(contextNote(hookPromptSample as never, [], true))).toBe(once);
});

test.skipIf(!existsSync(userClaude))("~/.claude CLAUDE.md, its always-loaded rules, the reply format and the hook text: measured, a warning past the user budget", () => {
  const text =
    bytes(join(userClaude, "CLAUDE.md")) +
    alwaysLoadedRuleBytes(join(userClaude, "rules")) +
    bytes(join(userClaude, "output-styles/yaarjoy-reply-format.md")) +
    textBytes(contextNote(hookPromptSample as never, [], true));
  report("~/.claude always-loaded (CLAUDE.md + rules + reply format + hook text)", text, USER_BUDGET);
});

test.skipIf(!existsSync(userClaude))("~/.claude/settings.json permissions name only paths that exist", () => {
  expect(missingPaths(readFileSync(join(userClaude, "settings.json"), "utf8"))).toEqual([]);
});

// In a worktree the git-ignored file sits in the main checkout's .claude/ (two folders up); in the main checkout it is .claude/ itself.
const projectLocal = [join(repo, ".claude/settings.local.json"), join(repo, "..", "..", "settings.local.json")].find(existsSync) ?? "";
test.skipIf(!projectLocal)("project settings.local.json permissions name only paths that exist", () => {
  expect(missingPaths(readFileSync(projectLocal, "utf8"))).toEqual([]);
});
