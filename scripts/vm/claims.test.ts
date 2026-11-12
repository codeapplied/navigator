import { test, expect } from "bun:test";
import { claimsOf, line, type OpenPr } from "./claims.ts";

const pr = (number: number, o: Partial<OpenPr> = {}): OpenPr =>
  ({ number, isDraft: true, headRefName: `issue-${number}-x`, createdAt: "2026-11-12T06:00:00Z", closingIssuesReferences: [], ...o });

test("a draft PR claims the issue its branch names and every issue it closes", () => {
  const c = claimsOf([pr(950, { headRefName: "issue-938-draft-pr-claims", closingIssuesReferences: [{ number: 938 }, { number: 941 }] })]);
  expect(c.map((x) => [x.issue, x.pr])).toEqual([[938, 950], [941, 950]]);
});

test("a stopped chat's draft with only `Part of #n` still claims by its branch", () => {
  expect(claimsOf([pr(900, { headRefName: "issue-849-stale-claims" })]).map((x) => x.issue)).toEqual([849]);
});

test("a ready PR still claims until it merges; a branch with no issue claims nothing", () => {
  const c = claimsOf([pr(1, { isDraft: false, headRefName: "issue-12-a" }), pr(2, { headRefName: "dependabot/npm/x" })]);
  expect(c).toHaveLength(1);
  expect(line(c[0])).toBe("PR #1 (ready) on issue-12-a, since 2026-11-12T06:00:00Z");
});

test("a branch name that only looks like an issue's claims nothing", () => {
  expect(claimsOf([pr(3, { headRefName: "issue-0-x" }), pr(4, { headRefName: "issue-12-Bad_Slug" })])).toEqual([]);
});
