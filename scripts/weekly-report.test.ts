import { test, expect } from "bun:test";
import { compose, costLine, doraLines, fold, repeats, istDate, marker, missing, mondayOf, PARTS, precision, precisionLines, sumWaits, type Part } from "./weekly-report";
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
