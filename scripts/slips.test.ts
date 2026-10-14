import { test, expect } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { kindKey, failuresIn, groupKinds, chatFiles, daysSinceReport, report, type Failure } from "./slips";

const use = (id: string, name: string) => JSON.stringify({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input: {} }] } });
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
  expect(report(kinds, 7, false).at(-1)).toStartWith("Slips review: weekly report due (last one 7d ago)");
  expect(report([], null, false)).toEqual([expect.stringContaining("(none yet)")]);
  expect(report(kinds, null, true)).toHaveLength(7);
  expect(report(kinds, null, true)[6]).toBe("2× in 2 chats: Bash: error 6");
});
