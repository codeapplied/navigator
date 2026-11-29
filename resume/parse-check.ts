// Reads a compiled Resume the way several kinds of parser do and reports
// where its structure doesn't survive (docs/research/resume-parsing.md,
// docs/research/local-resume-parser-choice.md). No single parser stands for
// every ATS, so each reading is checked on its own:
// - xpdf-default, xpdf-layout, xpdf-raw: Xpdf pdftotext's three orders
//   (geometry, physical layout, content stream)
// - pdfplumber: words from glyph gaps, lines by position (rule-based)
// - docling: an ML layout model's labelled blocks (opt-in: ~50s per PDF)
// The pdfplumber and docling readings come from tools/parse-check/read.py.
//
// Report-only, like verify. A finding is a Template or wording problem to
// fix and rebuild, not something to accept.
import { displayUrl, type ResumeContent, type Section } from "./build";
import type { Finding } from "./verify";

export interface Reading {
  name: string;
  lines: string[]; // docling: one block's text per line
  headings?: string[]; // docling only: the blocks it labelled section_header
  // Xpdf's default mode joins a paragraph's lines into one ("undo physical
  // layout", pdftotext man page), so a heading set close above its text
  // opens that line rather than standing alone. Such a reading only needs
  // the heading to start a line; mid-line is still a finding.
  reflows?: boolean;
}

// The title each Section type prints under (template.tex's Section macros).
export const SECTION_TITLE: Record<Section["type"], string> = {
  summary: "SUMMARY",
  experience: "EXPERIENCE",
  projects: "PROJECTS AND PAPERS",
  education: "EDUCATION",
  leadership: "LEADERSHIP & ACTIVITIES",
  skills: "SKILLS",
  certifications: "CERTIFICATIONS",
};

// Typographic quotes and runs of spaces differ between readers; compare
// text with both flattened.
export function norm(s: string): string {
  return s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();
}

// The texts a reader must return whole, each with where it sits.
function wholeTexts(content: ResumeContent): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  for (const s of content.sections) {
    switch (s.type) {
      case "summary":
        out.push({ where: "summary", text: s.claim.text });
        if (s.profileLine) out.push({ where: "summary: profile line", text: s.profileLine.text });
        break;
      case "experience":
      case "projects":
      case "leadership":
        for (const e of s.entries) e.bullets.forEach((b, i) => out.push({ where: `${s.type}: ${e.org}, bullet ${i + 1}`, text: b.text }));
        break;
      case "education":
        for (const e of s.entries) out.push({ where: `education: ${e.school}`, text: e.degreeField });
        break;
      case "skills":
        for (const g of s.groups) out.push({ where: `skills: ${g.label}`, text: `${g.label}: ${g.items.join(", ")}` });
        break;
      case "certifications":
        for (const c of s.entries) out.push({ where: `certifications: ${c.name}`, text: c.name });
        break;
    }
  }
  return out;
}

// Each entry's heading run and its dates: "org | title" for an Entry,
// "school[ | location]" for an Education row (template.tex \EntryHeader, \EduRow).
function entryHeads(content: ResumeContent): { where: string; head: string; dates: string }[] {
  const out: { where: string; head: string; dates: string }[] = [];
  for (const s of content.sections) {
    if (s.type === "experience" || s.type === "projects" || s.type === "leadership") {
      // An Entry's link prints its short address just before its dates (build.ts entryBlock).
      for (const e of s.entries) out.push({ where: `${s.type}: ${e.org}`, head: `${e.org} | ${e.title}`, dates: e.link ? `${displayUrl(e.link)} ${e.dates}` : e.dates });
    }
    if (s.type === "education") {
      for (const e of s.entries) out.push({ where: `education: ${e.school}`, head: e.location ? `${e.school} | ${e.location}` : e.school, dates: e.dates });
    }
  }
  return out;
}

export function parseFindings(content: ResumeContent, readings: Reading[]): Finding[] {
  const findings: Finding[] = [];
  const titles = content.sections.map((s) => SECTION_TITLE[s.type]);
  for (const r of readings) {
    const lines = r.lines.map(norm).filter(Boolean);
    const joined = " " + lines.join(" ") + " ";
    const add = (check: string, where: string, message: string) => findings.push({ check, where, message: `${r.name}: ${message}` });

    // A heading is its own line (an Education side note may follow it on the
    // bar); in a reflowing reading, it starts one.
    for (const t of titles) {
      const alone = (l: string) => l === t || (l.startsWith(t + " ") && !/[a-z]/.test(l.slice(t.length, t.length + 3)));
      if (!lines.some(r.reflows ? (l) => l === t || l.startsWith(t + " ") : alone)) {
        add("parse-heading", t, r.reflows ? `the heading doesn't start a line` : `the heading doesn't stand on a line of its own`);
      } else if (r.headings && !r.headings.map(norm).includes(t)) {
        add("parse-heading", t, `the heading isn't labelled as a section header`);
      }
    }

    // An entry's dates sit on its heading's line or the line straight after it.
    for (const e of entryHeads(content)) {
      const head = norm(e.head), dates = norm(e.dates);
      const i = lines.findIndex((l) => l.includes(head));
      if (i < 0) add("parse-entry", e.where, `"${head}" isn't one run of text`);
      else if (!lines[i]!.includes(dates) && !(lines[i + 1] ?? "").startsWith(dates)) {
        add("parse-entry", e.where, `the dates "${dates}" aren't beside or right under "${head}"`);
      }
    }

    // The contact details each read back as themselves, spaced apart.
    const p = content.person;
    const contact = lines.find((l) => l.includes("@")) ?? "";
    for (const [field, value] of [["email", p.email], ["phone", p.phone], ["location", p.location]] as const) {
      if (value.trim() && !(" " + contact + " ").includes(` ${norm(value)} `)) {
        add("parse-contact", field, `"${value}" doesn't read back as its own words on the contact line`);
      }
    }

    // Every Bullet, degree, Skills line and Summary comes back whole and in order.
    for (const w of wholeTexts(content)) {
      if (!joined.includes(" " + norm(w.text))) add("parse-text", w.where, `doesn't read back whole: "${w.text.slice(0, 60)}${w.text.length > 60 ? "..." : ""}"`);
    }
  }
  return findings;
}

// --- reading a PDF ---

const PARSE_CHECK_PROJECT = new URL("../tools/parse-check", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

function xpdf(pdfPath: string, mode: "default" | "layout" | "raw"): Reading {
  const args = mode === "default" ? [] : [`-${mode}`];
  const r = Bun.spawnSync(["pdftotext", "-enc", "UTF-8", ...args, pdfPath, "-"]);
  if (r.exitCode !== 0) throw new Error(`pdftotext -${mode} failed:\n${r.stderr.toString()}`);
  return { name: `xpdf-${mode}`, lines: r.stdout.toString().split(/\r?\n/), reflows: mode === "default" };
}

// Every worktree of the repo shares the main folder's env: a copy per worktree is 231 MB (#839).
// Unset (uv's own per-project .venv) when this is no git checkout or the user set it.
export function sharedVenv(project = PARSE_CHECK_PROJECT): string | undefined {
  if (process.env.UV_PROJECT_ENVIRONMENT) return undefined;
  const r = Bun.spawnSync(["git", "-C", project, "rev-parse", "--path-format=absolute", "--git-common-dir"]);
  if (r.exitCode !== 0) return undefined;
  const common = r.stdout.toString().trim();
  return common.endsWith("/.git") ? `${common.slice(0, -5)}/tools/parse-check/.venv` : undefined;
}

export function readings(pdfPath: string, opts: { docling?: boolean } = {}): Reading[] {
  const args = ["uv", "run", "--project", PARSE_CHECK_PROJECT, "python", `${PARSE_CHECK_PROJECT}/read.py`, pdfPath];
  if (opts.docling) args.push("--docling");
  const venv = sharedVenv();
  const r = Bun.spawnSync(args, { env: { ...process.env, HF_HUB_OFFLINE: "1", ...(venv ? { UV_PROJECT_ENVIRONMENT: venv } : {}) } });
  if (r.exitCode !== 0) throw new Error(`tools/parse-check/read.py failed:\n${r.stderr.toString()}`);
  const py = JSON.parse(r.stdout.toString()) as { plumber: string[]; docling: { label: string; text: string }[] | null };
  const out = [xpdf(pdfPath, "default"), xpdf(pdfPath, "layout"), xpdf(pdfPath, "raw"), { name: "pdfplumber", lines: py.plumber }];
  if (py.docling) {
    out.push({
      name: "docling",
      lines: py.docling.map((d) => d.text),
      headings: py.docling.filter((d) => d.label === "section_header").map((d) => d.text),
    });
  }
  return out;
}

export function verifyParse(content: ResumeContent, pdfPath: string, opts: { docling?: boolean } = {}): Finding[] {
  return parseFindings(content, readings(pdfPath, opts));
}
