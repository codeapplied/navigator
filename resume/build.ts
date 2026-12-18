// Compiles resume/template.tex into a one- or two-page PDF via Tectonic.
//
// A ResumeContent is one Selection, rendered: the contact line, then the
// Sections the Selection chose, in the order it chose them (spec decisions
// 5-8). Every claim carries the ids of the Facts it cites; the render
// ignores them, and resume/verify.ts checks the finished Resume against them.
//
// Run: bun resume/build.ts   (builds FIXTURE, proving the toolchain end to end)
//      bun resume/build.ts [--issue <n> | --job <application id>] <selection.json> <draft name>
//        (builds a saved Selection into that issue's or Job's folder under navigator-data/drafts/,
//        #774; inside an issue's worktree the issue is read from its folder name)
//
// Tectonic 0.17.0, found on PATH (navigator-vm: ~/.local/bin/tectonic,
// docs/vm-setup.md step 2). Bundle is pinned below and logged on every build. Fallback: if Tectonic is
// unavailable, MiKTeX can compile template.tex with the same four fonts
// copied into ./fonts/ (`xelatex` or `lualatex` -- \usepackage{fontspec}
// needs one of them); that path is not automated here.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { inflateSync } from "node:zlib";
import type { DocumentContent } from "./document";
import { DRAFTS_DIR, draftTarget, draftTargetOfCwd, draftsFolder, tidyDraftsFolder } from "../scripts/data-dir";
import type { Database } from "bun:sqlite";
import { sha256File } from "../scripts/portfolio/inbox-status";
import { confirmLineEvidence, type ShownLine } from "../scripts/portfolio/line-evidence";

const HERE = import.meta.dir;
const TECTONIC_BUNDLE = "https://relay.fullyjustified.net/default_bundle_v33.tar";
// Carlito (OFL-1.1, apt fonts-crosextra-carlito): metric-compatible with
// Calibri, so line breaks and page fit match Resumes built with Calibri.
const FONT_DIR = "/usr/share/fonts/truetype/crosextra";
const FONT_FILES = ["Carlito-Regular", "Carlito-Bold", "Carlito-Italic", "Carlito-BoldItalic"];

export interface Claim {
  text: string;
  facts: number[]; // ids of the confirmed Facts this claim cites
}
export interface Bullet extends Claim {
  link?: string; // a builder_linkable_artifact location, shown as [URL]
  viewpoints?: number[]; // at most one saw or believe viewpoint, linked by viewpoint_fact to a Fact this Bullet cites (#1103)
}
export interface EntryBlock {
  org: string;
  title: string;
  dates: string;
  link?: string;
  // A little-known employer: one plain factual line under the header (what
  // kind of company, where), citing its Facts. No adjectives or figures
  // (docs/research/resume-employer-description.md, the job seeker 2026-10-30).
  about?: { text: string; facts: number[] };
  bullets: Bullet[];
}
export interface EduEntry {
  school: string;
  location?: string; // its own field, never appended to school: a parser can't split "Udaipur, India" off a name that holds a city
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

// One labelled Skills line. kind, when set, says which builder_skill kind
// every item must be; a line without it groups one function's Skills and
// Tools together, each item checked as the kind builder_skill records.
export interface SkillGroup {
  label: string;
  kind?: "skill" | "tool";
  items: string[];
  // A Skill (never a Tool) backed by a Profile statement instead of own work
  // (#1035 D1), keyed by the item as printed.
  profileCites?: Record<string, ProfileCite>;
}

// A Profile statement (CONTEXT.md, #1035 D1): a line of the job seeker's own
// on what they can do, focus on or want, kept on a Read-back, so a confirmed
// viewpoint, goal or attribute (never a weakness). It prints only in the
// Summary's Profile line and behind a Skills item, as "can do" or "focused
// on" wording; Bullets keep Facts or Line evidence, and one saw or believe
// viewpoint may ride on a Bullet with its linked Fact (#1103).
export interface ProfileCite {
  viewpoints?: number[];
  goals?: number[];
  attributes?: number[];
}
export interface ProfileClaim extends ProfileCite {
  text: string;
}

// leadership holds positions of responsibility and achievements alike, in
// one Section (grilled 2026-09-29): a parser drops a heading it doesn't
// recognize, and "Positions of Responsibility" is one.
export type Section =
  // profileLine: the Summary's Profile wording, printed after its Fact-cited
  // claim and checked on its own (#1035 D1); the headline is the claim's opening.
  | { type: "summary"; claim: Claim; profileLine?: ProfileClaim }
  | { type: "experience" | "projects" | "leadership"; entries: EntryBlock[] }
  // other: de-emphasized incomplete/withdrawn programs, one line (issue #38).
  // sideNote: right-aligned on the title bar (issue #37), e.g. a CAT percentile.
  // scores: one plain line under the degrees, e.g. entrance-exam ranks.
  | { type: "education"; entries: EduEntry[]; other?: Claim; sideNote?: Claim; scores?: Claim }
  | { type: "skills"; groups: SkillGroup[] }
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
  // ISO time of the Selection's first build, kept in its JSON. Tectonic gets it
  // as SOURCE_DATE_EPOCH, so the same Selection builds the same PDF bytes and
  // the Approve press's sha256 still matches after a rebuild (#798).
  builtAt?: string;
  // What the job seeker chose to keep on the page, in their words (#765). A
  // rebuild starts from the last Base Resume's Selection, so these carry over:
  // dropping one needs the job seeker's yes. A kept Skills item still needs
  // a linked confirmed Fact (Quality bar H7, #1056).
  keeps?: Keep[];
}

// item: a Skills or Tools name exactly as printed, or a short label for a
// Bullet or a list item; said: the job seeker's words; on: the date (IST).
export interface Keep {
  item: string;
  said: string;
  on: string;
}

// The template macro each Section type renders through.
const SECTION_MACRO: Record<SectionType, string> = {
  summary: "SummarySection",
  experience: "ExperienceSection",
  projects: "ProjectsSection",
  education: "EducationSection",
  leadership: "LeadershipSection",
  skills: "SkillsSection",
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

// A link prints its short address, clickable (2026-11-13: "[URL]" read as an unfilled placeholder).
const linkTex = (url: string) => `\\LinkTag{${texUrl(url)}}{${tex(displayUrl(url))}}`;
const linkTag = (url?: string) => (url ? ` ${linkTex(url)}` : "");

// One Entry shape for every Entry Section (issue #55 grill): a bold
// org/title/dates line via \EntryHeader, then one \TBul paragraph per Bullet.
// An Entry's own link sits just before its dates.
function entryBlock(e: EntryBlock): string {
  const bullets = e.bullets.map((b) => `\\TBul{${tex(b.text)}${linkTag(b.link)}}`).join("\n");
  const dates = e.link ? `${linkTex(e.link)} ${tex(e.dates)}` : tex(e.dates);
  const about = e.about ? `\\EntryAbout{${tex(e.about.text)}}\n` : "";
  return `\\EntryHeader{${tex(e.org)}}{${tex(e.title)}}{${dates}}\n${about}${bullets}\n`;
}

function entriesBlock(entries: EntryBlock[]): string {
  return entries.map(entryBlock).join("\\vspace{4pt}\n");
}

function sectionBody(s: Section): string {
  switch (s.type) {
    case "summary":
      return `${tex([s.claim.text, s.profileLine?.text].filter(Boolean).join(" "))}\\par`;
    case "experience":
    case "projects":
    case "leadership":
      return entriesBlock(s.entries);
    case "education": {
      const rows = s.entries.map((e) => `\\EduRow{${tex(e.school)}}{${tex(e.location ?? "")}}{${tex(e.degreeField)}}{${tex(e.dates)}}`);
      if (s.scores) rows.push(`\\EduScoresRow{${tex(s.scores.text)}}`);
      if (s.other) rows.push(`\\EduOtherRow{${tex(s.other.text)}}`);
      return rows.join("\n");
    }
    case "skills":
      return s.groups.map((g) => `\\SkillGroup{${tex(g.label)}}{${g.items.map(tex).join(", ")}}`).join("\n");
    case "certifications":
      return s.entries.map((c) => `\\CertRow{${tex(c.name)}${linkTag(c.link)}}{${tex(c.issuer)}}{${tex(c.dates)}}`).join("\n");
  }
}

function isEmpty(s: Section): boolean {
  if (s.type === "summary") return !s.claim.text.trim();
  if (s.type === "skills") return !s.groups.length || s.groups.some((g) => !g.items.length);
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
  // The PDF's Title and Author, shown by viewers and some ATS, match the
  // heading's name (the job seeker, 2026-10-29).
  return (
    `\\hypersetup{pdftitle={${tex(content.person.name)} – Resume}, pdfauthor={${tex(content.person.name)}}}\n` +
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

// The Tectonic binary on PATH; which is injectable for tests.
export function findTectonic(which: (cmd: string) => string | null = Bun.which): string {
  const path = which("tectonic");
  if (!path) throw new Error("tectonic not found on PATH: install Tectonic 0.17.0 (docs/vm-setup.md, 2. Updates and tools)");
  return path;
}

// Compiles in a temporary working folder (the template, the fonts, content.tex
// and Tectonic's output), then writes only <name>.pdf and <name>.txt to outDir
// and deletes the working folder. Files already in outDir are left alone, so
// Drafts for several targets sit side by side in the issue's or Job's Drafts
// folder (data folder, #774), and a rebuild of the same name replaces its last Draft.
function tectonicBuild(templateFile: string, contentTex: string, outDir: string, name: string, builtAt?: string): TexBuild {
  const work = mkdtempSync(join(tmpdir(), "navigator-tex-"));
  try {
    mkdirSync(join(work, "fonts"));
    mkdirSync(join(work, "out"));
    for (const f of FONT_FILES) copyFileSync(join(FONT_DIR, `${f}.ttf`), join(work, "fonts", `${f}.ttf`));
    copyFileSync(join(HERE, templateFile), join(work, templateFile));
    writeFileSync(join(work, "content.tex"), contentTex);

    const tectonic = findTectonic();
    const tectonicVersion = Bun.spawnSync([tectonic, "--version"]).stdout.toString().trim();

    const t0 = Date.now();
    const r = Bun.spawnSync(
      [tectonic, "-X", "compile", templateFile, "--outdir", "out", "--bundle", TECTONIC_BUNDLE, "-C"],
      { cwd: work, env: builtAt ? { ...process.env, SOURCE_DATE_EPOCH: String(Math.floor(Date.parse(builtAt) / 1000)) } : process.env }
    );
    const seconds = (Date.now() - t0) / 1000;
    console.log(`tectonic ${tectonicVersion} | bundle ${TECTONIC_BUNDLE} | ${seconds.toFixed(1)}s`);
    if (r.exitCode !== 0) throw new Error(`tectonic compile failed:\n${r.stderr.toString()}`);

    mkdirSync(outDir, { recursive: true });
    const pdfPath = join(outDir, `${name}.pdf`);
    writeFileSync(pdfPath, fixHyphenToUnicode(readFileSync(join(work, "out", templateFile.replace(/\.tex$/, ".pdf")))));
    const read = readPdf(pdfPath);
    const txtPath = join(outDir, `${name}.txt`);
    writeFileSync(txtPath, read.text);
    return { pdfPath, txtPath, read, seconds, tectonicVersion };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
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
// finalize() is where the page limit is enforced.
// A Selection with no builtAt gets the current time on this, its first build.
export function compile(content: ResumeContent, outDir: string, name: string): BuildResult {
  const stamped: ResumeContent = content.builtAt ? content : { ...content, builtAt: new Date().toISOString() };
  const b = tectonicBuild("template.tex", renderContentTex(stamped), outDir, name, stamped.builtAt);
  const jsonPath = join(outDir, `${name}.json`);
  writeFileSync(jsonPath, JSON.stringify(stamped, null, 2));
  return buildResult(b, jsonPath);
}

// compile() for a Selection saved as JSON: the command line's way to build a
// Resume version after editing its file.
export function compileFile(jsonPath: string, outDir: string, name: string): BuildResult {
  const content = JSON.parse(readFileSync(jsonPath, "utf8")) as ResumeContent;
  const result = compile(content, outDir, name);
  // The first build's time goes back into the file it came from, so a later
  // build of that file gives the same PDF.
  if (!content.builtAt) writeFileSync(jsonPath, readFileSync(result.jsonPath));
  return result;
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

// The page rule (spec decision 5, a Build rule; one page until the job seeker
// moved it to at most two, 2026-12-18): a Resume is at most MAX_RESUME_PAGES
// pages. A build becomes a Resume only here, and only within that. The page
// count is read again from the PDF itself, so a stale or edited BuildResult
// can't carry a longer build through.
//
// Approval turns the Draft into a Resume, so the Draft's files are deleted.
// Other Drafts beside it stay; once nothing but the outcomes file is left, the
// folder goes too (the data repo's history keeps them, #774).
// destPdf is the Base Resume's one path per market
// (baseResumePath() in base-resume.ts): the new Resume replaces
// the last one there. What each earlier one said stays in its sent_document
// row, and its file in git history.
//
// The Approve press (#783) is the yes for finalize, log and merge, for the PDFs
// it names: `approved` is the press's data, the sha256 of each PDF on the page.
// A Draft rebuilt after the press no longer matches and is refused.
export interface Approval {
  pdfs: { name: string; sha256: string; json: { name: string; sha256: string } }[];
  pressedAt?: string;
  lines?: ShownLine[]; // the Line evidence the page showed (#813); none from approve codes
}

// The press is kept beside the Draft (#799), so a later chat can finalize
// without a fresh review. Written from the press data only, never from the files.
const APPROVAL_FILE = "approval.json";

export function saveApproval(folder: string, press: Approval): void {
  mkdirSync(folder, { recursive: true });
  const { pdfs, pressedAt, lines } = press;
  writeFileSync(join(folder, APPROVAL_FILE), JSON.stringify({ pdfs, pressedAt, lines }, null, 2));
}

function readApproval(folder: string): Approval {
  const file = join(folder, APPROVAL_FILE);
  if (!existsSync(file)) throw new Error(`no Approve press saved in ${folder}; review and approve it first.`);
  return JSON.parse(readFileSync(file, "utf8")) as Approval;
}

// Drops approval.json once no PDF it names is left, so the folder can empty.
function clearApproval(folder: string, approved: Approval): void {
  if (!approved.pdfs.some((p) => existsSync(join(folder, p.name)))) rmSync(join(folder, APPROVAL_FILE), { force: true });
}

// With the browser tunnel down (#775) the job seeker approves in chat with
// `approve <code> <code>`: each code is the first 8 characters of a sent PDF's
// sha256 (fingerprint()). Codes count only when they come from the job seeker's
// own message. The press is built from the Drafts as they are now, so it binds
// the same files #783's press does, and only if every code matches.
// The longest a Resume may be (spec decision 5, moved from 1 to 2 pages 2026-12-18).
export const MAX_RESUME_PAGES = 2;

export const fingerprint = (pdfPath: string): string => sha256File(pdfPath).slice(0, 8);

export function approvalFromCodes(codes: string[], ...drafts: BuildResult[]): Approval {
  if (codes.length !== drafts.length) {
    throw new Error(`expected ${drafts.length} code(s), one per PDF, got ${codes.length}; send "approve" with each PDF's code.`);
  }
  const pdfs = drafts.map((d) => {
    const name = basename(d.pdfPath);
    const code = codes.find((c) => c.toLowerCase() === fingerprint(d.pdfPath));
    if (!code) throw new Error(`no code matches ${name} (now ${fingerprint(d.pdfPath)}); review the PDF again and approve its current code.`);
    return { name, sha256: sha256File(d.pdfPath), json: { name: basename(d.jsonPath), sha256: sha256File(d.jsonPath) } };
  });
  return { pdfs, pressedAt: new Date().toISOString() };
}

function istOf(iso: string): string {
  return new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 16).replace("T", " ") + " IST";
}

// Refuses a Draft whose PDF or Selection JSON isn't one the press named, or
// changed since (#786: finalize copies the JSON beside the PDF). Run it on both
// Drafts before finalizing either, so a change to the second leaves the first
// untouched.
export function assertApproved(approved: Approval, ...drafts: BuildResult[]): void {
  for (const d of drafts) {
    const name = basename(d.pdfPath);
    const pressed = approved.pdfs.find((p) => p.name === name);
    if (!pressed) throw new Error(`${name} is not among the PDFs the Approve press named; review and approve it again.`);
    if (sha256File(d.pdfPath) !== pressed.sha256) {
      throw new Error(`${name} changed after the Approve press; review and approve it again.`);
    }
    const jsonName = basename(d.jsonPath);
    if (pressed.json?.name !== jsonName) throw new Error(`${jsonName} is not among the files the Approve press named; review and approve it again.`);
    if (sha256File(d.jsonPath) !== pressed.json.sha256) {
      throw new Error(`${jsonName} changed after the Approve press; review and approve it again.`);
    }
  }
}

// Given portfolio (inside withWrite), the press also confirms the Line evidence
// the page showed, each record only while it still hashes as shown (#813).
// Approve codes carry no lines, so they confirm none.
export function finalize(result: BuildResult, destPdf: string, press?: Approval, portfolio?: Database): void {
  if (!/\.pdf$/.test(destPdf)) throw new Error(`finalize writes a .pdf; got ${destPdf}`);
  const approved = press ?? readApproval(dirname(result.pdfPath));
  assertApproved(approved, result);
  if (approved.pressedAt) console.log(`Approve press made ${istOf(approved.pressedAt)}`);
  const { pages, overflowLines } = readPdf(result.pdfPath);
  if (pages > MAX_RESUME_PAGES) {
    throw new Error(`a Resume is at most ${MAX_RESUME_PAGES} pages; this build is ${pages} pages (${overflowLines} lines past page 1). Cut and rebuild.`);
  }
  if (portfolio) confirmLineEvidence(portfolio, approved.lines ?? [], approved.pressedAt ?? new Date().toISOString());
  keep(result, destPdf);
  for (const f of [result.pdfPath, result.txtPath, result.jsonPath]) rmSync(f, { force: true });
  const folder = dirname(result.pdfPath);
  clearApproval(folder, approved);
  if (dirname(folder) === DRAFTS_DIR) tidyDraftsFolder(folder);
}

// Every Section, in an order unlike the old fixed one, with links that need
// escaping and a contact line ~10 characters longer than the job seeker's
// real one (~118), so a pass here means the real one fits too.
export const FIXTURE: ResumeContent = {
  person: {
    name: "Jane Fixture",
    location: "Mumbai, India",
    email: "janefixture@example.com",
    phone: "+91 9000000000",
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
    {
      type: "skills",
      groups: [
        { label: "GTM systems", kind: "skill", items: ["CRM data hygiene", "Pricing analysis", "Market research"] },
        { label: "Tools", kind: "tool", items: ["Pipedrive", "Seller Central", "Claude Code", "Bun", "LaTeX"] },
      ],
    },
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
      entries: [{ school: "Fixture Institute of Technology", location: "Pune, India", degreeField: "B.Tech, Computer Science", dates: "2019 - 2023", facts: [7] }],
      other: { text: "Fixture College - Year 1 of 4, 2015 - 2016", facts: [8] },
    },
    {
      type: "leadership",
      entries: [
        { org: "Fixture Club", title: "Member", dates: "2021 - 2023", bullets: [{ text: "Organized a fixture workshop series for performers.", facts: [10] }] },
        { org: "Fixture Society", title: "Coordinator", dates: "2022", bullets: [{ text: "Ran a fixture event end to end.", facts: [9] }] },
      ],
    },
    { type: "certifications", entries: [{ name: "Fixture Analytics Certificate", issuer: "Fixture Academy", dates: "2024", facts: [11] }] },
  ],
};

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (f: string) => {
    const i = args.indexOf(f);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  };
  const issue = flag("--issue");
  const job = flag("--job");
  const [jsonPath, name] = args;
  const target = issue ? draftTarget("issue", issue) : job ? draftTarget("job", job) : draftTargetOfCwd();
  if ((jsonPath && !name) || (jsonPath && !target)) {
    console.error("Usage: bun resume/build.ts [--issue <n> | --job <application id>] [<selection.json> <draft name>]\n(inside an issue's worktree the issue is read from its folder name)");
    process.exit(2);
  }
  // The fixture proof build goes to a temp folder: it is no one's Draft.
  const outDir = jsonPath ? draftsFolder(target!) : mkdtempSync(join(tmpdir(), "navigator-fixture-"));
  const result = jsonPath ? compileFile(jsonPath, outDir, name) : compile(FIXTURE, outDir, "fixture");
  console.log(`built ${result.pdfPath} | pages=${result.pages} | links=${result.links.length}`);
  if (result.pages > MAX_RESUME_PAGES) {
    console.error(`FAILED: expected at most ${MAX_RESUME_PAGES} pages, got ${result.pages} (${result.overflowLines} lines past page 1)`);
    process.exit(1);
  }
}
