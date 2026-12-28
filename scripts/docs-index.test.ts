import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { REPO, build, docFiles, kindOf, titleOf } from "./docs-index";

let repo: string;
beforeEach(() => { repo = mkdtempSync(join(tmpdir(), "docs-index-")); });
afterEach(() => { rmSync(repo, { recursive: true, force: true }); });

const put = (path: string, text: string) => {
  const abs = join(repo, path);
  mkdirSync(join(abs, ".."), { recursive: true });
  writeFileSync(abs, text);
};

test("kind by path rule", () => {
  expect(kindOf("docs/agents/github.md")).toBe("how-to");
  expect(kindOf("docs/vm-anatomy.md")).toBe("reference");
  expect(kindOf("docs/research/x.md")).toBe("explanation");
  expect(kindOf("docs/adr/0001-x.md")).toBe("record");
  expect(kindOf("docs/new-folder/x.md")).toBeUndefined();
});

test("title from the first heading, else the file name", () => {
  expect(titleOf("intro\n# The title\n", "docs/a.md")).toBe("The title");
  expect(titleOf("no heading", "docs/a.md")).toBe("a.md");
});

test("a doc under each rule is listed under its kind; subfolders collapse to one row", () => {
  put("docs/agents/a.md", "# Agent doc\n");
  put("docs/research/n.md", "# Note\n");
  put("docs/research/sub/p1.md", "# P1\n");
  put("docs/research/sub/p2.md", "# P2\n");
  const { markdown, unlabelled } = build(repo);
  expect(unlabelled).toEqual([]);
  expect(markdown).toContain("| `docs/agents/a.md` | Agent doc |");
  expect(markdown).toContain("| `docs/research/sub/` | 2 files |");
  expect(markdown.indexOf("## how-to")).toBeLessThan(markdown.indexOf("## explanation"));
});

test("a doc no rule covers is listed as unlabelled", () => {
  put("docs/new-folder/x.md", "# X\n");
  const { markdown, unlabelled } = build(repo);
  expect(unlabelled).toEqual(["docs/new-folder/x.md"]);
  expect(markdown).toContain("## unlabelled");
});

test("only md and html files count, and the output is stable", () => {
  put("docs/agents/a.md", "# A\n");
  put("docs/agents/pic.png", "x");
  put("docs/README.md", "the index itself");
  expect(docFiles(repo)).toEqual(["docs/agents/a.md"]);
  expect(build(repo).markdown).toBe(build(repo).markdown);
});

// review-model.ts skips the review for a PR that changes only docs/README.md, on the word that it is generated:
// this test, run by CI on every PR, is what makes that true (security review of #1392).
// Tracked files only, as CI sees them: an untracked note in a working copy must not turn this red (review of PR #1395).
test("the real docs/README.md is current: every doc labelled, nothing hand-edited", () => {
  const ls = Bun.spawnSync(["git", "-C", REPO, "ls-files", "--", "docs"]);
  expect(ls.exitCode).toBe(0);
  const tracked = new Set(ls.stdout.toString().split("\n").filter(Boolean));
  const { markdown, unlabelled } = build(REPO, docFiles(REPO).filter((f) => tracked.has(f)));
  expect(unlabelled).toEqual([]);
  expect(readFileSync(join(REPO, "docs", "README.md"), "utf8")).toBe(markdown);
});
