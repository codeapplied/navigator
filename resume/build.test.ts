// Tests for resume/build.ts. renderContentTex() is checked as a pure
// function (fast); the compile() test actually invokes Tectonic, proving
// the toolchain end to end per issue #27 -- it is the slow one.
import { test, expect, afterAll } from "bun:test";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { compile, renderContentTex, tex, FIXTURE, type ResumeContent } from "./build";

const SCRATCH = join(import.meta.dir, "build", "test-scratch");
afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));

test("tex() escapes LaTeX special characters", () => {
  expect(tex("100% & $5 #1 _a {b} ~c ^d \\e")).toBe(
    "100\\% \\& \\$5 \\#1 \\_a \\{b\\} \\textasciitilde{}c \\textasciicircum{}d \\textbackslash{}e"
  );
});

test("renderContentTex defines a *Block macro only for included sections", () => {
  const content: ResumeContent = {
    person: { name: "A", addressLine: "", contactLine: "", linkLine: "" },
    experience: [{ org: "Co", title: "Eng", dates: "2020", bullets: ["did a thing"] }],
  };
  const out = renderContentTex(content);
  expect(out).toContain("\\newcommand{\\PersonBlock}");
  expect(out).toContain("\\newcommand{\\ExperienceBlock}");
  expect(out).not.toContain("ProjectsBlock");
  expect(out).not.toContain("EducationBlock");
  expect(out).not.toContain("PositionsBlock");
  expect(out).not.toContain("ExtracurricularBlock");
  expect(out).not.toContain("SkillsBlock");
});

test("renderContentTex renders Skills as a borderless tblr grid, not a list", () => {
  const out = renderContentTex({
    person: { name: "A", addressLine: "", contactLine: "", linkLine: "" },
    skills: ["Go", "SQL", "LaTeX"],
  });
  expect(out).toContain("\\newcommand{\\SkillsBlock}{%\n\\begin{tblr}");
  expect(out).toContain("\\Skill{Go} & \\Skill{SQL} & \\Skill{LaTeX} & ");
  expect(out).not.toContain("\\begin{itemize}");
});

test("renderContentTex pads the last Skills row to a full row of columns", () => {
  const out = renderContentTex({
    person: { name: "A", addressLine: "", contactLine: "", linkLine: "" },
    skills: ["Go", "SQL", "LaTeX", "Bun", "Zig"],
  });
  expect(out).toContain("\\Skill{Go} & \\Skill{SQL} & \\Skill{LaTeX} & \\Skill{Bun} \\\\");
  expect(out).toContain("\\Skill{Zig} &  &  &  \\\\");
});

test("renderContentTex renders Education as an EduRow, not the Entry style", () => {
  const out = renderContentTex({
    person: { name: "A", addressLine: "", contactLine: "", linkLine: "" },
    education: { school: "Fixture U", degreeField: "B.Tech, CS", dates: "2019 - 2023" },
  });
  expect(out).toContain("\\newcommand{\\EducationBlock}{\\EduRow{Fixture U}{B.Tech, CS}{2019 - 2023}}");
});

test("compiling the hardcoded fixture through Tectonic produces a one-page PDF with every section", () => {
  const result = compile(FIXTURE, SCRATCH, "fixture-test");
  expect(existsSync(result.pdfPath)).toBe(true);
  expect(result.pages).toBe(1);
  expect(result.tectonicVersion).toContain("0.17.0");
  expect(result.tectonicBundle).toContain("default_bundle_v33");

  const text = readFileSync(result.txtPath, "utf8");
  for (const heading of [
    "EXPERIENCE",
    "PROJECTS AND PAPERS",
    "ACADEMIC QUALIFICATIONS",
    "POSITIONS OF RESPONSIBILITY",
    "SKILLS",
  ]) {
    expect(text).toContain(heading);
  }
  // Fixed order: Experience before Education before Skills.
  expect(text.indexOf("EXPERIENCE")).toBeLessThan(text.indexOf("ACADEMIC QUALIFICATIONS"));
  expect(text.indexOf("ACADEMIC QUALIFICATIONS")).toBeLessThan(text.indexOf("SKILLS"));
}, 30_000);

test("omitting a section from the fixture drops it from the rendered PDF", () => {
  const { skills, ...withoutSkills } = FIXTURE;
  const result = compile(withoutSkills, join(SCRATCH, "no-skills"), "no-skills-test");
  expect(result.pages).toBe(1);
  const text = readFileSync(result.txtPath, "utf8");
  expect(text).not.toContain("SKILLS");
  expect(text).toContain("EXPERIENCE");
}, 30_000);
