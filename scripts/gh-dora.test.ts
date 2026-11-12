import { test, expect } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import {
  CUT_938, parseWindow, spans938, quantile, issueOf, strictLeads, claims, claimLeads, filedClosed, changeFails,
  failKind, failTable, wordCount, dur, report, readChats, type Pr, type Merge, type Inputs,
} from "./gh-dora";

const MIN = 60_000;
const HOUR = 60 * MIN;
const T = (s: string) => Date.parse(s);
const pr = (o: Partial<Pr>): Pr => ({ number: 1, title: "t", createdAt: "2026-10-25T00:00:00Z", mergedAt: null, headRefName: "x", closes: [], ...o });
const W = parseWindow("2026-10-24", "2026-11-07");

test("a bare date is an IST day: --since from 00:00, --until to the end of the day", () => {
  expect(W.since).toBe(T("2026-10-23T18:30:00Z"));
  expect(W.until).toBe(T("2026-11-07T18:29:59.999Z"));
  expect(parseWindow("2026-10-24", "2026-11-07T15:40:00+05:30").until).toBe(T("2026-11-07T10:10:00Z"));
  expect(() => parseWindow("2026-11-07", "2026-10-24")).toThrow();
});

test("quantiles are the 7 Nov ones: the sorted list's element at floor(n·f)", () => {
  expect(quantile([5, 1, 4, 2, 3], 0.5)).toBe(3);
  expect(quantile([1, 2, 3, 4], 0.5)).toBe(3);
  expect(quantile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9)).toBe(10);
  expect(quantile([], 0.5)).toBeNull();
});

test("a PR's issue comes from its branch, else the first issue it closes", () => {
  expect(issueOf(pr({ headRefName: "issue-968-gh-dora", closes: [5] }))).toBe(968);
  expect(issueOf(pr({ headRefName: "audit-history", closes: [962] }))).toBe(962);
  expect(issueOf(pr({}))).toBeNull();
});

test("strict lead time skips #938's empty claim commit, one issue or several", () => {
  const m: Merge = {
    at: T("2026-11-12T12:00:00Z"),
    commits: [
      { at: T("2026-11-12T09:00:00Z"), subject: "#968 #969 claimed: draft PR opened at the start (#938)" },
      { at: T("2026-11-12T11:30:00Z"), subject: "#968: gh-dora" },
    ],
  };
  const w = parseWindow("2026-11-12", "2026-11-13");
  expect(strictLeads([m], w)).toEqual([30 * MIN]);
  expect(strictLeads([{ ...m, commits: m.commits.slice(0, 1) }], w)).toEqual([]); // only the claim: no lead time
  expect(strictLeads([m], W)).toEqual([]); // merged outside the window
});

test("the claim is the chat's gh-project start, or a draft PR opened from #938's merge on, whichever is first", () => {
  const before = pr({ number: 10, headRefName: "issue-5-a", createdAt: new Date(CUT_938 - HOUR).toISOString() });
  const after = pr({ number: 11, headRefName: "issue-6-b", createdAt: new Date(CUT_938 + HOUR).toISOString() });
  const c = claims([before, after], { 6: CUT_938 + 2 * HOUR, 7: 1 });
  expect(c.has(5)).toBe(false); // a PR opened before #938 is no claim
  expect(c.get(6)).toBe(CUT_938 + HOUR); // the draft PR came first
  expect(c.get(7)).toBe(1);
});

test("claim→merge counts only merged PRs with a claim before the merge", () => {
  const prs = [
    pr({ number: 1, headRefName: "issue-1-a", mergedAt: "2026-10-25T02:00:00Z" }),
    pr({ number: 2, headRefName: "issue-2-a", mergedAt: "2026-10-25T02:00:00Z" }),
    pr({ number: 3, headRefName: "issue-3-a", mergedAt: "2026-10-25T02:00:00Z" }),
  ];
  expect(claimLeads(prs, { 1: T("2026-10-25T01:00:00Z"), 3: T("2026-10-25T03:00:00Z") }, W)).toEqual([HOUR]);
});

test("filed→closed counts issues closed as completed in the window", () => {
  const issues = [
    { number: 1, createdAt: "2026-10-25T00:00:00Z", closedAt: "2026-10-25T02:00:00Z", stateReason: "COMPLETED" },
    { number: 2, createdAt: "2026-10-25T00:00:00Z", closedAt: "2026-10-25T02:00:00Z", stateReason: "NOT_PLANNED" },
    { number: 3, createdAt: "2026-10-25T00:00:00Z", closedAt: null, stateReason: null },
  ];
  expect(filedClosed(issues, W)).toEqual([2 * HOUR]);
});

test("a change fails when a fix PR on the same issue merges within 72 h; restore is the gap", () => {
  const prs = [
    pr({ number: 1, headRefName: "issue-9-a", mergedAt: "2026-10-25T00:00:00Z" }),
    pr({ number: 2, headRefName: "issue-9-review-fixes", title: "#9 review fixes", mergedAt: "2026-10-25T00:04:00Z" }),
    pr({ number: 3, headRefName: "issue-8-a", mergedAt: "2026-10-26T00:00:00Z" }),
    pr({ number: 4, headRefName: "issue-8-b", title: "#8 part two", mergedAt: "2026-10-26T01:00:00Z" }), // no fix word
    pr({ number: 5, headRefName: "issue-7-a", mergedAt: "2026-10-27T00:00:00Z" }),
    pr({ number: 6, headRefName: "issue-7-fix", title: "fix", mergedAt: "2026-10-31T00:00:00Z" }), // past 72 h
  ];
  const r = changeFails(prs, W);
  expect(r.merged).toBe(6);
  expect(r.fails).toEqual([{ pr: 1, fix: 2, restore: 4 * MIN }]);
});

test("failed steps sort into #830's buckets, the unnamed into rest", () => {
  expect(failKind({ cmd: "gh-app gh issue comment 1 --body-file x", out: "gh-app: '--body-file': file input is not allowed" })).toBe("gh-app refuses --body-file");
  expect(failKind({ cmd: "git push origin x", out: "remote: Write access to repository not granted. 403" })).toBe("plain git push/fetch 403");
  expect(failKind({ cmd: "gh-app gh api x", out: "HTTP 403" })).toBe("403 on GitHub (other)");
  expect(failKind({ cmd: "gh-app issue view 1", out: "gh-app: did you mean 'gh-app gh issue'" })).toBe("gh-app missing its gh word");
  expect(failKind({ cmd: "ship open 1", out: "ship: FAILED at claim. more" })).toBe("ship: FAILED at claim");
  expect(failKind({ cmd: "git log x", out: "fatal: bad revision" })).toBeNull();
  const t = failTable([
    { cmd: "git push", out: "403" }, { cmd: "git push", out: "403" }, { cmd: "git log", out: "bad" },
  ], 6);
  expect(t).toEqual([["plain git push/fetch 403", 2], ["rest", 1]]);
});

test("words are counted as wc -w does", () => {
  expect(wordCount("  one two\n\tthree  ")).toBe(3);
  expect(wordCount("")).toBe(0);
});

test("durations print in minutes under an hour, else hours", () => {
  expect(dur(4 * MIN)).toBe("4 min");
  expect(dur(14 * HOUR)).toBe("14.0 h");
  expect(dur(null)).toBe("-");
});

const empty: Inputs = { merges: [], reverts: 0, prs: [], issues: [], starts: {}, fails: [], words: [{ file: "AGENTS.md", words: 10 }, { file: "gone.md", words: null }] };

test("a window holding #938's merge says so beside both lead times", () => {
  const w = parseWindow("2026-11-01", "2026-11-14");
  expect(spans938(w)).toBe(true);
  expect(spans938(W)).toBe(false);
  const out = report(empty, w);
  expect(out).toMatch(/commit→merge p50 .*spans #938/);
  expect(out).toMatch(/claim→merge p90 .*spans #938/);
  expect(report(empty, W)).not.toMatch(/spans #938/);
});

test("the report shows each word file, a missing one as missing, and the total", () => {
  const out = report(empty, W);
  expect(out).toContain("How-to words: 10");
  expect(out).toMatch(/missing\s+gone\.md/);
});

test("#842's five are summed apart, against its bar", () => {
  const words = [{ file: "AGENTS.md", words: 5000 }, { file: "docs/agents/github.md", words: 2000 }, { file: "~/.claude/skills/yaarjoy-git/SKILL.md", words: 900 }];
  expect(report({ ...empty, words }, W)).toContain("#842's five: 2900 (bar 7083, passes)");
  expect(report({ ...empty, words: [{ file: "docs/agents/github.md", words: 7084 }] }, W)).toContain("over)");
});

test("the chat scan reads top-level chats only, skips stale files and lines with no time", () => {
  const root = mkdtempSync(`${tmpdir()}/gh-dora-`);
  try {
    const at = "2026-10-25T00:00:00Z";
    const use = (id: string, command: string, timestamp: string | null = at) =>
      JSON.stringify({ ...(timestamp ? { timestamp } : {}), message: { content: [{ type: "tool_use", id, name: "Bash", input: { command } }] } });
    const res = (id: string, text: string, timestamp = at) =>
      JSON.stringify({ timestamp, message: { content: [{ type: "tool_result", tool_use_id: id, is_error: true, content: text }] } });
    mkdirSync(`${root}/p/s/subagents`, { recursive: true });
    writeFileSync(`${root}/p/a.jsonl`, [
      use("1", "gh-project start 42"),
      use("0", "gh-project start 41", null),
      use("2", "git push origin x"), res("2", "403"),
      use("3", "ls"), res("3", "nope"),
      use("4", "git push"), res("4", "403", "2026-10-01T00:00:00Z"),
    ].join("\n"));
    writeFileSync(`${root}/p/s/subagents/b.jsonl`, [use("5", "git push"), res("5", "403")].join("\n"));
    writeFileSync(`${root}/p/old.jsonl`, [use("6", "git push"), res("6", "403")].join("\n"));
    utimesSync(`${root}/p/old.jsonl`, new Date("2026-10-01"), new Date("2026-10-01"));
    const r = readChats(root, W);
    expect(r.starts).toEqual({ 42: T(at) });
    expect(r.fails).toEqual([{ cmd: "git push origin x", out: "403" }]);
  } finally {
    rmSync(root, { recursive: true });
  }
});
