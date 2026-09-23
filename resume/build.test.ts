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

test("renderContentTex renders each Experience entry as its own bordered table with a shaded header", () => {
  const out = renderContentTex({
    person: { name: "A", addressLine: "", contactLine: "", linkLine: "" },
    experience: [
      { org: "Co A", title: "Eng", dates: "2020", bullets: ["did a thing", "did another"] },
      { org: "Co B", title: "Lead", dates: "2021", bullets: ["led a thing"] },
    ],
  });
  expect(out).toContain("\\begin{tblr}{colspec={X[1,l,m]},hlines,vlines}");
  expect(out).toContain("\\SetRow{bg=gray!15}");
  expect(out).toContain("\\EntryHeaderSplit{Co A}{Eng}{2020}");
  expect(out).toContain("\\TBul{did a thing} \\newline\n\\TBul{did another}");
  expect(out.match(/\\begin\{tblr\}/g)?.length).toBe(2);
  expect(out).not.toContain("\\begin{itemize}");
  expect(out).not.toContain("\\Entry{");
});

test("renderContentTex renders Projects/Positions/Extracurricular as rows of one shared table", () => {
  const out = renderContentTex({
    person: { name: "A", addressLine: "", contactLine: "", linkLine: "" },
    projects: [
      { org: "Proj A", title: "Solo", dates: "2022", bullets: ["shipped it"] },
      { org: "Proj B", title: "Team", dates: "2023", bullets: ["shipped it too"] },
    ],
  });
  expect(out).toContain("\\begin{tblr}{colspec={X[1,c,m]X[2,l,m]X[1,c,m]},hlines,vlines}");
  expect(out).toContain("\\textbf{Proj A}, Solo & \\TBul{shipped it} & 2022 \\\\");
  expect(out).toContain("\\textbf{Proj B}, Team & \\TBul{shipped it too} & 2023 \\\\");
  expect(out.match(/\\begin\{tblr\}/g)?.length).toBe(1);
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

test("a Bullet long enough to wrap onto a second line still compiles to exactly one page", () => {
  const withWrappedBullet: ResumeContent = {
    ...FIXTURE,
    experience: [
      {
        ...FIXTURE.experience![0],
        bullets: [
          "Led a cross-functional initiative spanning three time zones to migrate the entire legacy billing pipeline onto a new event-driven architecture, cutting reconciliation errors by eighteen percent within the first full quarter after rollout.",
          FIXTURE.experience![0].bullets[1],
        ],
      },
      FIXTURE.experience![1],
    ],
  };
  const result = compile(withWrappedBullet, join(SCRATCH, "wrapped-bullet"), "wrapped-bullet-test");
  expect(result.pages).toBe(1);
}, 30_000);

test("omitting a section from the fixture drops it from the rendered PDF", () => {
  const { skills, ...withoutSkills } = FIXTURE;
  const result = compile(withoutSkills, join(SCRATCH, "no-skills"), "no-skills-test");
  expect(result.pages).toBe(1);
  const text = readFileSync(result.txtPath, "utf8");
  expect(text).not.toContain("SKILLS");
  expect(text).toContain("EXPERIENCE");
}, 30_000);
