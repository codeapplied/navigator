# Research: why parsers misread this Resume, and what to fix

Read first: `docs/research/latex-engine-ats.md` (esp. sections 2-3), which this extends. That
research used the pre-issue-#55 template (bordered per-entry tables). The current
`resume/template.tex` already carries out most of its section-3 recommendations (single
Entry shape, no per-entry table, hyphen ToUnicode fix). This file re-tests the *current*
template and build, adds a primary-source read of how real parsers turn a PDF into fields,
and maps each remaining defect to its exact cause.

Tags, as in the prior file: **[cited: URL, fetch date 2026-09-29]**, **[observed]** (I ran it
here), **[inference]**, **[unverified]**.

File tested: `data/resumes/gtm-engineering-base-international_navaneeth_6369555936_20260929T115445Z.pdf`
(222,162 bytes) and its India sibling (`-india-`, 213,405 bytes), with the Selection JSON beside
each. Both are the same job seeker's Base Resume, one page, `pdfinfo`-confirmed: `Tagged: no`,
no Title/Author, `Producer: xdvipdfmx`, PDF 1.5 [observed].

## 1. How real parsers turn a PDF into fields

### OpenResume (open source, MIT-licensed, read the actual algorithm)

Source: `github.com/xitanggg/open-resume`, `src/app/lib/parse-resume-from-pdf/` [cited: files
fetched via `gh api repos/xitanggg/open-resume/contents/...`, 2026-09-29]. Confirmed by its own
docs page: 4 steps — PDF.js extraction, group into lines, group into sections, feature-score
each attribute [cited: https://www.open-resume.com/resume-parser, 2026-09-29].

1. **Extraction**: Mozilla `pdf.js` gives text items with `x`, `y`, `width`, `height`, `fontName`,
   and a `hasEOL` flag pdf.js itself computes from the content stream's line breaks.
2. **Lines** (`group-text-items-into-lines.ts`): items are joined into a line at each `hasEOL`,
   then adjacent items closer than one typical-char-width are merged. Big horizontal gaps
   (`\hfill`-sized) are *not* a line break here — only an actual EOL is. So text that never has
   a real line break in the content stream (e.g. one LaTeX paragraph split across `\makebox`
   or `\hfill`) stays one pdf.js "line" regardless of blank space. This differs from Xpdf's
   default/`-layout` heuristics, which do split on wide horizontal gaps (section 2). Whether
   pdf.js's actual `hasEOL` behaves this way on our specific PDF was not run — no install
   permitted (pdf.js requires `npm install`) — so this paragraph is **[inference]** from the
   source, not **[observed]**.
3. **Sections** (`group-lines-into-sections.ts`): a line is a new section title only if it is
   alone on its line, not the first two lines, and either (a) **bold AND all-uppercase**
   (primary heuristic, no keyword needed), or (b) ≤2 words, letters/spaces/ampersands only,
   starts with a capital, and contains one of a fixed keyword list:
   `SECTION_TITLE_KEYWORDS = [experience, education, project, skill, job, course,
   extracurricular, objective, summary, award, honor]` [cited: exact array from
   `group-lines-into-sections.ts`]. A detected title is stored under its own literal text as the
   section's name — no normalization yet.
4. **Mapping title text -> resume field, then feature-scoring** (`extract-resume-from-sections/`):
   each of the 5 extractors (`extractProfile`, `extractEducation`, `extractWorkExperience`,
   `extractProject`, `extractSkills`) calls `getSectionLinesByKeywords(sections, keywords)`,
   which returns the **first** section in insertion order whose lowercased title
   `.includes()` **any** of that extractor's own keyword list, or `[]` if none match [cited:
   `get-section-lines.ts`]. The five keyword lists, verbatim from source:
   - Education: `["education"]` only [cited: `extract-education.ts` line 68].
   - Work experience: `["work", "experience", "employment", "history", "job"]` [cited:
     `extract-work-experience.ts`].
   - Projects: `["project"]` [cited: `extract-project.ts`].
   - Skills: `["skill"]` [cited: `extract-skills.ts`].
   - Profile (name/email/phone/location): not keyword-matched; scored from the lines before
     the first detected section title.
   - **There is no extractor for anything else.** A section whose title matches none of these
     lists is parsed (its lines exist in the `sections` object) but never read by
     `extractResumeFromSections` — its content reaches no output field at all [cited:
     `extract-resume-from-sections/index.ts`, only these 5 calls exist].
   - Job title is picked by scoring each text item against a `JOB_TITLES` word list (52 words:
     Accountant, Analyst, ... Manager, Engineer, Associate, Intern, etc., `+4` per match,
     `-4` if it has a number, `-2` if over 5 words) [cited: `extract-work-experience.ts`].
     Company is scored by `isBold: +2`, `-4` if it equals the already-picked date or job title
     text. Date is scored by `DATE_FEATURE_SETS`: `+1` for a 19xx/20xx year, `+1` for a month
     name (full or 4-letter abbreviation), `+1` for a season word, `+1` for "Present", `-1` if
     it has a comma [cited: `common-features.ts`]. Subsection boundaries (one entry vs. the
     next) are found by vertical line-gap > 1.4x the section's typical line gap, falling back
     to "next line starts bold and previous didn't" [cited: `subsections.ts`].
   - Bullet detection matches a fixed list of 10 Unicode bullet glyphs, `•` (U+2022) included
     and marked "most common" [cited: `bullet-points.ts`].
   - **Schema has no per-entry location field.** `workExperiences.push({ company, jobTitle,
     date, descriptions })` — four fields only [cited: `extract-work-experience.ts`]. Even a
     template change that added "Location" to every entry would not be read by this parser;
     it would just get folded into whichever text item scores highest for date/title/company,
     or ignored.

This is one open-source parser, not proof of every vendor's behaviour, but it is the only one
with algorithm and keyword list public and readable, and it is the same class of heuristic
(bold+caps headings, keyword dictionaries, feature scoring) that industry write-ups attribute
to ATS engines generally [cited (secondary, unverified as primary): "ATS parsing engines
maintain databases of recognized header variations... unrecognized header ... appended to the
previous section's data" — https://careerquiver.com/blog/ats-resume-headers-what-works/,
fetched 2026-09-29, a blog, not a vendor source].

### Commercial parsers (Sovren, Affinda, RChilli, Daxtra, HireAbility)

None of these publish their heading dictionary or scoring code. What their own marketing/docs
pages say [cited, vendor sites, 2026-09-29, read as marketing copy, not spec]:

- **Sovren**: outputs "a list of Resume/CV sections with Type, Line Numbers, and Section
  Header" and tags hundreds of fields — https://www.textkernel.com/sovren/. Its detailed tech
  spec page (`sovren.com/resources/tech-specs/parser`) was not fetched (not in this search's
  results); heading list **[unverified]**.
- **Affinda**: "uses image recognition to ... interpret the various sections... then NLP...
  filter them into the right categories" — https://www.affinda.com/blog/how-does-resume-parsing-work/.
  ML-model based, not keyword-dictionary based, per its own description; exact behaviour on
  non-standard headings **[unverified]**.
- **RChilli**: "segregates information into key fields like contact information, work
  experience, education, and skills" via a skills/job-title library of "3 million skills and
  2.4 million job profiles" — https://www.rchilli.com/documentation/product-docs/resume-parser.
  No public heading list found.
- **Daxtra / HireAbility**: "skills (competencies) and job title taxonomies are fully
  customizable" per employer — https://www.hireability.com/products/. Confirms taxonomies are
  configurable per deployment, i.e. there is no single fixed answer to "what headings does
  Daxtra recognise" — it depends on which employer's install. General secondary-blog claim
  (not vendor-sourced) that an unrecognized heading's content "gets appended to the previous
  section's data, creating a jumbled mess" — https://careerquiver.com/blog/ats-resume-headers-what-works/.

**Working conclusion** [inference]: commercial parsers are more forgiving of nonstandard
headings than a bare keyword-includes check (they use ML/NLP and larger schemas), but none of
this is verified against our actual PDF, and none publish a testable heading list. Treat
OpenResume's exact behaviour as a **lower bound** on what could go wrong, not the ceiling.

### ATS front-ends

- **Greenhouse**: already covered in `latex-engine-ats.md` §2 (tables, headers/footers,
  columns, spaced letters, graphics all named as parse-failure causes; 2.5 MB limit).
- **Workday**: no vendor doc read (Workday's own help pages were not located in this search;
  what follows is secondary blogs, explicitly labelled). Recurring, unsourced-to-Workday-itself
  claims across several SEO blogs: "candidate-profile importer cannot map your layout into
  structured fields — tables, two columns, text boxes, and dates in separate cells cause
  swapped jobs, blank entries" and "an estimated 34% error rate" —
  https://hireflow.net/blog/workday-resume-autofill-wrong-fields-fix-us,
  https://scale.jobs/blog/get-through-workday-application-system-successfully (both fetched
  2026-09-29, both secondary, the "34%" figure has no cited source in the blog itself —
  **[unverified]**). Consistent theme: single-column, standard headings, no tables.
- **Naukri**: `naukri.com/naukri360/ats-resume-checker` returned HTTP 403 to `WebFetch`
  [observed] — Naukri's own explanation of its checker could not be read directly. A secondary
  source paraphrasing it says: "Standard section headings like Experience, Education and Skills
  are recognized... creative alternatives... are not," and "Two-column and table-based layouts
  are the single biggest cause of scrambled parsing" — paraphrase from search snippet only, not
  independently fetched, **[unverified as to Naukri's exact wording]**.
- **Lever, iCIMS, Taleo, SmartRecruiters**: not read (Lever needs JS per prior research; the
  others were not located this session). **[unverified]**.

## 2. Each observed defect, mapped to its cause and the parser behaviour it breaks

Commands run: `pdftotext -enc UTF-8 [-raw|-layout|default]` on the international PDF
[observed]; `pdffonts`; `pdfinfo`; and (already-installed, not newly installed) poppler's
`pdftohtml -xml` to recover per-run bold/size/position, since plain `pdftotext` throws that
away [observed]. All quotes below are from these runs.

| # | Defect | Where it comes from (template.tex / build.ts) | Parser behaviour it breaks |
|---|---|---|---|
| 1 | `ACADEMIC QUALIFICATIONS` heading | `\EducationSection` macro, template.tex line 130 | OpenResume's education extractor only matches sections whose title contains `"education"` [cited above]. `"academic qualifications"` does not, so **OpenResume finds zero education lines**, regardless of the Education content being present and well-formed. This is a direct, sourced explanation for the reviewer's "add education" note despite Education existing. |
| 2 | `POSITIONS OF RESPONSIBILITY` heading | `\PositionsSection` macro, template.tex line 131 | Matches none of OpenResume's 5 extractor keyword lists (not `work/experience/employment/history/job`, not `education/project/skill`). **This content is read into `sections` but never emitted to any output field** — not "misfiled," just gone, in this parser's schema. |
| 3 | `EXTRA-CURRICULAR ACHIEVEMENTS` heading | `\ExtracurricularSection` macro, template.tex line 132 | Same as #2: no matching extractor exists at all for this content class in OpenResume, independent of the heading's wording. |
| 4 | Reviewer said "add a summary" / "add certifications" | Not a parsing defect here: this Selection's JSON (`gtm-engineering-base-international...json`) has no `summary` or `certifications` section at all — the Selection legitimately left them out [observed, read the JSON]. Distinct from #1-3, which *are* present but unreachable. Worth telling the job seeker apart from the real parse failures. |
| 5 | Experience org/title/dates split onto 3 lines | `\EntryHeader` macro (template.tex line 86): three `\makebox`es at 0.3/0.4/0.3 of line width, one paragraph, no line break in the content stream | **Confirmed only in Xpdf default (geometry) mode** [observed]: `Elocity Technologies` / blank / `Management Associate - Sales & Marketing Engineer` / blank / `Apr 2026 - Aug 2026` as 3 separate paragraphs. **Both `-raw` and `-layout` keep it on one line** [observed: `Elocity Technologies Management Associate - Sales & Marketing Engineer Apr 2026 - Aug 2026`]. `pdftohtml -xml` shows why: the three runs sit at the same `top="94"` with gaps of ~105pt and ~98pt on a page whose text area is ~540pt wide [observed] — small enough that `-layout`'s column-merge heuristic keeps them together, but Xpdf's default reading-order pass still treats them as separate blocks. Whether OpenResume's pdf.js `hasEOL` groups these as one line was not tested (no install) — **[inference]**, but per its own source (section 1), no-EOL-no-linebreak items stay one line regardless of gap size, so this specific defect likely does **not** reproduce in OpenResume. It plausibly still reproduces in any parser that, like Xpdf default mode, reconstructs lines from raw glyph geometry rather than content-stream order — **[unverified for any named commercial vendor]**. |
| 6 | Education row splits "institution" from "dates" | `\EduRow` macro (template.tex line 103): `\textbf{#1}\hfill #3\par{\itshape #2}\par` — one `\hfill`, not three balanced boxes | Splits in **both** default and `-layout` mode [observed: `Indian Institute of Management Udaipur, India` / `2024 - 2026` as separate lines in both]. `-raw` keeps them together. `pdftohtml -xml` explains the difference from #5: the institution text ends at `x=356` and the date starts at `x=783` on the same `top="91"` — a **427pt gap**, roughly 4x the ~100pt gaps in the Experience header that survived `-layout` [observed, computed from the xml]. A short institution name plus a right-flush `\hfill` date leaves most of the line blank; large blank gaps are exactly what a geometry-based reading-order algorithm uses to decide "these are different columns." Same underlying mechanism as #5, worse here because the gap is bigger. |
| 7 | "Indian Institute of Management Udaipur, India" fuses the institution and its location | Content, not template: the Selection JSON's `school` field is literally the string `"Indian Institute of Management Udaipur, India"` [observed, read the JSON] — there is no separate location value to fuse; the template has nothing to split. The India-variant JSON for the same job seeker uses `"Indian Institute of Management Udaipur"` with no country suffix [observed diff between the two JSONs] — so this is a per-Selection content choice (append country for an international reader), not a bug the template can catch. | Any parser that expects "institution, city" or "institution, country" to be two fields will read `India` as part of the institution name, since that is what the text says. No fix is possible without a template change (add a location box to `\EduRow`, mirroring `\EntryHeader`) plus a content change (stop appending the country into the school string). |
| 8 | Skills/Tools grid reads column-by-column; "TOOLS" fuses with the first grid row | `skillsGrid()` in build.ts (line 137) emits a `tabularray` `tblr`, 4 equal columns, **row-major** in the LaTeX/content-stream source (`build.ts` loops `i += SKILLS_GRID_COLUMNS`, writing items left-to-right per row) [observed reading build.ts] | **`-raw` mode is correct** (row-major, matches source order) [observed] — this is *new* since the old bordered-table template (prior research saw column-major even in raw mode; the current `tblr` does not). **Default and `-layout` modes both misread it as column-major** [observed: default shows `Data enrichment Lead scoring Pipeline analysis AI-augmented tooling (Claude Code)` as one "line," which is column 1 read top-to-bottom, not row 1]. This is the same class of bug as #5/#6: Xpdf's reading-order/column-detection heuristic, built to un-scramble multi-column *page* layouts (like a 2-column resume), misfires on a small data grid and reads it as if it were page columns. `-layout` additionally fuses the section title onto the grid's first reconstructed line for TOOLS specifically (`TOOLS Waterfall enrichment CRM administration CRM data hygiene` in `-layout`, `TOOLS Pipedrive HubSpot ElevenLabs` in default) but not for SKILLS in the same document — **[observed, cause of the SKILLS/TOOLS asymmetry not identified — likely a rounding difference in vertical spacing between the two boxes, marked [unverified]]**. |
| 9 | TeX auto-hyphenates "per-formers" across a line break | Not the U+2010 dash issue (`build.ts`'s `fixHyphenToUnicode`, confirmed still working — see below); this is LaTeX's automatic hyphenation algorithm breaking the *word* "performers" at a line wrap, because no `\hyphenpenalty`/`\exhyphenpenalty` override or `hyphenat`/`sloppy` setting exists in template.tex to discourage it | **Reproduces in all three modes** — default, `-raw`, and `-layout` all show `...three sub-teams and 150 per-` / `formers on a roughly ₹300,000 budget` as two separate lines [observed]. Xpdf's own doc claims default mode will "undo... hyphenation" [cited: xpdfreader.com/pdftotext-man.html] — that did not happen here. Any exact-string keyword match for "performers" fails against this text in every mode tested. |
| 10 | Typed hyphens (`lead-enrichment`, `decision-maker`) | `fixHyphenToUnicode()` in build.ts (line 278), already implemented, rewrites the font's `ToUnicode` CMap so the hyphen glyph maps to U+002D instead of U+2010 | **Confirmed fixed** [observed]: `lead-enrichment` and `decision-maker` extract with plain ASCII `-` (U+002D) in this build, not U+2010 as the prior research found on the earlier template. No action needed here; noting it so the next reader doesn't re-flag it. |
| 11 | Bullets, ₹ sign, ligatures | Font: embedded, subsetted TrueType Calibri (regular/bold/italic), `Identity-H` encoding, `uni` = yes for all three per `pdffonts` [observed] | Bullet `•` extracts as U+2022 in all modes [observed] — matches OpenResume's own recognized-bullet list exactly [cited, section 1]. `₹` extracts as U+20B9 correctly [observed]. No ligature-mangled word was found in this content (the prior research's "Certification"/"flagging"/"fields" ligature examples aren't present in this Selection's text; "fields" here extracts intact: `documented its 200 fields in a reference guide` [observed]). |
| 12 | Section headings are bold **and** literally typed in capitals | `\newtcolorbox{Section}` `fonttitle=\small\scshape` for visual small-caps, but the macros (`\ExperienceSection` etc., lines 127-135) pass the heading text as real capital letters, not `\scshape`-transformed lowercase | `pdftohtml -xml` confirms real evidence for OpenResume's primary heading heuristic: `<text ... font="2"><b>EXPERIENCE</b></text>`, `<b>ACADEMIC QUALIFICATIONS</b>`, `<b>SKILLS</b>`, `<b>TOOLS</b>` — bold font subset (`IHAIZV+Calibri`, the Bold variant) and all-uppercase text together [observed]. **This means OpenResume's title-detection step (bold + all-caps) correctly finds every one of these as a section title.** The failure in #1-3 is entirely in the *second* step — mapping the found title's text to a known field via keyword-includes — not in finding it as a title at all. This is a useful, precise distinction: fixing headings is a one-word wording problem, not a formatting problem. |
| 13 | No PDF Title/Author metadata; untagged; `Suspects: no` | template.tex has `\usepackage[hidelinks]{hyperref}` but no `\hypersetup{pdftitle=...,pdfauthor=...}` | Confirmed via `pdfinfo`: no `Title:`/`Author:` line printed at all (they're absent, not empty) [observed]. No parser or ATS doc read in this research states it reads `/Title`/`/Author` as a fallback for the candidate's name — **[unverified whether this matters to any named parser]**. Tagging (`Tagged: no`) was already covered as not worth pursuing in the prior research (§2, "Tagged PDF is not the answer here"). |
| 14 | Experience/Positions/Extracurricular entries carry no location field | `EntryBlock` type in build.ts (line 33-39): `org, title, dates, link?, bullets` — no `location` field exists in the schema at all | Even if added, OpenResume's own `workExperiences.push({ company, jobTitle, date, descriptions })` (section 1) has no location field to receive it — a template/content fix here would help richer commercial parsers (which likely do have per-job location fields — **[unverified]**) but would be invisible to OpenResume specifically. |

## 3. Ranked fixes

Ordered by (evidence strength x expected reach) / cost. "Evidence" cites what backs the expected
effect; "cost" is engineering/content effort; "gives up" is the visual/voice cost.

| Rank | Fix | Level | Expected effect | Evidence | Cost | Gives up |
|---|---|---|---|---|---|---|
| 1 | Rename `ACADEMIC QUALIFICATIONS` heading to contain the word **Education** (e.g. plain `EDUCATION`, or `EDUCATION QUALIFICATIONS`) | Content (one macro literal, template.tex line 130) | OpenResume's education extractor starts finding the section (currently 0 lines found) [cited, §1]. Likely helps any keyword-based parser, since "Education" is the one word named as standard by both the Naukri secondary source and general ATS convention. | High (primary source: OpenResume code) for OpenResume; medium/inferred for others | Trivial: one string literal | A slightly generic-sounding heading vs. the current MBA-register phrase; **job seeker's call** — this is a wording/voice decision, not a mechanical bug |
| 2 | Rename `POSITIONS OF RESPONSIBILITY` to contain **Experience** (e.g. `LEADERSHIP EXPERIENCE`, a heading already standard on many resumes) or fold its entries into the Experience section | Content | Section becomes reachable by OpenResume's work-experience extractor (currently: content exists but is emitted nowhere) [cited, §1] | High for OpenResume; unverified for commercial vendors, several of which likely have a dedicated "Leadership"/"Activities" bucket that a literal rename wouldn't hit either way | Trivial (rename) to medium (restructuring into Experience, since entries would then compete with the one-page/date-scoring logic OpenResume applies to Experience) | Loses the distinct "Positions of Responsibility" framing recruiters familiar with Indian B-school resumes expect — **needs the job seeker's decision**, this is a content/voice tradeoff, not free |
| 3 | Replace the Skills/Tools `tabularray` grid with a flowing labelled line (`Skills: item, item, item.`) or one item per short line, dropping the multi-column `tblr` | Template (`skillsGrid()` in build.ts, `\Skill`/`\SkillsSection` macros in template.tex) | Removes the default/`-layout` column-major misread and the TOOLS-heading fusion (#8) entirely, since there would be no grid geometry to misparse; `-raw` mode was already correct, so this closes the gap between reading modes. Matches the explicit vendor/secondary guidance against tables and multi-column layouts (Greenhouse, and the Workday/Naukri secondary sources) | High: mechanism directly observed and explained (§2 #8); guidance against tables is the single most repeated claim across every vendor/blog source read | Medium: removes the last `tblr` in the document (per template.tex's own comment, "the only tblr table left"), so no other layout code depends on tabularray afterward — could drop the package | Loses the compact 4-column visual grid; a comma-flow or 1-per-line list takes more vertical space, and the one-page budget (already tight per `finalize()`'s page-count check) would need re-testing |
| 4 | Disable or heavily discourage automatic hyphenation (`\hyphenpenalty=10000 \exhyphenpenalty=10000` in template.tex's preamble, or `\usepackage[none]{hyphenat}`) | Template | Stops "per-formers"-style splits (#9), which broke keyword matching in every pdftotext mode tested, not just one | High: reproduced in 3/3 modes | Trivial: a couple of preamble lines | Ragged-right text (already `halign=left`) may look slightly more uneven at the line ends, and a bullet that previously fit by hyphenating could now wrap a whole word to the next line — re-run the one-page `finalize()` check after this change, since it can add lines |
| 5 | Rename or relocate `EXTRA-CURRICULAR ACHIEVEMENTS` (fold into Projects, which OpenResume *does* extract, or accept it will not reach OpenResume's schema under any heading since no bucket exists for it) | Content | For OpenResume specifically: no heading rename fixes this (§2 #3) — only moving the content under a section OpenResume does extract (Projects, Skills, Experience) would surface it there. For richer commercial parsers, a clearer heading may still help if they have an "Activities" field — unverified | High for the negative finding (no OpenResume bucket exists, confirmed from source); unverified for whether renaming helps other vendors | Medium: this is a content-reorganization decision, not a rename | Changes how the achievement is framed/grouped — **needs the job seeker's decision**, since "fold into Projects" changes what the reader sees this achievement as |

Lower priority, cheap, do alongside the above:
- Add `\hypersetup{pdftitle={<Name> - Resume},pdfauthor={<Name>}}` to template.tex. Trivial
  cost; benefit **[unverified]** — no parser doc read here says it reads `/Title`/`/Author`.
- Give `\EduRow` a bounded third slot for country/location (mirroring `\EntryHeader`'s 0.3/0.4/0.3
  split) instead of one big `\hfill`, and stop appending the country into the `school` string at
  content-generation time. Fixes #6 and #7 together, but touches both template.tex and whatever
  builds the Selection JSON's `school` field — medium cost, needs a decision on whether the
  international variant should keep stating the country at all (some other signal, e.g. the
  contact line, already says "India").
- Add a per-entry `location` field to `EntryBlock` and render it (e.g. `Org — Location`,
  `hfill Dates`). Confirmed **not** read by OpenResume's schema (§2 #14) so low priority unless
  targeting commercial parsers with per-job location fields — unverified whether any do.

## 4. Testing parsing without uploading anything

### Runs now, nothing new installed

- `pdftotext -enc UTF-8 [default|-raw|-layout]` + eyeball diff against the Selection JSON's
  literal field values — this is what section 2 above did. Cheap, already in the toolchain
  (`resume/build.ts`'s own `readPdf()` already calls `pdftotext -raw`).
- `pdffonts` — confirms embedding/subsetting/Identity-H/`uni` (ToUnicode present) with no
  install; already run above.
- `pdftohtml -xml` (poppler, **already installed** on this machine via the WinGet package at
  `C:\Users\navaneeth\AppData\Local\Microsoft\WinGet\Packages\oschwartz10612.Poppler_Microsoft.Winget.Source_8wekyb3d8bbwe\poppler-25.07.0\Library\bin\pdftohtml`
  [observed, found via `which`] — not installed by this research, just discovered) — the only
  way found here to recover bold/font-size/position per run without an ATS. Used above to
  confirm the bold+caps heading signal and measure the exact `x`-gaps that explain #5/#6/#8.
- A **local pdftotext-based build assertion** (extends `resume/build.ts`'s existing `readPdf()`,
  which already runs `pdftotext -raw` on every build and returns `text`): add a check function,
  e.g. `assertEntryHeadersOneLine(text)` that greps the raw text for each `EntryBlock.org` and
  confirms `title` and `dates` appear on the same extracted line as `org` (simple string-distance
  check on `text.split("\n")`), and `assertHeadingsMatchList(text, ["EXPERIENCE", "EDUCATION",
  ...])` against a fixed allow-list. Cheap (pure string logic, no new dependency), and it would
  have caught defects #1-#3 (wrong heading word) immediately, though not #5/#6/#8 (those need
  default/`-layout` mode, which `readPdf()` doesn't currently run — extending it to also run
  default mode and compare is a small addition).

### Would need an install — none of these were installed

- **`pdfjs-dist`** (the library OpenResume itself uses), via `npm install pdfjs-dist` or `bun
  add pdfjs-dist`. ~5-10 MB depending on version [unverified exact size], Apache-2.0 licence
  [cited: pdf.js is Apache-2.0, mozilla/pdf.js]. Would let a script reproduce OpenResume's exact
  `hasEOL`/line-grouping locally, closing the `[inference]` marked in §1/§2 #5. Remove with
  `npm uninstall pdfjs-dist` / `bun remove pdfjs-dist`, or just delete the scratch `node_modules`
  if done in a throwaway directory.
- **Cloning `open-resume` itself** and running its Next.js app locally (`git clone` +
  `npm install`) to literally drag-and-drop the PDF into its own UI (which runs client-side,
  no upload to a server per its own architecture — worth re-confirming from its code before
  trusting that, since "runs locally" here still means "on this machine," which satisfies the
  no-upload constraint either way). Heavier install (a full Next.js toolchain, likely
  several hundred MB of `node_modules`) [unverified size]. MIT licence [cited: repo's
  `README.md`].
- **A vendor's free/trial resume checker** (e.g. a Naukri or Workday-adjacent "ATS score
  checker" page) is explicitly **ruled out** by the task's constraint: it would upload the
  Resume PDF (personal data) to a third party. Not evaluated further.

## 5. India vs. international

- The two Selection JSONs for the same job seeker differ in exactly the ways expected for a
  regional audience, not in section structure [observed diff, §2 #7]: the India variant drops
  the `, India` suffix on institution names, drops the "AACSB-accredited"/"NIRF #1" explainer
  clauses (assumed known to an Indian reader), writes "AIR 175" instead of "All India Rank 175,"
  and states the festival budget as "₹3 lakh" instead of "₹300,000." These are content/register
  choices, not parsing-relevant structural differences — both variants use the identical
  template, headings, and grid layout, so every defect in §2 applies equally to both PDFs
  [observed: pdfinfo/pdffonts output for the India PDF matches the international one's shape].
- Whether Naukri, LinkedIn Easy Apply, Instahyre, or iimjobs run their own parser with different
  heading/keyword rules than a global ATS: **not established here**. Naukri's own explanation
  page returned HTTP 403 to `WebFetch` [observed]; a secondary source claims Naukri recognizes
  "Experience, Education, Skills" as standard and flags two-column/table layouts, matching the
  general pattern in §1, but this was not independently confirmed against Naukri's own text
  [unverified]. LinkedIn, Instahyre, and iimjobs were not searched for parser-specific
  documentation this session — **[unverified]**, listed below rather than guessed at.

## 6. Unverified, collected

- Whether pdf.js's `hasEOL` actually groups the Experience/Education header runs the way §1/§2
  #5 infers from reading its source — not run (no install permitted).
- Sovren's, Affinda's, RChilli's, Daxtra's, and HireAbility's exact heading dictionaries or ML
  behaviour on this specific PDF — no vendor publishes this, and none were run against the file
  (no upload permitted).
- Whether any parser or ATS reads `/Title` or `/Author` PDF metadata as a name/attribution
  fallback.
- The cause of the SKILLS-vs-TOOLS asymmetry in default/`-layout` heading fusion (§2 #8) —
  observed but not root-caused.
- Naukri's own wording for its parser/ATS checker (its help/marketing page 403'd to `WebFetch`).
- Whether LinkedIn Easy Apply, Instahyre, or iimjobs use a parser meaningfully different from
  the general pattern in §1 — not searched.
- The "34% autofill error rate" figure quoted by one Workday-focused SEO blog — no primary
  source found for it.
- Exact install size of `pdfjs-dist` and of cloning+installing `open-resume`'s own app.
- Whether commercial parsers' richer schemas (location-per-job, "Activities"/"Leadership"
  buckets) actually exist as described in their marketing copy, or how they'd handle this
  Resume's specific headings — vendor pages describe capability, not this file's behaviour.
