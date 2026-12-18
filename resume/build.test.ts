// Tests for resume/build.ts. renderContentTex() is checked as a pure
// function (fast); the compile() tests invoke Tectonic and are the slow ones.
import { test, expect, afterAll } from "bun:test";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { DRAFTS_DIR, draftsFolder } from "../scripts/data-dir";
import { findTectonic, compile, compileFile, finalize, assertApproved, saveApproval, approvalFromCodes, fingerprint, renderContentTex, renderLetterTex, compileLetter, keep, tex, texUrl, displayUrl, fixHyphenToUnicode, FIXTURE, type ResumeContent, type Person } from "./build";
import type { DocumentContent } from "./document";
import { needsTectonic } from "./needs-tectonic";
import { sha256File } from "../scripts/portfolio/inbox-status";
import { Database } from "bun:sqlite";
import { createSchema } from "../scripts/portfolio/schema";
import { loadLineEvidence, workingHash } from "../scripts/portfolio/line-evidence";

const SCRATCH = join(tmpdir(), "navigator-build-test");
afterAll(() => rmSync(SCRATCH, { recursive: true, force: true }));

const PERSON: Person = { name: "A", location: "", email: "", phone: "", profiles: [] };
const only = (sections: ResumeContent["sections"]) => renderContentTex({ person: PERSON, sections });

test("findTectonic() returns the tectonic found on PATH", () => {
  expect(findTectonic((cmd) => (cmd === "tectonic" ? "/home/joy/.local/bin/tectonic" : null))).toBe("/home/joy/.local/bin/tectonic");
});

test("findTectonic() names the setup step when tectonic is missing", () => {
  expect(() => findTectonic(() => null)).toThrow(/tectonic not found on PATH.*docs\/vm-setup\.md/);
});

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
  const skills = { type: "skills" as const, groups: [{ label: "Data", kind: "skill" as const, items: ["SQL"] }] };
  const experience = { type: "experience" as const, entries: [{ org: "Co", title: "Eng", dates: "2020", bullets: [{ text: "did a thing", facts: [1] }] }] };
  const a = only([skills, experience]);
  const b = only([experience, skills]);
  expect(a.indexOf("\\SkillsSection")).toBeLessThan(a.indexOf("\\ExperienceSection"));
  expect(b.indexOf("\\ExperienceSection")).toBeLessThan(b.indexOf("\\SkillsSection"));
  expect(a).toContain("\\newcommand{\\ResumeBody}");
  expect(a).not.toContain("ProjectsSection");
});

test("renderContentTex refuses a Section listed twice or an empty Section", () => {
  const skills = { type: "skills" as const, groups: [{ label: "Tools", kind: "tool" as const, items: ["Bun"] }] };
  expect(() => only([skills, skills])).toThrow(/skills appears twice/);
  expect(() => only([{ type: "skills", groups: [] }])).toThrow(/skills is empty/);
  expect(() => only([{ type: "skills", groups: [{ label: "Tools", kind: "tool", items: [] }] }])).toThrow(/skills is empty/);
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

test("an Entry link renders as \\LinkTag before its dates; a Bullet link after its text", () => {
  const out = only([{ type: "projects", entries: [{ org: "Rebuild", title: "Solo", dates: "2026", link: "https://github.com/x/r", bullets: [
    { text: "Rebuilt it.", facts: [1], link: "https://github.com/x/r_2" },
    { text: "Documented it.", facts: [2] },
  ] }] }]);
  expect(out).toContain("\\EntryHeader{Rebuild}{Solo}{\\LinkTag{https://github.com/x/r}{github.com/x/r} 2026}");
  expect(out).toContain("\\TBul{Rebuilt it. \\LinkTag{https://github.com/x/r\\_2}{github.com/x/r\\_2}}\n\\TBul{Documented it.}");
});

test("every Entry Section renders with the same EntryHeader + TBul shape", () => {
  for (const type of ["experience", "projects", "leadership"] as const) {
    const out = only([{ type, entries: [{ org: "Org", title: "Role", dates: "2022", bullets: [{ text: "did it", facts: [1] }] }] }]);
    expect(out).toContain("\\EntryHeader{Org}{Role}{2022}\n\\TBul{did it}");
    expect(out).not.toContain("\\begin{tblr}");
  }
});

test("Summary renders as one escaped paragraph", () => {
  expect(only([{ type: "summary", claim: { text: "Cut costs 30% & more.", facts: [1] } }])).toContain("\\SummarySection{%\nCut costs 30\\% \\& more.\\par}");
});

test("Education renders EduRows with an optional location, an optional scores line under them, an optional EduOtherRow, and its side note on the title bar", () => {
  const out = only([{
    type: "education",
    sideNote: { text: "CAT 2023: 96.8%ile", facts: [1] },
    entries: [
      { school: "Fixture U", location: "Pune, India", degreeField: "B.Tech, CS", dates: "2019 - 2023", facts: [2] },
      { school: "Fixture High", degreeField: "Class XII", dates: "2017 - 2019", facts: [3] },
    ],
    scores: { text: "JEE Advanced 2019: AIR 175", facts: [5] },
    other: { text: "Fixture College - Year 1 of 4", facts: [4] },
  }]);
  expect(out).toContain("\\EducationSection{CAT 2023: 96.8\\%ile}{%\n\\EduRow{Fixture U}{Pune, India}{B.Tech, CS}{2019 - 2023}\n\\EduRow{Fixture High}{}{Class XII}{2017 - 2019}\n\\EduScoresRow{JEE Advanced 2019: AIR 175}\n\\EduOtherRow{Fixture College - Year 1 of 4}}");
  expect(only([{ type: "education", entries: [{ school: "U", degreeField: "D", dates: "2020", facts: [1] }] }])).toContain("\\EducationSection{}{%");
});

// Labelled lines, not a grid (docs/research/resume-parsing.md): a grid reads
// column by column in a geometry-order parser.
test("Skills render one labelled, comma-separated line per group, with no grid", () => {
  const out = only([{ type: "skills", groups: [
    { label: "GTM systems", kind: "skill", items: ["CRM data hygiene", "Pricing analysis"] },
    { label: "Tools", kind: "tool", items: ["Pipedrive", "Seller Central & more"] },
  ] }]);
  expect(out).toContain("\\SkillsSection{%\n\\SkillGroup{GTM systems}{CRM data hygiene, Pricing analysis}\n\\SkillGroup{Tools}{Pipedrive, Seller Central \\& more}}");
  expect(out).not.toContain("tblr");
});

test("Certifications render one CertRow each, with an optional link", () => {
  const out = only([{ type: "certifications", entries: [{ name: "Analytics Cert", issuer: "Academy", dates: "2024", facts: [1], link: "https://example.com/cert" }] }]);
  expect(out).toContain("\\CertificationsSection{%\n\\CertRow{Analytics Cert \\LinkTag{https://example.com/cert}{example.com/cert}}{Academy}{2024}}");
});

needsTectonic("compiling FIXTURE gives one page with every Section, in the Selection's order", () => {
  const result = compile(FIXTURE, SCRATCH, "fixture-test");
  expect(existsSync(result.pdfPath)).toBe(true);
  expect(result.pages).toBe(1);
  expect(result.tectonicVersion).toContain("0.17.0");
  expect(result.tectonicBundle).toContain("default_bundle_v33");
  const text = readFileSync(result.txtPath, "utf8");
  const order = ["SUMMARY", "EXPERIENCE", "SKILLS", "PROJECTS AND PAPERS", "EDUCATION", "LEADERSHIP & ACTIVITIES", "CERTIFICATIONS"];
  const at = order.map((h) => text.indexOf(h));
  expect(at.every((i) => i >= 0)).toBe(true);
  expect([...at].sort((x, y) => x - y)).toEqual(at);
  expect(text).toContain("github.com/janefixture/template-proof");
}, 60_000);

needsTectonic("a Bullet long enough to wrap still compiles to one page", () => {
  const long = "Led a cross-functional initiative spanning three time zones to migrate the entire legacy billing pipeline onto a new event-driven architecture, cutting reconciliation errors by eighteen percent within the first full quarter after rollout.";
  const sections = FIXTURE.sections.map((s) =>
    s.type === "experience" ? { ...s, entries: [{ ...s.entries[0], bullets: [{ text: long, facts: [2] }, ...s.entries[0].bullets.slice(1)] }, ...s.entries.slice(1)] } : s
  );
  expect(compile({ ...FIXTURE, sections }, join(SCRATCH, "wrapped"), "wrapped").pages).toBe(1);
}, 60_000);

needsTectonic("a Section left out of the Selection is absent from the PDF", () => {
  const sections = FIXTURE.sections.filter((s) => s.type !== "skills");
  const text = readFileSync(compile({ ...FIXTURE, sections }, join(SCRATCH, "no-skills"), "no-skills").txtPath, "utf8");
  expect(text).not.toContain("SKILLS");
  expect(text).toContain("EXPERIENCE");
}, 60_000);

needsTectonic("the built PDF's link targets are exactly the URLs given, escaping included", () => {
  const result = compile(FIXTURE, join(SCRATCH, "links"), "links");
  // sorted: annotations can sit in any stream order
  expect([...result.links].sort()).toEqual([
    "https://github.com/janefixture",
    "https://github.com/janefixture/fixture_pipeline?tab=readme&x=1#top%20",
    "https://github.com/janefixture/template-proof",
    "https://www.linkedin.com/in/janefixture-example",
  ]);
}, 60_000);

needsTectonic("the contact line with both profile links stays on one line", () => {
  const text = readFileSync(compile(FIXTURE, join(SCRATCH, "contact"), "contact").txtPath, "utf8");
  const line = text.split(/\r?\n/).find((l) => l.includes("Mumbai, India"));
  expect(line).toContain("github.com/janefixture");
}, 60_000);

needsTectonic("compile saves the Selection it rendered as JSON beside the PDF", () => {
  const result = compile(FIXTURE, join(SCRATCH, "json"), "json");
  expect(JSON.parse(readFileSync(result.jsonPath, "utf8"))).toEqual({ ...FIXTURE, builtAt: expect.any(String) });
}, 60_000);

needsTectonic("one Selection built twice gives the same PDF sha256, and a first build saves its time", () => {
  const dir = join(SCRATCH, "same-pdf");
  mkdirSync(dir, { recursive: true });
  const src = join(dir, "selection.json");
  writeFileSync(src, JSON.stringify(FIXTURE));
  const first = compileFile(src, dir, "first");
  expect(JSON.parse(readFileSync(src, "utf8")).builtAt).toBe(JSON.parse(readFileSync(first.jsonPath, "utf8")).builtAt);
  const second = compileFile(src, dir, "second");
  expect(sha256File(second.pdfPath)).toBe(sha256File(first.pdfPath));
}, 120_000);

needsTectonic("compileFile builds a Selection read from a JSON file, the same as compile", () => {
  const dir = join(SCRATCH, "from-file");
  mkdirSync(dir, { recursive: true });
  const src = join(dir, "selection.json");
  writeFileSync(src, JSON.stringify(FIXTURE));
  const result = compileFile(src, dir, "from-file");
  expect(result.pages).toBe(1);
  expect(JSON.parse(readFileSync(result.jsonPath, "utf8"))).toEqual({ ...FIXTURE, builtAt: expect.any(String) });
}, 60_000);

needsTectonic("a build that runs past page 2 reports its overflow, and finalize refuses it", () => {
  const sections = FIXTURE.sections.map((s) =>
    s.type === "experience" ? { ...s, entries: Array.from({ length: 40 }, () => s.entries[0]) } : s
  );
  const result = compile({ ...FIXTURE, sections }, join(SCRATCH, "overflow"), "overflow");
  expect(result.pages).toBeGreaterThan(2);
  expect(result.overflowLines).toBeGreaterThan(0);
  const dest = join(SCRATCH, "final", "overflow.pdf");
  expect(() => finalize(result, dest, pressOf(result.pdfPath))).toThrow(/a Resume is at most 2 pages/);
  expect(existsSync(dest)).toBe(false);
}, 60_000);

needsTectonic("finalize accepts a two-page build and copies it to the destination", () => {
  const sections = FIXTURE.sections.map((s) =>
    s.type === "experience" ? { ...s, entries: Array.from({ length: 12 }, () => s.entries[0]) } : s
  );
  const result = compile({ ...FIXTURE, sections }, join(SCRATCH, "two-pages"), "two-pages");
  expect(result.pages).toBe(2);
  const dest = join(SCRATCH, "final", "two-pages.pdf");
  finalize(result, dest, pressOf(result.pdfPath));
  expect(existsSync(dest)).toBe(true);
}, 60_000);

needsTectonic("finalize copies a one-page build's PDF and Selection JSON to the destination", () => {
  const result = compile(FIXTURE, join(SCRATCH, "ok"), "ok");
  expect(result.overflowLines).toBe(0);
  const dest = join(SCRATCH, "final", "ok.pdf");
  finalize(result, dest, pressOf(result.pdfPath));
  expect(existsSync(dest)).toBe(true);
  expect(JSON.parse(readFileSync(join(SCRATCH, "final", "ok.json"), "utf8"))).toEqual({ ...FIXTURE, builtAt: expect.any(String) });
}, 60_000);

needsTectonic("compile leaves only the Draft's PDF, text and JSON in outDir, beside other Drafts", () => {
  const dir = join(SCRATCH, "drafts");
  compile(FIXTURE, dir, "one");
  compile(FIXTURE, dir, "two");
  expect(readdirSync(dir).sort()).toEqual(["one.json", "one.pdf", "one.txt", "two.json", "two.pdf", "two.txt"]);
}, 60_000);

needsTectonic("finalize discards the Draft and replaces the Resume already at the destination", () => {
  const dest = join(SCRATCH, "resumes", "current", "base-india.pdf");
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, "the last Resume");
  writeFileSync(dest.replace(/\.pdf$/, ".json"), "{}");
  const result = compile(FIXTURE, join(SCRATCH, "drafts-final"), "base-india");
  const pdf = readFileSync(result.pdfPath);
  finalize(result, dest, pressOf(result.pdfPath));
  expect(readFileSync(dest)).toEqual(pdf);
  expect(JSON.parse(readFileSync(dest.replace(/\.pdf$/, ".json"), "utf8"))).toEqual({ ...FIXTURE, builtAt: expect.any(String) });
  expect(readdirSync(join(SCRATCH, "resumes", "current")).sort()).toEqual(["base-india.json", "base-india.pdf"]);
  expect(readdirSync(join(SCRATCH, "drafts-final"))).toEqual([]);
}, 60_000);

needsTectonic("finalize re-reads the PDF: a three-page build is refused even if its result claims one page", () => {
  const sections = FIXTURE.sections.map((s) =>
    s.type === "experience" ? { ...s, entries: Array.from({ length: 40 }, () => s.entries[0]) } : s
  );
  const result = compile({ ...FIXTURE, sections }, join(SCRATCH, "tampered"), "tampered");
  const dest = join(SCRATCH, "final", "tampered.pdf");
  expect(() => finalize({ ...result, pages: 1, overflowLines: 0 }, dest, pressOf(result.pdfPath))).toThrow(/a Resume is at most 2 pages/);
  expect(existsSync(dest)).toBe(false);
}, 60_000);

needsTectonic("finalize refuses a destination that isn't a .pdf, so the JSON can't overwrite it", () => {
  const result = compile(FIXTURE, join(SCRATCH, "badname"), "badname");
  const dest = join(SCRATCH, "final", "badname");
  expect(() => finalize(result, dest, pressOf(result.pdfPath))).toThrow(/\.pdf/);
  expect(existsSync(dest)).toBe(false);
}, 60_000);

needsTectonic("an Entry's link prints its short address just before its dates", () => {
  const text = readFileSync(compile(FIXTURE, join(SCRATCH, "entry-link"), "entry-link").txtPath, "utf8");
  expect(text).toContain("github.com/janefixture/template-proof 2023");
}, 60_000);

const LETTER: DocumentContent = {
  kind: "cover_letter",
  heading: "Dear Hiring Team,",
  parts: [
    { text: "I rebuilt a tender tracker & published it:", facts: [10], link: "https://github.com/janefixture/tender_tracker" },
    { text: "I'd like to bring that to your GTM team.", facts: [], words: "I want to build GTM systems" },
  ],
  signoff: "Sincerely,\nJane Fixture",
};

test("renderLetterTex escapes text, links with \\LinkTag and breaks the sign-off into lines", () => {
  const out = renderLetterTex(LETTER, FIXTURE.person);
  expect(out).toContain("\\newcommand{\\PersonBlock}{\\Person{Jane Fixture}{Mumbai, India | ");
  expect(out).toContain("Dear Hiring Team,\\par\nI rebuilt a tender tracker \\& published it: \\LinkTag{https://github.com/janefixture/tender\\_tracker}{github.com/janefixture/tender\\_tracker}\\par\nI'd like to bring that to your GTM team.\\par\n\\Signoff{Sincerely,\\\\\nJane Fixture}");
  expect(() => renderLetterTex({ ...LETTER, kind: "outreach_message" }, FIXTURE.person)).toThrow(/renders a cover_letter/);
});

needsTectonic("compileLetter builds a one-page PDF whose link target is exactly the URL, and keep copies it with its JSON", () => {
  const result = compileLetter(LETTER, FIXTURE.person, join(SCRATCH, "letter"), "letter");
  expect(result.pages).toBe(1);
  expect(result.links).toContain("https://github.com/janefixture/tender_tracker");
  expect(readFileSync(result.txtPath, "utf8")).toContain("github.com/janefixture/tender_tracker");
  const dest = join(SCRATCH, "kept", "letter.pdf");
  keep(result, dest);
  expect(existsSync(dest)).toBe(true);
  expect(JSON.parse(readFileSync(join(SCRATCH, "kept", "letter.json"), "utf8"))).toEqual(LETTER);
}, 60_000);

// Calibri's hyphen glyph also serves U+2010, and xdvipdfmx's ToUnicode map
// picks U+2010 for it, so an ATS reading the PDF saw "lead‐enrichment" and
// missed a search for "lead-enrichment". Every PDF must read back an ASCII hyphen.
needsTectonic("a typed hyphen reads back from the PDF as an ASCII hyphen, in a Resume and a Cover letter", () => {
  const utf8 = (pdf: string) => Bun.spawnSync(["pdftotext", "-enc", "UTF-8", pdf, "-"]).stdout.toString();
  const resume = utf8(compile(FIXTURE, join(SCRATCH, "hyphen"), "hyphen").pdfPath);
  expect(resume).toContain("Jan 2023 - Present");
  expect(resume).not.toContain("‐");
  const letter = { ...LETTER, parts: [{ text: "I built a lead-enrichment waterfall.", facts: [10] }] };
  const text = utf8(compileLetter(letter, FIXTURE.person, join(SCRATCH, "hyphen-letter"), "hyphen-letter").pdfPath);
  expect(text).toContain("lead-enrichment");
  expect(text).not.toContain("‐");
}, 60_000);

test("fixHyphenToUnicode maps U+2010 to U+002D in place, and refuses what it can't rewrite", () => {
  const cmap = (body: string) => Buffer.from(`/ToUnicode 5 0 R\nstream\nbegincmap\n${body}\nendcmap\nendstream`, "latin1");
  const fixed = fixHyphenToUnicode(cmap("1 beginbfchar\n<0372> <2010>\nendbfchar"));
  expect(fixed.toString("latin1")).toContain("<0372> <002D>");
  expect(fixed.length).toBe(cmap("1 beginbfchar\n<0372> <2010>\nendbfchar").length);
  expect(() => fixHyphenToUnicode(cmap("1 beginbfrange\n<0370> <0373> <200E>\nendbfrange"))).toThrow(/covers U\+2010/);
  expect(() => fixHyphenToUnicode(cmap("1 beginbfrange\n<0370> <0371> [<0041> <2010>]\nendbfrange"))).toThrow(/covers U\+2010/);
  expect(() => fixHyphenToUnicode(Buffer.from("/ToUnicode 5 0 R\nstream\nx\x9c...\nendstream", "latin1"))).toThrow(/compressed/);
});

test("an Entry's about line prints under its header, before the Bullets", () => {
  const content = { ...FIXTURE, sections: FIXTURE.sections.map((s) => (s.type === "experience" ? { ...s, entries: s.entries.map((e, i) => (i === 0 ? { ...e, about: { text: "B2B EV-charger company, Canada", facts: [2] } } : e)) } : s)) } as typeof FIXTURE;
  const out = renderContentTex(content);
  const header = out.indexOf("\\EntryHeader");
  const about = out.indexOf("\\EntryAbout{B2B EV-charger company, Canada}");
  expect(about).toBeGreaterThan(header);
  expect(about).toBeLessThan(out.indexOf("\\TBul", header));
});

// #783: the Approve press names the PDFs it approved by sha256; finalize
// refuses a Draft that changed after the press.
const pressOf = (...pdfs: string[]) => ({
  pdfs: pdfs.map((p) => {
    const json = p.replace(/\.pdf$/, ".json");
    return { name: basename(p), sha256: sha256File(p), json: { name: basename(json), sha256: sha256File(json) } };
  }),
});

needsTectonic("finalize refuses a Draft rebuilt after the Approve press, naming the file", () => {
  const result = compile(FIXTURE, join(SCRATCH, "rebuilt"), "rebuilt");
  const press = pressOf(result.pdfPath);
  const sections = FIXTURE.sections.map((s) => (s.type === "summary" ? { ...s, claim: { ...s.claim, text: "A different summary." } } : s));
  const again = compile({ ...FIXTURE, sections }, join(SCRATCH, "rebuilt"), "rebuilt");
  const dest = join(SCRATCH, "final", "rebuilt.pdf");
  expect(() => finalize(again, dest, press)).toThrow(/rebuilt\.pdf changed after the Approve press/);
  expect(existsSync(dest)).toBe(false);
  expect(existsSync(again.pdfPath)).toBe(true);
}, 60_000);

needsTectonic("finalize refuses a press that doesn't name the Draft's PDF", () => {
  const result = compile(FIXTURE, join(SCRATCH, "unnamed"), "unnamed");
  const dest = join(SCRATCH, "final", "unnamed.pdf");
  expect(() => finalize(result, dest, { pdfs: [] })).toThrow(/unnamed\.pdf is not among the PDFs the Approve press named/);
  expect(existsSync(dest)).toBe(false);
}, 60_000);

needsTectonic("assertApproved passes untouched Drafts and refuses if either changed", () => {
  const a = compile(FIXTURE, join(SCRATCH, "pair"), "pair-i");
  const b = compile(FIXTURE, join(SCRATCH, "pair"), "pair-g");
  const press = pressOf(a.pdfPath, b.pdfPath);
  expect(() => assertApproved(press, a, b)).not.toThrow();
  writeFileSync(b.pdfPath, "edited after the press");
  expect(() => assertApproved(press, a, b)).toThrow(/pair-g\.pdf changed after the Approve press/);
}, 60_000);

// #786: the press also names each Draft's Selection JSON, which finalize copies.
needsTectonic("finalize refuses a Draft whose Selection JSON changed after the press, naming the file", () => {
  const result = compile(FIXTURE, join(SCRATCH, "jsonedit"), "jsonedit");
  const press = pressOf(result.pdfPath);
  writeFileSync(result.jsonPath, JSON.stringify({ ...FIXTURE, person: { ...FIXTURE.person, name: "Someone Else" } }, null, 2));
  const dest = join(SCRATCH, "final", "jsonedit.pdf");
  expect(() => finalize(result, dest, press)).toThrow(/jsonedit\.json changed after the Approve press/);
  expect(existsSync(dest)).toBe(false);
}, 60_000);

needsTectonic("finalize refuses a press that names no JSON for the Draft", () => {
  const result = compile(FIXTURE, join(SCRATCH, "nojson"), "nojson");
  const [{ name, sha256 }] = pressOf(result.pdfPath).pdfs;
  const dest = join(SCRATCH, "final", "nojson.pdf");
  expect(() => finalize(result, dest, { pdfs: [{ name, sha256 }] } as any)).toThrow(/nojson\.json is not among the files the Approve press named/);
}, 60_000);

// #799: the press is saved beside the Draft; a later chat finalizes from it.
needsTectonic("finalize reads the saved press, refuses a changed PDF, and clears approval.json once no named PDF is left", () => {
  const folder = join(SCRATCH, "saved-press");
  const i = compile(FIXTURE, folder, "sp-I");
  const g = compile(FIXTURE, folder, "sp-G");
  saveApproval(folder, { ...pressOf(i.pdfPath, g.pdfPath), pressedAt: "2026-11-06T04:00:00.000Z" });
  expect(existsSync(join(folder, "approval.json"))).toBe(true);
  const dest = join(SCRATCH, "final-saved");
  finalize(i, join(dest, "i.pdf"));
  expect(existsSync(join(folder, "approval.json"))).toBe(true); // g is still named
  finalize(g, join(dest, "g.pdf"));
  expect(existsSync(join(folder, "approval.json"))).toBe(false);

  const c = compile(FIXTURE, folder, "sp-C");
  saveApproval(folder, pressOf(c.pdfPath));
  writeFileSync(c.pdfPath, "edited after the press");
  expect(() => finalize(c, join(dest, "c.pdf"))).toThrow(/sp-C\.pdf changed after the Approve press/);
  expect(() => finalize(c, join(dest, "c.pdf"), undefined)).toThrow();
  rmSync(join(folder, "approval.json"));
  expect(() => finalize(c, join(dest, "c.pdf"))).toThrow(/no Approve press saved/);
}, 120_000);

needsTectonic("finalize removes only its own Draft; the folder goes once nothing but the outcomes file is left (#774)", () => {
  const folder = draftsFolder("issue-9001");
  rmSync(folder, { recursive: true, force: true });
  try {
    const i = compile(FIXTURE, folder, "r-I-draft");
    const g = compile(FIXTURE, folder, "r-G-draft");
    writeFileSync(join(folder, "r.outcomes.json"), "{}");
    writeFileSync(join(folder, "form-answer-q1.json"), "{}");
    const dest = join(SCRATCH, "final-drafts");
    finalize(i, join(dest, "i.pdf"), pressOf(i.pdfPath));
    expect(readdirSync(folder).sort()).toEqual(["form-answer-q1.json", "r-G-draft.json", "r-G-draft.pdf", "r-G-draft.txt", "r.outcomes.json"]);
    finalize(g, join(dest, "g.pdf"), pressOf(g.pdfPath));
    // Another unsent Draft beside the Resumes stays, outcomes file with it.
    expect(readdirSync(folder).sort()).toEqual(["form-answer-q1.json", "r.outcomes.json"]);
    rmSync(join(folder, "form-answer-q1.json"));
    finalize(compile(FIXTURE, folder, "r-last"), join(dest, "l.pdf"), pressOf(join(folder, "r-last.pdf")));
    expect(existsSync(folder)).toBe(false);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}, 120_000);

needsTectonic("a Draft survives its worktree being removed: rebuilt from the saved Selection, the press still accepts it (#774)", () => {
  const repo = join(SCRATCH, "wt-repo");
  const tree = join(SCRATCH, "wt-issue-9002");
  const git = (cwd: string, ...a: string[]) => {
    const r = Bun.spawnSync(["git", ...a], { cwd });
    if (r.exitCode !== 0) throw new Error(r.stderr.toString());
  };
  mkdirSync(repo, { recursive: true });
  git(repo, "init", "-q");
  git(repo, "-c", "user.email=t@t", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "init");
  git(repo, "worktree", "add", "-q", tree);
  const folder = draftsFolder("issue-9002");
  rmSync(folder, { recursive: true, force: true });
  try {
    // The chat in the worktree builds a Draft; the press names it.
    const first = compile(FIXTURE, folder, "r-draft");
    const press = pressOf(first.pdfPath);
    // /exit: the pane removes the worktree with --force, deleting whatever git does not track.
    git(repo, "worktree", "remove", "--force", tree);
    expect(existsSync(tree)).toBe(false);
    // The next chat finds the Selection in the data folder and rebuilds it.
    const again = compileFile(join(folder, "r-draft.json"), folder, "r-draft");
    expect(sha256File(again.pdfPath)).toBe(press.pdfs[0].sha256);
    expect(() => assertApproved(press, again)).not.toThrow();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}, 120_000);

// #775: with the tunnel down, `approve <code> <code>` in chat binds the Drafts.
const draftAt = (name: string, body: string) => {
  mkdirSync(SCRATCH, { recursive: true });
  const pdfPath = join(SCRATCH, `${name}.pdf`);
  const jsonPath = join(SCRATCH, `${name}.json`);
  writeFileSync(pdfPath, body);
  writeFileSync(jsonPath, `{"for":"${name}"}`);
  return { pdfPath, jsonPath, txtPath: join(SCRATCH, `${name}.txt`) } as any;
};

test("a chat approval whose codes match the PDFs binds both Drafts", () => {
  const i = draftAt("code-I", "india pdf");
  const g = draftAt("code-G", "intl pdf");
  const press = approvalFromCodes([fingerprint(g.pdfPath), fingerprint(i.pdfPath).toUpperCase()], i, g);
  expect(() => assertApproved(press, i, g)).not.toThrow();
  writeFileSync(g.pdfPath, "edited");
  expect(() => assertApproved(press, i, g)).toThrow(/code-G\.pdf changed after the Approve press/);
});

test("a chat approval with a wrong or missing code refuses, naming the file", () => {
  const i = draftAt("bad-I", "india pdf");
  const g = draftAt("bad-G", "intl pdf");
  expect(() => approvalFromCodes([fingerprint(i.pdfPath), "deadbeef"], i, g)).toThrow(/no code matches bad-G\.pdf/);
  expect(() => approvalFromCodes([fingerprint(i.pdfPath)], i, g)).toThrow(/expected 2 code/);
  expect(() => approvalFromCodes([], i, g)).toThrow(/expected 2 code/);
});

// #775: the chat approval's saved press is what finalize reads back.
needsTectonic("a chat approval saved with saveApproval is accepted by finalize", () => {
  const folder = join(SCRATCH, "chat-press");
  const r = compile(FIXTURE, folder, "cp-I");
  saveApproval(folder, approvalFromCodes([fingerprint(r.pdfPath)], r));
  const dest = join(SCRATCH, "final-chat");
  finalize(r, join(dest, "i.pdf"));
  expect(existsSync(join(dest, "i.pdf"))).toBe(true);
  expect(existsSync(join(folder, "approval.json"))).toBe(false);
}, 120_000);

needsTectonic("finalize with the portfolio confirms the Line evidence the press carries, at the press time (#813)", () => {
  const portfolio = new Database(":memory:");
  createSchema(portfolio);
  portfolio.run("INSERT INTO experience (id, kind, org, title) VALUES (1, 'job', 'Fixture Corp', 'Engineer')");
  const line = (FIXTURE.sections[1] as any).entries[0].bullets[1].text;
  for (const w of [line, "A line not on this Resume"]) {
    portfolio.query("INSERT INTO line_evidence (wording, experience_id, source, method, my_part, made_on) VALUES (?, 1, 's', 'm', 'p', '2026-11-06')").run(w);
  }
  const result = compile(FIXTURE, join(SCRATCH, "line-evidence"), "line-evidence");
  const r = loadLineEvidence(portfolio).get(line)!;
  const press = { ...pressOf(result.pdfPath), pressedAt: "2026-11-06T10:00:00Z", lines: [{ id: r.id, sha256: workingHash(r) }] };
  finalize(result, join(SCRATCH, "final", "line-evidence.pdf"), press, portfolio);
  const all = loadLineEvidence(portfolio);
  expect(all.get(line)?.confirmedAt).toBe("2026-11-06T10:00:00Z");
  expect(all.get("A line not on this Resume")?.confirmedAt).toBeNull();
}, 60_000);
