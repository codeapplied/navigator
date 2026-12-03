import { afterEach, beforeEach, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alwaysLoadedRuleBytes, budgetFor, bytes, isAlwaysLoaded, missingPaths, permissionPaths } from "./config-guard";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const userClaude = join(homedir(), ".claude");

// Budgets: the slimmed size (after #1084, measured 2026-12-03) plus 10%. Raise one only by
// a decision in an issue, never to make this test pass (#1087).
const PROJECT_SLIMMED = 16063; // CLAUDE.md 9120 + AGENTS.md 6943
const USER_SLIMMED = 24978; // ~/.claude CLAUDE.md 4913 + its six rules 20065 (the six have no paths:)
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

test("CLAUDE.md plus AGENTS.md stay within the project budget", () => {
  const total = bytes(join(repo, "CLAUDE.md")) + bytes(join(repo, "AGENTS.md"));
  expect(total).toBeLessThanOrEqual(PROJECT_BUDGET);
});

test("the project's always-loaded rules stay within the project budget", () => {
  const total = bytes(join(repo, "CLAUDE.md")) + bytes(join(repo, "AGENTS.md")) + alwaysLoadedRuleBytes(join(repo, ".claude/rules"));
  expect(total).toBeLessThanOrEqual(PROJECT_BUDGET);
});

test.skipIf(!existsSync(userClaude))("~/.claude CLAUDE.md plus its always-loaded rules stay within the user budget", () => {
  const total = bytes(join(userClaude, "CLAUDE.md")) + alwaysLoadedRuleBytes(join(userClaude, "rules"));
  expect(total).toBeLessThanOrEqual(USER_BUDGET);
});

test.skipIf(!existsSync(userClaude))("~/.claude/settings.json permissions name only paths that exist", () => {
  expect(missingPaths(readFileSync(join(userClaude, "settings.json"), "utf8"))).toEqual([]);
});

// In a worktree the git-ignored file sits in the main checkout's .claude/ (two folders up); in the main checkout it is .claude/ itself.
const projectLocal = [join(repo, ".claude/settings.local.json"), join(repo, "..", "..", "settings.local.json")].find(existsSync) ?? "";
test.skipIf(!projectLocal)("project settings.local.json permissions name only paths that exist", () => {
  expect(missingPaths(readFileSync(projectLocal, "utf8"))).toEqual([]);
});
