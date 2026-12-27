import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checkCase, loadCases, type Case } from "./cases.ts";
import { parse, report, score } from "./score.ts";
import { bodyAt, render, type IssueRecord } from "./snapshot.ts";
import { agentPrompt, ALLOWED, claudeArgs } from "./run.ts";

// Issue 1332's real edit history (2026-12-26, the pr-1355 case), trimmed to the lines each edit changed: the
// boxes ticked at 13:23:09, then the Reverses line added at 13:24:05, after the old reviewer's finding.
const BOXES_OPEN = "**Done when**\n- [ ] An agreed issue expected to take about 30 min is built in the current chat, a pane only for long or parallel work; #340 gets a pointer comment (D16)\n\nIn force from #1325: #1325 D16, #1325 D17, #1325 D18. Read them there; nothing here overrides them.";
const BOXES_TICKED = BOXES_OPEN.replace("- [ ]", "- [x]");
const REVERSES = `${BOXES_TICKED}\nReverses #340: small agreed issues build in this chat, not in their own pane (#1325 D16).`;
const issue1332: IssueRecord = {
  number: 1332, title: "Builds: small ones in the same chat, slower watch", body: REVERSES,
  userContentEdits: { nodes: [
    { editedAt: "2026-12-26T13:24:05Z", diff: REVERSES },
    { editedAt: "2026-12-26T13:23:09Z", diff: BOXES_TICKED },
    { editedAt: "2026-12-26T06:10:23Z", diff: BOXES_OPEN },
  ] },
  comments: { nodes: [
    { author: { login: "codeapplied-navigator" }, createdAt: "2026-12-26T06:12:00Z", body: "body updated (start check agreed 2026-12-26)" },
    { author: { login: "codeapplied-reviewer" }, createdAt: "2026-12-26T13:25:03Z", body: "✅ **Review: found 2 mistakes in the code" },
  ] },
};

describe("snapshot", () => {
  test("the body before the fix has no Reverses line; after it, it has", () => {
    expect(bodyAt(issue1332, "2026-12-26T13:23:00Z")).toBe(BOXES_OPEN);
    expect(bodyAt(issue1332, "2026-12-26T13:24:00Z")).toBe(BOXES_TICKED);
    expect(bodyAt(issue1332, "2026-12-27T00:00:00Z")).toContain("Reverses #340");
  });
  test("an edit at the exact cutoff is left out", () => {
    expect(bodyAt(issue1332, "2026-12-26T13:24:05Z")).toBe(BOXES_TICKED);
  });
  test("a cutoff before the issue existed stops loudly", () => {
    expect(() => bodyAt(issue1332, "2026-12-25T00:00:00Z")).toThrow("no version of the body");
    expect(() => bodyAt(issue1332, "yesterday")).toThrow("not a date");
  });
  test("never-edited issue keeps its body", () => {
    expect(bodyAt({ ...issue1332, userContentEdits: { nodes: [] } }, "2026-12-26T13:23:00Z")).toBe(REVERSES);
  });
  test("comments after the cutoff, the reviewer's own among them, stay out", () => {
    const md = render(1355, "Closes #1332", [issue1332], "2026-12-26T13:23:00Z");
    expect(md).toContain("body updated (start check agreed");
    expect(md).not.toContain("Review: found");
    expect(md).not.toContain("Reverses #340");
  });
});

// Report text in the shapes a model really drifts into: backticks, a list dash, bold, `#` before numbers, a
// quoted line with a colon, a summary in a code block.
const MESSY = [
  "Here is my report.",
  "```",
  "finding kind=done-when issue=#1050 box=6 :: The Check box has no record of a browser-doctor run.",
  "- finding kind=reversal issue=340 file=scripts/vm/issue-window.sh:12 :: builds in this chat; no Reverses #340 line",
  "`finding kind=resume file=data/resumes/current/Navaneeth-Joypal-Resume-I.json line=\"Created an estimated 7+ CRM dashboards\" :: claims changes in each of 5-10 reviews; Fact 533: used in 5-10`",
  "finding kind=done-when issue=1050 :: box missing",
  "companion: 3 findings · done-when 5/6 met",
  "```",
].join("\n");

const bug: Case = checkCase({
  name: "pr-1", pr: 1, base: "a".repeat(40), head: "b".repeat(40), as_of: "2026-12-26T13:23:00Z", issues: [1050], source: "test",
  expected: [
    { kind: "done-when", issue: 1050, box: 6, summary: "s" },
    { kind: "reversal", issue: 340, summary: "s" },
    { kind: "resume", line: "dashboards", summary: "s" },
    { kind: "reversal", issue: 531, summary: "s" },
  ],
});
const healthy: Case = { ...bug, name: "pr-2", expected: [] };

describe("parse and score", () => {
  test("reads each finding shape and keeps the broken line apart", () => {
    const r = parse(MESSY);
    expect(r.found.map((f) => f.kind)).toEqual(["done-when", "reversal", "resume"]);
    expect(r.found[0]).toMatchObject({ issue: 1050, box: 6 });
    expect(r.found[2]).toMatchObject({ line: "Created an estimated 7+ CRM dashboards" });
    expect(r.summary).toBe("companion: 3 findings · done-when 5/6 met");
    expect(r.unparsed).toEqual(["finding kind=done-when issue=1050 :: box missing"]);
  });
  test("each expected finding is caught once; the rest is missed", () => {
    const s = score(bug, parse(MESSY));
    expect(s.caught.length).toBe(3);
    expect(s.missed).toEqual([{ kind: "reversal", issue: 531, summary: "s" }]);
    expect(s.extras).toEqual([]);
  });
  test("a wrong box or issue is an extra, not a catch", () => {
    const s = score(bug, parse("finding kind=done-when issue=1050 box=5 :: x\nfinding kind=reversal issue=341 :: y\ncompanion: 2 findings"));
    expect(s.caught).toEqual([]);
    expect(s.extras.length).toBe(2);
  });
  test("on a healthy case every finding is a false alarm; the summary alone is a clean pass", () => {
    expect(score(healthy, parse(MESSY)).extras.length).toBe(3);
    const clean = parse("companion: 0 findings · done-when 4/4 met");
    expect(clean.summary).not.toBeNull();
    expect(score(healthy, clean).extras).toEqual([]);
  });
  test("the report counts catches and false alarms apart", () => {
    const out = report([bug, healthy], [
      { case: "pr-1", rep: 1, ok: true, scored: score(bug, parse(MESSY)), costUsd: 0.5 },
      { case: "pr-2", rep: 1, ok: true, scored: score(healthy, parse(MESSY)), costUsd: 0.25 },
      { case: "pr-2", rep: 2, ok: false, error: "claude exited 1" },
    ]);
    expect(out).toContain("Caught: 3 of 4 expected findings");
    expect(out).toContain("False alarms: 3 on 1 healthy reviews");
    expect(out).toContain("reviews: 2 done, 1 failed");
    expect(out).toContain("Cost: $0.75");
    expect(out).toContain("failed: pr-2 rep 2: claude exited 1");
  });
});

describe("cases", () => {
  test("the committed set loads, every case has its snapshot, bug and healthy cases both present", () => {
    const cases = loadCases();
    for (const c of cases) expect(readFileSync(join(import.meta.dir, "../../.claude/code-review/companion/snapshots", `${c.name}.md`), "utf8")).toContain(`# Snapshot as of ${c.as_of}`);
    expect(cases.some((c) => c.expected.length)).toBe(true);
    expect(cases.some((c) => !c.expected.length)).toBe(true);
    for (const k of ["done-when", "reversal", "resume"]) expect(cases.some((c) => c.expected.some((e) => e.kind === k))).toBe(true);
  });
  test("a malformed case stops loudly", () => {
    expect(() => checkCase({ ...bug, head: "abc" })).toThrow("head must be a full SHA");
    expect(() => checkCase({ ...bug, expected: [{ kind: "style", summary: "x" }] })).toThrow("unknown expected finding");
    expect(() => checkCase({ ...bug, name: "dashboards-bug" })).toThrow("name must be pr-<n>");
  });
});

describe("the run's guard", () => {
  test("Bash is allowed only read commands, and no git command that writes", () => {
    const bash = ALLOWED.filter((a) => a.startsWith("Bash("));
    for (const a of bash) expect(a).toMatch(/^Bash\((git (diff|log|show)|bun \/home\/joy\/navigator\/scripts\/trace\.ts|sqlite3 -readonly -safe \S+):\*\)$/);
    expect(ALLOWED.some((a) => /Edit|Write|git -C|gh/.test(a))).toBe(false);
  });
  test("the headless run ignores settings files and passes the agent as its system prompt", () => {
    const args = claudeArgs("claude-opus-5-5", "/tmp/agent.md", ["/x"], "go");
    expect(args).toContain("--restricted");
    expect(args.slice(args.indexOf("--system-prompt-file"), args.indexOf("--system-prompt-file") + 2)).toEqual(["--system-prompt-file", "/tmp/agent.md"]);
    expect(args.at(-1)).toBe("go");
    expect(agentPrompt()).toContain("finding kind=done-when");
    expect(agentPrompt()).not.toContain("name: yaarjoy-navi-review-companion");
  });
});
