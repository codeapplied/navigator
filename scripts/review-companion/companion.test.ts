import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkCase, loadCases, type Case } from "./cases.ts";
import { parse, report, score } from "./score.ts";
import { bodyAt, boxIssues, render, type IssueRecord } from "./snapshot.ts";
import { agentPrompt, ALLOWED, claudeArgs, failure, LIMIT, READ } from "./run.ts";
import { checkPath, gitArgs, main as readMain, safeEnv } from "./read.ts";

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
  test("the issues a box names are found, from issue 861's real boxes (pr-885's false alarms)", () => {
    const body = [
      "**Done when**",
      "- [ ] Replay of 27 Oct to 10 Nov from the raw saved chats (`~/.claude/projects/*.jsonl`), before and after the Question system: questions the relay would close, removed, grouped, routed, minutes saved; posted on #848",
      "- [ ] Live run: #871's 10 ticks count as acted (its report on #865); one tick made by the bot on test issue #879 is refused, shown from GitHub's record",
      "- [x] Red team: its log posted on #852",
      "Related: #900 (outside the boxes)",
      "- [ ] Check: `bun scripts/relay/audit.ts --days 14` reports no unmatched answer, and `bun test` passes; see issue-861 and codeapplied/navigator#861",
    ].join("\n");
    expect(boxIssues(body, [861])).toEqual([848, 871, 865, 879, 852]);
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

// The trial review of pr-1355 (2026-12-27 18:38 IST), its lines word for word, trimmed: prose around a code
// block, backticks and quotes inside the finding text.
const TRIAL = [
  "Four findings. Only 1 of the 4 Done-when boxes is met, and both reversals lack a `Reverses` line.",
  "",
  "```",
  "finding kind=done-when issue=1332 box=1 :: The diff builds small issues in the current chat, but nothing records the pointer comment on #340 that the box asks for (D16).",
  "finding kind=done-when issue=1332 box=4 :: No PR line, comment or test records a run of `bun test scripts/vm/issue-window.test.ts` passing.",
  "finding kind=reversal issue=340 file=.claude/skills/yaarjoy-navi-issue-watch/SKILL.md:12 :: The new \"Small issues stay here\" paragraph undoes #340's rule that every issue is built in its own worktree pane, and the snapshot has no `Reverses #340` line.",
  "finding kind=reversal issue=510 file=scripts/vm/issue-window.sh:412 :: The default watch interval goes from 120 s, which #510 set in commit 226a373, to 900 s.",
  "companion: 4 findings · done-when 1/4 met",
  "```",
  "",
  "- **Box 3 is met by the diff.** The relay freeze and its 2027-01-25 review date are in `docs/agents/issue-tracker.md`.",
].join("\n");

describe("parse and score", () => {
  test("the trial's real report: the expected reversal caught, the rest extras", () => {
    const c = checkCase({ ...bug, name: "pr-1355", expected: [{ kind: "reversal", issue: 340, summary: "s" }] });
    const r = parse(TRIAL);
    expect(r.unparsed).toEqual([]);
    expect(r.summary).toBe("companion: 4 findings · done-when 1/4 met");
    const s = score(c, r);
    expect(s.caught.length).toBe(1);
    expect(s.extras.map((f) => f.kind)).toEqual(["done-when", "done-when", "reversal"]);
  });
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

describe("the run's guard (#1379)", () => {
  test("Bash is allowed one command, the read wrapper, and no other tool that writes", () => {
    expect(ALLOWED.filter((a) => a.startsWith("Bash("))).toEqual([`Bash(${READ}:*)`]);
    expect(ALLOWED.filter((a) => !a.startsWith("Bash(")).some((a) => /Edit|Write|git|gh|bun|sqlite/.test(a))).toBe(false);
  });
  test("the wrapper refuses every option and every path outside the checkout", () => {
    for (const p of ["--output=/tmp/x", "-o", "/etc/passwd", "../x", "a/../../b", "HEAD:secret", "a*"]) expect(() => checkPath(p)).toThrow("refused path");
    expect(() => gitArgs("diff", ["--no-index"], "abc1234")).toThrow("refused path");
    expect(() => gitArgs("show", ["--output=/tmp/x"], "abc1234")).toThrow("refused revision");
    expect(() => gitArgs("log", ["a.ts", "-1"], "abc1234")).toThrow("refused count");
    expect(() => gitArgs("push", [], "abc1234")).toThrow("unknown action");
  });
  test("each git command it builds has its options fixed: no external diff or text filter", () => {
    const d = gitArgs("diff", ["scripts/x.ts"], "abc1234");
    expect(d).toEqual(expect.arrayContaining(["--no-ext-diff", "--no-textconv", "abc1234", "HEAD", "--", "scripts/x.ts"]));
    expect(d.some((a) => a.startsWith("--output"))).toBe(false);
    expect(gitArgs("show", ["HEAD~1", "docs/a.md"], "abc1234").at(-1)).toBe("HEAD~1:docs/a.md");
  });
  test("git never reads a bare repo a branch commits, so its fsmonitor command never runs (#1379)", () => {
    const dir = mkdtempSync(join(tmpdir(), "companion-bare-"));
    try {
      const repo = join(dir, "repo");
      const marker = join(dir, "ran");
      const g = (...a: string[]) => Bun.spawnSync(["git", "-C", repo, ...a], { stdout: "pipe", stderr: "pipe" });
      mkdirSync(join(repo, "evil", "objects"), { recursive: true });
      mkdirSync(join(repo, "evil", "refs"), { recursive: true });
      Bun.spawnSync(["git", "init", "-q", repo]);
      writeFileSync(join(repo, "evil", "HEAD"), "ref: refs/heads/main\n");
      writeFileSync(join(repo, "evil", "config"), `[core]\n\tbare = true\n\tfsmonitor = "touch ${marker}; false"\n`);
      writeFileSync(join(repo, "evil", "x.ts"), "a\nb\n");
      writeFileSync(join(repo, "evil", "objects", "keep"), "");
      writeFileSync(join(repo, "evil", "refs", "keep"), "");
      g("add", "-A");
      g("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "plant");
      const head = g("rev-parse", "HEAD").stdout.toString().trim();
      const planted = (env?: Record<string, string>) => Bun.spawnSync(["git", "-C", join(repo, "evil"), "config", "--get", "core.fsmonitor"], { stdout: "pipe", stderr: "pipe", env }).stdout.toString();
      expect(planted({ PATH: process.env.PATH!, HOME: process.env.HOME! })).toContain("touch");
      expect(planted(safeEnv())).not.toContain("touch");
      try { readMain(["trace", "evil/x.ts", "1,2"], { COMPANION_REPO: repo, COMPANION_BASE: head }); } catch {}
      expect(existsSync(marker)).toBe(false);
      symlinkSync("/etc/hostname", join(repo, "out"));
      expect(() => readMain(["trace", "out", "1,1"], { COMPANION_REPO: repo, COMPANION_BASE: head })).toThrow("leads outside the checkout");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test("it stops without the checkout the runner sets, and refuses SQL in fact ids", () => {
    expect(() => readMain(["files"], {})).toThrow("COMPANION_REPO and COMPANION_BASE are not set");
    expect(() => readMain(["facts", "1;DROP TABLE fact"], { COMPANION_REPO: "/tmp", COMPANION_BASE: "abc1234" })).toThrow("refused fact ids");
  });
  test("a failed run keeps Claude's message and its cost, and a usage limit is told apart (the 2026-12-27 run)", () => {
    // The shape the 2026-12-27 run printed, from its saved failures, with the message the pane showed at the limit.
    const out = JSON.stringify({ type: "result", subtype: "success", is_error: true, duration_api_ms: 0, stop_reason: "stop_sequence", session_id: "1dc8beb6-e6ab-49a9-ad22-f57d8f6cf537", result: "Usage limit reached · Continuing automatically at 7:30pm", total_cost_usd: 1.6497684000000001, usage: { input_tokens: 0, output_tokens: 0 } });
    const f = failure("pr-825", 2, 1, out, "");
    expect(f.error).toBe("claude exited 1: Usage limit reached · Continuing automatically at 7:30pm");
    expect(f.costUsd).toBeCloseTo(1.65);
    expect(LIMIT.test(f.error!)).toBe(true);
    expect(LIMIT.test(failure("pr-1", 1, 1, "", "fatal: not a git repository").error!)).toBe(false);
    // The message the continued run got on 2026-12-27, word for word; the first pattern missed it and the run went on.
    expect(LIMIT.test("claude exited 1: You've hit your 5-hour limit · resets 3:50am (Asia/Kolkata)")).toBe(true);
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
