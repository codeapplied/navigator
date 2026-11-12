import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { analyze, asOf, chainsOf, closerEvidence, delta, followEdges, headline, reverseEdges, verdictFlags, type Issue, type Raw } from "./lib";
import { buildPage } from "./page";
import { bashCommands, patternFor, usageRows } from "./usage";

const nodes = <T>(n: T[] = []) => ({ nodes: n });
const issue = (o: Partial<Issue> & { number: number }): Issue => ({
  title: `Part: issue ${o.number}`, state: "OPEN", createdAt: "2026-11-01T00:00:00Z", body: "", labels: nodes([{ name: "setup" }]),
  subIssues: nodes(), blockedBy: nodes(), blocking: nodes(), closedByPullRequestsReferences: nodes(), timelineItems: nodes(),
  comments: { totalCount: 0, nodes: [] }, ...o,
});
const raw = (issues: Issue[], o: Partial<Raw> = {}): Raw => ({ fetchedAt: "2026-11-12T00:00:00Z", issues, navPRs: [], cfgPRs: [], commits: [], outside: {}, apps: [], proposals: 0, ...o });
const closed = (n: number, o: Partial<Issue> = {}) => issue({ number: n, state: "CLOSED", closedAt: "2026-11-02T00:00:00Z", stateReason: "COMPLETED", ...o });

test("a closer is proven only by GitHub's own link; a branch or #n match is inferred", () => {
  const r = raw([], { navPRs: [{ number: 7, title: "x", body: "", headRefName: "issue-5-thing", mergedAt: "2026-11-02T00:00:00Z", state: "MERGED" }, { number: 8, title: "Fixes #6", body: "", headRefName: "other", mergedAt: "2026-11-02T00:00:00Z", state: "MERGED" }] });
  const linked = closed(4, { closedByPullRequestsReferences: nodes([{ number: 3, state: "MERGED", mergedAt: "2026-11-02T00:00:00Z" }]) });
  expect(closerEvidence(linked, r)).toEqual({ kind: "linked PR", ref: "navigator#3", proven: true });
  expect(closerEvidence(closed(5), r)).toEqual({ kind: "PR by branch name", ref: "navigator#7", proven: false });
  expect(closerEvidence(closed(6), r)).toEqual({ kind: "PR naming #n", ref: "navigator#8", proven: false });
  expect(closerEvidence(closed(9, { stateReason: "NOT_PLANNED" }), r).kind).toBe("not planned");
  expect(closerEvidence(closed(10), r).kind).toStartWith("FLAG");
});

test("reversals count only 'Reverses #A' in a body, never a comment or a bare mention", () => {
  const issues = [
    issue({ number: 2, body: "Decisions\nReverses #1 D3: x" }),
    issue({ number: 3, body: "see Reverses #1 later", comments: { totalCount: 1, nodes: [{ createdAt: "2026-11-02T00:00:00Z", body: "Reverses #2" }] } }),
    issue({ number: 4, body: "this reverses #1 in prose" }),
    issue({ number: 5, body: "Follow-up of #2" }),
  ];
  expect(reverseEdges(issues)).toEqual([[1, 2], [1, 3]]);
  expect(followEdges(issues)).toEqual([[2, 5]]);
});

test("chains keep only runs of 3 or more, longest first", () => {
  expect(chainsOf([[1, 2], [2, 3], [3, 4], [7, 8]])).toEqual([[1, 2, 3, 4]]);
});

test("a verdict is missing, current, or stale after later activity", () => {
  const open = [
    issue({ number: 1 }),
    issue({ number: 2, createdAt: "2026-11-01T00:00:00Z" }),
    issue({ number: 3, comments: { totalCount: 1, nodes: [{ createdAt: "2026-11-12T10:00:00Z", body: "x" }] } }),
  ];
  const verdicts = [{ issue: 2, verdict: "Finish" as const, reason: "r", date: "2026-11-12" }, { issue: 3, verdict: "Kill" as const, reason: "r", date: "2026-11-10" }];
  expect(verdictFlags(open, verdicts).map((f) => [f.issue, f.why])).toEqual([[1, "missing"], [3, "stale"]]);
});

test("totals, flow and the as-of view reproduce an earlier moment", () => {
  const issues = [
    closed(1, { createdAt: "2026-11-01T00:00:00Z", closedAt: "2026-11-01T12:00:00Z" }),
    closed(2, { stateReason: "NOT_PLANNED", createdAt: "2026-11-01T00:00:00Z", closedAt: "2026-11-05T00:00:00Z" }),
    issue({ number: 3 }),
    closed(4, { createdAt: "2026-11-09T00:00:00Z", closedAt: "2026-11-10T00:00:00Z" }),
  ];
  const a = analyze(raw(issues), Date.parse("2026-11-12T00:00:00Z"));
  expect(a.totals).toEqual({ setup: 4, open: 1, closed: 3, completed: 2, notPlanned: 1 });
  expect(a.flow.sameDay).toBe(1);
  const then = analyze(asOf(raw(issues), "2026-11-03T00:00:00Z"), Date.parse("2026-11-03T00:00:00Z"));
  expect(then.totals).toEqual({ setup: 3, open: 2, closed: 1, completed: 1, notPlanned: 0 });
});

test("headline change is shown against the last run", () => {
  const a = analyze(raw([issue({ number: 1 }), closed(2)]), Date.parse("2026-11-12T00:00:00Z"));
  const h = headline(a, { needVerdict: 1, unusedFiles: 3 });
  expect(delta(undefined, h)[0].change).toBe("first run");
  const d = delta({ ...h, setup: 1, unusedFiles: 3 }, h);
  expect(d.find((x) => x.key === "setup")!.change).toBe("+1");
  expect(d.find((x) => x.key === "unusedFiles")!.change).toBe("no change");
});

test("a saved chat's Bash call counts once, by its tool_use id, across files", () => {
  const line = (id: string, cmd: string) => JSON.stringify({ timestamp: "t", message: { content: [{ type: "tool_use", name: "Bash", id, input: { command: cmd } }] } });
  const seen = new Set<string>();
  const one = bashCommands([line("a", "bun x.ts"), line("a", "bun x.ts"), line("b", "ls")].join("\n"), seen);
  const resumed = bashCommands(line("a", "bun x.ts"), seen);
  expect(one.map((c) => c.cmd)).toEqual(["bun x.ts", "ls"]);
  expect(resumed).toEqual([]);
});

test("a file name shared by two folders needs its folder to match", () => {
  const t = { name: "index.ts", kind: "script" as const, path: "/h/navigator/scripts/a/index.ts" };
  expect(patternFor(t, true).test("bun scripts/a/index.ts")).toBe(true);
  expect(patternFor(t, true).test("bun scripts/b/index.ts")).toBe(false);
  expect(patternFor({ ...t, name: "x.ts" }, false).test("bun scripts/x.ts")).toBe(true);
  expect(patternFor({ ...t, name: "x.ts" }, false).test("bun scripts/xx.ts")).toBe(false);
});

test("code callers are counted apart from doc mentions", () => {
  const home = mkdtempSync(join(tmpdir(), "audit-"));
  for (const d of ["navigator/scripts", "navigator/docs", ".claude/hooks", ".claude/projects/p"]) mkdirSync(join(home, d), { recursive: true });
  writeFileSync(join(home, "navigator/scripts/tool.ts"), "export const x = 1;\n");
  writeFileSync(join(home, "navigator/scripts/caller.ts"), 'import { x } from "./tool";\n');
  writeFileSync(join(home, "navigator/docs/guide.md"), "run tool.ts to see\n");
  writeFileSync(join(home, ".claude/projects/p/c.jsonl"), JSON.stringify({ timestamp: "2026-11-01", message: { content: [{ type: "tool_use", name: "Bash", id: "z", input: { command: "bun scripts/tool.ts" } }] } }) + "\n");
  const row = usageRows(home).rows.find((r) => r.path.endsWith("scripts/tool.ts"))!;
  expect([row.calls, row.chats, row.codeCallers, row.docCallers]).toEqual([1, 1, 1, 1]);
});

test("the page has the 8 tabs and marks an issue that needs a verdict", () => {
  const issues = [issue({ number: 1 }), issue({ number: 2 })];
  const a = analyze(raw(issues), Date.parse("2026-11-12T00:00:00Z"));
  const verdicts = [{ issue: 2, verdict: "Finish" as const, reason: "go", date: "2026-11-12" }];
  const flags = verdictFlags(issues, verdicts);
  const html = buildPage({ a, issues, outside: {}, usage: null, verdicts, flags, delta: delta(undefined, headline(a, { needVerdict: 1, unusedFiles: null })), cost: null, commands: { openBoxes: "", loops: "", orphans: "" }, ghTotals: null, sinceDate: "2026-10-09", seed: 1 });
  for (const t of ["Summary", "Map", "Flow", "Rework", "Usage", "Balance", "Verdicts", "Proof"]) expect(html).toContain(`aria-label="${t}"`);
  expect(html).toContain("Needs a verdict");
  expect(html).toContain("1 open issues need a verdict");
});
