import { test, expect } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { kindKey, failuresIn, groupKinds, chatFiles, daysSinceReport, daysSinceWeekly, report, callsIn, costLines, type Failure } from "./slips";

const use = (id: string, name: string, input: object = {}) => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input } ] } });
const result = (id: string, content: unknown, at = "2026-10-14T03:00:00Z", is_error = true) =>
  JSON.stringify({ type: "user", timestamp: at, message: { content: [{ type: "tool_result", tool_use_id: id, is_error, content }] } });
const fail = (chat: string, text: string, at = 1000): Failure => ({ chat, tool: "Bash", text, at });

test("the label is the first error-like line, with numbers and quoted values blanked", () => {
  expect(kindKey("Bash", "Exit code 1\nGraphQL: Could not resolve to a Repository with the name 'codeapplied/navigator'. (repository)"))
    .toBe("Bash: GraphQL: Could not resolve to a Repository with the name …. (repository)");
  expect(kindKey("Bash", "Exit code 128\nsome output\nfatal: branch 'x' at 3f9a2c1d not found"))
    .toBe(kindKey("Bash", "Exit code 128\nfatal: branch 'other' at 0b1e44aa not found"));
});

test("an apostrophe inside a word isn't read as a quote", () => {
  expect(kindKey("Bash", "hook error: Fence: this would change Claude's settings")).toBe("Bash: hook error: Fence: this would change Claude's settings");
});

test("a check answering no is not a failure kind", () => {
  expect(kindKey("Bash", "Exit code 1")).toBeNull();
  expect(kindKey("Bash", "Exit code 2\nls: cannot access '/x': No such file or directory")).toBeNull();
  expect(kindKey("Bash", "Exit code 1\nmatching line one")).toBeNull();
});

test("failures carry the tool that made them; refusals and successes are left out", () => {
  const jsonl = [
    use("a", "Bash"), result("a", "Exit code 1\nerror: boom"),
    use("b", "Edit"), result("b", [{ type: "text", text: "<tool_use_error>File has not been read yet.</tool_use_error>" }]),
    use("c", "Bash"), result("c", "The user doesn't want to proceed with this tool use."),
    use("d", "Bash"), result("d", "fine", undefined, false),
    "not json",
  ].join("\n");
  const got = failuresIn(jsonl, "chat1");
  expect(got.map((f) => f.tool)).toEqual(["Bash", "Edit"]);
  expect(got[0].at).toBe(Date.parse("2026-10-14T03:00:00Z"));
});

test("kinds sort by how many chats they reach, then by count; old failures drop out", () => {
  const kinds = groupKinds([
    fail("c1", "error: a"), fail("c1", "error: a"), fail("c1", "error: a"),
    fail("c1", "error: b"), fail("c2", "error: b"),
    fail("c3", "error: old", 10),
  ], 500);
  expect(kinds).toEqual([
    { key: "Bash: error: b", count: 2, chats: 2 },
    { key: "Bash: error: a", count: 3, chats: 1 },
  ]);
});

test("subagent chats count under their parent chat; stale files are skipped", () => {
  const root = mkdtempSync(join(tmpdir(), "projects-"));
  const parent = "117f87b7-540f-4fbc-9e97-13823af21d1b";
  mkdirSync(join(root, "-home-joy-navigator", parent, "subagents"), { recursive: true });
  writeFileSync(join(root, "-home-joy-navigator", `${parent}.jsonl`), "");
  writeFileSync(join(root, "-home-joy-navigator", parent, "subagents", "agent-1.jsonl"), "");
  const files = chatFiles(root, 0);
  expect(files.map((f) => f.chat)).toEqual([parent, parent]);
  expect(chatFiles(root, Date.now() + 60_000)).toEqual([]);
});

test("report age is days since the newest dated file, in IST", () => {
  const dir = mkdtempSync(join(tmpdir(), "slips-"));
  expect(daysSinceReport(dir, Date.now())).toBeNull();
  writeFileSync(join(dir, "2026-10-07.md"), "");
  writeFileSync(join(dir, "2026-10-14.md"), "");
  writeFileSync(join(dir, "notes.md"), "");
  expect(daysSinceReport(dir, Date.parse("2026-10-21T00:30:00+05:30"))).toBe(7);
  expect(daysSinceReport(dir, Date.parse("2026-10-20T23:30:00+05:30"))).toBe(6);
});

test("the daily view shows the top 5 kinds seen in 3+ chats, and the review when due", () => {
  const kinds = [7, 6, 5, 4, 3, 3, 2].map((chats, i) => ({ key: `Bash: error ${i}`, count: chats, chats }));
  const daily = report(kinds, 3, false);
  expect(daily).toHaveLength(5);
  expect(daily[0]).toStartWith("Repeat failure: 7× in 7 chats this week: Bash: error 0 →");
  expect(report(kinds, 9, false).at(-1)).toStartWith("Weekly report: overdue (last one 9d ago)");
  expect(report(kinds, 8, false).some((l) => l.startsWith("Weekly report"))).toBe(false);
  expect(report(kinds, null, false).at(-1)).toContain("none on record");
  expect(report([], null, false)).toEqual([expect.stringContaining("none on record")]);
  expect(report(kinds, null, true)).toHaveLength(7);
  expect(report(kinds, null, true)[6]).toBe("2× in 2 chats: Bash: error 6");
});

test("calls: outputs over the limit are costly, with what made them; searches are counted", () => {
  const big = "x".repeat(20_001);
  const jsonl = [
    use("a", "Read", { file_path: "/tmp/big.md" }), result("a", big, undefined, false),
    use("b", "Bash", { command: "grep -rn foo ." }), result("b", "hit", undefined, false),
    use("c", "Grep", { pattern: "foo" }), result("c", "No files found", undefined, false),
    use("d", "Bash", { command: "  find . -name x" }), result("d", [{ type: "text", text: big }], undefined, false),
    use("e", "Bash", { command: "git status" }), result("e", "ok", undefined, false),
    use("f", "WebFetch", { url: "https://example.com" }), result("f", "x".repeat(20_000), undefined, false),
  ].join("\n");
  const got = callsIn(jsonl, "chat1", "/p/chat1.jsonl");
  expect(got.searches).toBe(3);
  expect(got.costly).toEqual([
    { chat: "chat1", chars: 20_001, tool: "Read", what: "/tmp/big.md" },
    { chat: "chat1", chars: 20_001, tool: "Bash", what: "find . -name x" },
  ]);
});

test("cost lines: biggest outputs first, then the 3 chats with the most searches, with their files", () => {
  const costly = [8, 30, 21].map((k, i) => ({ chat: `c${i}`, chars: k * 1000 + 500, tool: "Read", what: `/f${i}` }));
  const chats = [4, 40, 0, 7, 5].map((searches, i) => ({ chat: `c${i}`, path: `/p/c${i}.jsonl`, searches, costly: [] }));
  expect(costLines(costly, chats)).toEqual([
    "",
    "Costly calls (outputs over 20,000 characters, biggest first):",
    "31k chars: Read /f1 (chat c1)",
    "22k chars: Read /f2 (chat c2)",
    "9k chars: Read /f0 (chat c0)",
    "",
    "Most searches (the chats to read for slow finds):",
    "40 searches: /p/c1.jsonl",
    "7 searches: /p/c3.jsonl",
    "5 searches: /p/c4.jsonl",
  ]);
});

test("days since the weekly comment come from the state file; a missing or broken file is none on record", () => {
  const dir = mkdtempSync(join(tmpdir(), "weekly-state-"));
  const f = join(dir, "last.json");
  expect(daysSinceWeekly(f, Date.now())).toBeNull();
  writeFileSync(f, "{not json");
  expect(daysSinceWeekly(f, Date.now())).toBeNull();
  writeFileSync(f, JSON.stringify({ monday: "2026-12-21", postedAt: "2026-12-21T04:00:00Z" }));
  expect(daysSinceWeekly(f, Date.parse("2026-12-30T05:00:00Z"))).toBe(9);
});
