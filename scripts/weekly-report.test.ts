import { test, expect } from "bun:test";
import { atZero, wantsUnused, needsUnusedRetry, compose, isFirstMonday, lastListed, partKey, UNUSED_TITLE, unusedBody, costLine, doraLines, fold, repeats, istDate, marker, missing, mondayOf, PARTS, precision, precisionLines, sumWaits, type Part } from "./weekly-report";
import { digest } from "./decision-log";

// Real shapes, taken from the output of 2026-12-26: a stamp whose reason wraps, a stamp for a choice, a plain comment.
const stamp = (lines: string[]) => "**Decision on PR #9** · 2026-12-26 IST\n\n```\n╔════╗\n" + lines.map((l) => `║ ${l} ║`).join("\n") + "\n╚════╝\n```";

test("precision counts fixed, kept and chose from stamps only, wrapped reasons included", () => {
  const p = precision([
    stamp(["PR #9 decided", "1 fixed in d2d07da", "2 kept: the reviewer read an old", "version of the file", "3 chose: way A"]),
    stamp(["PR #8 decided", "1 fixed in abc1234"]),
    "looks good to me, 1 fixed in my head",
    "**Decision on PR #7** with no box lines",
  ]);
  expect(p).toEqual({ prs: 3, fixed: 2, kept: 1, chose: 1 });
  expect(precisionLines(p)[0]).toContain("67% (2 of 3)");
});

test("no decided findings reads as that, not as 0% or NaN", () => {
  expect(precisionLines(precision([]))[0]).toContain("no findings decided");
  expect(precisionLines(precision([stamp(["1 chose: A"])]))[0]).toContain("no findings decided");
});

const WAITS = `| Topic | Waits | Total h | Median min | Took suggestion | Asked back |
|---|---|---|---|---|---|
| other question | 147 | 41.3 | 3 | 56/147 | 11 |
| install | 10 | 1.9 | 4 | 2/9 | 2 |

| Day (IST) | Waits | Total h | Median min |
|---|---|---|---|
| 2026-12-19 | 8 | 1.6 | 11 |`;
test("waits are summed from the topic table only, not the per-day table", () => {
  expect(sumWaits(WAITS)).toEqual({ waits: 157, hours: 43.2, askedBack: 13 });
  expect(sumWaits("nothing here")).toBeNull();
});

const DORA = `## The four DORA measures
merges to main     99
 per day           12.8

## Failed git/gh steps: 51, 0.5 per merge
    3  gh-app: pr comment takes only <number>

## How-to words: 15852 (#830's baseline 14523)`;
test("the dora lines are found, and a changed output is no verdict", () => {
  expect(doraLines(DORA)).toEqual(["merges to main 99", "Failed git/gh steps: 51, 0.5 per merge", "How-to words: 15852 (#830's baseline 14523)"]);
  expect(doraLines("## Something else")).toBeNull();
});

test("the week is named by its Monday in IST, also across the UTC date line", () => {
  expect(mondayOf(Date.parse("2026-12-28T03:30:00+05:30"))).toBe("2026-12-28"); // Monday 03:30 IST is still Sunday in UTC
  expect(mondayOf(Date.parse("2026-12-26T18:00:00+05:30"))).toBe("2026-12-21"); // a Saturday
  expect(mondayOf(Date.parse("2026-12-27T23:59:00+05:30"))).toBe("2026-12-21"); // Sunday night
  expect(istDate(Date.parse("2026-12-27T20:00:00Z"))).toBe("2026-12-28");
  expect(marker("2026-12-28", true)).not.toBe(marker("2026-12-28"));
});

const part = (i: number, extra: Partial<Part> = {}): Part => ({ title: PARTS[i], body: ["x"], ...extra });
test("a comment holds all four parts; a part that failed is posted as unavailable, not dropped", () => {
  const c = compose("2026-12-28", [part(0), part(1), part(2, { body: [], error: "gh-app exited 1" }), part(3)], false, "w");
  expect(missing(c)).toEqual([]);
  expect(c).toContain("unavailable: gh-app exited 1");
  expect(missing(c.replace("### 3. Review precision", "### 3. Other"))).toEqual(["part 3: Review precision"]);
  expect(missing("### 1. nothing")).toContain("the week marker");
  expect(compose("2026-12-28", [part(0), part(1), part(2), part(3)], true, "w")).toContain("test run, not a Monday comment");
});

test("the calls part reads a log that still holds a line from before kinds were required", () => {
  const log = "- 2026-12-24 10:00 IST · chat a · closed #12 · undo: reopen #12\n- 2026-12-25 10:00 IST · chat b · kind start · started #31 · undo: say stop\n";
  const d = digest(log, Date.parse("2026-12-20T00:00:00+05:30")).join("\n");
  expect(d).toContain("no kind named");
  expect(d).toContain("start (Alone)");
});

test("only failures seen in 3 or more chats go to the fix draft; the costly-call sections stay out", () => {
  const out = "46× in 16 chats: Bash: a\n3× in 2 chats: Bash: b\n2× in 1 chats: Bash: c\n\nCostly calls (outputs over 20,000 characters, biggest first):\n77k chars: Read /tmp/d.txt";
  expect(repeats(out)).toBe("46× in 16 chats: Bash: a");
  expect(repeats("")).toBe("");
});

test("a long digest folds below its row counts; a short one stays as it is", () => {
  const short = ["| Row |", "|---|", "| x |", "", "| When |", "No row moved to ask-me."];
  expect(fold(short)).toEqual(short);
  const long = ["| Row |", "|---|", "| x |", "", ...Array.from({ length: 30 }, (_, i) => `| ${i} |`)];
  const f = fold(long);
  expect(f.slice(0, 3)).toEqual(long.slice(0, 3));
  expect(f.join("\n")).toContain("<details><summary>30 lines");
  expect(f.at(-1)).toBe("</details>");
});

test("the fix draft's cost line reads the call's own usage record", () => {
  expect(costLine({ total_cost_usd: 0.004532, usage: { input_tokens: 2, cache_creation_input_tokens: 677, output_tokens: 182 } })).toBe("Fix draft cost: 679 tokens in, 182 out, $0.005 at API list price (one call, Sonnet).");
  expect(costLine({})).toContain("0 tokens in");
});

// #1366: real rows from the VM map's runs column on 2026-12-29 (a skill at "0", hook and script files at "0 in 30 d",
// a used skill, a part with no runs, a wired hook and an unwired one), plus one planted part at 0.
const MAP_ROWS = [
  { kind: "skills-global", name: "yaarjoy-upstream-contrib", runs: "0" },
  { kind: "hook-files", name: "work-guard.ts", runs: "0 in 30 d", what: "The work guard (#165): blocks Write, Edit and Bash in a worktree another session holds." },
  { kind: "hook-files", name: "family-guard.replay.ts", runs: "0 in 30 d", what: "**not run by any settings file.** Replays saved chats through the family guard." },
  { kind: "scripts", name: "scripts/relay/agree.ts", runs: "0 in 30 d" },
  { kind: "skills-global", name: "yaarjoy-claude-pane", runs: "163, last today" },
  { kind: "scripts", name: "scripts/vm/ship", runs: "10 in 30 d" },
  { kind: "plugins", name: "mattpocock-skills" },
  { kind: "scripts", name: "scripts/planted-unused.ts", runs: "0 in 30 d" },
];

test("part 5 lists a planted part at 0 runs and leaves out what last month's list held (#1366)", () => {
  const lastMonth = "<!-- weekly-report 2026-12-07 -->\n### 5. Newly unused parts\n\n<!-- unused-parts 2026-12-07: hook-files:family-guard.replay.ts,skills-global:yaarjoy-upstream-contrib -->\n2 parts newly at 0";
  const testRun = "<!-- unused-parts test 2026-12-28: scripts:scripts/relay/agree.ts -->";
  const prev = lastListed([lastMonth, "a plain comment, with \"quotes\" and no marker", testRun]);
  expect(prev).toEqual(["hook-files:family-guard.replay.ts", "skills-global:yaarjoy-upstream-contrib"]);
  const body = unusedBody(MAP_ROWS, prev, "2027-01-04", false);
  expect(body[0]).toBe("<!-- unused-parts 2027-01-04: skills-global:yaarjoy-upstream-contrib,hook-files:family-guard.replay.ts,scripts:scripts/relay/agree.ts,scripts:scripts/planted-unused.ts -->");
  expect(body[1]).toStartWith("2 parts newly at 0 runs in 30 days; 2 still at 0 from last month's list, left out; 1 hook file at 0 left out, since a settings file runs it.");
  expect(body.join("\n")).not.toContain("work-guard.ts");
  const rows = body.filter((l) => l.startsWith("| `"));
  expect(rows).toEqual(["| `scripts/relay/agree.ts` | scripts | 0 in 30 d |", "| `scripts/planted-unused.ts` | scripts | 0 in 30 d |"]);
});

test("part 5 with no list on record lists every part at 0 and says it is the first; none new prints no table (#1366)", () => {
  const first = unusedBody(MAP_ROWS, [], "2027-01-04", false);
  expect(first[1]).toContain("(no earlier list on record, so this is the first)");
  expect(first.filter((l) => l.startsWith("| `")).length).toBe(4);
  const none = unusedBody(MAP_ROWS, atZero(MAP_ROWS).map(partKey), "2027-02-01", false);
  expect(none[1]).toStartWith("0 parts newly at 0");
  expect(none.some((l) => l.startsWith("|"))).toBe(false);
  expect(unusedBody(MAP_ROWS, [], "2027-01-04", true)[0]).toStartWith("<!-- unused-parts test 2027-01-04: ");
});

test("part 5 runs on the first Monday of a month only, and the four-part check still passes with it (#1366)", () => {
  expect(["2027-01-04", "2027-02-01", "2027-03-01", "2026-12-07"].map(isFirstMonday)).toEqual([true, true, true, true]);
  expect(["2026-12-28", "2027-01-11", "2026-12-08"].map(isFirstMonday)).toEqual([false, false, false]);
  const four: Part[] = PARTS.map((title) => ({ title, body: ["x"] }));
  const c = compose("2027-01-04", [...four, { title: UNUSED_TITLE, body: unusedBody(MAP_ROWS, [], "2027-01-04", false) }], false, "w");
  expect(missing(c)).toEqual([]);
  expect(c).toContain("### 5. Newly unused parts");
});

test("a part name the marker cannot carry stops loudly (#1366)", () => {
  expect(() => unusedBody([{ kind: "scripts", name: "a,b.ts", runs: "0 in 30 d" }], [], "2027-01-04", false)).toThrow("cannot carry");
});

test("a first-Monday comment posted without its list gets part 5 re-run; one with its list, a test list or another week does not (#1366 review, code-2)", () => {
  const posted = "<!-- weekly-report 2027-01-04 -->\n## Weekly report, week of 2027-01-04\n### 5. Newly unused parts\n\nunavailable: claude -p /skill-doctor failed (exit 1): ";
  expect(needsUnusedRetry([posted], "2027-01-04")).toBe(true);
  expect(needsUnusedRetry([posted, "<!-- unused-parts test 2027-01-04: scripts:x.ts -->"], "2027-01-04")).toBe(true);
  expect(needsUnusedRetry([posted, "## part 5 (re-run)\n<!-- unused-parts 2027-01-04: scripts:x.ts -->"], "2027-01-04")).toBe(false);
  expect(needsUnusedRetry(["<!-- weekly-report test 2027-01-04 -->"], "2027-01-04")).toBe(false);
  expect(needsUnusedRetry(["<!-- weekly-report 2027-01-11 -->"], "2027-01-11")).toBe(false);
});

test("skills not counted (--no-claude) are said so and never listed (#1366 review, code-1)", () => {
  const rows = [{ kind: "skills-global", name: "yaarjoy-upstream-contrib", runs: "not counted" }, { kind: "scripts", name: "scripts/planted-unused.ts", runs: "0 in 30 d" }];
  const body = unusedBody(rows, [], "2027-01-04", true);
  expect(body[1]).toContain("Skills not counted");
  expect(body.join("\n")).not.toContain("yaarjoy-upstream-contrib");
});

test("a live run without Claude leaves part 5 out, so the re-run can post it; test and dry runs keep it (#1366 review 2)", () => {
  const live = { test: false, dry: false, useClaude: true, monthly: false };
  expect(wantsUnused("2027-01-04", live)).toBe(true);
  expect(wantsUnused("2027-01-04", { ...live, useClaude: false })).toBe(false);
  expect(wantsUnused("2027-01-04", { ...live, useClaude: false, test: true })).toBe(true);
  expect(wantsUnused("2026-12-28", { ...live, useClaude: false, dry: true, monthly: true })).toBe(true);
  expect(wantsUnused("2026-12-28", live)).toBe(false);
  const postedWithoutList = "<!-- weekly-report 2027-01-04 -->\n## Weekly report, week of 2027-01-04\n### 4. The yardstick\n\n| Measure |";
  expect(needsUnusedRetry([postedWithoutList], "2027-01-04")).toBe(true);
});
