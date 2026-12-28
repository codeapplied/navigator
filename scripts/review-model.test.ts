import { test, expect } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { pickModel, rulePlaces, RISKY, NOT_FILES, AUTO } from "./review-model";

const RULE = "/home/joy/.claude/rules/safe-execution.md";

test.skipIf(!existsSync(RULE))("every protected place the rule names is on the risky list", () => {
  const known = [...RISKY.map((p) => p.place), ...NOT_FILES];
  const missing = rulePlaces(readFileSync(RULE, "utf8")).filter((p) => !known.includes(p));
  expect(missing).toEqual([]);
});

test("the rule's places are read from both lines, a new one shows up", () => {
  const rule = "- **A protected change** (`~/.claude/hooks`, the settings files, a new place) needs ...\n" +
    "- **A root-owned change** (the work guard, the deny and ask rules) installs ...";
  expect(rulePlaces(rule)).toEqual(["`~/.claude/hooks`", "the settings files", "a new place", "the work guard", "the deny and ask rules"]);
  expect(() => rulePlaces("no such lines")).toThrow();
});

test("each risky place picks opus and names the file", () => {
  const cases: [string, string][] = [
    ["hooks/stop-check.sh", "~/.claude/hooks"],
    ["plugins/catch-tray/hooks/tray.ts", "~/.claude/hooks"],
    ["settings.json", "the settings files"],
    ["project-settings/navigator/settings.local.json", "the settings files"],
    ["scripts/vm/navi-keys-forward", "~/.local/bin helpers"],
    ["scripts/vm/claude-account", "~/.local/bin helpers"],
    ["hooks/work-guard.ts", "the work guard"],
    ["navi-claude/managed-settings.json", "the deny and ask rules"],
    ["scripts/vm/gh-app", "gh-app"],
    ["scripts/vm/navi-keys.sudoers", "the keys account"],
    [".claude/agents/yaarjoy-navi-pr-review.md", "the review and its gate"],
    ["agents/yaarjoy-navi-pr-check.md", "the review and its gate"],
    ["scripts/review/guard.ts", "the review and its gate"],
    ["scripts/review/read.sh", "the review and its gate"],
    ["scripts/review/read.ts", "the review and its gate"],
    ["scripts/review-model.ts", "the review and its gate"],
    ["scripts/review-comment.ts", "the review and its gate"],
  ];
  for (const [file, place] of cases) {
    const out = pickModel(["README.md", file]);
    expect(out).toStartWith("opus: ");
    expect(out).toContain(`${place} (${file})`);
  }
});

test("ordinary code and docs pick sonnet; tests beside a helper don't count as the helper", () => {
  expect(pickModel(["scripts/disk-space.ts", "AGENTS.md"])).toBe("sonnet: no protected place touched");
  expect(pickModel(["scripts/vm/gh-app.test.ts", "scripts/vm/issue-window.sh"])).toStartWith("sonnet: ");
});

test("skip: every entry on the auto-stamp list, alone or together", () => {
  const cases: [string, string][] = [
    ["docs/research/x.md", "notes"],
    ["docs/slips/2026-w42.md", "notes"],
    ["references/a/text.md", "notes"],
    ["docs/audits/reorg-2026-12-03/DIAGNOSIS.md", "notes"],
    ["docs/README.md", "a generated map"],
    ["CONTEXT.md", "CONTEXT.md"],
    ["docs/pet-projects.md", "a plain doc"],
    ["docs/azure-vm-guide.html", "a plain doc"],
  ];
  for (const [file, kind] of cases) expect(pickModel([file])).toBe(`skip: ${kind} only`);
  expect(new Set(cases.map(([, k]) => k))).toEqual(new Set(AUTO.map((p) => p.place)));
  expect(pickModel(cases.map(([f]) => f))).toBe("skip: notes, a generated map, CONTEXT.md, a plain doc only");
  expect(pickModel([])).toStartWith("skip: ");
});

test("not on the auto-stamp list: hand-written maps, docs agents follow, look-alike paths", () => {
  for (const f of ["docs/vm-anatomy.md", "docs/issue-anatomy.md", "docs/fit-playbook.md", "docs/resume-pipeline.md",
    "docs/vm-setup.md", "docs/specs/x.md", "docs/archive/gig/freelance.md", "scripts/references/x.ts", "sub/CONTEXT.md", "docs/research.md",
    "docs/audits/reorg-2026-12-03/replay/run.sh", "docs/audits/reorg-2026-12-03/tools/inventory.ts", "docs/research/gtm-engineer-corpus/corpus-fetch.ts",
    "docs/audits/tooling/themes.json", "references/a/rows.csv", "docs/research/x.svg"])
    expect(pickModel([f])).toBe("sonnet: no protected place touched");
});

test("spec: skills, rules, agents, CLAUDE.md, AGENTS.md and docs/agents, in navigator and in claude-config", () => {
  for (const f of [".claude/skills/yaarjoy-navi-write/SKILL.md", ".claude/rules/live-databases.md", ".claude/agents/whats-waiting.md",
    "CLAUDE.md", "AGENTS.md", "docs/agents/github.md", "docs/agents/pieces/dossier.md",
    "skills/yaarjoy-git/SKILL.md", "rules/safe-execution.md", "agents/Explore.md"])
    expect(pickModel([f])).toStartWith("spec: ");
});

test("spec: a script inside a skill, rule or agent folder is code", () => {
  expect(pickModel([".claude/skills/x/SKILL.md", ".claude/skills/x/run.ts"])).toBe("sonnet: no protected place touched");
  expect(pickModel(["skills/x/helper.sh"])).toBe("sonnet: no protected place touched");
  expect(pickModel(["docs/agents/x.json"])).toBe("sonnet: no protected place touched");
});

test("a mixed PR takes the fuller tier: skip < spec < sonnet < opus", () => {
  expect(pickModel(["docs/research/x.md", ".claude/skills/x/SKILL.md"])).toStartWith("spec: ");
  expect(pickModel(["CONTEXT.md", "CLAUDE.md"])).toStartWith("spec: ");
  expect(pickModel([".claude/skills/x/SKILL.md", "scripts/disk-space.ts"])).toBe("sonnet: no protected place touched");
  expect(pickModel(["docs/research/x.md", "scripts/disk-space.ts"])).toBe("sonnet: no protected place touched");
  expect(pickModel(["rules/safe-execution.md", "hooks/stop-check.sh"])).toStartWith("opus: ");
  expect(pickModel(["docs/research/x.md", "settings.json"])).toStartWith("opus: ");
});
