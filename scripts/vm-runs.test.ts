import { test, expect } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { countRuns, parseSkillDoctor, sinceIso } from "./vm-runs.ts";
import { renderTable, type Item } from "./vm-anatomy.ts";

// Real output of `claude -p /skill-doctor` (2026-12-29): a context cell like "< 20", tokens like "6m", "never" rows.
const REAL = readFileSync(join(import.meta.dir, "fixtures", "skill-doctor.txt"), "utf8");

test("the real /skill-doctor table is read: uses and last used, never-used skills as 0", () => {
  const m = parseSkillDoctor(REAL);
  expect(m.get("yaarjoy-git")).toMatch(/^\d+, last today$/);
  expect(m.get("mattpocock-skills:pr")).toBe("0"); // context "< 20" has a space inside
  expect(m.get("mattpocock-skills:research")).toMatch(/^36, last 2 days$/); // tokens "6m"
  expect(m.get("lavish")).toBe("18, last 39 days");
});

test("a use count past 999 is kept as printed, not a stop", () => {
  const row = (n: string) => REAL.replace("  36×  2 days", "  " + n + "×  2 days");
  expect(parseSkillDoctor(row("1,234")).get("mattpocock-skills:research")).toBe("1,234, last 2 days");
  expect(parseSkillDoctor(row("1.2k")).get("mattpocock-skills:research")).toBe("1.2k, last 2 days");
});

test("a changed /skill-doctor table fails loudly, not with wrong numbers", () => {
  expect(() => parseSkillDoctor("Skills loaded this session\n\n  skill  source  uses\n  a  b  3×  today\n")).toThrow(/has changed/);
  expect(() => parseSkillDoctor(REAL.replace("7d tokens", "30d tokens"))).toThrow(/has changed/);
  expect(() => parseSkillDoctor(REAL.replace("  0×  never", "  zero  never"))).toThrow(/not understood/);
  expect(() => parseSkillDoctor("")).toThrow();
});

const bash = (id: string, command: string, timestamp: string) =>
  JSON.stringify({ timestamp, message: { content: [{ type: "tool_use", id, name: "Bash", input: { command } }] } });
const hook = (toolUseID: string, command: string, timestamp: string) =>
  JSON.stringify({ timestamp, attachment: { type: "hook_success", toolUseID, command, hookEvent: "Stop" } });

test("runs: Bash calls and named hook records inside the window, a repeated record once, old ones not at all", () => {
  const dir = mkdtempSync(join(tmpdir(), "runs-"));
  const proj = join(dir, "proj"); mkdirSync(proj);
  const now = Date.parse("2026-12-29T00:00:00Z");
  const since = sinceIso(now);
  const lines = [
    bash("t1", "bun scripts/vm-anatomy.ts --write", "2026-12-20T00:00:00Z"),
    bash("t1", "bun scripts/vm-anatomy.ts --write", "2026-12-20T00:00:00Z"), // a resumed chat repeats it
    bash("t2", "bun scripts/vm-anatomy.ts", "2026-10-01T00:00:00Z"), // before the window
    bash("t3", "echo old-vm-anatomy.ts", "2026-12-21T00:00:00Z"), // a longer name is not it
    hook("h1", "/home/joy/.claude/hooks/stop-check.sh", "2026-12-22T00:00:00Z"),
    hook("h1", "/home/joy/.claude/hooks/stop-check.sh", "2026-12-22T00:00:00Z"),
    hook("h2", "command hook 1", "2026-12-22T00:00:00Z"), // names no file
    hook("h3", "/home/joy/.claude/hooks/stop-check.sh", "2026-09-22T00:00:00Z"),
    "not json {",
  ];
  writeFileSync(join(proj, "a.jsonl"), lines.join("\n"));
  const got = countRuns(dir, since, [
    { path: "/r/scripts/vm-anatomy.ts", kind: "script" },
    { path: "/r/scripts/never-run.ts", kind: "script" },
    { path: "/h/.claude/hooks/stop-check.sh", kind: "hook" },
    { path: "/h/.claude/hooks/other.sh", kind: "hook" },
  ]);
  expect(got.get("/r/scripts/vm-anatomy.ts")).toBe(1);
  expect(got.get("/r/scripts/never-run.ts")).toBe(0);
  expect(got.get("/h/.claude/hooks/stop-check.sh")).toBe(1);
  expect(got.get("/h/.claude/hooks/other.sh")).toBe(0);
});

test("the table shows a Runs column for scripts and skills, none for rules", () => {
  const mk = (kind: string, name: string, runs?: string): Item => ({ kind, name, what: "w", why: [], path: "p", usedBy: "nothing found", runs });
  const t = renderTable([mk("scripts", "a.ts", "3 in 30 d"), mk("scripts", "b.ts")], "scripts").split("\n");
  expect(t[0]).toBe("| Name | What | Why | Used by | Runs |");
  expect(t[2]).toContain("| 3 in 30 d |");
  expect(t[3]).toMatch(/\| — \|$/);
  expect(renderTable([mk("rules", "r.md")], "rules").split("\n")[0]).toBe("| Name | What | Why |");
});
