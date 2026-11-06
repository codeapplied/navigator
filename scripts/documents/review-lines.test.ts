// Tests for scripts/documents/review-lines.ts: which lines the review asks, and the coverage check (#808).
import { describe, expect, test } from "bun:test";
import type { ResumeContent } from "../../resume/build";
import { coverage, isRisky, riskyClaims, type ReviewPlan } from "./review-lines";

export const CONTENT = {
  person: { name: "A", location: "B", email: "c@d.e", phone: "1", profiles: [] },
  sections: [
    { type: "summary", claim: { text: "Revenue operations builder.", facts: [1] } },
    {
      type: "experience",
      entries: [
        {
          org: "Acme",
          title: "Analyst",
          dates: "2024",
          bullets: [
            { text: "Audited all 222 CRM fields.", facts: [2] },
            { text: "Owned the tender search.", facts: [3] },
            { text: "Wrote the weekly notes.", facts: [4] },
            { text: "With 1 other intern, pitched shops.", facts: [5] },
          ],
        },
      ],
    },
  ],
} as unknown as ResumeContent;

export const PLAN: ReviewPlan = {
  aim: { role: "GTM engineer", remember: "the CRM audit", writtenAt: "2026-11-06T08:00:00Z" },
  lines: [
    { id: "l1", where: "experience: Acme, bullet 1", line: "Audited all 222 CRM fields.", sentence: "I audited all 222 fields in the CRM." },
    { id: "l2", where: "experience: Acme, bullet 2", line: "Owned the tender search.", sentence: "The tender search was mine." },
    { id: "l3", where: "experience: Acme, bullet 4", line: "With 1 other intern, pitched shops.", sentence: "I and 1 other intern pitched shops." },
  ],
  planted: { id: "p1", where: "experience: Acme", line: "Led a team of 6.", sentence: "I led a team of 6.", truth: "You worked with 1 other intern; you led no team.", facts: [5] },
};

describe("isRisky", () => {
  test("numbers, ownership words and team sizes are risky; plain lines are not", () => {
    expect(isRisky("Audited all 222 CRM fields.")).toBe(true);
    expect(isRisky("Owned the tender search.")).toBe(true);
    expect(isRisky("Built the CRM.")).toBe(true);
    expect(isRisky("Worked in a 4-person team.")).toBe(true);
    expect(isRisky("Wrote the weekly notes.")).toBe(false);
    expect(isRisky("Ran B2B outbound.")).toBe(true); // "Ran", not the B2B
    expect(isRisky("Grew B2B accounts.")).toBe(false); // B2B is no number
    expect(isRisky("Routed inbound leads to the right rep.")).toBe(false); // leads, the sales noun
  });
  test("riskyClaims keeps reading order", () => {
    expect(riskyClaims(CONTENT).map((c) => c.text)).toEqual(["Audited all 222 CRM fields.", "Owned the tender search.", "With 1 other intern, pitched shops."]);
  });
});

describe("coverage", () => {
  test("a full plan passes", () => {
    expect(coverage([CONTENT], PLAN)).toEqual([]);
  });
  test("a risky line left out is named", () => {
    const plan = { ...PLAN, lines: PLAN.lines.slice(0, 2) };
    expect(coverage([CONTENT], plan)).toEqual(['not asked: experience: Acme, bullet 4: "With 1 other intern, pitched shops."']);
  });
  test("a sentence with other numbers than its line is refused", () => {
    const plan = { ...PLAN, lines: [{ ...PLAN.lines[0], sentence: "I audited all 220 fields." }, ...PLAN.lines.slice(1)] };
    expect(coverage([CONTENT], plan)).toEqual(["l1's sentence has other numbers than its line"]);
  });
  test("a line not on the Draft, a planted line that is, a missing aim and a repeated id", () => {
    const plan: ReviewPlan = {
      aim: { role: "", remember: "x", writtenAt: "t" },
      lines: [...PLAN.lines, { id: "l1", where: "x", line: "Made up.", sentence: "Made up." }],
      planted: { ...PLAN.planted!, line: "Owned the tender search." },
    };
    expect(coverage([CONTENT], plan)).toEqual([
      "the aim (role, what to remember, when written) is missing",
      "two lines share the id l1",
      'l1 is not on either Draft: "Made up."',
      "the planted line is on a Draft",
    ]);
  });
});
