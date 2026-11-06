// Tests for scripts/documents/review-report.ts: the graded Resume review (#808).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { COST, RULES, bandOf, sameLine, keywordMatch, keywordScore, mergeRuns, parseReport, score, topProblems } from "./review-report";

const REPORT = (extra = "") => `Six-second read: an early-career GTM engineer.

Flags
- U1 | "Built the lead-enrichment, CRM and sales-reporting systems" | names three things built
- O1 · D2 | "Built BI dashboards and funnel reports" | no result; three metrics
${extra}
Missing results (O1)
- "Modeled the cost floor for 4 Amazon pack sizes" | what the price did

Mentions
- D5 | bullet count fine

Passed: C1, C2, P2`;

describe("parseReport", () => {
  test("reads the agent's layout: flags, a flag naming two rules, missing results as O1, passed", () => {
    const r = parseReport(REPORT());
    expect(r.sixSecond).toBe("an early-career GTM engineer.");
    expect(r.flags.map((f) => `${f.rule} ${f.line}`)).toEqual([
      "U1 Built the lead-enrichment, CRM and sales-reporting systems",
      "O1 Built BI dashboards and funnel reports",
      "D2 Built BI dashboards and funnel reports",
      "O1 Modeled the cost floor for 4 Amazon pack sizes",
    ]);
    expect(r.passed).toEqual(["C1", "C2", "P2"]);
  });
  test("a section of none reads as empty, mentions never count", () => {
    const r = parseReport("Six-second read: x\n\nFlags\n- none\n\nMentions\n- D5 | crowded\n\nPassed: U1");
    expect(r.flags).toEqual([]);
  });
});

describe("mergeRuns", () => {
  test("steady at 2 of 3; quotes of different lengths are one line; most serious first", () => {
    const a = parseReport(REPORT("- D1 | \"With 1 other intern, pitched 150 accounts\" | qualifier cut"));
    const b = parseReport(REPORT().replace('"Built BI dashboards and funnel reports"', '"Built BI dashboards and funnel reports in Pipedrive Insights"'));
    const c = parseReport("Six-second read: x\n\nFlags\n- U1 | \"Built the lead-enrichment, CRM and sales-reporting systems\" | three\n\nPassed: none");
    const found = mergeRuns([a, b, c]);
    expect(found[0]).toMatchObject({ rule: "D1", tag: "fatal", holds: 1, steady: false });
    const u1 = found.find((f) => f.rule === "U1")!;
    expect(u1).toMatchObject({ holds: 3, steady: true });
    const o1 = found.find((f) => f.rule === "O1" && f.line.startsWith("Built BI"))!;
    expect(o1).toMatchObject({ holds: 2, steady: true, line: "Built BI dashboards and funnel reports in Pipedrive Insights" });
    expect(found.find((f) => f.rule === "O1" && f.line.startsWith("Modeled"))!.holds).toBe(2);
  });
  test("a rule id the bar doesn't hold is left out", () => {
    expect(mergeRuns([parseReport("Flags\n- Z9 | \"some line here at length\" | x")])).toEqual([]);
  });
});

describe("keyword match", () => {
  const map = [
    { requirement: "crm-admin: run the CRM", verdict: "direct", facts: [1, 2] },
    { requirement: "funnel-analysis: read the funnel", verdict: "direct", facts: [3] },
    { requirement: "build-vs-buy: choose tools", verdict: "gap", facts: [] },
  ];
  const list = [
    { need: "crm-admin", count: 12 },
    { need: "funnel-analysis", count: 9 },
    { need: "build-vs-buy", count: 3 },
    { need: "years", count: 17 },
  ];
  test("shown, backed not shown, not backed, not mapped", () => {
    const rows = keywordMatch(list, 25, map, new Set([2]));
    expect(rows.map((r) => [r.need, r.state, r.cited])).toEqual([
      ["crm-admin", "shown", [2]],
      ["funnel-analysis", "backed, not shown", []],
      ["build-vs-buy", "not backed", []],
      ["years", "not mapped", []],
    ]);
    // 12 shown + 9/3 backed, out of 41 asked
    expect(keywordScore(rows)).toBe(Math.round((100 * (12 + 3)) / 41));
  });
});

describe("score", () => {
  test("steady flags cost their part by tag; a part whose runs spread past a band is unsure", () => {
    const flagged = parseReport("Flags\n- D1 | \"With 1 other intern, pitched 150 accounts\" | cut\n- O1 | \"Built BI dashboards and funnel reports\" | none\n");
    const clean = parseReport("Flags\n- O1 | \"Built BI dashboards and funnel reports\" | none\n");
    const runs = [flagged, flagged, clean];
    const s = score(runs, mergeRuns(runs), 80);
    const part = (id: string) => s.parts.find((p) => p.id === id)!;
    expect(part("proof")).toMatchObject({ score: 100 - COST.fatal, runScores: [55, 55, 100], unsure: true, band: "weak" });
    expect(part("achievement")).toMatchObject({ score: 100 - COST.costly, unsure: false, band: "good" });
    expect(part("keywords").score).toBe(80);
    expect(s.total).toBe(Math.round((88 * 30 + 55 * 25 + 80 * 25 + 100 * 20) / 100));
  });
  test("one fatal flag alone puts its part below 60", () => {
    expect(bandOf(100 - COST.fatal).name).toBe("weak");
  });
});

test("topProblems: steady only, each with its fix", () => {
  const runs = [parseReport(REPORT()), parseReport(REPORT())];
  const found = mergeRuns(runs);
  const top = topProblems(found, [{ key: found[0].key, before: "x", after: "y", why: "z", facts: [] }]);
  expect(top.every((t) => t.steady)).toBe(true);
  expect(top[0].fix?.after).toBe("y");
  expect(top.slice(1).every((t) => t.fix === null)).toBe(true);
});

test("every rule id the Quality bar defines has a tag, and every tagged id is in the bar", () => {
  const bar = readFileSync(join(import.meta.dir, "..", "..", ".claude", "skills", "yaarjoy-navi-write", "quality-bar.md"), "utf8");
  const defined = new Set([...bar.matchAll(/^(?:- )?\*\*([A-Z]\d{1,2})\./gm)].map((m) => m[1]));
  const pageRules = [...defined].filter((id) => id !== "B7"); // B7 is a process rule, no page effect (#747)
  expect(pageRules.filter((id) => !RULES[id])).toEqual([]);
  expect(Object.keys(RULES).filter((id) => !defined.has(id))).toEqual([]);
});

test("sameLine: a quote shortened with ..., a fragment, and the same opening are one line; other bullets are not", () => {
  const full = "Ran most outbound for the reps from their own mailboxes through the Pipedrive and Azure APIs, timed to buying signals; drew external replies on 61 of 132 threads";
  expect(sameLine("Ran most outbound for the reps from their own mailboxes ... drew external replies on 61 of 132 threads", full)).toBe(true);
  expect(sameLine("Ran most outbound for the reps from their own mailboxes through the Pipedrive and Azure APIs ... an estimated 3", "Ran most outbound for the reps from their own mailboxes through the Pipedrive and Azure APIs, timed ... threads")).toBe(true);
  expect(sameLine("timed to buying signals; drew external replies", full)).toBe(true);
  expect(sameLine("Built BI dashboards and funnel reports in Pipedrive Insights", "Built the Amazon catalogue end to end")).toBe(false);
  expect(sameLine("Ran most outbound for the reps", "through the Pipedrive and Azure APIs")).toBe(false);
});
