import { expect, test } from "bun:test";
import { chatFrom, total } from "./cold-start.ts";

test("the totals count matched next steps and decision recall and precision", () => {
  const t = total([
    { issue: 1, next: "match", truth: 4, predicted: 5, hit: 3 },
    { issue: 2, next: "partial", truth: 6, predicted: 5, hit: 5 },
  ]);
  expect(t).toEqual({ issues: 2, nextMatch: 1, nextPartial: 1, nextMatchPct: 50, recallPct: 80, precisionPct: 80 });
});

test("the chat excerpt starts at the start and keeps both sides", () => {
  const T = (m: number) => new Date(Date.parse("2026-11-05T05:00:00Z") + m * 60_000).toISOString();
  const j = [
    { type: "user", timestamp: T(0), origin: { kind: "human" }, message: { content: "before the start" } },
    { type: "user", timestamp: T(5), origin: { kind: "human" }, message: { content: "issue 7" } },
    { type: "assistant", timestamp: T(6), message: { content: [{ type: "text", text: "Reading it." }, { type: "tool_use", name: "Bash", input: { command: "gh-app gh issue view 7" } }] } },
  ].map((l) => JSON.stringify(l)).join("\n");
  const out = chatFrom(j, Date.parse(T(5)));
  expect(out).not.toContain("before the start");
  expect(out).toContain("issue 7");
  expect(out).toContain("- Bash: gh-app gh issue view 7");
});
