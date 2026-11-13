// Tests for resume/parse-check.ts. parseFindings() is checked on synthetic
// readings, each shaped like a defect seen in Base Resume v3 (2026-09-29);
// the last tests read a real compiled Resume with every reader.
import { test, expect, afterAll } from "bun:test";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseFindings, verifyParse, sharedVenv, type Reading } from "./parse-check";
import { compile, FIXTURE, type ResumeContent } from "./build";
import { needsTectonic } from "./needs-tectonic";

const SCRATCH = join(tmpdir(), "navigator-parse-test");
afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));

const CONTENT: ResumeContent = {
  person: { name: "Jane", location: "Pune, India", email: "jane@example.com", phone: "+91 90000 00000", profiles: [] },
  sections: [
    { type: "experience", entries: [{ org: "Fixture Corp", title: "Engineer", dates: "Jan 2023 - Present", bullets: [{ text: "Built a pipeline for 150 performers.", facts: [1] }] }] },
    { type: "education", entries: [{ school: "Fixture Institute", location: "India", degreeField: "B.Tech, CS", dates: "2019 - 2023", facts: [2] }] },
    { type: "skills", groups: [{ label: "Data", kind: "skill", items: ["SQL", "Python"] }] },
  ],
};

// A reading every check passes.
const GOOD = [
  "Jane",
  "Pune, India | jane@example.com | +91 90000 00000",
  "EXPERIENCE",
  "Fixture Corp | Engineer Jan 2023 - Present",
  "• Built a pipeline for 150",
  "performers.",
  "EDUCATION",
  "Fixture Institute | India",
  "2019 - 2023",
  "B.Tech, CS",
  "SKILLS",
  "Data: SQL, Python",
];
const reading = (lines: string[], name = "r"): Reading[] => [{ name, lines }];
const swap = (from: string, to: string[]) => GOOD.flatMap((l) => (l === from ? to : [l]));

test("a reading that keeps every heading, entry, contact detail and text whole raises nothing", () => {
  expect(parseFindings(CONTENT, reading(GOOD))).toEqual([]);
});

test("a non-standard or run-together heading is a parse-heading finding", () => {
  const f = parseFindings(CONTENT, reading(swap("SKILLS", []).map((l) => (l.startsWith("Data:") ? "SKILLS Data: SQL, Python" : l))));
  expect(f.map((x) => [x.check, x.where])).toEqual([["parse-heading", "SKILLS"]]);
});

test("a heading docling doesn't label as a section header is a parse-heading finding", () => {
  const f = parseFindings(CONTENT, [{ name: "docling", lines: GOOD, headings: ["EXPERIENCE", "EDUCATION"] }]);
  expect(f).toEqual([{ check: "parse-heading", where: "SKILLS", message: "docling: the heading isn't labelled as a section header" }]);
});

test("dates split from their entry, or org and title read as separate lines, are parse-entry findings", () => {
  const detached = swap("Fixture Institute | India", ["Fixture Institute | India", "B.Tech, CS"]).filter((l, i, a) => !(l === "B.Tech, CS" && a.indexOf(l) !== i));
  const split = swap("Fixture Corp | Engineer Jan 2023 - Present", ["Fixture Corp", "Engineer", "Jan 2023 - Present"]);
  expect(parseFindings(CONTENT, reading(detached)).map((x) => x.check + " " + x.where)).toEqual(["parse-entry education: Fixture Institute"]);
  expect(parseFindings(CONTENT, reading(split)).map((x) => x.check + " " + x.where)).toEqual(["parse-entry experience: Fixture Corp"]);
});

test("an Entry's short-address link read just before its dates counts as its dates", () => {
  const content: ResumeContent = { ...CONTENT, sections: [{ type: "projects", entries: [{ org: "Rebuild", title: "Solo", dates: "2026", link: "https://github.com/x/r", bullets: [{ text: "Built it.", facts: [1] }] }] }] };
  expect(parseFindings(content, reading(["jane@example.com Pune, India +91 90000 00000", "PROJECTS AND PAPERS", "Rebuild | Solo", "github.com/x/r 2026", "• Built it."]))).toEqual([]);
});

test("a contact line whose words run together is a parse-contact finding for each detail", () => {
  const f = parseFindings(CONTENT, reading(swap("Pune, India | jane@example.com | +91 90000 00000", ["Pune,India|jane@example.com|+919000000000"])));
  expect(f.map((x) => x.where)).toEqual(["email", "phone", "location"]);
});

test("a hyphenated break, or a grid read column by column, is a parse-text finding", () => {
  const hyphen = swap("performers.", ["per-", "formers."]).map((l) => (l === "• Built a pipeline for 150" ? "• Built a pipeline for 150" : l));
  expect(parseFindings(CONTENT, reading(hyphen)).map((x) => x.where)).toEqual(["experience: Fixture Corp, bullet 1"]);
  const grid = swap("Data: SQL, Python", ["Data: SQL,", "Python"]).map((l) => (l === "Python" ? "Pipedrive Python" : l));
  expect(parseFindings(CONTENT, reading(grid)).map((x) => x.where)).toEqual(["skills: Data"]);
});

test("typographic quotes and extra spaces don't count as a difference", () => {
  const content: ResumeContent = { ...CONTENT, sections: [{ type: "summary", claim: { text: "Built the CEO's rules into a CRM.", facts: [1] } }] };
  expect(parseFindings(content, reading(["jane@example.com", "SUMMARY", "Built   the CEO’s rules", "into a CRM."])).filter((x) => x.check === "parse-text")).toEqual([]);
});

needsTectonic("a compiled Resume reads back whole in every Xpdf mode and in pdfplumber", () => {
  const result = compile(FIXTURE, SCRATCH, "parse");
  expect(verifyParse(FIXTURE, result.pdfPath)).toEqual([]);
}, 120_000);

needsTectonic("a compiled Resume reads back whole in docling's layout model", () => {
  const result = compile(FIXTURE, join(SCRATCH, "docling"), "parse-docling");
  expect(verifyParse(FIXTURE, result.pdfPath, { docling: true }).filter((f) => f.message.startsWith("docling"))).toEqual([]);
}, 300_000);

test("sharedVenv points every worktree at the main folder's parse-check env (#839)", () => {
  const venv = sharedVenv();
  expect(venv).toBeDefined();
  expect(venv!.endsWith("/tools/parse-check/.venv")).toBe(true);
  expect(venv!.includes("/.claude/worktrees/")).toBe(false);
});
