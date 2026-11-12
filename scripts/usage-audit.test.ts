import { expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { callsIn, hitRate, issueOf, loadCalls, tally } from "./usage-audit";

const entry = (id: string, out: number, extra: any = {}) =>
  JSON.stringify({
    type: "assistant", timestamp: "2026-11-01T00:00:00Z", cwd: "/w/issue-7-x", gitBranch: "issue-7-x",
    message: { id, model: "m1", usage: { input_tokens: 1, cache_creation_input_tokens: 10, cache_read_input_tokens: 89, output_tokens: out } },
    ...extra,
  });

test("issueOf reads the number from a worktree or branch", () => {
  expect(issueOf("/a/.claude/worktrees/issue-945-usage-audit")).toBe("#945");
  expect(issueOf("/home/joy", "issue-12-x")).toBe("#12");
  expect(issueOf("/home/joy", "main")).toBe("none");
});

test("one API call split over several entries counts once, from its last entry", () => {
  const calls = callsIn([entry("a", 5), entry("a", 50), entry("b", 7)], "c", "main");
  expect(calls.map((c) => [c.id, c.output])).toEqual([["a", 50], ["b", 7]]);
});

test("error entries and entries before the start date are skipped", () => {
  const lines = [entry("a", 5, { isApiErrorMessage: true }), entry("b", 5, { timestamp: "2026-09-01T00:00:00Z" })];
  expect(callsIn(lines, "c", "main", Date.parse("2026-10-01"))).toEqual([]);
});

test("hit rate is cache reads over all prompt tokens", () => {
  const t = tally(callsIn([entry("a", 1)], "c", "main"), () => "k").get("k")!;
  expect(hitRate(t)).toBeCloseTo(0.89);
});

test("loadCalls counts main chats and subagent files, each id once", () => {
  const root = mkdtempSync(join(tmpdir(), "usage-audit-"));
  mkdirSync(join(root, "proj", "sess1", "subagents"), { recursive: true });
  writeFileSync(join(root, "proj", "sess1.jsonl"), entry("a", 1) + "\n" + entry("b", 2) + "\n");
  writeFileSync(join(root, "proj", "sess1", "subagents", "agent-x.jsonl"), entry("c", 3) + "\n" + entry("b", 2) + "\n");
  const calls = loadCalls(root, 0);
  expect(calls.map((c) => c.id).sort()).toEqual(["a", "b", "c"]);
  expect(calls.find((c) => c.id === "b")!.agent).toBe("subagent");
  expect(calls.find((c) => c.id === "c")!.agent).toBe("subagent");
  expect(calls.find((c) => c.id === "c")!.chat).toBe("sess1");
  expect(calls.find((c) => c.id === "a")!.chat).toBe("sess1");
});

test("cost prices each token kind at the model's list rate", async () => {
  const { cost } = await import("./usage-audit");
  const t = { calls: 1, input: 1e6, create: 1e6, read: 1e6, output: 1e6 };
  expect(cost(t, "claude-opus-5-5")).toBeCloseTo(4 + 8 + 0.2 + 20);
  expect(cost(t, "claude-sonnet-5-5")).toBeCloseTo(2 + 4 + 0.1 + 10);
  expect(cost(t, "<synthetic>")).toBe(0);
});
