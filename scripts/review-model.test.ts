import { test, expect } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pickModel, parseArgs, rulePlaces, grantsTools, skillGrants, mixed, textOnlyEdit, textOnlyFiles, RISKY, NOT_FILES, AUTO, type Show } from "./review-model";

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
    ["scripts/review/runs.ts", "the review and its gate"],
    ["scripts/review-model.ts", "the review and its gate"],
    ["scripts/review-comment.ts", "the review and its gate"],
  ];
  for (const [file, place] of cases) {
    const out = pickModel(["README.md", file]);
    expect(out).toStartWith("opus: ");
    expect(out).toContain(`${place} (${file})`);
  }
});

test("ordinary code and docs pick light; tests beside a helper don't count as the helper", () => {
  expect(pickModel(["scripts/disk-space.ts", "AGENTS.md"])).toBe("light: no protected place touched");
  expect(pickModel(["scripts/vm/gh-app.test.ts", "scripts/vm/issue-window.sh"])).toStartWith("light: ");
});

test("skip: every entry on the auto-stamp list, alone or together", () => {
  const cases: [string, string][] = [
    ["docs/research/x.md", "notes"],
    ["docs/slips/2026-w42.md", "notes"],
    ["references/a/text.md", "notes"],
    ["docs/audits/reorg-2026-12-03/DIAGNOSIS.md", "notes"],
    ["docs/README.md", "a generated map"],
    ["docs/pet-projects.md", "a plain doc"],
  ];
  for (const [file, kind] of cases) expect(pickModel([file])).toBe(`skip: ${kind} only`);
  expect(new Set(cases.map(([, k]) => k))).toEqual(new Set(AUTO.map((p) => p.place)));
  expect(pickModel(cases.map(([f]) => f))).toBe("skip: notes, a generated map, a plain doc only");
  expect(pickModel([])).toStartWith("skip: ");
});

test("not on the auto-stamp list: files a script reads, scripts and data in note folders, look-alike paths", () => {
  for (const f of ["docs/vm-setup.md", "docs/writing-eval/x.md", "scripts/references/x.ts", "sub/CONTEXT.md",
    "docs/audits/reorg-2026-12-03/replay/run.sh", "docs/audits/reorg-2026-12-03/tools/inventory.ts", "docs/research/gtm-engineer-corpus/corpus-fetch.ts",
    "docs/audits/tooling/themes.json", "references/a/rows.csv", "docs/research/x.svg", "docs/azure-vm-guide.html"])
    expect(pickModel([f])).toBe("light: no protected place touched");
});

// #1427 (#1425 D3, "docs and notes → skip:"): hand-written maps and docs agents follow are wording now.
test("#1427: markdown docs no script reads go through on skip:", () => {
  for (const f of ["docs/vm-anatomy.md", "docs/issue-anatomy.md", "docs/fit-playbook.md", "docs/resume-pipeline.md",
    "docs/specs/x.md", "docs/archive/gig/freelance.md", "docs/research.md", "docs/adr/0001-x.md"])
    expect(pickModel([f])).toBe("skip: a plain doc only");
});

test("skip: edits to skills, rules, agents, CLAUDE.md, AGENTS.md and docs/agents, in navigator and in claude-config", () => {
  for (const f of [".claude/skills/yaarjoy-navi-write/SKILL.md", ".claude/rules/live-databases.md",
    "CLAUDE.md", "AGENTS.md", ".claude/CLAUDE.md", "docs/agents/github.md", "docs/agents/triage-labels.md",
    "skills/yaarjoy-git/SKILL.md", "rules/mail.md"])
    expect(pickModel([f])).toStartWith("skip: ");
});

// #1427 reverses #1396 D1 (#1425 D3, the job seeker's Q24 "A"): CONTEXT.md is wording, so an edit to it gets tests only.
test("CONTEXT.md is wording: skip: (#1427); a look-alike elsewhere is code", () => {
  expect(pickModel(["CONTEXT.md"])).toBe("skip: wording (edits to skills, rules, CONTEXT.md or agent docs) only");
  expect(pickModel(["CONTEXT.md", "docs/research/x.md"])).toStartWith("skip: ");
  expect(pickModel(["sub/CONTEXT.md"])).toBe("light: no protected place touched");
});

// #1396 D2 (job seeker, "B"): agent frontmatter grants tools and hooks, so every agent file gets the full review.
test("every agent file picks light:, in navigator and claude-config; the review agents stay opus:", () => {
  for (const f of [".claude/agents/whats-waiting.md", ".claude/agents/yaarjoy-navi-cold-reader.md",
    ".claude/agents/yaarjoy-navi-blind-recompute.md", "agents/Explore.md"])
    expect(pickModel([f, "CLAUDE.md"])).toBe(`light: an agent file (${f})`);
  expect(pickModel([".claude/agents/yaarjoy-navi-pr-check.md"])).toStartWith("opus: ");
  expect(pickModel(["docs/agents/github.md"])).toStartWith("skip: ");
});

test("frontmatter grants: allowed-tools, tools or hooks in the opening block; words below it don't count", () => {
  expect(grantsTools("---\nname: x\nallowed-tools: Bash(git *)\n---\nbody\n")).toBe(true);
  expect(grantsTools("---\r\nname: x\r\ntools: Read\r\n---\r\n")).toBe(true);
  expect(grantsTools("\uFEFF---\nname: x\nhooks:\n  PreToolUse: []\n---\n")).toBe(true);
  expect(grantsTools("---\nname: x\ndescription: \"lists allowed-tools: and hooks: for you\"\n---\n")).toBe(false);
  // Unquoted ": " inside a value is not valid YAML, so it counts as granting (none of the 30 real skill files does this).
  expect(grantsTools("---\nname: x\ndescription: lists allowed-tools: and hooks: for you\n---\n")).toBe(true);
  expect(grantsTools("---\nname: x\n---\nallowed-tools: Bash\n")).toBe(false);
  expect(grantsTools("no frontmatter\nallowed-tools: Bash\n")).toBe(false);
  // Security review of #1396: what a YAML reader sees, not what a line match sees.
  expect(grantsTools("---\nname: x\n\"allowed-tools\": Bash\n---\n")).toBe(true);
  expect(grantsTools("---\n{name: x, tools: Read}\n---\n")).toBe(true);
  expect(grantsTools("--- \nname: x\nhooks: {}\n--- \n")).toBe(true);
  expect(grantsTools("---\nname: x\nallowed-tools: Bash\n")).toBe(true); // never closed
  expect(grantsTools("---\nname: [x\n---\n")).toBe(true); // unparseable
  expect(grantsTools("---\n- a list\n---\n")).toBe(true); // not a mapping
  expect(grantsTools("---\nmetadata:\n  tools: Read\n---\n")).toBe(false); // nested, not a top-level key
  expect(grantsTools("---\n---\nbody\n")).toBe(false); // empty block
  // Security review of #1396, round 2: a fence that is almost the strict form counts as granting.
  for (const odd of ["---\u00a0\nhooks: {}\n---\n", "---\f\nhooks: {}\n---\n", "---\rhooks: {}\r---\r", "  ---\ntools: Read\n---\n", "\n---\ntools: Read\n---\n"])
    expect(grantsTools(odd)).toBe(true);
  // Review of PR #1404, code-1: a closing fence with a trailing space, before a grant line, counts as granting;
  // a YAML merge key that brings in a grant does too (Bun's parser applies merge keys).
  expect(grantsTools("---\nname: x\n--- \nallowed-tools: Bash\n---\n")).toBe(true);
  expect(grantsTools("---\nname: x\n---\t\nbody\n")).toBe(true);
  expect(grantsTools("---\nx: &a {tools: Read}\n<<: *a\n---\n")).toBe(true);
});

test("a skill that grants tools picks light:, at the head or the base; one that can't be read counts as granting", () => {
  const files: Record<string, string> = {
    "H:skills/a/SKILL.md": "---\nname: a\nallowed-tools: Bash\n---\n",
    "B:skills/a/SKILL.md": "---\nname: a\n---\n",
    "H:.claude/skills/b/SKILL.md": "---\nname: b\n---\n",
    "B:.claude/skills/b/SKILL.md": "---\nname: b\nhooks:\n  Stop: []\n---\n",
    "H:.claude/skills/c/SKILL.md": "---\nname: c\n---\nreworded\n",
    "B:.claude/skills/c/SKILL.md": "---\nname: c\n---\n",
    "H:.claude/skills/c/notes.md": "plain\n",
    "H:.claude/skills/d/SKILL.md": "---\nname: d\n---\n",
  };
  // d is a plain file now, a symlink on main; e is a symlink at the head: neither text says what loads.
  const other: Record<string, true> = { "B:.claude/skills/d/SKILL.md": true, "H:.claude/skills/e/SKILL.md": true };
  const show: Show = (rev, f) => { const k = `${rev === "head" ? "H" : "B"}:${f}`; return other[k] ? "other" : files[k] ?? null; };
  const changed = ["skills/a/SKILL.md", ".claude/skills/b/SKILL.md", ".claude/skills/c/SKILL.md", ".claude/skills/c/notes.md",
    ".claude/skills/gone/SKILL.md", ".claude/skills/d/SKILL.md", ".claude/skills/e/SKILL.md", "CLAUDE.md"];
  const has = (rev: string) => rev === "head";
  expect(skillGrants(changed, "head", show, "origin/main", has)).toEqual(["skills/a/SKILL.md", ".claude/skills/b/SKILL.md", ".claude/skills/gone/SKILL.md",
    ".claude/skills/d/SKILL.md", ".claude/skills/e/SKILL.md"]);
  const grants = skillGrants(changed, "head", show, "origin/main", has);
  // A head this clone lacks stops the run, since every skill would else read as deleted and lose skip: quietly.
  expect(() => skillGrants(changed, "missing", show, "origin/main", has)).toThrow("no commit missing in this clone");
  expect(skillGrants(["CLAUDE.md"], "missing", show, "origin/main", has)).toEqual([]);
  expect(pickModel(["skills/a/SKILL.md"], [], grants)).toBe("light: a skill whose frontmatter grants tools or hooks (skills/a/SKILL.md)");
  expect(pickModel([".claude/skills/c/SKILL.md", ".claude/skills/c/notes.md"], [], grants)).toStartWith("skip: ");
  const sha = "0123456789abcdef0123456789abcdef01234567";
  expect(parseArgs(["a.md", "--head", sha])).toEqual({ files: ["a.md"], added: [], head: sha });
  expect(parseArgs(["a.md"]).head).toBe("HEAD");
  expect(() => parseArgs(["--head"])).toThrow();
  // Security review of #1396: a file named like an option can't set the head or a second one.
  expect(() => parseArgs(["--head", "origin/main"])).toThrow("40-character");
  expect(() => parseArgs(["--head", sha, "--head", "HEAD"])).toThrow("twice");
  expect(parseArgs(["--head", sha, "--added", "n.md", "--", "--head", "--added", "x.md"]))
    .toEqual({ files: ["n.md", "--head", "--added", "x.md"], added: ["n.md"], head: sha });
});

test("wording: only the real instruction folders; piece cards, which a script reads, are code", () => {
  for (const f of ["docs/agents/pieces/dossier.md", "scripts/x/rules/prompt.md", "inbox/agents/note.md", "resume/skills/list.md",
    "plugins/catch-tray/CLAUDE.md", "plugins/x/skills/y/SKILL.md"])
    expect(pickModel([f])).toBe("light: no protected place touched");
});

test("wording: a script inside a skill, rule or agent folder is code", () => {
  expect(pickModel([".claude/skills/x/SKILL.md", ".claude/skills/x/run.ts"])).toBe("light: no protected place touched");
  expect(pickModel(["skills/x/helper.sh"])).toBe("light: no protected place touched");
  expect(pickModel(["docs/agents/x.json"])).toBe("light: no protected place touched");
});

test("a mixed PR takes the fuller tier: skip < light < opus", () => {
  expect(pickModel(["docs/research/x.md", ".claude/skills/x/SKILL.md"])).toStartWith("skip: ");
  expect(pickModel(["CONTEXT.md", "CLAUDE.md"])).toStartWith("skip: ");
  expect(pickModel([".claude/skills/x/SKILL.md", "scripts/disk-space.ts"])).toBe("light: no protected place touched");
  expect(pickModel(["docs/research/x.md", "scripts/disk-space.ts"])).toBe("light: no protected place touched");
  expect(pickModel(["rules/safe-execution.md", "hooks/stop-check.sh"])).toStartWith("opus: ");
  expect(pickModel(["docs/research/x.md", "settings.json"])).toStartWith("opus: ");
});

// The script's own file list (no arguments), in a throwaway repo: a moved file counts at its old place too,
// as ship land counts it, so moving a protected file into a skill folder keeps the Opus review (review of PR #1395).
test("a renamed file counts at its old place: moving a hook into rules/ still picks opus", () => {
  const dir = mkdtempSync(join(tmpdir(), "review-model-"));
  const git = (...a: string[]) => { const r = Bun.spawnSync(["git", "-C", dir, ...a]); if (r.exitCode !== 0) throw new Error(r.stderr.toString()); };
  try {
    git("init", "-q", "-b", "main");
    git("config", "user.email", "t@example.invalid"); git("config", "user.name", "t");
    mkdirSync(join(dir, "hooks"));
    writeFileSync(join(dir, "hooks", "guard.md"), "a hook's notes\n".repeat(20));
    git("add", "."); git("commit", "-qm", "base");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    mkdirSync(join(dir, "rules"));
    git("mv", "hooks/guard.md", "rules/guard.md"); git("commit", "-qm", "move");
    const out = Bun.spawnSync(["bun", join(import.meta.dir, "review-model.ts")], { cwd: dir });
    expect(out.stdout.toString()).toStartWith("opus: touches ~/.claude/hooks (hooks/guard.md)");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// Q-1392-1 (job seeker, "A"): a new instruction file gets the full review; only edits to existing ones get skip: (#1427 D2).
test("a new skill, rule or agent file picks light; an edit to an existing one is skip: (#1427)", () => {
  expect(pickModel([".claude/skills/old/SKILL.md"], [])).toStartWith("skip: ");
  expect(pickModel([".claude/skills/new/SKILL.md", ".claude/skills/old/SKILL.md"], [".claude/skills/new/SKILL.md"]))
    .toBe("light: adds a new instruction file (.claude/skills/new/SKILL.md)");
  expect(pickModel(["rules/new.md"], ["rules/new.md"])).toStartWith("light: adds a new instruction file");
  expect(pickModel(["docs/research/new.md", ".claude/rules/x.md"], ["docs/research/new.md"])).toStartWith("skip: ");
  expect(pickModel(["docs/research/new.md"], ["docs/research/new.md"])).toBe("skip: notes only");
  expect(parseArgs(["a.md", "--added", "b.md"])).toEqual({ files: ["a.md", "b.md"], added: ["b.md"], head: "HEAD" });
  expect(() => parseArgs(["--added"])).toThrow();
});

test("with no arguments a new skill in the branch picks light, an edited one skip:", () => {
  const dir = mkdtempSync(join(tmpdir(), "review-model-"));
  const git = (...a: string[]) => { const r = Bun.spawnSync(["git", "-C", dir, ...a]); if (r.exitCode !== 0) throw new Error(r.stderr.toString()); };
  const pick = () => Bun.spawnSync(["bun", join(import.meta.dir, "review-model.ts")], { cwd: dir }).stdout.toString().trim();
  try {
    git("init", "-q", "-b", "main");
    git("config", "user.email", "t@example.invalid"); git("config", "user.name", "t");
    mkdirSync(join(dir, ".claude", "skills", "old"), { recursive: true });
    writeFileSync(join(dir, ".claude", "skills", "old", "SKILL.md"), "old\n");
    git("add", "."); git("commit", "-qm", "base");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    writeFileSync(join(dir, ".claude", "skills", "old", "SKILL.md"), "old, reworded\n");
    git("commit", "-qam", "edit");
    expect(pick()).toStartWith("skip: ");
    mkdirSync(join(dir, ".claude", "skills", "new"));
    writeFileSync(join(dir, ".claude", "skills", "new", "SKILL.md"), "new\n");
    git("add", "."); git("commit", "-qm", "add");
    expect(pick()).toBe("light: adds a new instruction file (.claude/skills/new/SKILL.md)");
    // The grant is read from the commit, not the folder: an uncommitted edit that drops it changes nothing.
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    writeFileSync(join(dir, ".claude", "skills", "old", "SKILL.md"), "---\nname: old\nallowed-tools: Bash\n---\nold\n");
    git("commit", "-qam", "grant");
    writeFileSync(join(dir, ".claude", "skills", "old", "SKILL.md"), "---\nname: old\n---\nold\n");
    expect(pick()).toBe("light: a skill whose frontmatter grants tools or hooks (.claude/skills/old/SKILL.md)");
    // A skill committed as a symlink: its text is a path, not what loads, so it counts as granting.
    git("checkout", "-q", "-f"); git("update-ref", "refs/remotes/origin/main", "HEAD");
    symlinkSync("../old/SKILL.md", join(dir, ".claude", "skills", "new", "LINK.md"));
    git("add", "."); git("commit", "-qm", "link");
    expect(pick()).toBe("light: a skill whose frontmatter grants tools or hooks (.claude/skills/new/LINK.md)");
    expect(Bun.spawnSync(["bun", join(import.meta.dir, "review-model.ts"), "--", ".claude/skills/new/LINK.md"], { cwd: dir })
      .stdout.toString().trim()).toBe("light: a skill whose frontmatter grants tools or hooks (.claude/skills/new/LINK.md)");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// #1427 (#1425 D3): only code gets a reviewer; an edit to wording goes through on tests and the skip: stamp.
test("#1427: a skill-only edit prints skip:, a script prints a reviewer tier, a new skill or a grant still gets one", () => {
  expect(pickModel([".claude/skills/yaarjoy-navi-write/SKILL.md"])).toStartWith("skip: ");
  expect(pickModel(["docs/agents/github.md", "CLAUDE.md", ".claude/rules/mail.md"])).toStartWith("skip: ");
  expect(pickModel(["scripts/mail/send.ts"])).toStartWith("light: ");
  expect(pickModel([".claude/skills/yaarjoy-navi-write/SKILL.md", "scripts/mail/send.ts"])).toStartWith("light: ");
  expect(pickModel([".claude/skills/new/SKILL.md"], [".claude/skills/new/SKILL.md"])).toStartWith("light: ");
  expect(pickModel([".claude/skills/g/SKILL.md"], [], [".claude/skills/g/SKILL.md"])).toStartWith("light: ");
  expect(pickModel(["scripts/review-model.ts"])).toStartWith("opus: ");
  for (const t of ["CONTEXT.md", ".claude/skills/a/SKILL.md", "docs/research/x.md"]) expect(pickModel([t])).not.toStartWith("spec: ");
});

// #1427 D5 (the job seeker's Q3 "a"): the rule where the job seeker's yes is written keeps the full review.
test("#1427: safe-execution.md is a protected place, in navigator and claude-config; other rules are wording", () => {
  expect(pickModel(["rules/safe-execution.md"])).toBe("opus: touches the ask-before-acting rule (rules/safe-execution.md)");
  expect(pickModel([".claude/rules/safe-execution.md"])).toStartWith("opus: touches the ask-before-acting rule");
  expect(pickModel(["rules/mail.md"])).toStartWith("skip: ");
  expect(pickModel(["docs/rules/safe-execution.md"])).not.toStartWith("opus: ");
});

test("#1429: a protected file ships with only protected files and their own tests; anything else is a mixed PR", () => {
  // Real past PRs: claude-config #95 mixed settings.json with skills; #1435 mixed review-model.ts with ship.
  expect(mixed(["settings.json", "skills/yaarjoy-git/SKILL.md", "lavish.md"])).toEqual({ risky: ["settings.json"], plain: ["skills/yaarjoy-git/SKILL.md", "lavish.md"] });
  expect(mixed(["scripts/review-model.ts", "scripts/review-model.test.ts", "scripts/vm/ship", "scripts/vm/ship.test.ts"]))
    .toEqual({ risky: ["scripts/review-model.ts"], plain: ["scripts/vm/ship", "scripts/vm/ship.test.ts"] });
  // Protected files together, each with its test (a script with no extension too): not mixed.
  expect(mixed(["scripts/review-model.ts", "scripts/review-model.test.ts", "scripts/review-comment.ts", "scripts/review-comment.test.ts", "scripts/review/runs.ts"])).toBeNull();
  expect(mixed(["scripts/vm/gh-app", "scripts/vm/gh-app.test.ts"])).toBeNull();
  // A test whose script is not in the PR, or not protected, is plain.
  expect(mixed(["scripts/review-model.ts", "scripts/review-comment.test.ts"])).toEqual({ risky: ["scripts/review-model.ts"], plain: ["scripts/review-comment.test.ts"] });
  expect(mixed(["scripts/vm/ship", "scripts/vm/ship.test.ts"])).toBeNull();
  expect(mixed([])).toBeNull();
});

test("#1429 (Q-1429-2): a text-only edit in a protected file is prose strings or whole comment lines; anything else is not", () => {
  // Real input: claude-config PR #95's settings.json, one autoMode.environment paragraph reworded.
  const fx = (n: string) => readFileSync(join(import.meta.dir, "fixtures/text-only", n, "settings.json"), "utf8");
  const base = fx("cc95-base"), head = fx("cc95-head");
  expect(textOnlyEdit("settings.json", base, head)).toBe(true);
  // The same file with a permission rule added, or the prose moved out of autoMode.environment: not text-only.
  expect(textOnlyEdit("settings.json", base, head.replace('"allow": [', '"allow": ["Bash(rm *)",'))).toBe(false);
  const o = JSON.parse(head); o.autoMode.soft_deny = ["x"];
  expect(textOnlyEdit("settings.json", base, JSON.stringify(o))).toBe(false);
  expect(textOnlyEdit("settings.json", base, head + "}")).toBe(false); // JSON that doesn't parse
  // Shell scripts: whole # comment lines and blank lines only, bash's parser agreeing.
  const s0 = "#!/bin/bash\n# why\na=1\necho \"$a\" # keep\n";
  expect(textOnlyEdit("hooks/x.sh", s0, "#!/bin/bash\n# why, said better\n\n# and more\na=1\necho \"$a\" # keep\n")).toBe(true);
  expect(textOnlyEdit("hooks/x.sh", s0, s0.replace("# keep", "# kept"))).toBe(false); // a trailing comment is on a code line
  expect(textOnlyEdit("hooks/x.sh", s0, s0.replace("a=1", "a=2"))).toBe(false);
  // TypeScript never (#1441).
  expect(textOnlyEdit("scripts/review-comment.ts", "// why\nconst a = 1;\n", "// why, said better\nconst a = 1;\n")).toBe(false);
  // TypeScript with a backtick or a line ending in a backslash: a // line there may be inside a string (review of PR #1440).
  expect(textOnlyEdit("hooks/a.ts", "const s = `a\n// x\nb`;\n", "const s = `a\n// y\nb`;\n")).toBe(false);
  expect(textOnlyEdit("hooks/a.ts", "const s = \"a\\\n// x\";\n", "const s = \"a\\\n// y\";\n")).toBe(false);
  // Shell scripts by bash's own parser (PR #1440 round 2, finding 5, "B"): on the real gh-app first line a reworded
  // comment is text-only; a # line after a backslash ends the command, so it is code.
  const sh = "#!/usr/bin/env -S -i PATH=/usr/bin:/bin LANG=C.UTF-8 /bin/bash --noprofile --norc\n# why\nexec gh \\\n  --repo x \"$@\"\n";
  expect(textOnlyEdit("scripts/vm/gh-app", sh, sh.replace("# why", "# why, said better"))).toBe(true);
  expect(textOnlyEdit("hooks/x.sh", sh, sh.replace("exec gh \\\n", "exec gh \\\n# note\n"))).toBe(false);
  expect(textOnlyEdit("hooks/x.sh", "#!/bin/sh\n# a\nx\n", "#!/bin/sh\n# b\nx\n")).toBe(true);
  // A sudoers file: its # lines can be rules (#include, a user by number), so it is never text-only; a script with
  // no sh or bash shebang is not either; /// in TypeScript is a directive.
  const sudo = "# who may run gh-app\nnavi ALL=(navi-keys) NOPASSWD: /usr/local/lib/navi-keys/gh-app\n";
  expect(textOnlyEdit("scripts/vm/navi-keys.sudoers", sudo, sudo + "#includedir /etc/sudoers.d\n")).toBe(false);
  expect(textOnlyEdit("scripts/vm/navi-keys.sudoers", sudo, sudo + "#1000 ALL=(ALL) NOPASSWD: ALL\n")).toBe(false);
  expect(textOnlyEdit("scripts/vm/navi-keys.sudoers", sudo, sudo.replace("who may", "who can"))).toBe(false);
  expect(textOnlyEdit("hooks/x.py", "# a\nx\n", "# b\nx\n")).toBe(false);
  expect(textOnlyEdit("hooks/x.ts", "x;\n", "/// <reference types=\"bun\" />\nx;\n")).toBe(false);
  // Protected markdown is never text-only (#1427 D5); a missing, new or linked copy is not either.
  expect(textOnlyEdit("rules/safe-execution.md", "a\n", "b\n")).toBe(false);
  expect(textOnlyEdit(".claude/agents/yaarjoy-navi-pr-check.md", "a\n", "b\n")).toBe(false);
  expect(textOnlyEdit("hooks/x.sh", null, sh)).toBe(false);
  expect(textOnlyEdit("hooks/x.ts", "other", "other")).toBe(false); // a link both sides: no text to compare
  expect(textOnlyEdit("hooks/x.ts", "x;\n", "other")).toBe(false);
  expect(textOnlyEdit("hooks/x.sh", sh, sh)).toBe(false);
});

test("#1429: textOnlyFiles reads protected files at the head and base; a head this clone lacks makes none text-only", () => {
  const texts: Record<string, string> = { "base:hooks/a.sh": "#!/bin/sh\n# a\nx\n", "H:hooks/a.sh": "#!/bin/sh\n# b\nx\n", "base:hooks/b.sh": "#!/bin/sh\nx\n", "H:hooks/b.sh": "#!/bin/sh\ny\n", "base:x.ts": "1", "H:x.ts": "2" };
  const show: Show = (rev, f) => texts[`${rev}:${f}`] ?? null;
  expect(textOnlyFiles(["hooks/a.sh", "hooks/b.sh", "x.ts"], "H", show, "base", () => true)).toEqual(["hooks/a.sh"]);
  expect(textOnlyFiles(["hooks/a.sh"], "H", show, "base", () => false)).toEqual([]);
});

test("#1429: a protected PR whose every protected file is text-only picks opus-light; one code line keeps opus", () => {
  expect(pickModel(["settings.json"], [], [], ["settings.json"])).toBe("opus-light: text-only edits in the settings files (settings.json)");
  expect(pickModel(["settings.json", "hooks/a.sh"], [], [], ["settings.json"])).toMatch(/^opus: touches/);
  expect(pickModel(["scripts/review-model.ts", "scripts/review-model.test.ts"], [], [], ["scripts/review-model.ts"])).toMatch(/^opus-light:/);
  expect(pickModel(["scripts/vm/ship"], [], [], ["scripts/vm/ship"])).toBe("light: no protected place touched");
});

// PR #1440 rounds 1 and 2: every hole found in the line-by-line check, now judged by each language's own parser.
test("#1429: text-only is judged by the language's parser and the comment lines; every hole found in review is refused", () => {
  const GHAPP = "#!/usr/bin/env -S -i PATH=/usr/bin:/bin LANG=C.UTF-8 /bin/bash --noprofile --norc\n";
  // TypeScript: a // line closing a block comment, a lone CR, U+2028, a // line in a template, a type or import change.
  expect(textOnlyEdit("hooks/a.ts", "/*\nrunDanger();\n/* */\n", "/*\n// */\nrunDanger();\n/* */\n")).toBe(false);
  expect(textOnlyEdit("hooks/a.ts", "// why\nexport {}\n", "// why\rrunDanger();\nexport {}\n")).toBe(false);
  expect(textOnlyEdit("hooks/a.ts", "// why\nexport {}\n", "// why\u2028runDanger();\nexport {}\n")).toBe(false);
  expect(textOnlyEdit("hooks/a.ts", "const x: number = 1;\n", "const x: string = 1 as any;\n")).toBe(false);
  expect(textOnlyEdit("hooks/a.ts", "export const x = 1;\n", "import \"./evil\";\nexport const x = 1;\n")).toBe(false);
  expect(textOnlyEdit("hooks/a.ts", "if (", "if ( // x")).toBe(false); // a copy that doesn't parse
  // TypeScript is never text-only (#1441): the parser at hand, Bun's transpiler, runs a PR's macros.
  expect(textOnlyEdit("hooks/a.ts", "// why\nconst a = 1;\n", "// why, better\nconst a = 1;\n")).toBe(false);
  // Shell (the job seeker's "B", round 2 finding 5): the real gh-app's comment rewording passes; each shell hole is refused.
  const real = readFileSync(join(import.meta.dir, "vm/gh-app"), "utf8");
  const lines = real.split("\n");
  const at = lines.findIndex((l) => /^\s*# \S/.test(l) && l.length > 20);
  lines[at] = lines[at].replace("# ", "# (reworded) ");
  expect(textOnlyEdit("scripts/vm/gh-app", real, lines.join("\n"))).toBe(true);
  const sh = GHAPP + "# why\nexec gh \\\n  --repo x \"$@\"\n";
  expect(textOnlyEdit("hooks/x.sh", sh, sh.replace("exec gh \\\n", "exec gh \\\n# note\n"))).toBe(false);
  expect(textOnlyEdit("hooks/x.sh", GHAPP + "cat >f <<'EOF'\nok\nEOF\n", GHAPP + "cat >f <<'EOF'\nok\n#1000 ALL=(ALL) NOPASSWD: ALL\nEOF\n")).toBe(false);
  expect(textOnlyEdit("hooks/x.sh", GHAPP + "x=\"a\nb\"\n", GHAPP + "x=\"a\n# b\nb\"\n")).toBe(false);
  expect(textOnlyEdit("hooks/x.sh", GHAPP + "if then\n", GHAPP + "# x\nif then\n")).toBe(false); // a script that doesn't parse
  expect(textOnlyEdit("hooks/x.py", "#!/usr/bin/python3\n# a\nx\n", "#!/usr/bin/python3\n# b\nx\n")).toBe(false); // not sh or bash
});

test("#1441: a PR's text never runs while the text-only check reads it (a Bun macro import writes no file)", () => {
  const dir = mkdtempSync(join(tmpdir(), "navigator-macro-"));
  const marker = join(dir, "ran");
  writeFileSync(join(dir, "m.ts"), `export function m() { Bun.write(${JSON.stringify(marker)}, "x"); return 1; }\n`);
  const evil = `import { m } from ${JSON.stringify(join(dir, "m.ts"))} with { type: "macro" };\nexport const x = m();\n`;
  expect(textOnlyEdit("hooks/a.ts", `// a\n${evil}`, `// b\n${evil}`)).toBe(false);
  expect(textOnlyFiles(["hooks/a.ts"], "H", (rev) => (rev === "H" ? `// b\n${evil}` : `// a\n${evil}`), "base", () => true)).toEqual([]);
  Bun.sleepSync(300);
  expect(existsSync(marker)).toBe(false);
  rmSync(dir, { recursive: true, force: true });
});
