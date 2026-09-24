# Resume Rendering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render a Resume from any Selection of the nine Section types, in the order the Selection picks. Put the profile links in the contact line and the Artifact links inline as `[URL]`, refuse to finalize a Resume longer than one page, and add a report-only `verify` script that checks a finished Resume against the Facts it cites.

**Architecture:**
- **`resume/template.tex`** gets one macro per Section type. Each macro is the only place that Section's title lives. `content.tex` now defines a `\ResumeBody` that calls those macros in the Selection's order, replacing the six fixed `\ifcsname` blocks.
- **`resume/build.ts`**:
  - `ResumeContent` becomes `{ person, sections: Section[] }`, a discriminated union over the nine types.
  - Every claim carries the Fact ids it cites, as `Claim = { text, facts }`. The render ignores them and `verify` reads them.
  - `compile()` also saves the Selection as JSON and reads the PDF's page count, overflow and link targets.
  - The new `finalize()` is where the one-page rule (a Fit rule) is enforced.
- **`resume/verify.ts`** (new) reads `builder_*` views only. It returns a list of findings and never throws on one. Its CLI always exits 0 after a report.

**Tech Stack:** Bun, `bun:sqlite`, `bun:test`, Tectonic 0.17.0 (XeTeX, bundle v33), `hyperref`, `pdftotext`, `node:zlib` (for reading link targets out of the PDF).

**Spec:** `docs/superpowers/specs/2026-09-24-resume-builder-retrofit.md`, decisions 5–8 and 17 (and 9 for which links are allowed). Plans 1 and 2 are merged. This plan builds on the schema they left: `builder_linkable_artifact`, `builder_skill`, `builder_claim_limit(.pattern)`, `builder_fact_number`, `builder_fact_experience`.

## Global Constraints

- Run from `F:\navigator` (bash `/f/navigator`). Tests: `bun test scripts/ resume/`. The compile tests invoke Tectonic and take several seconds each.
- Tectonic stays at `C:/Users/navaneeth/AppData/Local/Programs/tectonic/tectonic.exe` with bundle `https://relay.fullyjustified.net/default_bundle_v33.tar`. The template keeps its 10pt type and 0.5in margin.
- Code under `resume/` reads `portfolio.db` only through `builder_*` views, never a base table (`resume/access-contract.ts`).
- **Every Resume is one page** (decision 5), job-targeted and standalone alike. That is a Fit rule, so `finalize()` enforces it. Nothing else in this plan blocks.
- **`verify` is report-only** (decision 17). No function throws because of a finding, and the CLI exits 0 whenever it produced a report.
- **Section types** (decision 6), in this plan's keys and printed titles:
  - `summary` SUMMARY
  - `experience` EXPERIENCE
  - `projects` PROJECTS AND PAPERS
  - `education` ACADEMIC QUALIFICATIONS
  - `positions` POSITIONS OF RESPONSIBILITY
  - `extracurricular` EXTRA-CURRICULAR ACHIEVEMENTS
  - `skills` SKILLS
  - `tools` TOOLS
  - `certifications` CERTIFICATIONS
  - There is no Links Section.
- **Links** (decisions 8, 9):
  - LinkedIn and GitHub profile links go in the contact line.
  - An Artifact link is a hyperlinked `[URL]` next to the Entry or Bullet it proves.
  - A Resume links only rows of `builder_linkable_artifact`. `verify` reports any other link.
- A URL placed in `\href` inside a macro body must have `&`, `#`, `%` and `_` backslash-escaped. A raw `_` fails the compile with `Missing $ inserted`. Measured on 2026-09-24 against the built PDF's link targets.
- Before editing `resume/README.md`, `CLAUDE.md` or `docs/agents/resume-curation.md` (Task 5), load `mattpocock-skills:writing-for-agents`.
- Work on a branch `resume-rendering` in the main working directory. The job seeker's uncommitted files stay unstaged: `data/navigator.db`, `docs/agents/resume-authoring.md`, `docs/agents/resume-curation.md`, `docs/resume-log.md`, `docs/adr/0003-*.md` and `data/resumes/*`. **Task 5 edits `docs/agents/resume-curation.md`.** Before Task 5, ask the job seeker to commit their own edits to it, so this plan's commit carries only its own change.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A link URL containing `&`, `#`, `%` or `_`** must reach the PDF as exactly that URL, not break the compile or get mangled. Pinned in Task 2 by reading the built PDF's link targets.
2. **A contact line carrying both profile links** must stay on one line, not wrap and cost a line of the page. Pinned in Task 2 with a fixture line about 10 characters longer than the job seeker's real one.
3. **A build that runs onto a second page** must never become a Resume in `data/resumes/`. `finalize()` throws and copies nothing. Pinned in Task 2.
4. **Digits inside words** (`B2B`, `3D`, `12th`) must not be reported as unmatched numbers. `₹3 lakh` must match a stored `300000`. Pinned in Task 3.
5. **A Claim limit on another Experience** must not fire on a claim that doesn't cite it, and a prose limit shared by many claims is listed once, not once per claim. Pinned in Task 4.

---

### Task 1: Section types in the Selection's order, contact-line links, inline `[URL]`

**Files:**
- Modify: `resume/template.tex` (the `\Person` macro, new `\LinkTag`, `\CertRow` and Section macros, and the document body)
- Modify: `resume/build.ts` (types, render functions, `FIXTURE`; `compile()` unchanged in this task)
- Modify: `resume/citation-checklist.ts:50-51` (one comment)
- Test: `resume/build.test.ts` (rewritten)

**Interfaces:**
- Produces (all exported from `resume/build.ts`):
  - `interface Claim { text: string; facts: number[] }`
  - `interface Bullet extends Claim { link?: string }`
  - `interface EntryBlock { org: string; title: string; dates: string; link?: string; bullets: Bullet[] }`
  - `interface EduEntry { school: string; degreeField: string; dates: string; facts: number[] }`
  - `interface CertEntry { name: string; issuer: string; dates: string; facts: number[]; link?: string }`
  - `type Section`: a union keyed by `type`, with these shapes:
    - `summary`: `{ claim: Claim }`
    - `experience`, `projects`, `positions`, `extracurricular`: `{ entries: EntryBlock[] }`
    - `education`: `{ entries: EduEntry[]; other?: Claim; sideNote?: Claim }`
    - `skills`, `tools`: `{ items: string[] }`
    - `certifications`: `{ entries: CertEntry[] }`
  - `type SectionType = Section["type"]`
  - `interface Person { name: string; location: string; email: string; phone: string; profiles: string[] }`: `profiles` are URLs.
  - `interface ResumeContent { person: Person; sections: Section[] }`
  - `tex(s: string): string` (unchanged), `texUrl(url: string): string`, `displayUrl(url: string): string`
  - `renderContentTex(content: ResumeContent): string`: throws on a Section type listed twice or an empty Section.
  - `FIXTURE: ResumeContent`: all nine Sections, in a non-default order.

- [ ] **Step 1: Write the failing tests.** Replace `resume/build.test.ts` with:

```ts
// Tests for resume/build.ts. renderContentTex() is checked as a pure
// function (fast); the compile() tests invoke Tectonic and are the slow ones.
import { test, expect, afterAll } from "bun:test";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { compile, renderContentTex, tex, texUrl, displayUrl, FIXTURE, type ResumeContent, type Person } from "./build";

const SCRATCH = join(import.meta.dir, "build", "test-scratch");
afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));

const PERSON: Person = { name: "A", location: "", email: "", phone: "", profiles: [] };
const only = (sections: ResumeContent["sections"]) => renderContentTex({ person: PERSON, sections });

test("tex() escapes LaTeX special characters", () => {
  expect(tex("100% & $5 #1 _a {b} ~c ^d \\e")).toBe(
    "100\\% \\& \\$5 \\#1 \\_a \\{b\\} \\textasciitilde{}c \\textasciicircum{}d \\textbackslash{}e"
  );
});

test("texUrl escapes & # % _ for \\href and refuses anything that isn't a plain https URL", () => {
  expect(texUrl("https://example.com/a_b?x=1&y=2#top%20")).toBe("https://example.com/a\\_b?x=1\\&y=2\\#top\\%20");
  for (const bad of ["http://example.com", "https://ex ample.com", "https://example.com/{x}", "https://example.com/\\x", "https://example.com/~me", "javascript:alert(1)"]) {
    expect(() => texUrl(bad)).toThrow(/not a linkable URL/);
  }
});

test("displayUrl drops the scheme, www and a trailing slash", () => {
  expect(displayUrl("https://www.linkedin.com/in/someone/")).toBe("linkedin.com/in/someone");
  expect(displayUrl("https://github.com/someone")).toBe("github.com/someone");
});

test("renderContentTex writes the Sections in the Selection's order, whatever it is", () => {
  const skills = { type: "skills" as const, items: ["SQL"] };
  const experience = { type: "experience" as const, entries: [{ org: "Co", title: "Eng", dates: "2020", bullets: [{ text: "did a thing", facts: [1] }] }] };
  const a = only([skills, experience]);
  const b = only([experience, skills]);
  expect(a.indexOf("\\SkillsSection")).toBeLessThan(a.indexOf("\\ExperienceSection"));
  expect(b.indexOf("\\ExperienceSection")).toBeLessThan(b.indexOf("\\SkillsSection"));
  expect(a).toContain("\\newcommand{\\ResumeBody}");
  expect(a).not.toContain("ProjectsSection");
});

test("renderContentTex refuses a Section listed twice or an empty Section", () => {
  const tools = { type: "tools" as const, items: ["Bun"] };
  expect(() => only([tools, tools])).toThrow(/tools appears twice/);
  expect(() => only([{ type: "experience", entries: [] }])).toThrow(/experience is empty/);
  expect(() => only([{ type: "summary", claim: { text: "  ", facts: [1] } }])).toThrow(/summary is empty/);
});

test("the contact line joins location, email, phone and the profile links with ' | ', leaving out blanks", () => {
  const out = renderContentTex({
    person: { name: "Jane", location: "Udaipur, India", email: "j@example.com", phone: "", profiles: ["https://www.linkedin.com/in/jane", "https://github.com/jane"] },
    sections: [],
  });
  expect(out).toContain(
    "\\Person{Jane}{Udaipur, India | j@example.com | \\href{https://www.linkedin.com/in/jane}{linkedin.com/in/jane} | \\href{https://github.com/jane}{github.com/jane}}"
  );
});

test("an Entry or Bullet link renders as \\LinkTag after its text", () => {
  const out = only([{ type: "projects", entries: [{ org: "Rebuild", title: "Solo", dates: "2026", link: "https://github.com/x/r", bullets: [
    { text: "Rebuilt it.", facts: [1], link: "https://github.com/x/r_2" },
    { text: "Documented it.", facts: [2] },
  ] }] }]);
  expect(out).toContain("\\EntryHeader{Rebuild \\LinkTag{https://github.com/x/r}}{Solo}{2026}");
  expect(out).toContain("\\TBul{Rebuilt it. \\LinkTag{https://github.com/x/r\\_2}}\n\\TBul{Documented it.}");
});

test("every Entry Section renders with the same EntryHeader + TBul shape", () => {
  for (const type of ["experience", "projects", "positions", "extracurricular"] as const) {
    const out = only([{ type, entries: [{ org: "Org", title: "Role", dates: "2022", bullets: [{ text: "did it", facts: [1] }] }] }]);
    expect(out).toContain("\\EntryHeader{Org}{Role}{2022}\n\\TBul{did it}");
    expect(out).not.toContain("\\begin{tblr}");
  }
});

test("Summary renders as one escaped paragraph", () => {
  expect(only([{ type: "summary", claim: { text: "Cut costs 30% & more.", facts: [1] } }])).toContain("\\SummarySection{%\nCut costs 30\\% \\& more.\\par}");
});

test("Education renders EduRows, an optional EduOtherRow, and its side note on the title bar", () => {
  const out = only([{
    type: "education",
    sideNote: { text: "CAT 2023: 96.8%ile", facts: [1] },
    entries: [
      { school: "Fixture U", degreeField: "B.Tech, CS", dates: "2019 - 2023", facts: [2] },
      { school: "Fixture High", degreeField: "Class XII", dates: "2017 - 2019", facts: [3] },
    ],
    other: { text: "Fixture College - Year 1 of 4", facts: [4] },
  }]);
  expect(out).toContain("\\EducationSection{CAT 2023: 96.8\\%ile}{%\n\\EduRow{Fixture U}{B.Tech, CS}{2019 - 2023}\n\\EduRow{Fixture High}{Class XII}{2017 - 2019}\n\\EduOtherRow{Fixture College - Year 1 of 4}}");
  expect(only([{ type: "education", entries: [{ school: "U", degreeField: "D", dates: "2020", facts: [1] }] }])).toContain("\\EducationSection{}{%");
});

test("Skills and Tools each render as their own borderless grid, the last row padded", () => {
  const out = only([
    { type: "skills", items: ["CRM data hygiene", "Pricing analysis"] },
    { type: "tools", items: ["Pipedrive", "Seller Central", "Claude Code", "Bun", "LaTeX"] },
  ]);
  expect(out).toContain("\\SkillsSection{%\n\\begin{tblr}");
  expect(out).toContain("\\Skill{CRM data hygiene} & \\Skill{Pricing analysis} &  &  \\\\");
  expect(out).toContain("\\ToolsSection{%\n\\begin{tblr}");
  expect(out).toContain("\\Skill{Pipedrive} & \\Skill{Seller Central} & \\Skill{Claude Code} & \\Skill{Bun} \\\\");
  expect(out).toContain("\\Skill{LaTeX} &  &  &  \\\\");
});

test("Certifications render one CertRow each, with an optional link", () => {
  const out = only([{ type: "certifications", entries: [{ name: "Analytics Cert", issuer: "Academy", dates: "2024", facts: [1], link: "https://example.com/cert" }] }]);
  expect(out).toContain("\\CertificationsSection{%\n\\CertRow{Analytics Cert \\LinkTag{https://example.com/cert}}{Academy}{2024}}");
});

test("compiling FIXTURE gives one page with every Section, in the Selection's order", () => {
  const result = compile(FIXTURE, SCRATCH, "fixture-test");
  expect(existsSync(result.pdfPath)).toBe(true);
  expect(result.pages).toBe(1);
  expect(result.tectonicVersion).toContain("0.17.0");
  expect(result.tectonicBundle).toContain("default_bundle_v33");
  const text = readFileSync(result.txtPath, "utf8");
  const order = ["SUMMARY", "EXPERIENCE", "SKILLS", "TOOLS", "PROJECTS AND PAPERS", "ACADEMIC QUALIFICATIONS", "POSITIONS OF RESPONSIBILITY", "EXTRA-CURRICULAR ACHIEVEMENTS", "CERTIFICATIONS"];
  const at = order.map((h) => text.indexOf(h));
  expect(at.every((i) => i >= 0)).toBe(true);
  expect([...at].sort((x, y) => x - y)).toEqual(at);
  expect(text).toContain("[URL]");
}, 60_000);

test("a Bullet long enough to wrap still compiles to one page", () => {
  const long = "Led a cross-functional initiative spanning three time zones to migrate the entire legacy billing pipeline onto a new event-driven architecture, cutting reconciliation errors by eighteen percent within the first full quarter after rollout.";
  const sections = FIXTURE.sections.map((s) =>
    s.type === "experience" ? { ...s, entries: [{ ...s.entries[0], bullets: [{ text: long, facts: [2] }, ...s.entries[0].bullets.slice(1)] }, ...s.entries.slice(1)] } : s
  );
  expect(compile({ ...FIXTURE, sections }, join(SCRATCH, "wrapped"), "wrapped").pages).toBe(1);
}, 60_000);

test("a Section left out of the Selection is absent from the PDF", () => {
  const sections = FIXTURE.sections.filter((s) => s.type !== "skills");
  const text = readFileSync(compile({ ...FIXTURE, sections }, join(SCRATCH, "no-skills"), "no-skills").txtPath, "utf8");
  expect(text).not.toContain("SKILLS");
  expect(text).toContain("TOOLS");
}, 60_000);
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun test resume/build.test.ts`
Expected: FAIL. `texUrl`/`displayUrl` are not exported, and `FIXTURE` has no `sections`.

- [ ] **Step 3: Change `resume/template.tex`**

Replace the header comment (lines 1–7) with:

```latex
% Layout only -- no words about the person live here. Content arrives via
% \input{content.tex}, generated by build.ts: it defines \PersonBlock and
% \ResumeBody, and \ResumeBody calls the Section macros below in the order
% the Selection chose (spec decision 6). A Section left out is not called.
%
% Fixed floors (issue #27): 10pt type, 0.5in margin.
```

Replace the `\Person` macro (the `\newcommand{\Person}[4]` line and its five comment and body lines, through `...{#4}}\par}`) with:

```latex
\newcommand{\Person}[2]{% name, contact line
  \begin{center}{\Large\textbf{#1}}\end{center}\vspace{-6pt}
  % One centred line: location | email | phone | profile links (spec
  % decision 8). The old 0.3/0.4/0.3 split can't hold two profile links in
  % a 0.3 zone; a single line measured on 2026-09-24 still fits at 135
  % characters, against the real line's ~118.
  {\centering\small #2\par}}
% An Artifact link beside the Entry or Bullet it proves (spec decision 8).
% hidelinks keeps it black; the [URL] text is the visible cue.
\newcommand{\LinkTag}[1]{\href{#1}{[URL]}}
```

After the `\newcommand{\Skill}[1]{#1}` line, add:

```latex
% One certification per line: name (and its link), issuer, date on the right.
\newcommand{\CertRow}[3]{\textbf{#1}, #2\hfill #3\par}

% --- one macro per Section type: the only place a Section's title lives.
% \EducationSection's first argument is the title bar's side note (may be
% empty), e.g. a CAT percentile.
\newcommand{\SummarySection}[1]{\begin{Section}{SUMMARY}#1\end{Section}}
\newcommand{\ExperienceSection}[1]{\begin{Section}{EXPERIENCE}#1\end{Section}}
\newcommand{\ProjectsSection}[1]{\begin{Section}{PROJECTS AND PAPERS}#1\end{Section}}
\newcommand{\EducationSection}[2]{\begin{Section}[#1]{ACADEMIC QUALIFICATIONS}#2\end{Section}}
\newcommand{\PositionsSection}[1]{\begin{Section}{POSITIONS OF RESPONSIBILITY}#1\end{Section}}
\newcommand{\ExtracurricularSection}[1]{\begin{Section}{EXTRA-CURRICULAR ACHIEVEMENTS}#1\end{Section}}
\newcommand{\SkillsSection}[1]{\begin{Section}{SKILLS}#1\end{Section}}
\newcommand{\ToolsSection}[1]{\begin{Section}{TOOLS}#1\end{Section}}
\newcommand{\CertificationsSection}[1]{\begin{Section}{CERTIFICATIONS}#1\end{Section}}
```

Replace everything from `\begin{document}` to the end of the file with:

```latex
\begin{document}
\PersonBlock
\ResumeBody
\end{document}
```

Also update the two comments that still describe the old wiring. In the `\EduOtherRow` comment, change `wired in below via \ifcsname EducationOtherBlock\endcsname; which education content (if any) actually uses it is a separate call.` to `rendered by build.ts after the Education rows when the Selection sets education.other.`

- [ ] **Step 4: Rewrite the top of `resume/build.ts`** (everything above `export interface BuildResult`), and replace `FIXTURE`

Replace lines 1–109 (the header comment through the end of `renderContentTex`) with:

```ts
// Compiles resume/template.tex into a one-page PDF via Tectonic.
//
// A ResumeContent is one Selection, rendered: the contact line, then the
// Sections the Selection chose, in the order it chose them (spec decisions
// 5-8). Every claim carries the ids of the Facts it cites; the render
// ignores them, and resume/verify.ts checks the finished Resume against them.
//
// Run: bun resume/build.ts   (builds FIXTURE, proving the toolchain end to end)
//
// Tectonic 0.17.0, invoked by full path (never relies on PATH):
//   C:\Users\navaneeth\AppData\Local\Programs\tectonic\tectonic.exe
// Bundle is pinned below and logged on every build. Fallback: if Tectonic is
// unavailable, MiKTeX can compile template.tex with the same four fonts
// copied into ./fonts/ (`xelatex` or `lualatex` -- \usepackage{fontspec}
// needs one of them); that path is not automated here.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HERE = import.meta.dir;
const TECTONIC = "C:/Users/navaneeth/AppData/Local/Programs/tectonic/tectonic.exe";
const TECTONIC_BUNDLE = "https://relay.fullyjustified.net/default_bundle_v33.tar";
const FONT_FILES = ["calibri", "calibrib", "calibrii", "calibriz"];

export interface Claim {
  text: string;
  facts: number[]; // ids of the confirmed Facts this claim cites
}
export interface Bullet extends Claim {
  link?: string; // a builder_linkable_artifact location, shown as [URL]
}
export interface EntryBlock {
  org: string;
  title: string;
  dates: string;
  link?: string;
  bullets: Bullet[];
}
export interface EduEntry {
  school: string;
  degreeField: string;
  dates: string;
  facts: number[];
}
export interface CertEntry {
  name: string;
  issuer: string;
  dates: string;
  facts: number[];
  link?: string;
}

export type Section =
  | { type: "summary"; claim: Claim }
  | { type: "experience" | "projects" | "positions" | "extracurricular"; entries: EntryBlock[] }
  // other: de-emphasized incomplete/withdrawn programs, one line (issue #38).
  // sideNote: right-aligned on the title bar (issue #37), e.g. a CAT percentile.
  | { type: "education"; entries: EduEntry[]; other?: Claim; sideNote?: Claim }
  | { type: "skills" | "tools"; items: string[] }
  | { type: "certifications"; entries: CertEntry[] };
export type SectionType = Section["type"];

export interface Person {
  name: string;
  location: string;
  email: string;
  phone: string;
  profiles: string[]; // LinkedIn / GitHub profile URLs (builder_linkable_artifact, kind 'profile')
}

export interface ResumeContent {
  person: Person;
  sections: Section[]; // in the order the Resume shows them
}

// The template macro each Section type renders through.
const SECTION_MACRO: Record<SectionType, string> = {
  summary: "SummarySection",
  experience: "ExperienceSection",
  projects: "ProjectsSection",
  education: "EducationSection",
  positions: "PositionsSection",
  extracurricular: "ExtracurricularSection",
  skills: "SkillsSection",
  tools: "ToolsSection",
  certifications: "CertificationsSection",
};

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

// A URL for \href inside a macro body. There, & # % _ must be escaped (a raw
// _ fails with "Missing $ inserted"); escaped, they reach the PDF's link
// target unchanged (measured 2026-09-24). Anything that could break out of
// the argument is refused, not escaped.
export function texUrl(url: string): string {
  if (!/^https:\/\/[^\s\\{}~^]+$/.test(url)) throw new Error(`not a linkable URL: ${url}`);
  return url.replace(/[&#%_]/g, (ch) => "\\" + ch);
}

// What the contact line prints for a profile URL.
export function displayUrl(url: string): string {
  return url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");
}

const linkTag = (url?: string) => (url ? ` \\LinkTag{${texUrl(url)}}` : "");

// One Entry shape for every Entry Section (issue #55 grill): a bold
// org/title/dates line via \EntryHeader, then one \TBul paragraph per Bullet.
function entryBlock(e: EntryBlock): string {
  const bullets = e.bullets.map((b) => `\\TBul{${tex(b.text)}${linkTag(b.link)}}`).join("\n");
  return `\\EntryHeader{${tex(e.org)}${linkTag(e.link)}}{${tex(e.title)}}{${tex(e.dates)}}\n${bullets}\n`;
}

function entriesBlock(entries: EntryBlock[]): string {
  return entries.map(entryBlock).join("\\vspace{4pt}\n");
}

const SKILLS_GRID_COLUMNS = 4;

// Borderless word-bank grid (issue #39), used by Skills and Tools alike:
// items flow row-major across SKILLS_GRID_COLUMNS equal-width columns, the
// last row padded with empty cells so every row has the same column count.
function skillsGrid(items: string[]): string {
  const colspec = "X[1,l,t]".repeat(SKILLS_GRID_COLUMNS);
  let out = `\\begin{tblr}{colspec={${colspec}}}\n`;
  for (let i = 0; i < items.length; i += SKILLS_GRID_COLUMNS) {
    const row = items.slice(i, i + SKILLS_GRID_COLUMNS);
    while (row.length < SKILLS_GRID_COLUMNS) row.push("");
    out += row.map((s) => (s ? `\\Skill{${tex(s)}}` : "")).join(" & ") + " \\\\\n";
  }
  out += "\\end{tblr}\n";
  return out;
}

function sectionBody(s: Section): string {
  switch (s.type) {
    case "summary":
      return `${tex(s.claim.text)}\\par`;
    case "experience":
    case "projects":
    case "positions":
    case "extracurricular":
      return entriesBlock(s.entries);
    case "education": {
      const rows = s.entries.map((e) => `\\EduRow{${tex(e.school)}}{${tex(e.degreeField)}}{${tex(e.dates)}}`);
      if (s.other) rows.push(`\\EduOtherRow{${tex(s.other.text)}}`);
      return rows.join("\n");
    }
    case "skills":
    case "tools":
      return skillsGrid(s.items);
    case "certifications":
      return s.entries.map((c) => `\\CertRow{${tex(c.name)}${linkTag(c.link)}}{${tex(c.issuer)}}{${tex(c.dates)}}`).join("\n");
  }
}

function isEmpty(s: Section): boolean {
  if (s.type === "summary") return !s.claim.text.trim();
  if (s.type === "skills" || s.type === "tools") return !s.items.length;
  return !s.entries.length;
}

function contactLine(p: Person): string {
  const parts = [p.location, p.email, p.phone].filter((x) => x.trim()).map(tex);
  for (const url of p.profiles) parts.push(`\\href{${texUrl(url)}}{${tex(displayUrl(url))}}`);
  return parts.join(" | ");
}

// Builds content.tex: \PersonBlock, and \ResumeBody calling one Section
// macro per Section, in the Selection's order.
export function renderContentTex(content: ResumeContent): string {
  const seen = new Set<SectionType>();
  for (const s of content.sections) {
    if (seen.has(s.type)) throw new Error(`Section ${s.type} appears twice`);
    if (isEmpty(s)) throw new Error(`Section ${s.type} is empty: leave it out instead`);
    seen.add(s.type);
  }
  const body = content.sections
    .map((s) =>
      s.type === "education"
        ? `\\${SECTION_MACRO[s.type]}{${s.sideNote ? tex(s.sideNote.text) : ""}}{%\n${sectionBody(s)}}`
        : `\\${SECTION_MACRO[s.type]}{%\n${sectionBody(s)}}`
    )
    .join("\n");
  return (
    `\\newcommand{\\PersonBlock}{\\Person{${tex(content.person.name)}}{${contactLine(content.person)}}}\n` +
    `\\newcommand{\\ResumeBody}{%\n${body}\n}\n`
  );
}
```

Replace the whole `export const FIXTURE: ResumeContent = { ... };` block with:

```ts
// Every Section, in an order unlike the old fixed one, with links that need
// escaping and a contact line ~10 characters longer than the job seeker's
// real one (~118), so a pass here means the real one fits too.
export const FIXTURE: ResumeContent = {
  person: {
    name: "Jane Fixture",
    location: "Bengaluru, India",
    email: "janefixture.long@example.com",
    phone: "+91 90000 00000",
    profiles: ["https://www.linkedin.com/in/janefixture-example", "https://github.com/janefixture"],
  },
  sections: [
    { type: "summary", claim: { text: "Operations engineer who builds data tooling for sales teams.", facts: [1] } },
    {
      type: "experience",
      entries: [
        {
          org: "Fixture Corp",
          title: "Senior Engineer",
          dates: "Jan 2023 - Present",
          bullets: [
            { text: "Built a fixture pipeline to prove the resume build toolchain end to end.", facts: [2], link: "https://github.com/janefixture/fixture_pipeline?tab=readme&x=1#top%20" },
            { text: "Cut fixture build time from 40s to 12s by pinning the Tectonic bundle.", facts: [3] },
          ],
        },
        {
          org: "Prior Fixture Inc",
          title: "Engineer",
          dates: "Jun 2021 - Dec 2022",
          bullets: [{ text: "Wrote a throwaway service to exercise the Entry macro with a second employer.", facts: [4] }],
        },
      ],
    },
    { type: "skills", items: ["CRM data hygiene", "Pricing analysis", "Market research"] },
    { type: "tools", items: ["Pipedrive", "Seller Central", "Claude Code", "Bun", "LaTeX"] },
    {
      type: "projects",
      entries: [
        {
          org: "Fixture Project",
          title: "Template proof",
          dates: "2023",
          link: "https://github.com/janefixture/template-proof",
          bullets: [{ text: "Built a throwaway LaTeX fixture to exercise every section macro.", facts: [5] }],
        },
      ],
    },
    {
      type: "education",
      sideNote: { text: "CAT 2023: 96.8%ile", facts: [6] },
      entries: [{ school: "Fixture Institute of Technology", degreeField: "B.Tech, Computer Science", dates: "2019 - 2023", facts: [7] }],
      other: { text: "Fixture College - Year 1 of 4, 2015 - 2016", facts: [8] },
    },
    { type: "positions", entries: [{ org: "Fixture Society", title: "Coordinator", dates: "2022", bullets: [{ text: "Ran a fixture event end to end.", facts: [9] }] }] },
    { type: "extracurricular", entries: [{ org: "Fixture Club", title: "Member", dates: "2021 - 2023", bullets: [{ text: "Organised a fixture workshop series.", facts: [10] }] }] },
    { type: "certifications", entries: [{ name: "Fixture Analytics Certificate", issuer: "Fixture Academy", dates: "2024", facts: [11] }] },
  ],
};
```

- [ ] **Step 5: Fix the stale comment in `resume/citation-checklist.ts`**

Replace:

```ts
// Fixed Template order (template.tex's six \ifcsname blocks), Skills last
// and omitted here since it isn't kind-derived.
```

with:

```ts
// The order groupBySection() lists the kind-derived Sections in when
// surveying. A Resume's own Section order is chosen per Selection
// (build.ts ResumeContent.sections); Summary, Skills, Tools and
// Certifications aren't kind-derived, so they aren't listed here.
```

- [ ] **Step 6: Run the tests**

Run: `bun test resume/ scripts/`
Expected: all pass, including the three compile tests.

- [ ] **Step 7: Commit**

```bash
git add resume/template.tex resume/build.ts resume/build.test.ts resume/citation-checklist.ts
git commit -m "Render the Selection's Sections in its own order, with profile links and inline [URL]

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Read the built PDF back, and refuse to finalize a Resume over one page

**Files:**
- Modify: `resume/build.ts` (`BuildResult`, `compile()`, new `readPdf()`, `pdfLinks()`, `finalize()`, the `import.meta.main` block)
- Test: `resume/build.test.ts` (append)

**Interfaces:**
- Consumes: `ResumeContent`, `renderContentTex`, `FIXTURE` from Task 1.
- Produces:
  - `pdfLinks(pdfPath: string): string[]`: every link target in the PDF, in first-seen order, without duplicates.
  - `interface PdfRead { text: string; pages: number; overflowLines: number; links: string[] }`
  - `readPdf(pdfPath: string): PdfRead`
  - `BuildResult` becomes `{ pdfPath, txtPath, jsonPath, pages, overflowLines, links, seconds, tectonicVersion, tectonicBundle }`
  - `compile()` also writes `<name>.json`, the `ResumeContent` it rendered.
  - `finalize(result: BuildResult, destPdf: string): void` throws `/a Resume is one page/` when `pages !== 1` and copies nothing. Otherwise it copies the PDF to `destPdf` and the JSON to `destPdf` with `.pdf` replaced by `.json`.

- [ ] **Step 1: Write the failing tests.** Append to `resume/build.test.ts`, and add `finalize` to its import from `./build`:

```ts
test("the built PDF's link targets are exactly the URLs given, escaping included", () => {
  const result = compile(FIXTURE, join(SCRATCH, "links"), "links");
  // sorted: annotations can sit in any stream order
  expect([...result.links].sort()).toEqual([
    "https://github.com/janefixture",
    "https://github.com/janefixture/fixture_pipeline?tab=readme&x=1#top%20",
    "https://github.com/janefixture/template-proof",
    "https://www.linkedin.com/in/janefixture-example",
  ]);
}, 60_000);

test("the contact line with both profile links stays on one line", () => {
  const text = readFileSync(compile(FIXTURE, join(SCRATCH, "contact"), "contact").txtPath, "utf8");
  const line = text.split(/\r?\n/).find((l) => l.includes("Bengaluru, India"));
  expect(line).toContain("github.com/janefixture");
}, 60_000);

test("compile saves the Selection it rendered as JSON beside the PDF", () => {
  const result = compile(FIXTURE, join(SCRATCH, "json"), "json");
  expect(JSON.parse(readFileSync(result.jsonPath, "utf8"))).toEqual(FIXTURE);
}, 60_000);

test("a build that runs onto page 2 reports its overflow, and finalize refuses it", () => {
  const sections = FIXTURE.sections.map((s) =>
    s.type === "experience" ? { ...s, entries: Array.from({ length: 12 }, () => s.entries[0]) } : s
  );
  const result = compile({ ...FIXTURE, sections }, join(SCRATCH, "overflow"), "overflow");
  expect(result.pages).toBeGreaterThan(1);
  expect(result.overflowLines).toBeGreaterThan(0);
  const dest = join(SCRATCH, "final", "overflow.pdf");
  expect(() => finalize(result, dest)).toThrow(/a Resume is one page/);
  expect(existsSync(dest)).toBe(false);
}, 60_000);

test("finalize copies a one-page build's PDF and Selection JSON to the destination", () => {
  const result = compile(FIXTURE, join(SCRATCH, "ok"), "ok");
  expect(result.overflowLines).toBe(0);
  const dest = join(SCRATCH, "final", "ok.pdf");
  finalize(result, dest);
  expect(existsSync(dest)).toBe(true);
  expect(JSON.parse(readFileSync(join(SCRATCH, "final", "ok.json"), "utf8"))).toEqual(FIXTURE);
}, 60_000);
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun test resume/build.test.ts`
Expected: FAIL. `finalize` is not exported, and `result.links`/`jsonPath`/`overflowLines` are undefined.

- [ ] **Step 3: Implement.** In `resume/build.ts`, change the imports to:

```ts
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { inflateSync } from "node:zlib";
```

Replace `export interface BuildResult { ... }` and the whole `compile()` function with:

```ts
// Every link target in a PDF, in first-seen order. xdvipdfmx compresses the
// link annotations into object streams, so each stream is inflated and read
// for /URI (...) strings; a stream that isn't Flate-compressed is skipped.
export function pdfLinks(pdfPath: string): string[] {
  const buf = readFileSync(pdfPath);
  const raw = buf.toString("latin1");
  const found = new Set<string>();
  const scan = (t: string) => {
    for (let i = t.indexOf("/URI"); i >= 0; i = t.indexOf("/URI", i + 4)) {
      let j = i + 4;
      while (t[j] === " " || t[j] === "\r" || t[j] === "\n") j++;
      if (t[j] !== "(") continue; // "/S /URI" names the action type, not a target
      let url = "";
      for (j++; j < t.length && t[j] !== ")"; j++) url += t[j] === "\\" ? t[++j] : t[j];
      found.add(url);
    }
  };
  scan(raw);
  for (let k = raw.indexOf("stream"); k >= 0; k = raw.indexOf("stream", k + 6)) {
    let start = k + 6;
    if (raw[start] === "\r") start++;
    if (raw[start] === "\n") start++;
    const end = raw.indexOf("endstream", start);
    if (end < 0) break;
    try {
      scan(inflateSync(buf.subarray(start, end)).toString("latin1"));
    } catch {}
    k = end + 9;
  }
  return [...found];
}

export interface PdfRead {
  text: string;
  pages: number;
  overflowLines: number; // non-empty text lines past page 1: how much to cut
  links: string[];
}

export function readPdf(pdfPath: string): PdfRead {
  const pt = Bun.spawnSync(["pdftotext", "-raw", pdfPath, "-"]);
  if (pt.exitCode !== 0) throw new Error(`pdftotext failed:\n${pt.stderr.toString()}`);
  const text = pt.stdout.toString();
  const pageTexts = text.split("\f"); // pdftotext ends every page with \f
  const pages = pageTexts.length - 1;
  const overflowLines = pageTexts.slice(1).join("\n").split(/\r?\n/).filter((l) => l.trim()).length;
  return { text, pages, overflowLines, links: pdfLinks(pdfPath) };
}

export interface BuildResult {
  pdfPath: string;
  txtPath: string;
  jsonPath: string; // the ResumeContent this build rendered, for resume/verify.ts
  pages: number;
  overflowLines: number;
  links: string[];
  seconds: number;
  tectonicVersion: string;
  tectonicBundle: string;
}

// Copies the template and fonts into a fresh outDir, writes content.tex,
// compiles with Tectonic, and reads the PDF back. outDir is caller-owned
// scratch space; it is wiped at the start of every call, so each name should
// get its own subdirectory. A build of any length is returned so its overflow
// can be read; finalize() is where the one-page rule is enforced.
export function compile(content: ResumeContent, outDir: string, name: string): BuildResult {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "fonts"), { recursive: true });
  mkdirSync(join(outDir, "out"), { recursive: true });
  for (const f of FONT_FILES) copyFileSync(`C:/Windows/Fonts/${f}.ttf`, join(outDir, "fonts", `${f}.ttf`));
  copyFileSync(join(HERE, "template.tex"), join(outDir, "template.tex"));
  writeFileSync(join(outDir, "content.tex"), renderContentTex(content));
  const jsonPath = join(outDir, `${name}.json`);
  writeFileSync(jsonPath, JSON.stringify(content, null, 2));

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
  const read = readPdf(pdfPath);
  const txtPath = join(outDir, `${name}.txt`);
  writeFileSync(txtPath, read.text);

  return {
    pdfPath,
    txtPath,
    jsonPath,
    pages: read.pages,
    overflowLines: read.overflowLines,
    links: read.links,
    seconds,
    tectonicVersion,
    tectonicBundle: TECTONIC_BUNDLE,
  };
}

// The one-page rule (spec decision 5, a Fit rule): every Resume is one page,
// job-targeted or standalone. A build becomes a Resume only here, and only
// when it is one page: its PDF goes to destPdf and its Selection JSON beside
// it (same name, .json).
export function finalize(result: BuildResult, destPdf: string): void {
  if (result.pages !== 1) {
    throw new Error(`a Resume is one page; this build is ${result.pages} pages (${result.overflowLines} lines past page 1). Cut and rebuild.`);
  }
  mkdirSync(dirname(destPdf), { recursive: true });
  copyFileSync(result.pdfPath, destPdf);
  copyFileSync(result.jsonPath, destPdf.replace(/\.pdf$/, ".json"));
}
```

Replace the `import.meta.main` block with:

```ts
if (import.meta.main) {
  const outDir = join(HERE, "build", "fixture");
  const result = compile(FIXTURE, outDir, "fixture");
  console.log(`built ${result.pdfPath} | pages=${result.pages} | links=${result.links.length}`);
  if (result.pages !== 1) {
    console.error(`FAILED: expected exactly 1 page, got ${result.pages} (${result.overflowLines} lines over)`);
    process.exit(1);
  }
}
```

- [ ] **Step 4: Run the tests and the fixture build**

```bash
bun test resume/ scripts/
bun resume/build.ts
```

Expected: all tests pass. The fixture build prints `pages=1 | links=4`.

- [ ] **Step 5: Commit**

```bash
git add resume/build.ts resume/build.test.ts
git commit -m "Read page count, overflow and links back from the PDF; finalize only a one-page Resume

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: `verify`: citations, numbers, hedges

**Files:**
- Create: `resume/verify.ts`
- Test: `resume/verify.test.ts`

**Interfaces:**
- Consumes: `Claim` from `resume/build.ts`; the views `builder_fact` and `builder_fact_number`.
- Produces:
  - `type Check = "uncited" | "unconfirmed-fact" | "unmatched-number" | "missing-hedge" | "missing-recalled" | "claim-limit-pattern" | "claim-limit-prose" | "link-not-linkable" | "skill-not-linked" | "page-count"`
  - `interface Finding { check: Check; where: string; message: string }`
  - `interface CitedClaim extends Claim { where: string; link?: string }`
  - `interface TextNumber { value: number; raw: string; index: number; end: number }`
  - `numbersIn(text: string): TextNumber[]`
  - `verifyClaims(db: Database, claims: CitedClaim[]): Finding[]`

The rules are the ones in `resume-curation.md`'s Reference section:
- **Number provenance:** a number resolves when it is a cited Fact's `builder_fact_number.value`, when it appears in that Fact's own statement, or, for a percentage only, when it is the floor-rounded share of two of the Facts' numbers.
- **Precision qualifiers:** an `approx` number needs a hedge word right before it. An `at_least` number needs `+` or "at least". A `recalled` number needs the claim to say so.

- [ ] **Step 1: Write the failing tests** in `resume/verify.test.ts`

```ts
// Tests for resume/verify.ts: a report-only check of a finished Resume
// against the confirmed Facts it cites.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { numbersIn, verifyClaims } from "./verify";

// Experience 1 (Elocity) and 2 (Easy Flux); chunk n belongs to Experience n.
function seeded(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT'), ('internship','Easy Flux','BD Intern')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'elocity words'), (2, 'easy flux words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  return db;
}

type N = [value: number, precision: string, basis?: string];
function addFact(db: Database, experienceId: number, statement: string, numbers: N[] = [], confirmed = true): number {
  const id = (db.query("INSERT INTO fact (statement, ownership, happened_precision) VALUES (?, 'solo', 'within_experience') RETURNING id").get(statement) as any).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?, ?, ?)").run(id, experienceId, statement);
  for (const [value, precision, basis] of numbers) {
    db.query("INSERT INTO fact_number (fact_id, label, value, precision, basis) VALUES (?, 'n', ?, ?, ?)").run(id, value, precision, basis ?? "documented");
  }
  if (confirmed) db.query("UPDATE fact SET status = 'confirmed', readback_id = 1 WHERE id = ?").run(id);
  return id;
}

test("numbersIn reads grouped, decimal, lakh and k numbers, and skips digits inside words", () => {
  expect(numbersIn("a 13,000-record set, ~1,500 orgs (30%), ₹3 lakh, 10+ papers, ₹140.56, 5k rows, B2B, 3D, 12th").map((n) => n.value)).toEqual([
    13000, 1500, 30, 300000, 10, 140.56, 5000,
  ]);
});

test("a claim whose numbers all match its cited Facts has no findings", () => {
  const db = seeded();
  const a = addFact(db, 1, "Enriched a 13,000-record dataset for a 4-person sales team.", [[13000, "exact"], [4, "exact"]]);
  expect(verifyClaims(db, [{ where: "b1", text: "Enriched a 13,000-record dataset for a 4-person sales team.", facts: [a] }])).toEqual([]);
});

test("a claim citing no Fact, or an unconfirmed or missing one, is reported", () => {
  const db = seeded();
  const draft = addFact(db, 1, "draft", [], false);
  const found = verifyClaims(db, [
    { where: "b1", text: "Did a thing.", facts: [] },
    { where: "b2", text: "Did another.", facts: [draft, 999] },
  ]);
  expect(found.map((f) => [f.check, f.where])).toEqual([
    ["uncited", "b1"],
    ["unconfirmed-fact", "b2"],
    ["unconfirmed-fact", "b2"],
  ]);
});

test("a number no cited Fact holds is reported, unless the statement states it or it is a floor-rounded share", () => {
  const db = seeded();
  const f = addFact(db, 1, "Turned 634 contacts into 309 leads over 3 stages.", [[634, "exact"], [309, "exact"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Turned 634 contacts into 309 leads.")).toEqual([]);
  expect(check("A 3-stage funnel.")).toEqual([]); // in the statement, not a fact_number
  expect(check("A 48% lead rate.")).toEqual([]); // floor(309 / 634 * 100) = 48
  expect(check("A 49% lead rate.")).toEqual(["unmatched-number"]); // rounded up: not supported
  expect(check("Turned 700 contacts into leads.")).toEqual(["unmatched-number"]);
});

test("an approx number needs a hedge before it; an at_least number needs + or 'at least'", () => {
  const db = seeded();
  const f = addFact(db, 1, "Removed about 1,500 duplicate orgs (about 30%) and read 10+ papers.", [[1500, "approx"], [30, "approx"], [10, "at_least"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Removed about 1,500 duplicate orgs (~30%).")).toEqual([]);
  expect(check("Removed 1,500 duplicate orgs (30%).")).toEqual(["missing-hedge", "missing-hedge"]);
  expect(check("Read 10+ papers.")).toEqual([]);
  expect(check("Read at least 10 papers.")).toEqual([]);
  expect(check("Read 10 papers.")).toEqual(["missing-hedge"]);
});

test("a recalled number needs the claim to say it is recalled", () => {
  const db = seeded();
  const f = addFact(db, 1, "Managed a budget of roughly ₹3 lakh.", [[300000, "approx", "recalled"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Managed a roughly ₹3 lakh budget (recalled).")).toEqual([]);
  expect(check("Managed a roughly ₹3 lakh budget.")).toEqual(["missing-recalled"]);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun test resume/verify.test.ts`
Expected: FAIL, `Cannot find module './verify'`.

- [ ] **Step 3: Write `resume/verify.ts`**

```ts
// Report-only check of a finished Resume against the confirmed Facts it
// cites (spec decision 17). It never blocks: it lists what to look at, and
// the agent fixes the Resume or accepts the finding. The rules are
// resume-curation.md's Reference section. Reads builder_* views only.
import type { Database } from "bun:sqlite";
import type { Claim } from "./build";

export type Check =
  | "uncited"
  | "unconfirmed-fact"
  | "unmatched-number"
  | "missing-hedge"
  | "missing-recalled"
  | "claim-limit-pattern"
  | "claim-limit-prose"
  | "link-not-linkable"
  | "skill-not-linked"
  | "page-count";

export interface Finding {
  check: Check;
  where: string;
  message: string;
}

export interface CitedClaim extends Claim {
  where: string; // e.g. "experience: Elocity Technologies, bullet 2"
  link?: string;
}

export interface TextNumber {
  value: number;
  raw: string;
  index: number;
  end: number;
}

// A number standing on its own: not inside a word (B2B, 3D, 12th), with
// thousands commas, decimals, and a lakh/crore/k multiplier.
const NUM = /(?<![\w.,])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s*(lakh|crore)\b|(k)\b)?(?!\.?\w)/gi;

export function numbersIn(text: string): TextNumber[] {
  return [...text.matchAll(NUM)].map((m) => {
    let value = Number((m[1] + (m[2] ?? "")).replaceAll(",", ""));
    const mult = (m[3] ?? m[4] ?? "").toLowerCase();
    if (mult === "lakh") value *= 1e5;
    else if (mult === "crore") value *= 1e7;
    else if (mult === "k") value *= 1e3;
    return { value, raw: m[0], index: m.index!, end: m.index! + m[0].length };
  });
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;

const HEDGE_BEFORE: Record<string, RegExp> = {
  approx: /(?:\babout|\broughly|\baround|\bnearly|\bapproximately|\bapprox\.?|~)\s*[₹$]?\s*$/i,
  at_least: /(?:\bat least|\bmore than|\bover)\s*[₹$]?\s*$/i,
  at_most: /(?:\bup to|\bat most|\bunder|\bless than)\s*[₹$]?\s*$/i,
};
const HEDGE_NEEDED: Record<string, string> = {
  approx: "about / roughly / around / nearly / ~ before it",
  at_least: '"+" after it or "at least" before it',
  at_most: '"up to" or "at most" before it',
};

function hedged(text: string, n: TextNumber, precision: string): boolean {
  if (!(precision in HEDGE_BEFORE)) return true; // exact
  const before = text.slice(Math.max(0, n.index - 20), n.index);
  if (precision === "at_least" && text.slice(n.end).startsWith("+")) return true;
  return HEDGE_BEFORE[precision].test(before);
}

// A percentage its Facts support as a Derived figure: the floor of one of
// their numbers over another, never rounded up.
function derivedShare(text: string, n: TextNumber, values: number[]): boolean {
  if (!text.slice(n.end).startsWith("%")) return false;
  return values.some((a) => values.some((b) => b > 0 && a < b && Math.floor((a / b) * 100) === n.value));
}

type FactNumber = { fact_id: number; value: number | null; precision: string; basis: string | null };

export function verifyClaims(db: Database, claims: CitedClaim[]): Finding[] {
  const findings: Finding[] = [];
  for (const c of claims) {
    const add = (check: Check, message: string) => findings.push({ check, where: c.where, message });
    if (!c.facts.length) {
      add("uncited", `"${c.text}" cites no Fact`);
      continue;
    }
    const ph = c.facts.map(() => "?").join(",");
    const facts = db.query(`SELECT id, statement FROM builder_fact WHERE id IN (${ph})`).all(...c.facts) as { id: number; statement: string }[];
    for (const id of c.facts) if (!facts.some((f) => f.id === id)) add("unconfirmed-fact", `Fact ${id} is not a confirmed Fact`);

    const numbers = db.query(`SELECT fact_id, value, precision, basis FROM builder_fact_number WHERE fact_id IN (${ph})`).all(...c.facts) as FactNumber[];
    const values = numbers.flatMap((x) => (x.value == null ? [] : [x.value]));
    const stated = facts.flatMap((f) => numbersIn(f.statement).map((n) => n.value));
    for (const n of numbersIn(c.text)) {
      const matches = numbers.filter((x) => x.value != null && same(x.value, n.value));
      if (!matches.length) {
        if (!stated.some((v) => same(v, n.value)) && !derivedShare(c.text, n, values)) {
          add("unmatched-number", `"${n.raw}" matches no number in Facts ${c.facts.join(", ")}; if it is a Derived figure, check its inputs support it`);
        }
        continue;
      }
      if (!matches.some((x) => hedged(c.text, n, x.precision))) {
        add("missing-hedge", `"${n.raw}" is ${matches[0].precision} in Fact ${matches[0].fact_id}: needs ${HEDGE_NEEDED[matches[0].precision]}`);
      }
      if (matches.every((x) => x.basis === "recalled") && !/\brecalled\b|\bfrom memory\b/i.test(c.text)) {
        add("missing-recalled", `"${n.raw}" is recalled in Fact ${matches[0].fact_id}: say so (recalled / from memory)`);
      }
    }
  }
  return findings;
}
```

- [ ] **Step 4: Run the tests**

Run: `bun test resume/ scripts/`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add resume/verify.ts resume/verify.test.ts
git commit -m "Add verify: report uncited claims, unmatched numbers and missing hedges

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: `verify`: Claim limits, links, Skills and Tools, page count, and the CLI

**Files:**
- Modify: `resume/verify.ts`
- Test: `resume/verify.test.ts` (append)

**Interfaces:**
- Consumes:
  - `verifyClaims`, `CitedClaim`, `Finding` (Task 3)
  - `ResumeContent`, `readPdf` (Tasks 1–2)
  - `DEFAULT_ROOT`, `dbPath` from `scripts/portfolio/write.ts`
  - the views `builder_claim_limit`, `builder_claim_limit_fact`, `builder_fact_experience`, `builder_linkable_artifact` and `builder_skill`
- Produces:
  - `verifyClaims` also reports Claim limits. A limit counts when it is on an Experience a cited Fact belongs to, or when it guards a cited Fact. A `pattern` limit is tested against the claim text. A prose limit is listed once per document as "check by hand".
  - `claimsOf(content: ResumeContent): CitedClaim[]`
  - `linksOf(content: ResumeContent): { where: string; url: string }[]`
  - `verifyLinks(db: Database, links: { where: string; url: string }[]): Finding[]`: one finding per URL.
  - `verifySkills(db: Database, content: ResumeContent): Finding[]`
  - `verifyResume(db: Database, content: ResumeContent, pdf?: { pages: number; links: string[] }): Finding[]`
  - CLI `bun resume/verify.ts <selection.json> [resume.pdf]`

- [ ] **Step 1: Write the failing tests.** Append to `resume/verify.test.ts`, and extend its imports:

```ts
import { numbersIn, verifyClaims, verifyLinks, verifySkills, verifyResume, claimsOf, linksOf } from "./verify";
import { assertNoBaseTableAccess } from "./access-contract";
import { join } from "node:path";
import type { ResumeContent, Person } from "./build";
```

```ts
const PERSON: Person = { name: "A", location: "", email: "", phone: "", profiles: [] };

test("a pattern Claim limit fires on its own Experience or guarded Fact only; a prose limit is listed once", () => {
  const db = seeded();
  const a = addFact(db, 1, "Built a tender tracker.");
  const b = addFact(db, 1, "Logged tenders into the CRM.");
  db.exec(`INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES
    (1, 'Impact', 'any win rate', 'win rate', 'confirmed', 1),
    (1, 'Who used it', 'that the sales team used it', NULL, 'confirmed', 1),
    (2, 'Other', 'the word tracker', 'tracker', 'confirmed', 1)`);
  const claims = [
    { where: "b1", text: "Built a tender tracker that raised the win rate.", facts: [a] },
    { where: "b2", text: "Logged tenders into the CRM.", facts: [b] },
  ];
  expect(verifyClaims(db, claims).map((f) => [f.check, f.where])).toEqual([
    ["claim-limit-pattern", "b1"],
    ["claim-limit-prose", "b1"],
  ]);
  // Experience 2's limit binds once it guards a cited Fact directly.
  db.query("INSERT INTO claim_limit_fact (claim_limit_id, fact_id) VALUES (3, ?)").run(a);
  expect(verifyClaims(db, claims).filter((f) => f.check === "claim-limit-pattern").map((f) => f.message)).toEqual([
    "matches Claim limit 1 (Impact): must not say any win rate",
    "matches Claim limit 3 (Other): must not say the word tracker",
  ]);
});

test("only confirmed, public, own-work Artifacts may be linked, each URL reported once", () => {
  const db = seeded();
  db.exec(`INSERT INTO artifact (experience_id, kind, title, location, public, own_work, status, readback_id) VALUES
    (1, 'repo', 'rebuild', 'https://github.com/x/rebuild', 1, 1, 'confirmed', 1),
    (1, 'repo', 'fork', 'https://github.com/x/fork', 1, 0, 'confirmed', 1)`);
  const found = verifyLinks(db, [
    { where: "b1", url: "https://github.com/x/rebuild" },
    { where: "b2", url: "https://github.com/x/fork" },
    { where: "contact line", url: "https://github.com/x" },
    { where: "PDF", url: "https://github.com/x/fork" },
  ]);
  expect(found.map((f) => [f.check, f.where])).toEqual([
    ["link-not-linkable", "b2"],
    ["link-not-linkable", "contact line"],
  ]);
});

test("a Skills or Tools item prints only when it is that kind and linked to a confirmed Fact", () => {
  const db = seeded();
  const a = addFact(db, 1, "Deduplicated the Pipedrive workspace.");
  const draft = addFact(db, 1, "Set prices.", [], false);
  db.exec("INSERT INTO skill (name, kind) VALUES ('Pipedrive', 'tool'), ('Pricing analysis', 'skill')");
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?), (2, ?)").run(a, draft);
  const content: ResumeContent = {
    person: PERSON,
    sections: [
      { type: "tools", items: ["Pipedrive"] },
      { type: "skills", items: ["Pipedrive", "Pricing analysis"] },
    ],
  };
  expect(verifySkills(db, content).map((f) => f.message)).toEqual([
    '"Pipedrive" is not a skill linked to a confirmed Fact',
    '"Pricing analysis" is not a skill linked to a confirmed Fact',
  ]);
});

test("claimsOf and linksOf walk every Section; verifyResume reports a PDF over one page", () => {
  const content: ResumeContent = {
    person: { ...PERSON, profiles: ["https://github.com/x"] },
    sections: [
      { type: "summary", claim: { text: "Ops engineer.", facts: [1] } },
      {
        type: "experience",
        entries: [{ org: "Elocity", title: "MT", dates: "2026", link: "https://github.com/x/r", bullets: [
          { text: "Did a.", facts: [1] },
          { text: "Did b.", facts: [2], link: "https://github.com/x/b" },
        ] }],
      },
      { type: "education", entries: [{ school: "IIT Madras", degreeField: "B.Tech", dates: "2017 - 2023", facts: [3] }], sideNote: { text: "CAT 96.8%ile", facts: [4] } },
      { type: "certifications", entries: [{ name: "Cert", issuer: "Academy", dates: "2024", facts: [5], link: "https://example.com/c" }] },
    ],
  };
  expect(claimsOf(content).map((c) => c.where)).toEqual([
    "summary",
    "experience: Elocity, bullet 1",
    "experience: Elocity, bullet 2",
    "education: IIT Madras",
    "education: side note",
    "certifications: Cert",
  ]);
  expect(linksOf(content).map((l) => l.url)).toEqual(["https://github.com/x", "https://github.com/x/r", "https://github.com/x/b", "https://example.com/c"]);
  expect(verifyResume(seeded(), content, { pages: 2, links: [] }).filter((f) => f.check === "page-count")).toHaveLength(1);
  expect(verifyResume(seeded(), content, { pages: 1, links: [] }).filter((f) => f.check === "page-count")).toHaveLength(0);
});

test("verify.ts reads builder_* views only", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "verify.ts"));
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `bun test resume/verify.test.ts`
Expected: FAIL. `verifyLinks` and the others are not exported, and the Claim limit test gets `[]`.

- [ ] **Step 3: Implement.** In `resume/verify.ts`, replace the two import lines with:

```ts
import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { readPdf, type Claim, type ResumeContent } from "./build";
import { DEFAULT_ROOT, dbPath } from "../scripts/portfolio/write";
```

Change the header comment's last two lines to:

```ts
// resume-curation.md's Reference section. Reads builder_* views only.
//
// Run: bun resume/verify.ts <selection.json> [resume.pdf]
//   selection.json is the <name>.json compile() writes beside the PDF.
```

In `verifyClaims`, replace its final `return findings;` with:

```ts
  return [...findings, ...claimLimitFindings(db, claims)];
```

Append to the end of the file:

```ts
type Limit = { id: number; subject: string; must_not_say: string; pattern: string | null };

// The Claim limits binding a claim: those on an Experience one of its Facts
// belongs to, and those guarding one of its Facts directly. A pattern limit
// is tested against the claim; a prose one can only be read, so it is listed
// once per document for the agent to check by hand.
function claimLimitFindings(db: Database, claims: CitedClaim[]): Finding[] {
  const findings: Finding[] = [];
  const listed = new Set<number>();
  for (const c of claims) {
    if (!c.facts.length) continue;
    const ph = c.facts.map(() => "?").join(",");
    const limits = db.query(
      `SELECT DISTINCT cl.id, cl.subject, cl.must_not_say, cl.pattern FROM builder_claim_limit cl
       WHERE cl.experience_id IN (SELECT experience_id FROM builder_fact_experience WHERE fact_id IN (${ph}))
          OR cl.id IN (SELECT claim_limit_id FROM builder_claim_limit_fact WHERE fact_id IN (${ph}))
       ORDER BY cl.id`,
    ).all(...c.facts, ...c.facts) as Limit[];
    for (const l of limits) {
      if (l.pattern) {
        let re: RegExp;
        try {
          re = new RegExp(l.pattern, "i");
        } catch {
          findings.push({ check: "claim-limit-pattern", where: c.where, message: `Claim limit ${l.id}'s pattern is not a valid regex: ${l.pattern}` });
          continue;
        }
        if (re.test(c.text)) findings.push({ check: "claim-limit-pattern", where: c.where, message: `matches Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
      } else if (!listed.has(l.id)) {
        listed.add(l.id);
        findings.push({ check: "claim-limit-prose", where: c.where, message: `check by hand, Claim limit ${l.id} (${l.subject}): must not say ${l.must_not_say}` });
      }
    }
  }
  return findings;
}

// Every claim on the Resume, labelled with where it sits. Entry headers
// (org, title, dates) aren't claims here: they come from builder_experience.
export function claimsOf(content: ResumeContent): CitedClaim[] {
  const out: CitedClaim[] = [];
  for (const s of content.sections) {
    switch (s.type) {
      case "summary":
        out.push({ ...s.claim, where: "summary" });
        break;
      case "experience":
      case "projects":
      case "positions":
      case "extracurricular":
        for (const e of s.entries) e.bullets.forEach((b, i) => out.push({ ...b, where: `${s.type}: ${e.org}, bullet ${i + 1}` }));
        break;
      case "education":
        for (const e of s.entries) out.push({ text: e.degreeField, facts: e.facts, where: `education: ${e.school}` });
        if (s.sideNote) out.push({ ...s.sideNote, where: "education: side note" });
        if (s.other) out.push({ ...s.other, where: "education: other" });
        break;
      case "certifications":
        for (const c of s.entries) out.push({ text: c.name, facts: c.facts, link: c.link, where: `certifications: ${c.name}` });
        break;
    }
  }
  return out;
}

// Every URL the Resume links: the contact line's profiles, then each Entry,
// Bullet and certification link, in page order.
export function linksOf(content: ResumeContent): { where: string; url: string }[] {
  const out = content.person.profiles.map((url) => ({ where: "contact line", url }));
  for (const s of content.sections) {
    if (s.type === "experience" || s.type === "projects" || s.type === "positions" || s.type === "extracurricular") {
      for (const e of s.entries) {
        if (e.link) out.push({ where: `${s.type}: ${e.org}`, url: e.link });
        e.bullets.forEach((b, i) => b.link && out.push({ where: `${s.type}: ${e.org}, bullet ${i + 1}`, url: b.link }));
      }
    }
    if (s.type === "certifications") for (const c of s.entries) if (c.link) out.push({ where: `certifications: ${c.name}`, url: c.link });
  }
  return out;
}

// A Resume links only a confirmed, public Artifact of the job seeker's own
// work (spec decision 9).
export function verifyLinks(db: Database, links: { where: string; url: string }[]): Finding[] {
  const linkable = new Set((db.query("SELECT location FROM builder_linkable_artifact").all() as { location: string }[]).map((r) => r.location));
  const reported = new Set<string>();
  const findings: Finding[] = [];
  for (const l of links) {
    if (linkable.has(l.url) || reported.has(l.url)) continue;
    reported.add(l.url);
    findings.push({ check: "link-not-linkable", where: l.where, message: `${l.url} is not a confirmed public Artifact of the job seeker's own work (builder_linkable_artifact)` });
  }
  return findings;
}

// A Skill or Tool prints only when linked to a confirmed Fact (spec decision 7).
export function verifySkills(db: Database, content: ResumeContent): Finding[] {
  const findings: Finding[] = [];
  for (const s of content.sections) {
    if (s.type !== "skills" && s.type !== "tools") continue;
    const kind = s.type === "skills" ? "skill" : "tool";
    const names = new Set((db.query("SELECT DISTINCT name FROM builder_skill WHERE kind = ?").all(kind) as { name: string }[]).map((r) => r.name));
    for (const item of s.items) {
      if (!names.has(item)) findings.push({ check: "skill-not-linked", where: s.type, message: `"${item}" is not a ${kind} linked to a confirmed Fact` });
    }
  }
  return findings;
}

export function verifyResume(db: Database, content: ResumeContent, pdf?: { pages: number; links: string[] }): Finding[] {
  const links = linksOf(content);
  if (pdf) for (const url of pdf.links) links.push({ where: "PDF", url });
  const findings = [...verifyClaims(db, claimsOf(content)), ...verifyLinks(db, links), ...verifySkills(db, content)];
  if (pdf && pdf.pages !== 1) findings.push({ check: "page-count", where: "PDF", message: `${pdf.pages} pages; every Resume is one page` });
  return findings;
}

if (import.meta.main) {
  const [jsonPath, pdfPath] = process.argv.slice(2);
  if (!jsonPath) {
    console.error("usage: bun resume/verify.ts <selection.json> [resume.pdf]");
    process.exit(1);
  }
  const content = JSON.parse(readFileSync(jsonPath, "utf8")) as ResumeContent;
  const db = new Database(dbPath(DEFAULT_ROOT), { readonly: true });
  const findings = verifyResume(db, content, pdfPath ? readPdf(pdfPath) : undefined);
  db.close();
  if (!findings.length) console.log("no findings");
  for (const f of findings) console.log(`${f.check.padEnd(20)}${f.where}\n${" ".repeat(20)}${f.message}`);
}
```

- [ ] **Step 4: Run the tests, then the CLI against the real Portfolio**

```bash
bun test resume/ scripts/
bun resume/build.ts
bun resume/verify.ts resume/build/fixture/fixture.json resume/build/fixture/fixture.pdf; echo "exit $?"
```

Expected:
- All tests pass.
- The CLI prints a report and `exit 0`. The fixture's Fact ids point at unrelated real Facts, so `unmatched-number` findings are expected.
- The four `janefixture` URLs and the two profile URLs each show `link-not-linkable` once.
- Every Skills and Tools item shows `skill-not-linked`, since the real Portfolio has no `skill_fact` rows yet.

- [ ] **Step 5: Commit**

```bash
git add resume/verify.ts resume/verify.test.ts
git commit -m "verify: report Claim limits, unlinkable URLs, unlinked Skills and Tools, and page count

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Point the agent docs at the new rendering

**Files:**
- Modify: `resume/README.md`, `CLAUDE.md`, `docs/agents/resume-curation.md`

**Interfaces:**
- Consumes: `compile`, `finalize`, `verify.ts` CLI, the Section types.

- [ ] **Step 1: Check `docs/agents/resume-curation.md` is clean.** Run `git diff --stat docs/agents/resume-curation.md`. If it shows changes, stop: ask the job seeker to commit their own edits first. Continue once it prints nothing.

- [ ] **Step 2: Load `mattpocock-skills:writing-for-agents`.**

- [ ] **Step 3: Replace `resume/README.md`** with:

```markdown
# resume/

LaTeX Template and build tooling for the Resume. Choosing what goes on a Resume is the agent's own judgement, following `docs/agents/resume-curation.md`. This folder turns a finished Selection into a PDF, enforces the one-page rule, and reports what a finished Resume claims that its Facts don't back.

- `template.tex`: layout only. It holds one macro per Section type, and each macro is the only place that Section's title lives: Summary, Experience, Projects and Papers, Academic Qualifications, Positions of Responsibility, Extra-Curricular Achievements, Skills, Tools, Certifications. There is no Links Section. `\Person` prints the name and one centred contact line. `\LinkTag` prints a hyperlinked `[URL]`. 10pt type and a 0.5in margin are fixed floors.
- `build.ts`:
  - `ResumeContent` is `{ person, sections }`. `sections` is the Selection's Sections in the order the Resume shows them. Each type appears at most once and is never empty.
  - Every claim is `{ text, facts }`: Bullets, Summary, education rows, the side note, certifications. `facts` are the confirmed Fact ids it cites.
  - `person.profiles` are the LinkedIn and GitHub URLs from `builder_linkable_artifact` (kind `profile`). An Entry, Bullet or certification `link` prints as `[URL]` beside it.
  - `compile(content, outDir, name)` writes the PDF, its text, and `<name>.json` (the Selection). It returns `pages`, `overflowLines` (how far past page 1) and `links`.
  - `finalize(result, "data/resumes/<name>.pdf")` is the only way a build becomes a Resume. It refuses anything but one page.
  - `bun resume/build.ts` builds a fixture with every Section.
- `verify.ts`: `bun resume/verify.ts <selection.json> <resume.pdf>` reports findings and never blocks. Read each one, then fix the Resume or accept it knowingly. It reports:
  - claims with no Fact, or citing an unconfirmed Fact
  - numbers no cited Fact holds
  - missing hedges (approx, at least, recalled)
  - `pattern` Claim limits hit, and prose Claim limits to check by hand
  - links outside `builder_linkable_artifact`
  - Skills or Tools not linked to a confirmed Fact
  - a page count other than 1
- `citation-checklist.ts`: `citationChecklist(db)` and `groupBySection()` list every confirmed Experience with its confirmed Facts, bucketed by the kind-derived Sections. Use them to survey the whole Portfolio before curating.
- `access-contract.ts`: `assertNoBaseTableAccess(file)`. Code here reads `builder_*` views only, never a base table.
- `build/`: scratch output, gitignored.

## Toolchain

- **Tectonic 0.17.0**, invoked by full path (`C:\Users\navaneeth\AppData\Local\Programs\tectonic\tectonic.exe`), bundle pinned to `https://relay.fullyjustified.net/default_bundle_v33.tar`.
- Fonts (Calibri, 4 weights) are copied from `C:\Windows\Fonts` at build time, never committed.
- `pdftotext` reads the page count. Link targets are read from the PDF's compressed streams (`pdfLinks()`).
- **Fallback**: MiKTeX's `xelatex` can compile `template.tex` with the fonts in a `fonts/` folder beside it. Manual only.
```

- [ ] **Step 4: Edit `CLAUDE.md`.** Replace the line:

```markdown
- **Base/full Resume request**: asked for a general or full Resume rather than one for a stated Job, follow `resume-curation.md` identically except the one-page rule (step 6) doesn't apply — the render is allowed to run longer than a page.
```

with:

```markdown
- **Base Resume request**: asked for a general Resume rather than one for a stated Job, follow `resume-curation.md` identically. It is one page too; `finalize()` refuses more.
```

- [ ] **Step 5: Edit `docs/agents/resume-curation.md`.**

In step 3, replace:

```markdown
Skills sits outside this table — it's not derived from an Experience at all. Join `skill`/`skill_fact` against `builder_fact` yourself (Reference section, below) to see which skills are actually citable; there's no separate checklist helper for it.
```

with:

```markdown
Summary, Skills, Tools and Certifications sit outside this table. `builder_skill` lists each Skill (an ability: CRM data hygiene) and Tool (a named product: Pipedrive) with the confirmed Fact that shows it; only those can print. The Selection picks which Sections appear and in what order (`ResumeContent.sections`).
```

In step 6, replace:

```markdown
Run `compile()` (`resume/build.ts`) — don't estimate. For a Resume made for a stated Job, the result must be exactly one page; if it isn't, cut in this order: bullets mapped to no requirement, then whole low-relevance Sections/Entries, then bullets mapped only to context terms. Never shorten a bullet to lose a qualifier or truncate a number. A general/full Resume (not tied to a Job) has no page-count constraint — everything else on this page still applies identically.
```

with:

```markdown
Run `compile()` (`resume/build.ts`) — don't estimate. Every Resume is one page, for a stated Job or not; `overflowLines` says how far a build ran over. Cut in this order: bullets mapped to no requirement, then whole low-relevance Sections/Entries, then bullets mapped only to context terms. Never shorten a bullet to lose a qualifier or truncate a number.

Then run `bun resume/verify.ts <build>/<name>.json <build>/<name>.pdf`. It reports, and never blocks. Read every finding and fix the Resume or accept it on purpose. A `claim-limit-prose` line is a limit only you can check; say how you checked it in the log entry.
```

In step 7, replace:

```markdown
Name the finalized PDF `<role-slug>[-<company-slug>]_navaneeth_6369555936_<UTC-ISO-basic>.pdf` under `data/resumes/`
```

with:

```markdown
Write the finalized Resume with `finalize(result, "data/resumes/<role-slug>[-<company-slug>]_navaneeth_6369555936_<UTC-ISO-basic>.pdf")` (it writes the Selection JSON beside it)
```

In the Reference section, replace the **Skills** bullet with:

```markdown
- **Skills and Tools**: an item prints only when `builder_skill` lists it, with its `kind` matching the Section (`skill` for Skills, `tool` for Tools).
- **Links**: a Bullet, Entry or certification `link`, and the contact line's profiles, come only from `builder_linkable_artifact`. A public rebuild is described as a rebuild (Claim limits 6 and 36).
```

- [ ] **Step 6: Check and commit**

```bash
bun test resume/ scripts/
git add resume/README.md CLAUDE.md docs/agents/resume-curation.md
git commit -m "Document per-Resume Section order, links, the one-page rule and verify

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After this plan

- **Skills and Tools have no data yet.** `skill` holds 54 rows, all `kind='skill'`, many of them duplicates in lowercase ("SEO / keyword research" and "seo keyword research"), and there are no `skill_fact` links. Named products such as Pipedrive, Seller Central and Claude Code aren't Tools yet. So a Skills or Tools Section can't print anything until an `/ingest`-style pass does three things:
  - dedupes the rows
  - sets `kind`
  - links each row to the confirmed Facts that show it

  That pass ends in one Read-back with the job seeker.
- **No Claim limit has a `pattern`.** `verify` lists all of them as `claim-limit-prose`. Proposing patterns for the mechanically checkable ones (35 CGPA, 11 competitor names, 3 job title, 4 Chief of Staff) would let `verify` catch those automatically. Confirm the patterns in a Read-back.
- **Plain-text Documents** write the full URL instead of `[URL]` (decision 8). That is Plan 4, with `/write`.
