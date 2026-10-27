import { test, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { commitIds, gather, kindOf, layout, liveSource, prRole, render, type PR, type Ref, type Source } from "./change-map";

test("prRole: Closes, Part of and a (#n) title count; a bare mention is only a mention", () => {
  expect(prRole({ title: "x", body: "Closes #12" }, 12)).toBe("part");
  expect(prRole({ title: "x", body: "Part of #12, follow-up" }, 12)).toBe("part");
  expect(prRole({ title: "Tray fix (#12)", body: "" }, 12)).toBe("part");
  expect(prRole({ title: "x", body: "filed as a sub-issue of #12" }, 12)).toBe("mention");
  expect(prRole({ title: "x", body: "Closes #123" }, 12)).toBeNull();
});

test("commitIds keeps hex ids with a letter and a digit, not comment numbers or words", () => {
  expect(commitIds("see 8a5272d and 5ccadab, issuecomment-6259856124, added, #413")).toEqual(["8a5272d", "5ccadab"]);
});

test("kindOf sorts paths by kind", () => {
  expect(kindOf("plugins/catch-tray/hooks/register.tsx")).toBe("mod");
  expect(kindOf("AGENTS.md")).toBe("rule");
  expect(kindOf("~/.claude/rules/catch-tray.md")).toBe("rule");
  expect(kindOf("~/.claude/CLAUDE.md")).toBe("rule");
  expect(kindOf(".claude/skills/yaarjoy-navi-issue-start/SKILL.md")).toBe("skill");
  expect(kindOf("~/.claude/skills/yaarjoy-git/SKILL.md")).toBe("skill");
  expect(kindOf("~/.claude/settings.json")).toBe("setting");
  expect(kindOf("~/.claude/installs.md")).toBe("setting");
  expect(kindOf("bunfig.toml")).toBe("setting");
  expect(kindOf("~/.claude/hooks/work-guard.ts")).toBe("script");
  expect(kindOf("scripts/vm/gh-app")).toBe("script");
  expect(kindOf("docs/vm-setup.md")).toBe("doc");
  expect(kindOf("~/.claude/terms.md")).toBe("doc");
});

test("layout: one PR and up to 3 changes is small, more is big", () => {
  expect(layout(1, 3)).toBe("small");
  expect(layout(0, 2)).toBe("small");
  expect(layout(1, 4)).toBe("big");
  expect(layout(2, 2)).toBe("big");
});

const ref = (number: number, createdAt: string, isPR = false, state = "open"): Ref =>
  ({ number, title: `issue ${number}`, state, createdAt, isPR });
const pr = (number: number, title: string, body: string, files: string[], state = "MERGED"): PR =>
  ({ number, title, body, state, files });

function fake(over: Partial<Source> = {}): Source {
  return {
    issue: () => ({ title: "Tray", createdAt: "2026-10-17T00:00:00Z", comments: ["body", "edited in 5ccadab"] }),
    prs: (n) => n === 10 ? [
      pr(11, "Tray (#10)", "", ["plugins/tray/a.ts", "AGENTS.md"]),
      pr(12, "Docs", "Closes #10", ["docs/x.md", "AGENTS.md"], "OPEN"),
      pr(13, "Other", "came up in #10", ["scripts/y.ts"]),
      pr(14, "Dropped (#10)", "", ["z.md"], "CLOSED"),
    ] : n === 20 ? [pr(21, "Band (#20)", "", ["plugins/band/b.ts"])] : [],
    subIssues: (n) => n === 10 ? [ref(20, "2026-10-18T00:00:00Z", false, "closed")] : [],
    references: () => [ref(9, "2026-10-16T00:00:00Z"), ref(20, "2026-10-18T00:00:00Z"),
      ref(13, "2026-10-18T00:00:00Z", true), ref(30, "2026-10-18T00:00:00Z")],
    claudeCommits: (n) => n === 10 ? [{ hash: "8a5272d", subject: "rules/tray.md: edited (navigator #10)", files: ["rules/tray.md"] }]
      : n === 20 ? [{ hash: "65a0b97", subject: "settings.json: edited (navigator #20)", files: ["settings.json"] }] : [],
    claudeCommit: (id) => id === "5ccadab" ? { hash: "5ccadab", subject: "skills/s/SKILL.md: edited", files: ["skills/s/SKILL.md", "rules/tray.md"] } : null,
    openIssues: () => [
      { number: 40, title: "Docs tweak", body: "edit docs/x.md later" },
      { number: 41, title: "Agents", body: "see AGENTS.md" },
      { number: 42, title: "Tray rule", body: "change rules/tray.md" },
      { number: 20, title: "the sub-issue", body: "touches docs/x.md" },
    ],
    ...over,
  };
}

test("gather: open issues naming a changed file may be settled; root files, the work itself and sub-issues are skipped", () => {
  const g = gather(10, fake());
  expect(g.maybeSettled.map((m) => [m.issue.number, m.paths])).toEqual([[40, ["docs/x.md"]], [42, ["rules/tray.md"]]]);
  expect(render(g)).toContain("#40 Docs tweak · docs/x.md");
});

test("gather: the work's PRs and sub-issue PRs, ~/.claude commits by message and by id in comments", () => {
  const g = gather(10, fake());
  expect(g.prs.map((p) => p.number)).toEqual([11, 12, 21]);
  expect(g.mentions.map((p) => p.number)).toEqual([13]);
  expect(g.commits.map((c) => c.hash).sort()).toEqual(["5ccadab", "65a0b97", "8a5272d"]);
  expect(g.subIssues.map((s) => s.number)).toEqual([20]);
  // Opened after #10, not a PR, not a sub-issue.
  expect(g.filed.map((r) => r.number)).toEqual([30]);
  expect(g.layout).toBe("big");

  const agents = g.changes.find((c) => c.path === "AGENTS.md")!;
  expect(agents).toMatchObject({ kind: "rule", records: ["#11", "#12"], undo: "revert PR #11; not merged yet: #12" });
  const rule = g.changes.find((c) => c.path === "~/.claude/rules/tray.md")!;
  expect(rule.records.sort()).toEqual(["5ccadab", "8a5272d"]);
  expect(rule.undo).toStartWith("git -C ~/.claude revert ");
  expect(g.changes.map((c) => c.kind)).toEqual(["mod", "mod", "rule", "rule", "skill", "setting", "doc"]);
  expect(g.changes.some((c) => c.path === "z.md")).toBe(false);
});

test("gather: one PR with up to 3 files is a small map", () => {
  const g = gather(10, fake({
    prs: () => [pr(11, "Fix (#10)", "", ["scripts/a.ts", "scripts/a.test.ts"])],
    subIssues: () => [], claudeCommits: () => [], claudeCommit: () => null,
  }));
  expect(g.layout).toBe("small");
  expect(render(g)).toContain("Layout: SMALL");
});

test("render groups the facts by kind with record and undo", () => {
  const out = render(gather(10, fake()));
  expect(out).toContain("Layout: BIG");
  expect(out).toContain("🧩 Mods");
  expect(out).toContain("AGENTS.md · #11 #12 · undo: revert PR #11; not merged yet: #12");
  expect(out).toContain("#20 done issue 20");
  expect(out).toContain("PRs that only mention it");
});

const dir = mkdtempSync(join(tmpdir(), "navigator-change-map-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

test("liveSource reads ~/.claude commits naming navigator #n, not #n0, and commits by id", () => {
  const git = (...args: string[]) => {
    const r = Bun.spawnSync(["git", "-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", ...args]);
    if (r.exitCode !== 0) throw new Error(r.stderr.toString());
    return r.stdout.toString().trim();
  };
  git("init", "-q");
  mkdirSync(join(dir, "rules"));
  const commit = (file: string, message: string) => { writeFileSync(join(dir, file), message); git("add", file); git("commit", "-q", "-m", message); };
  commit("rules/a.md", "rules/a.md: edited (navigator #44, session ab12cd34)");
  commit("settings.json", "settings.json: edited (navigator #440, session ab12cd34)");
  commit("terms.md", "terms.md: edited (navigator #44)");
  const src = liveSource(["false"], dir);
  expect(src.claudeCommits(44).map((c) => c.files[0]).sort()).toEqual(["rules/a.md", "terms.md"]);
  const head = git("rev-parse", "--short", "HEAD~1");
  expect(src.claudeCommit(head)?.files).toEqual(["settings.json"]);
  expect(src.claudeCommit("deadbee1")).toBeNull();
});
