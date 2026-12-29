import { test, expect } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  addUsers, codeHeader, driftLine, firstSentence, hookCommands, issueRefs, KINDS, mdDescription, mentionPattern,
  namesInSection, renderTable, replaceSection, scan, unwiredHookFiles, type Item,
} from "./vm-anatomy";

test("a code header skips the shebang and stops at the first code line", () => {
  expect(codeHeader("#!/bin/sh\n# Stop hook: checks work (#181).\n# More.\nset -eu\n# not header")).toBe("Stop hook: checks work (#181).\nMore.");
  expect(codeHeader("// One.\n// Two.\n\nimport x")).toBe("One.\nTwo.");
});

test("first sentence keeps one table cell: pipes escaped, long text cut", () => {
  expect(firstSentence("Hook on Edit|Write.\nSecond.")).toBe("Hook on Edit\\|Write.");
  expect(firstSentence("x".repeat(400))).toHaveLength(150);
});

test("issue refs: unique, in order, not colour codes or URL anchors", () => {
  expect(issueRefs("(#360) fixes #142, again #360; color #fff, page.md#12 and a/b#99")).toEqual(["#360", "#142"]);
});

test("markdown description: plain, folded, or the heading when the body is a list", () => {
  expect(mdDescription("---\nname: a\ndescription: Does a thing. Use when x.\n---\nbody")).toBe("Does a thing. Use when x.");
  expect(mdDescription("---\nname: a\ndescription: >\n  Folded one\n  and two.\n---\n")).toBe("Folded one and two.");
  expect(mdDescription("# Rule\n\nTreat me as new.\n")).toBe("Treat me as new.");
  expect(mdDescription("---\npaths: x\n---\n\n# Resume build gotchas\n\n- **A**: b\n")).toBe("Resume build gotchas");
});

test("hook commands read events, matchers and exec-form args", () => {
  const settings = { hooks: {
    Stop: [{ hooks: [{ command: "/h/stop.sh" }, { command: "/bun /h/w.ts" }] }],
    PreToolUse: [{ matcher: "Edit|Write", hooks: [{ command: "/usr/local/lib/navi-claude/run", args: ["work-guard"] }] }],
  } };
  expect(hookCommands(settings)).toEqual([
    { event: "Stop", command: "/h/stop.sh" },
    { event: "Stop", command: "/bun /h/w.ts" },
    { event: "PreToolUse (Edit/Write)", command: "/usr/local/lib/navi-claude/run work-guard" },
  ]);
});

test("a hook file no settings file runs is flagged", () => {
  const cmds = ["/h/hooks/stop.sh", "/usr/local/lib/navi-claude/run work-guard"];
  expect(unwiredHookFiles(["stop.sh", "work-guard.ts", "box-log.ts"], cmds)).toEqual(["box-log.ts"]);
});

const item = (kind: string, name: string): Item => ({ kind, name, what: "w", why: [], path: "" });

test("lists go between their markers, and the map reads them back", () => {
  const doc = "# Map\n<!-- vm-anatomy:hooks -->\nold\n<!-- /vm-anatomy:hooks -->\nafter";
  const out = replaceSection(doc, "hooks", renderTable([item("hooks", "Stop: a.sh"), item("rules", "r.md")], "hooks"));
  expect(out).toStartWith("# Map\n<!-- vm-anatomy:hooks -->\n| Name |");
  expect(out).toEndWith("<!-- /vm-anatomy:hooks -->\nafter");
  expect(namesInSection(out, "hooks")).toEqual(["Stop: a.sh"]);
  expect(replaceSection("no markers", "hooks", "x")).toBe("no markers");
});

test("drift: nothing when disk and map match, else one Map line naming both sides", () => {
  const doc = replaceSection("<!-- vm-anatomy:rules -->\n<!-- /vm-anatomy:rules -->", "rules", renderTable([item("rules", "a.md"), item("rules", "old.md")], "rules"));
  expect(driftLine([item("rules", "a.md"), item("rules", "old.md")], doc)).toBeNull();
  const line = driftLine([item("rules", "a.md"), item("rules", "new.md")], doc)!;
  expect(line).toStartWith("Map: docs/vm-anatomy.md out of date, 1 new on disk (new.md); 1 gone from disk (old.md) →");
});

test("scan finds skills, agents, rules, wired and unwired hooks, scripts, helpers and repos in a fake home", () => {
  const home = mkdtempSync(join(tmpdir(), "anatomy-"));
  const repo = join(home, "navigator");
  const w = (p: string, s: string) => { mkdirSync(join(p, ".."), { recursive: true }); writeFileSync(p, s); };
  w(join(home, ".claude/skills/yaarjoy-git/SKILL.md"), "---\nname: yaarjoy-git\ndescription: Git housekeeping (#118).\n---\n");
  w(join(home, ".claude/rules/look-back.md"), "# Look back (#248)\n\nChesterton's fence.\n");
  w(join(home, ".claude/agents/Explore.md"), "---\nname: Explore\ndescription: Read-only search agent.\nmodel: haiku\n---\n");
  w(join(repo, ".claude/agents/whats-waiting.md"), "---\nname: whats-waiting\ndescription: Reports what is waiting.\n---\n");
  w(join(home, ".claude/hooks/stop-check.sh"), "#!/bin/sh\n# Stop hook: checks (#181).\n");
  w(join(home, ".claude/hooks/old.ts"), "// Gone guard.\n");
  w(join(home, ".claude/settings.json"), JSON.stringify({ hooks: { Stop: [{ hooks: [{ command: join(home, ".claude/hooks/stop-check.sh") }] }] } }));
  w(join(repo, ".git/config"), '[remote "origin"]\n\turl = https://github.com/codeapplied/navigator.git\n');
  w(join(repo, "scripts/trace.ts"), "// Lists commits (#248).\n");
  w(join(repo, "scripts/trace.test.ts"), "// test\n");
  w(join(repo, "scripts/vm/claude-account"), "#!/bin/sh\n# Swaps Claude logins (#478).\n");
  w(join(repo, "scripts/vm/tmux.conf"), "# tmux settings\n");
  w(join(home, ".local/bin/gh-app"), "#!/bin/sh\n# GitHub through the App.\n");
  const items = scan({ home, repo, managed: join(home, "none.json") });
  const by = (k: string) => items.filter((i) => i.kind === k).map((i) => i.name);
  expect(by("skills-global")).toEqual(["yaarjoy-git"]);
  expect(by("rules")).toEqual(["~/.claude/rules/look-back.md"]);
  expect(by("agents-global")).toEqual(["Explore"]);
  expect(by("agents")).toEqual(["whats-waiting"]);
  expect(by("hooks")).toEqual(["Stop: stop-check.sh"]);
  expect(items.find((i) => i.name === "old.ts")!.what).toStartWith("**not run by any settings file.**");
  expect(items.find((i) => i.name === "stop-check.sh")!.why).toEqual(["#181"]);
  expect(by("scripts")).toEqual(["scripts/trace.ts", "scripts/vm/claude-account"]);
  expect(by("helpers")).toEqual(["gh-app"]);
  expect(items.filter((i) => i.kind === "repos").map((i) => `${i.name} ${i.what}`)).toEqual(["~/navigator codeapplied/navigator.git"]);
});

test("a plugin whose recorded cache path is gone is read from its folder marketplace (#1364)", () => {
  const home = mkdtempSync(join(tmpdir(), "anatomy-"));
  const w = (p: string, s: string) => { mkdirSync(join(p, ".."), { recursive: true }); writeFileSync(p, s); };
  w(join(home, ".claude/settings.json"), JSON.stringify({ enabledPlugins: { "band@navi": true, "gone@nowhere": true, "bare@navi2": true, "odd@numeric": true } }));
  w(join(home, ".claude/plugins/installed_plugins.json"), JSON.stringify({ plugins: { "band@navi": [{ installPath: join(home, ".claude/plugins/cache/navi/band/0.1.0") }], "gone@nowhere": [{ installPath: "" }] } }));
  w(join(home, ".claude/plugins/known_marketplaces.json"), JSON.stringify({ navi: { installLocation: join(home, "navigator/plugins") }, navi2: {}, numeric: { installLocation: 5 } }));
  w(join(home, "navigator/plugins/band/.claude-plugin/plugin.json"), JSON.stringify({ description: "A band: it shows 📍, \"quotes\" and a | pipe. Second sentence." }));
  const plugins = scan({ home, repo: join(home, "navigator"), managed: join(home, "none.json") }).filter((i) => i.kind === "plugins");
  expect(plugins.map((i) => `${i.name}: ${i.what}`)).toEqual(["band@navi: A band: it shows 📍, \"quotes\" and a \\| pipe.", "gone@nowhere: ", "bare@navi2: ", "odd@numeric: "]);
  expect(plugins[0].path).toBe(join(home, "navigator/plugins/band"));
});

test("a settings, plugin or marketplace file holding only null does not stop the scan (#1364)", () => {
  const home = mkdtempSync(join(tmpdir(), "anatomy-"));
  const w = (p: string, s: string) => { mkdirSync(join(p, ".."), { recursive: true }); writeFileSync(p, s); };
  w(join(home, ".claude/settings.json"), JSON.stringify({ enabledPlugins: { "band@navi": true } }));
  w(join(home, ".claude/plugins/installed_plugins.json"), "null");
  w(join(home, ".claude/plugins/known_marketplaces.json"), "null");
  const plugins = scan({ home, repo: join(home, "navigator"), managed: join(home, "none.json") }).filter((i) => i.kind === "plugins");
  expect(plugins.map((i) => `${i.name}: ${i.what}`)).toEqual(["band@navi: "]);
  w(join(home, ".claude/plugins/known_marketplaces.json"), JSON.stringify({ navi: { installLocation: join(home, "navigator/plugins") } }));
  w(join(home, "navigator/plugins/band/.claude-plugin/plugin.json"), "null");
  const again = scan({ home, repo: join(home, "navigator"), managed: join(home, "none.json") }).filter((i) => i.kind === "plugins");
  expect(again.map((i) => `${i.name}: ${i.what}`)).toEqual(["band@navi: "]);
});

test("a plugin set to false in settings is listed, marked off, not dropped", () => {
  const home = mkdtempSync(join(tmpdir(), "anatomy-"));
  const w = (p: string, s: string) => { mkdirSync(join(p, ".."), { recursive: true }); writeFileSync(p, s); };
  const at = (n: string) => join(home, ".claude/plugins/cache", n);
  w(join(home, ".claude/settings.json"), JSON.stringify({ enabledPlugins: { "on@m": true, "off@m": false } }));
  w(join(home, ".claude/plugins/installed_plugins.json"), JSON.stringify({ plugins: { "on@m": [{ installPath: at("on") }], "off@m": [{ installPath: at("off") }] } }));
  w(join(at("on"), ".claude-plugin/plugin.json"), JSON.stringify({ description: "Does on things." }));
  w(join(at("off"), ".claude-plugin/plugin.json"), JSON.stringify({ description: "Does off things." }));
  const plugins = scan({ home, repo: join(home, "navigator"), managed: join(home, "none.json") }).filter((i) => i.kind === "plugins");
  expect(plugins.map((i) => `${i.name}: ${i.what}`)).toEqual(["on@m: Does on things.", "off@m: **off.** Does off things."]);
  expect(KINDS.plugins).not.toContain("switched on");
});

test("a mention is the whole name: axi isn't inside lavish-axi; a script counts imported without .ts", () => {
  const skill = mentionPattern({ kind: "skills-global", name: "axi" });
  expect(skill.test("load the `axi` skill")).toBe(true);
  expect(skill.test("run lavish-axi poll")).toBe(false);
  const script = mentionPattern({ kind: "scripts", name: "scripts/backups.ts" });
  expect(script.test('import { backup } from "./backups";')).toBe(true);
  expect(script.test("run bun scripts/backups.ts")).toBe(true);
  expect(script.test("copies in backups/ under the data folder")).toBe(false);
  // #1411: an apostrophe in prose is not a path's closing quote (the line from docs/vm-setup.md)
  const runs = mentionPattern({ kind: "scripts", name: "scripts/review/runs.ts" });
  expect(runs.test("the last runs' lines")).toBe(false);
  expect(runs.test("import { readRuns } from \"./review/runs\";")).toBe(true);
  expect(runs.test("see 'scripts/review/runs'")).toBe(true);
});

test("a skill nothing names loads by its description; other kinds still say nothing found", () => {
  const items: Item[] = [
    { kind: "skills-global", name: "lonely", what: "", why: [], path: "/h/.claude/skills/lonely/SKILL.md" },
    { kind: "agents", name: "lonely-agent", what: "", why: [], path: "/r/.claude/agents/lonely-agent.md" },
  ];
  addUsers(items, [{ path: "/r/AGENTS.md", text: "nothing relevant" }]);
  expect(items.map((i) => i.usedBy)).toEqual(["loads by its description", "nothing found"]);
});
