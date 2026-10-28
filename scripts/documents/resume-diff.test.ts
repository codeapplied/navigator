import { test, expect } from "bun:test";
import type { ResumeContent } from "../../resume/build";
import { resumeChanges, wordDiff } from "./resume-diff";

const person = { name: "N", location: "L", email: "e", phone: "p", profiles: [] };
const resume = (bullets: { text: string; facts: number[] }[], summary = "Builder.", skills = ["Clay", "Hunter"]): ResumeContent => ({
  person,
  sections: [
    { type: "summary", claim: { text: summary, facts: [1] } },
    { type: "experience", entries: [{ org: "Acme", title: "Engineer", dates: "2026", bullets }] },
    { type: "skills", groups: [{ label: "Tools", items: skills }] },
  ],
});
const a = { text: "Enriched 10 contacts", facts: [10, 11] };
const b = { text: "Cleaned the CRM", facts: [20] };
const c = { text: "Wrote a report", facts: [30] };

test("an unchanged Resume has no changes", () => {
  expect(resumeChanges(resume([a, b, c]), resume([a, b, c]))).toEqual([]);
});

test("a reworded Bullet pairs with its old self by the Facts it cites", () => {
  const after = resume([{ text: "Enriched 10 decision-maker contacts", facts: [11, 12] }, b, c]);
  expect(resumeChanges(resume([a, b, c]), after)).toEqual([
    { group: "Acme", kind: "changed", before: { pos: 1, text: a.text }, after: { pos: 1, text: "Enriched 10 decision-maker contacts" } },
  ]);
});

test("a reorder shows each Bullet that moved, with its old and new number", () => {
  const ch = resumeChanges(resume([a, b, c]), resume([c, a, b]));
  expect(ch.map((x) => [x.kind, x.before?.pos, x.after?.pos])).toEqual([["moved", 3, 1], ["moved", 1, 2], ["moved", 2, 3]]);
});

test("a cut Bullet shows as removed and a new one as added", () => {
  const d = { text: "Built a dashboard", facts: [40] };
  const ch = resumeChanges(resume([a, b, c]), resume([a, b, d]));
  expect(ch).toEqual([
    { group: "Acme", kind: "added", after: { pos: 3, text: d.text } },
    { group: "Acme", kind: "removed", before: { pos: 3, text: c.text } },
  ]);
});

test("the Summary and a Skills line pair by their place, whatever they cite", () => {
  const ch = resumeChanges(resume([a], "Builder."), resume([a], "GTM builder.", ["Clay"]));
  expect(ch.map((x) => [x.group, x.kind, x.after?.text])).toEqual([["Summary", "changed", "GTM builder."], ["Skills", "changed", "Tools: Clay"]]);
});

test("wordDiff marks only the words each side lacks, escaped", () => {
  expect(wordDiff("the outreach led to 3 demos", "the emails led to 3 <demo> sessions")).toEqual({
    before: "the <del>outreach</del> led to 3 <del>demos</del>",
    after: "the <ins>emails</ins> led to 3 <ins>&lt;demo&gt;</ins> <ins>sessions</ins>",
  });
});

test("a Bullet that only shifted up because one above it was cut has not moved", () => {
  expect(resumeChanges(resume([a, b, c]), resume([a, c])).map((x) => x.kind)).toEqual(["removed"]);
});
