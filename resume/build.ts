// Compiles resume/template.tex into a one-page PDF via Tectonic.
//
// renderContentTex() and compile() are the seam issue #30 (render from real
// Portfolio data) builds on. Run directly, this file proves the toolchain
// end to end against a hardcoded fixture (issue #27) -- no Portfolio or
// selection-file involvement yet.
//
// Run: bun resume/build.ts
//
// Tectonic 0.17.0, invoked by full path (never relies on PATH):
//   C:\Users\navaneeth\AppData\Local\Programs\tectonic\tectonic.exe
// Bundle is pinned below and logged on every build. Fallback: if Tectonic is
// unavailable, MiKTeX can compile template.tex with the same four fonts
// copied into ./fonts/ (`pdflatex`/`xelatex` -- xelatex or lualatex is
// required for \usepackage{fontspec}); that path is not automated here.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HERE = import.meta.dir;
const TECTONIC = "C:/Users/navaneeth/AppData/Local/Programs/tectonic/tectonic.exe";
const TECTONIC_BUNDLE = "https://relay.fullyjustified.net/default_bundle_v33.tar";
const FONT_FILES = ["calibri", "calibrib", "calibrii", "calibriz"];

export interface EntryBlock {
  org: string;
  title: string;
  dates: string;
  bullets: string[];
}

export interface ResumeContent {
  person: { name: string; addressLine: string; contactLine: string; linkLine: string };
  experience?: EntryBlock[];
  projects?: EntryBlock[];
  education?: { school: string; degreeField: string; dates: string };
  positions?: EntryBlock[];
  extracurricular?: EntryBlock[];
  skills?: string[];
}

// The only place a raw string becomes TeX input. Single-pass so an escape's
// own output (e.g. the braces in \textbackslash{}) is never rescanned.
export function tex(s: string): string {
  return s.replace(/[\\&%$#_{}~^]/g, (ch) => {
    if (ch === "\\") return "\\textbackslash{}";
    if (ch === "~") return "\\textasciitilde{}";
    if (ch === "^") return "\\textasciicircum{}";
    return "\\" + ch;
  });
}

// Bullets stacked via \newline in a single table cell (issue #40) --
// visibly tighter than a real row per bullet, per the ported design.
function bulletCell(bullets: string[]): string {
  return bullets.map((b) => `\\TBul{${tex(b)}}`).join(" \\newline\n");
}

// Shape 1 (Experience, issue #40): one small bordered table per entry, a
// shaded header row (\SetRow{bg=gray!15} is a one-off tabularray command,
// not worth a template macro), then one row holding every bullet.
function expEntryTable(e: EntryBlock): string {
  return (
    `\\begin{tblr}{colspec={X[1,l,m]},hlines,vlines}\n` +
    `\\SetRow{bg=gray!15}\n` +
    `\\EntryHeaderSplit{${tex(e.org)}}{${tex(e.title)}}{${tex(e.dates)}} \\\\\n` +
    `${bulletCell(e.bullets)} \\\\\n` +
    `\\end{tblr}\n`
  );
}

// Shape 2 (Projects/Positions/Extracurricular, issue #40): one bordered
// table per SECTION, one row per entry -- label (org, bold + plain title
// suffix) / bullets / dates as three valign=m columns, 1:2:1 width ratio.
function mergedEntriesTable(entries: EntryBlock[]): string {
  const colspec = "X[1,c,m]X[2,l,m]X[1,c,m]";
  let out = `\\begin{tblr}{colspec={${colspec}},hlines,vlines}\n`;
  for (const e of entries) {
    out += `\\textbf{${tex(e.org)}}, ${tex(e.title)} & ${bulletCell(e.bullets)} & ${tex(e.dates)} \\\\\n`;
  }
  out += "\\end{tblr}\n";
  return out;
}

const SKILLS_GRID_COLUMNS = 4;

// Borderless word-bank grid (issue #39): skills flow row-major across
// SKILLS_GRID_COLUMNS equal-width columns, no headers. The last row is
// padded with empty cells so every row has the same column count.
function skillsGrid(skills: string[]): string {
  const colspec = "X[1,l,t]".repeat(SKILLS_GRID_COLUMNS);
  let out = `\\begin{tblr}{colspec={${colspec}}}\n`;
  for (let i = 0; i < skills.length; i += SKILLS_GRID_COLUMNS) {
    const row = skills.slice(i, i + SKILLS_GRID_COLUMNS);
    while (row.length < SKILLS_GRID_COLUMNS) row.push("");
    out += row.map((s) => (s ? `\\Skill{${tex(s)}}` : "")).join(" & ") + " \\\\\n";
  }
  out += "\\end{tblr}\n";
  return out;
}

// Builds content.tex: one *Block macro per included section. template.tex,
// not this function, fixes the order they render in -- a section is
// included here simply by defining its macro, omitted by leaving it out.
export function renderContentTex(content: ResumeContent): string {
  const p = content.person;
  let out = `\\newcommand{\\PersonBlock}{\\Person{${tex(p.name)}}{${tex(p.addressLine)}}{${tex(p.contactLine)}}{${tex(p.linkLine)}}}\n`;
  if (content.experience?.length)
    out += `\\newcommand{\\ExperienceBlock}{%\n${content.experience.map(expEntryTable).join("\\vspace{2pt}\n")}}\n`;
  if (content.projects?.length) out += `\\newcommand{\\ProjectsBlock}{%\n${mergedEntriesTable(content.projects)}}\n`;
  if (content.education) {
    const e = content.education;
    out += `\\newcommand{\\EducationBlock}{\\EduRow{${tex(e.school)}}{${tex(e.degreeField)}}{${tex(e.dates)}}}\n`;
  }
  if (content.positions?.length) out += `\\newcommand{\\PositionsBlock}{%\n${mergedEntriesTable(content.positions)}}\n`;
  if (content.extracurricular?.length)
    out += `\\newcommand{\\ExtracurricularBlock}{%\n${mergedEntriesTable(content.extracurricular)}}\n`;
  if (content.skills?.length) out += `\\newcommand{\\SkillsBlock}{%\n${skillsGrid(content.skills)}}\n`;
  return out;
}

export interface BuildResult {
  pdfPath: string;
  txtPath: string;
  pages: number;
  seconds: number;
  tectonicVersion: string;
  tectonicBundle: string;
}

// Copies the template and fonts into a fresh outDir, writes content.tex,
// compiles with Tectonic, and verifies the result is exactly one page.
// outDir is caller-owned scratch space; it is wiped at the start of every
// call, so each name should get its own subdirectory.
export function compile(content: ResumeContent, outDir: string, name: string): BuildResult {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "fonts"), { recursive: true });
  mkdirSync(join(outDir, "out"), { recursive: true });
  for (const f of FONT_FILES) copyFileSync(`C:/Windows/Fonts/${f}.ttf`, join(outDir, "fonts", `${f}.ttf`));
  copyFileSync(join(HERE, "template.tex"), join(outDir, "template.tex"));
  writeFileSync(join(outDir, "content.tex"), renderContentTex(content));

  const tectonicVersion = Bun.spawnSync([TECTONIC, "--version"]).stdout.toString().trim();

  const t0 = Date.now();
  const r = Bun.spawnSync(
    [TECTONIC, "-X", "compile", "template.tex", "--outdir", "out", "--bundle", TECTONIC_BUNDLE, "-C"],
    { cwd: outDir }
  );
  const seconds = (Date.now() - t0) / 1000;
  console.log(`tectonic ${tectonicVersion} | bundle ${TECTONIC_BUNDLE} | ${seconds.toFixed(1)}s`);
  if (r.exitCode !== 0) throw new Error(`tectonic compile failed:\n${r.stderr.toString()}`);

  const pdfPath = join(outDir, `${name}.pdf`);
  copyFileSync(join(outDir, "out", "template.pdf"), pdfPath);

  const txtPath = join(outDir, `${name}.txt`);
  const pt = Bun.spawnSync(["pdftotext", "-raw", pdfPath, txtPath]);
  if (pt.exitCode !== 0) throw new Error(`pdftotext failed:\n${pt.stderr.toString()}`);
  const pages = readFileSync(txtPath, "utf8").split("\f").length - 1;

  return { pdfPath, txtPath, pages, seconds, tectonicVersion, tectonicBundle: TECTONIC_BUNDLE };
}

export const FIXTURE: ResumeContent = {
  person: {
    name: "Jane Fixture",
    addressLine: "Bengaluru, India",
    contactLine: "jane@example.com | +91 90000 00000",
    linkLine: "linkedin.com/in/janefixture",
  },
  experience: [
    {
      org: "Fixture Corp",
      title: "Senior Engineer",
      dates: "Jan 2023 - Present",
      bullets: [
        "Built a fixture pipeline to prove the resume build toolchain end to end.",
        "Cut fixture build time from 40s to 12s by pinning the Tectonic bundle.",
      ],
    },
    {
      org: "Prior Fixture Inc",
      title: "Engineer",
      dates: "Jun 2021 - Dec 2022",
      bullets: ["Wrote a throwaway service to exercise the Entry macro with a second employer."],
    },
  ],
  projects: [
    {
      org: "Fixture Project",
      title: "Template proof",
      dates: "2023",
      bullets: ["Built a throwaway LaTeX fixture to exercise every section macro."],
    },
  ],
  education: {
    school: "Fixture Institute of Technology",
    degreeField: "B.Tech, Computer Science",
    dates: "2019 - 2023",
  },
  positions: [
    {
      org: "Fixture Society",
      title: "Coordinator",
      dates: "2022",
      bullets: ["Ran a fixture event end to end."],
    },
  ],
  extracurricular: [
    {
      org: "Fixture Club",
      title: "Member",
      dates: "2021 - 2023",
      bullets: ["Organised a fixture workshop series."],
    },
  ],
  skills: ["TypeScript", "SQL", "LaTeX", "Bun"],
};

if (import.meta.main) {
  const outDir = join(HERE, "build", "fixture");
  const result = compile(FIXTURE, outDir, "fixture");
  console.log(`built ${result.pdfPath} | pages=${result.pages}`);
  if (result.pages !== 1) {
    console.error(`FAILED: expected exactly 1 page, got ${result.pages}`);
    process.exit(1);
  }
}
