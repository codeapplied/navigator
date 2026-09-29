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
import { dirname, join } from "node:path";
import { inflateSync } from "node:zlib";
import type { DocumentContent } from "./document";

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
  // scores: one plain line under the degrees, e.g. entrance-exam ranks.
  | { type: "education"; entries: EduEntry[]; other?: Claim; sideNote?: Claim; scores?: Claim }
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
// An Entry's own [URL] sits in the right column before its dates: the org's
// fixed-width zone has no room for it beside a long name.
function entryBlock(e: EntryBlock): string {
  const bullets = e.bullets.map((b) => `\\TBul{${tex(b.text)}${linkTag(b.link)}}`).join("\n");
  const dates = e.link ? `\\LinkTag{${texUrl(e.link)}} ${tex(e.dates)}` : tex(e.dates);
  return `\\EntryHeader{${tex(e.org)}}{${tex(e.title)}}{${dates}}\n${bullets}\n`;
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
      if (s.scores) rows.push(`\\EduScoresRow{${tex(s.scores.text)}}`);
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

interface TexBuild {
  pdfPath: string;
  txtPath: string;
  read: PdfRead;
  seconds: number;
  tectonicVersion: string;
}

// Calibri draws U+002D and U+2010 with one glyph, and xdvipdfmx's ToUnicode
// map names U+2010 for it, so a typed hyphen read back from the PDF as
// U+2010 and an ATS searching "lead-enrichment" missed it. The templates turn
// PDF compression off, so each map is plain text here: "2010" -> "002D" keeps
// every byte offset, and the xref stays valid. A map that covers U+2010 in a
// form this doesn't rewrite fails the build rather than ship the wrong hyphen.
export function fixHyphenToUnicode(pdf: Buffer): Buffer {
  const s = pdf.toString("latin1");
  const cmaps = [...s.matchAll(/begincmap[\s\S]*?endcmap/g)];
  if (s.includes("/ToUnicode") && !cmaps.length) {
    throw new Error("the PDF's ToUnicode maps are compressed: the template needs \\special{dvipdfmx:config z 0}");
  }
  let out = s;
  for (const m of cmaps) {
    const fixed = m[0].replace(/beginbfchar[\s\S]*?endbfchar/g, (block) => block.replace(/(<[0-9A-Fa-f]+>\s*)<2010>/g, "$1<002D>"));
    for (const r of fixed.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
      for (const [, lo, hi, dst] of r[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*(<[0-9A-Fa-f]+>|\[[^\]]*\])/g)) {
        const covers = dst.startsWith("[")
          ? /<2010>/i.test(dst)
          : parseInt(dst.slice(1, -1), 16) <= 0x2010 && 0x2010 <= parseInt(dst.slice(1, -1), 16) + parseInt(hi, 16) - parseInt(lo, 16);
        if (covers) throw new Error(`a ToUnicode bfrange <${lo}> <${hi}> ${dst} covers U+2010; extend fixHyphenToUnicode`);
      }
    }
    out = out.replace(m[0], () => fixed);
  }
  return Buffer.from(out, "latin1");
}

// Copies a template and the fonts into a fresh outDir, writes content.tex,
// compiles with Tectonic, and reads the PDF back. outDir is caller-owned
// scratch space; it is wiped at the start of every call, so each name should
// get its own subdirectory.
function tectonicBuild(templateFile: string, contentTex: string, outDir: string, name: string): TexBuild {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "fonts"), { recursive: true });
  mkdirSync(join(outDir, "out"), { recursive: true });
  for (const f of FONT_FILES) copyFileSync(`C:/Windows/Fonts/${f}.ttf`, join(outDir, "fonts", `${f}.ttf`));
  copyFileSync(join(HERE, templateFile), join(outDir, templateFile));
  writeFileSync(join(outDir, "content.tex"), contentTex);

  const tectonicVersion = Bun.spawnSync([TECTONIC, "--version"]).stdout.toString().trim();

  const t0 = Date.now();
  const r = Bun.spawnSync(
    [TECTONIC, "-X", "compile", templateFile, "--outdir", "out", "--bundle", TECTONIC_BUNDLE, "-C"],
    { cwd: outDir }
  );
  const seconds = (Date.now() - t0) / 1000;
  console.log(`tectonic ${tectonicVersion} | bundle ${TECTONIC_BUNDLE} | ${seconds.toFixed(1)}s`);
  if (r.exitCode !== 0) throw new Error(`tectonic compile failed:\n${r.stderr.toString()}`);

  const pdfPath = join(outDir, `${name}.pdf`);
  writeFileSync(pdfPath, fixHyphenToUnicode(readFileSync(join(outDir, "out", templateFile.replace(/\.tex$/, ".pdf")))));
  const read = readPdf(pdfPath);
  const txtPath = join(outDir, `${name}.txt`);
  writeFileSync(txtPath, read.text);
  return { pdfPath, txtPath, read, seconds, tectonicVersion };
}

function buildResult(b: TexBuild, jsonPath: string): BuildResult {
  return {
    pdfPath: b.pdfPath,
    txtPath: b.txtPath,
    jsonPath,
    pages: b.read.pages,
    overflowLines: b.read.overflowLines,
    links: b.read.links,
    seconds: b.seconds,
    tectonicVersion: b.tectonicVersion,
    tectonicBundle: TECTONIC_BUNDLE,
  };
}

// A Resume build of any length is returned so its overflow can be read;
// finalize() is where the one-page rule is enforced.
export function compile(content: ResumeContent, outDir: string, name: string): BuildResult {
  const b = tectonicBuild("template.tex", renderContentTex(content), outDir, name);
  const jsonPath = join(outDir, `${name}.json`);
  writeFileSync(jsonPath, JSON.stringify(content, null, 2));
  return buildResult(b, jsonPath);
}

// A Cover letter as a PDF, for an upload (spec decision 4). Its links show
// as [URL], as on a Resume. Plain-text letters go through renderText().
export function renderLetterTex(doc: DocumentContent, person: Person): string {
  if (doc.kind !== "cover_letter") throw new Error(`renderLetterTex renders a cover_letter, not a ${doc.kind}`);
  if (!doc.parts.length) throw new Error("cover_letter has no parts");
  const heading = doc.heading?.trim() ? `${tex(doc.heading)}\\par\n` : "";
  const paras = doc.parts.map((p) => `${tex(p.text)}${linkTag(p.link)}\\par`).join("\n");
  const lines = (doc.signoff ?? "").split("\n").filter((l) => l.trim()).map(tex);
  const signoff = lines.length ? `\n\\Signoff{${lines.join("\\\\\n")}}` : "";
  return (
    `\\newcommand{\\PersonBlock}{\\Person{${tex(person.name)}}{${contactLine(person)}}}\n` +
    `\\newcommand{\\LetterBody}{%\n${heading}${paras}${signoff}\n}\n`
  );
}

export function compileLetter(doc: DocumentContent, person: Person, outDir: string, name: string): BuildResult {
  const b = tectonicBuild("letter.tex", renderLetterTex(doc, person), outDir, name);
  const jsonPath = join(outDir, `${name}.json`);
  writeFileSync(jsonPath, JSON.stringify(doc, null, 2));
  return buildResult(b, jsonPath);
}

// Copies a build's PDF to destPdf and its content JSON beside it (same
// name, .json). A Resume goes through finalize(), which calls this.
export function keep(result: BuildResult, destPdf: string): void {
  if (!/\.pdf$/.test(destPdf)) throw new Error(`keep writes a .pdf; got ${destPdf}`);
  mkdirSync(dirname(destPdf), { recursive: true });
  copyFileSync(result.pdfPath, destPdf);
  copyFileSync(result.jsonPath, destPdf.replace(/\.pdf$/, ".json"));
}

// The one-page rule (spec decision 5, a Fit rule): every Resume is one page,
// job-targeted or standalone. A build becomes a Resume only here, and only
// when it is one page. The page count is read again from the PDF itself, so
// a stale or edited BuildResult can't carry a longer build through.
export function finalize(result: BuildResult, destPdf: string): void {
  if (!/\.pdf$/.test(destPdf)) throw new Error(`finalize writes a .pdf; got ${destPdf}`);
  const { pages, overflowLines } = readPdf(result.pdfPath);
  if (pages !== 1) {
    throw new Error(`a Resume is one page; this build is ${pages} pages (${overflowLines} lines past page 1). Cut and rebuild.`);
  }
  keep(result, destPdf);
}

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

if (import.meta.main) {
  const outDir = join(HERE, "build", "fixture");
  const result = compile(FIXTURE, outDir, "fixture");
  console.log(`built ${result.pdfPath} | pages=${result.pages} | links=${result.links.length}`);
  if (result.pages !== 1) {
    console.error(`FAILED: expected exactly 1 page, got ${result.pages} (${result.overflowLines} lines over)`);
    process.exit(1);
  }
}
