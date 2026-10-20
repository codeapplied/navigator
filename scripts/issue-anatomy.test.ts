import { test, expect } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { driftLine, partPaths, rewriteParts, rowPaths, scanWatched, type Roots } from "./issue-anatomy";

const roots = (): Roots => {
  const home = mkdtempSync(join(tmpdir(), "issue-anatomy-"));
  return { home, repo: join(home, "navigator") };
};
const w = (p: string, s = "") => { mkdirSync(join(p, ".."), { recursive: true }); writeFileSync(p, s); };

const doc = (rows: string) => `# Map\n\n<!-- parts:start -->\n| Part | What it does | Made by |\n|---|---|---|\n${rows}<!-- parts:end -->\n\nafter\n`;

test("a row's paths: backticked paths only, a bare file name sits beside the one before it", () => {
  expect(rowPaths("| `AGENTS.md`, Issue order | x | y |")).toEqual(["AGENTS.md"]);
  expect(rowPaths("| `.github/workflows/choices.yml`, `choices-timer.yml` | x | y |")).toEqual([".github/workflows/choices.yml", ".github/workflows/choices-timer.yml"]);
  expect(rowPaths("| `grilling`, `domain-modeling` (mattpocock-skills) | x | y |")).toEqual([]);
  expect(rowPaths("| Pinned issue #469 | x | y |")).toEqual([]);
  expect(rowPaths("| `~/.claude/hooks/work-guard.ts` (a root copy runs) | x | y |")).toEqual(["~/.claude/hooks/work-guard.ts"]);
  expect(rowPaths("| **Skills** | | |")).toEqual([]);
});

test("the paths the table lists, read between the markers only", () => {
  const d = doc("| `scripts/trace.ts` | t | #248 |\n") + "| `outside.ts` | x | y |\n";
  expect(partPaths(d)).toEqual(["scripts/trace.ts"]);
});

test("watched places: issue skills, gh-* and issue-* in scripts/vm, workflows, issue forms; tests and gh-public left out", () => {
  const r = roots();
  w(join(r.repo, ".claude/skills/yaarjoy-navi-issue-file/SKILL.md"));
  w(join(r.repo, ".claude/skills/yaarjoy-navi-write/SKILL.md"));
  w(join(r.repo, "scripts/vm/gh-app"));
  w(join(r.repo, "scripts/vm/gh-app.test.ts"));
  w(join(r.repo, "scripts/vm/gh-public"));
  w(join(r.repo, "scripts/vm/issue-window.sh"));
  w(join(r.repo, "scripts/vm/tmux.conf"));
  w(join(r.repo, ".github/workflows/test.yml"));
  w(join(r.repo, ".github/ISSUE_TEMPLATE/1-job-lead.yml"));
  expect(scanWatched(r)).toEqual([
    ".claude/skills/yaarjoy-navi-issue-file",
    ".github/ISSUE_TEMPLATE/1-job-lead.yml",
    ".github/workflows/test.yml",
    "scripts/vm/gh-app",
    "scripts/vm/issue-window.sh",
  ]);
});

test("drift: nothing when disk and table match, else one Map line naming new and gone", () => {
  const r = roots();
  w(join(r.repo, "scripts/vm/gh-app"));
  w(join(r.repo, ".github/workflows/test.yml"));
  w(join(r.home, ".claude/rules/look-back.md"));
  const ok = doc("| `scripts/vm/gh-app` | a | #104 |\n| `.github/workflows/test.yml` | t | #169 |\n| `~/.claude/rules/look-back.md` | l | #248 |\n");
  expect(driftLine(r, ok)).toBeNull();
  w(join(r.repo, ".github/workflows/new.yml"));
  const line = driftLine(r, ok + "")!;
  expect(line).toStartWith("Map: docs/issue-anatomy.md parts out of date, 1 new on disk (.github/workflows/new.yml) →");
  const gone = doc("| `scripts/vm/gh-app` | a | #104 |\n| `.github/workflows/test.yml`, `new.yml` | t | #169 |\n| `~/.claude/rules/look-back.md` | l | #248 |\n| `scripts/old.ts` | o | #1 |\n");
  expect(driftLine(r, gone)).toStartWith("Map: docs/issue-anatomy.md parts out of date, 1 gone from disk (scripts/old.ts) →");
});

test("a glob in the table covers what it matches; a folder covers what's inside", () => {
  const r = roots();
  w(join(r.repo, ".github/ISSUE_TEMPLATE/1-job-lead.yml"));
  w(join(r.repo, ".claude/skills/yaarjoy-navi-issue-file/SKILL.md"));
  const d = doc("| `.github/ISSUE_TEMPLATE/*.yml` | forms | #173 |\n| `.claude/skills/yaarjoy-navi-issue-file` | file | #293 |\n");
  expect(driftLine(r, d)).toBeNull();
});

test("--write keeps hand-written rows, drops gone ones, adds a starter row in its group", () => {
  const r = roots();
  w(join(r.repo, "scripts/vm/gh-app"));
  w(join(r.repo, "scripts/vm/issue-new.sh"), "#!/bin/sh\n# Opens a new thing (#501). More words.\nset -eu\n");
  w(join(r.repo, ".github/workflows/test.yml"));
  const d = doc(
    "| **Scripts** | | |\n| `scripts/vm/gh-app` | my own words | #104 |\n| `scripts/old.ts` | gone | #1 |\n" +
    "| **GitHub** | | |\n| `.github/workflows/test.yml` | the check | #169 |\n");
  const out = rewriteParts(r, d, () => []);
  expect(out).toContain("| `scripts/vm/gh-app` | my own words | #104 |\n| `scripts/vm/issue-new.sh` | Opens a new thing (#501). | #501 |\n| **GitHub** |");
  expect(out).not.toContain("scripts/old.ts");
  expect(out).toEndWith("<!-- parts:end -->\n\nafter\n");
  expect(driftLine(r, out)).toBeNull();
});

test("a starter row's Made by comes from the commit that added the file when its header names none", () => {
  const r = roots();
  w(join(r.repo, ".github/workflows/new.yml"), "# Runs a thing.\nname: x\n");
  const d = doc("| **GitHub** | | |\n");
  expect(rewriteParts(r, d, () => ["#600"])).toContain("| `.github/workflows/new.yml` | Runs a thing. | #600 |");
  expect(rewriteParts(r, d, () => [])).toContain("| `.github/workflows/new.yml` | Runs a thing. | — |");
});
