import { test, expect } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { pickModel, rulePlaces, RISKY, NOT_FILES } from "./review-model";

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
    ["scripts/vm/gh-project", "the keys account"],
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

test("notes only skip the review; notes plus anything else don't", () => {
  expect(pickModel(["docs/research/x.md", "docs/slips/2026-w42.md", "references/a/text.md"])).toStartWith("skip: notes only");
  expect(pickModel(["docs/research/x.md", "CLAUDE.md"])).toStartWith("sonnet: ");
  expect(pickModel([])).toStartWith("skip: ");
});
