import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { REPO, build, docFiles, kindOf, titleOf, trackedDocFiles } from "./docs-index";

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
// The same list --write and --check read (trackedDocFiles): a new unsaved doc counts, a git-ignored one doesn't (review of PR #1395).
test("the real docs/README.md is current: every doc labelled, nothing hand-edited", () => {
  const { markdown, unlabelled } = build(REPO, trackedDocFiles(REPO));
  expect(unlabelled).toEqual([]);
  expect(readFileSync(join(REPO, "docs", "README.md"), "utf8")).toBe(markdown);
});

test("trackedDocFiles: saved and new unsaved docs count, git-ignored ones don't, accented names survive (review of PR #1395)", () => {
  const git = (...a: string[]) => { const r = Bun.spawnSync(["git", "-C", repo, ...a]); if (r.exitCode !== 0) throw new Error(r.stderr.toString()); };
  git("init", "-q");
  git("config", "user.email", "t@example.invalid"); git("config", "user.name", "t");
  put("docs/agents/saved.md", "# Saved\n");
  put("docs/research/café.md", "# Accented\n");
  put(".gitignore", "docs/research/ignored.md\n");
  git("add", "."); git("commit", "-qm", "base");
  put("docs/research/new.md", "# New, not added\n");
  put("docs/research/ignored.md", "# Ignored\n");
  expect(trackedDocFiles(repo)).toEqual(["docs/agents/saved.md", "docs/research/café.md", "docs/research/new.md"]);
});
