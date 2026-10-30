# Should a Resume bold words inside the bullet text?

Research for the 2026-10-30 question on bolding action verbs, results or keywords in the body, not only in titles and headings. Retrieved 2026-10-30.

**Question.** The job seeker's words: "research on how bolding action verbs or something in between the body, not just titles and headings". The Base Resume is one page, Carlito 10pt, entry lines "Company | Title | Dates" fully bold, bullets plain. Which pattern, if any: bold action verbs, bold metrics or results, bold skills or keywords, bold lead phrase, or nothing?

**Tags.** Verified = read at the source (said where only a fetch or search excerpt of the page text). Secondary = a vendor, coach or forum page. Folk = repeated advice with no source behind it. Inference = my reasoning from the sources.

**Builds on, does not repeat.**
- `docs/research/resume-solid-bullets-and-polish.md`, section 3 "Bold" row: Harvard (consistent emphasis), Stanford GSB (bold company or title), MIT (boldface for "headers or positions"), Butterick ("as little as possible"), NN/g (bold helps focus, every bolded word competes). I do not re-cite those quotes beyond one line each. Its open question 20 ("bold on the one or two things I most want seen?") is the question here.
- `docs/research/resume-parsing.md`: OpenResume finds section titles by bold plus all-caps, scores company by `isBold`, and splits entries by "next line starts bold". It also records that the three entry-header runs were never run through pdf.js (no install). That is still true here: I read OpenResume's source, I did not run it.
- `docs/research/resume-density-and-white-space.md`: Ladders 2012, about 80% of review time goes to six data points.

## Verdict

**Bold nothing in the bullets by default. If the job seeker wants one pattern, bold the result phrase (the number and what it measured), one run of 1 to 4 words per bullet, on no more than about a third of the bullets.** No source tests inline bold on resumes. Every primary source I found (career offices, Ladders, Butterick) speaks about bold for titles, headings and "key information", not for words inside a sentence. The only evidence for inline bold is NN/g's web-reading work, which is about screens and long pages, and a few Secondary coaches. So the gain is unproven and the cost is known: bold competes with the bold entry lines, which are what Ladders says recruiters read first. Bold action verbs is the weakest choice: every bullet already starts with a verb, so bolding them makes a bold column that looks like a second set of headings. On parsing, a bold run mid-bullet is low risk. A bold first word of a line is the one pattern with a documented path to a wrong split.

## 1. What the sources say about bold inside body text

| Claim | Source | Tag |
|---|---|---|
| "Use bold text sparingly to highlight key information or section headings." The same office's checklist asks if boldface and italics are used "appropriately (headers or positions)". | MIT CAPD, Resumes page, 2021-06-22. https://capd.mit.edu/resources/resumes ; checklist, 2022-06-16. https://capd.mit.edu/resources/resume-checklist | Verified (search excerpts). "Key information" is not defined; it can include a result. |
| "You can use text emphasis like bold, italics, or underline, but use them sparingly." | MIT CAPD blog, 2023-09-01. https://capd.mit.edu/blog/2023/09/01/enhance-your-resume-a-guide-for-first-year-undergraduates | Verified (search excerpt) |
| "Use consistent spacing, underlining, italics, bold, and capitalization for emphasis." Says be consistent; gives no limit and no example of inline bold. | Harvard OCS resume guide, 2024-07-11. https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/ | Verified (search excerpt) |
| "Use bold font to highlight either your company or your title, whichever will be more impactful." Also: "Make the most interesting fact at the beginning of the bullet." Bold is for the entry line; the lead-with-the-best-fact advice is about word order, not bold. | Stanford GSB alumni resumes page (undated). https://www.gsb.stanford.edu/alumni/career-resources/job-search/resumes | Verified (search excerpt) |
| "Include bold, italics, and underlining for emphasis and to guide the reader." No detail on where. | UC Berkeley Career Engagement, 2022-06-09. https://career.berkeley.edu/prepare-for-success/resumes | Verified (search excerpt) |
| "Be consistent with formatting (e.g., if dates are bolded in one section, bold them throughout)." | University of Denver Career, 2026-09-03. https://career.du.edu/resources/resume-guide | Verified (search excerpt) |
| Bold the name, headings and job titles; no mention of bold inside bullets. | SIU Career Development checklist, 2025-08-25. https://careerdevelopment.siu.edu/student/learn/resume-formatting-checklist-8.2025-ats-friendly1.pdf ; San Diego City College classified senate slides, 2020. https://www.sdcity.edu/faculty-staff/committees/classified-senate/docs/2020CAW/resume-and-cover-letter.pdf | Verified (search excerpts) |
| "Start each bullet point statement with a strong action verb" and "start directly with the action verb or skill, which will help a recruiter capture your skills more quickly when skimming." The verb is the scan anchor by position, not by bold. | MIT CAPD, Writing about your skills, 2022-07-15, https://capd.mit.edu/resources/resumes-writing-about-your-skills ; Career toolkit, 2025-01-06, https://capd.mit.edu/resources/career-toolkit-crafting-an-effective-resume | Verified (search excerpts) |
| MIT's own metrics example shows the result as a phrase ("drove a $500k increase in annual revenue") and the page's bold marks it. In the excerpt the bold may be the page's styling, not advice. | MIT CAPD, Writing about your skills, 2022-07-15. URL above | Verified (search excerpt); the intent is Inference |
| "Bold or italic ... as little as possible ... if everything is emphasized, then nothing is emphasized." Bold and italic "are somewhat harder to read ... fine for short bits of text, but not for long stretches." He lists "key information, the where and when, is buried" as a fault in his before-sample, so he wants the entry facts to stand out, not words in the sentences. | Butterick, Bold or italic (cache 2026-10-13) https://practicaltypography.com/bold-or-italic.html ; Résumés (cache 2026-09-22) https://practicaltypography.com/resumes.html | Verified (fetched excerpts). His résumés page, as returned, did not mention inline bold. |
| Of seven university career pages searched, none recommends bolding action verbs. None forbids bolding a result either. | My searches, 2026-10-30 | Inference (absence in search excerpts; whole pages not read) |

**Gap.** I found no university career-office page that says "bold your metrics" or "bold your keywords" in bullets. The advice exists only in coach and vendor pages (section 2). Inference.

## 2. Patterns, and what each source says

### 2.1 Recruiter-side evidence

| Claim | Source | Tag |
|---|---|---|
| Average first screen 7.4 seconds. Recruiters "spent more time focusing on job titles than on any other element". Good resumes had "bold job titles supported by bulleted lists of accomplishments". "Recruiters scan for job titles and subheads. These should be bolded throughout the document." For accomplishments: "short declarative statements are easier to process". Nothing in the study says to bold words in bullets. | Ladders, Eye-Tracking Study 2018-11-02. https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf (also https://www.theladders.com/career-advice/why-do-recruiters-spend-only-7-4-seconds-on-resumes , 2020-10-07) | Verified (search excerpts of the study text; the full PDF not read) |
| Worst-performing resumes had "little use of section/job headers", clutter, and keyword stuffing; keywords "should be presented in context". | Same Ladders study | Verified (search excerpt) |
| The reading pattern: recruiters "scanned the left side of the resume evenly, picking out titles and reading supplementary information as necessary." | Same Ladders study | Verified (search excerpt) |

Inference: Ladders shows that bold at the left edge (titles) is what the eye is steered by. It gives no test of bold inside a line. Bold words in the middle of a bullet sit away from the left scan line, so they are read only after the reader has chosen to read the bullet. That makes the case for bold verbs (which sit at the left edge) stronger than for bold metrics, but also makes the left-edge bold column compete directly with the bold entry lines.

### 2.2 NN/g, the main evidence for bold keywords (web, not resumes)

| Claim | Source | Tag |
|---|---|---|
| In the web-writing studies, 79% of users always scanned a new page; 16% read word by word. Highlighted keywords, bulleted lists and half the word count helped. The scannable version (bold keywords, lists, headings, same text) scored 47% better on measured usability than the control. | Nielsen, How Users Read on the Web, 1997-10-01. https://www.nngroup.com/articles/how-users-read-on-the-web ; Morkes and Nielsen, Concise, SCANNABLE, and Objective, 1997. https://www.nngroup.com/articles/concise-scannable-and-objective-how-to-write-for-the-web | Verified (search excerpts). The "scannable" arm changed several things at once (lists, headings, bold, captions), so the effect of bold alone is not isolated. |
| Spotted scan pattern: people fixate on words that "visually stand out ... bolded words" or look like what they seek (digits for a number). | NN/g, Text Scanning Patterns: Eyetracking Evidence, 2019-08-25. https://www.nngroup.com/articles/text-scanning-patterns-eyetracking/ | Verified (search excerpt) |
| "Use bolding and highlighting selectively and sparingly. The highlighted text should make up no more than 30% of an article's text ... Do not bold just to strengthen your tone, as it can slow down scanning and cause confusion." For bullets with long items, bold the leading word. | NN/g, 5 Formatting Techniques for Long-Form Content, 2023-11-17. https://www.nngroup.com/articles/formatting-long-form-content | Verified (search excerpt); the text is about content over 1,000 words |
| "Distinguishing keywords at the beginning" of each list item help scanning. | NN/g, 7 Tips for Presenting Bulleted Lists, 2017-04-09. https://www.nngroup.com/articles/presenting-bulleted-lists | Verified (search excerpt) |

Inference on transfer. These studies are about web pages read on a screen by people looking for an answer. A recruiter scanning a one-page PDF is doing a similar thing (looking for a match), so the digit-spotting and bold-spotting behaviour plausibly carries over. But no one has measured it on resumes that I could find. The 30% ceiling is for long articles; on a 10pt one-page resume with two-line bullets it is far too generous (see 2.4).

### 2.3 Coaches and vendors on specific patterns

| Pattern | What is said | Source | Tag |
|---|---|---|---|
| Bold the metric | Helps recruiters "quickly identify key achievements"; "should be used sparingly ... If every number or phrase appears in bold, the visual emphasis disappears". | Resumee blog, undated. https://myresumee.com/blog/gxyy-should-you-bold-metrics-within-bullet-points-on-a-resume | Secondary (vendor); undated |
| Bold the part that matches the job | A video from a resume-software firm (Teal) told viewers to bold "the highly aligned portions" of the key bullets, "3-5 bullet points on average". Relayed in a Reddit post; the video was not seen. | Reddit r/resumes, "Is there a consensus on bolding relevant portions", about 2024-09. https://www.reddit.com/r/resumes/comments/1f54ifn/is_there_a_consensus_on_bolding_relevant_portions | Secondary (forum, second-hand); undated page, "2y ago" |
| Bold key phrases and results | A resume writer (Donna Svei, quoted in a poll post): highlight "key phrases in accomplishments (preferably results: #s, $s, %s)", and only for notable stories. Another contributor in the same post asks for headline, keyword bank, job titles. The poll title says 63% of voters opt for bold text; the voters are a LinkedIn audience. | Things Career Related, 2021-09-15. https://thingscareerrelated.com/2021/09/15/to-bold-or-not-bold-text-on-your-resume-and-linkedin-profile-63-of-voters-opt-for-bold-text | Secondary (coach blog, poll) |
| Bold the lead word of a bullet | NN/g shows it for web bullets (2.2). No resume source found that recommends it. | NN/g (above) | Inference for resumes |
| Bold the action verb | No source found recommends it. MIT's advice is about where the verb sits (first), not how it looks. | Searches 2026-10-30 | Absence; Inference |
| Bold keywords for the ATS | Ladders warns against keyword stuffing. Greenhouse's parse-problem list names columns, tables, graphics and missing company suffixes, and nothing about bold. | Ladders (above); Greenhouse Support, 2026-03-02. https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse | Verified (search excerpts) |

### 2.4 How much is too much

| Claim | Source | Tag |
|---|---|---|
| Web text: bold no more than 30% of the article, "selectively and sparingly". | NN/g 2023 (above) | Verified (search excerpt) |
| Resumes: "sparingly" (MIT), "as little as possible" (Butterick). No career office or study gives a number per bullet or per page. | MIT; Butterick | Verified (search excerpts) |
| Per-page limits you will see in blogs ("no more than 5 bold phrases") have no source behind them in my searches. | Not found | Folk |
| My working limit: one bold run per bullet, at most 4 words, on no more than about a third of the bullets, and none in the bullets of a role the reader is not meant to weigh. At 10pt Carlito with about 120-character lines and 3 to 4 bullets per role, that is about one bolded phrase per role. | This note | Inference; it is a judgement call, not a finding |

Why a low limit fits this page: the entry lines are already fully bold ("Company | Title | Dates", repo `resume/template.tex`, `\EntryHeader`). Each extra bold run in a bullet is an extra pull on the eye away from those lines, which Ladders says are read first. Inference.

## 3. ATS and parser effect

| Claim | Source | Tag |
|---|---|---|
| OpenResume reads each PDF text item's font name to decide if it is bold. A line is a section title only if it is "the only text item in the line", bold, and all uppercase. A bold run in the middle of a bullet is not alone on its line and is not uppercase, so it cannot become a section title. | OpenResume parser page, undated, https://www.open-resume.com/resume-parser ; source `parse-resume-from-pdf/read-pdf.ts` (main, fetched 2026-10-30) https://raw.githubusercontent.com/xitanggg/open-resume/main/src/app/lib/parse-resume-from-pdf/read-pdf.ts | Verified (fetched source and page excerpts) |
| Lines are built from pdf.js text items; a line ends where `hasEOL` is set. Adjacent items on a line are merged if closer than one typical character width. A font change (regular to bold) starts a new text item in pdf.js; the two items stay on the same line and are merged when they touch. So a bold run mid-bullet does not split the line. | OpenResume `group-text-items-into-lines.ts` (fetched 2026-10-30) https://raw.githubusercontent.com/xitanggg/open-resume/main/src/app/lib/parse-resume-from-pdf/group-text-items-into-lines.ts | Verified for the merge rule (source read). That pdf.js makes a new item at a font change is Inference from the code's own comment about items being "divided into multiple ones"; I did not run pdf.js. |
| A merge needs the gap to be under one typical character width. A space between a regular word and a bold word is normally inside that limit, but the code has a helper that restores a lost space at a merge, which shows the case happens. Risk: a missing space at the bold/regular join (for example "grewrevenue"). | Same file | Inference; untested on this PDF |
| Subsections (one job vs the next) are first split by vertical gap. If that finds only one subsection, the fallback starts a new subsection on any line whose first item is bold when the previous line's first item is not. A bullet glyph as first item is excluded in the code. So a bold word at the very start of a bullet is safe only if the bullet glyph is its own text item, which is how `•` came out in `resume-parsing.md` (row 11). Bold in the middle of a line never matters here, because only `line[0]` is checked. | OpenResume `subsections.ts` (fetched 2026-10-30) https://raw.githubusercontent.com/xitanggg/open-resume/main/src/app/lib/parse-resume-from-pdf/extract-resume-from-sections/lib/subsections.ts | Verified (source read). Whether the bullet and verb are separate items in our PDF: not tested. |
| Company is scored `isBold: +2` by OpenResume. Bold mid-bullet is not a candidate because company is picked from the entry's lines by feature score; a bold phrase inside a bullet could score if it sits in the entry block and is not a job title or date. Low risk. | `resume-parsing.md`, section 1 (cites `extract-work-experience.ts`) | Secondary to this repo's note (a prior read of the source); Inference for the mid-bullet case |
| Vendor claims: "Bold text typically does not interfere with keyword recognition or resume parsing." Lever "strips formatting aggressively, so bold and italic emphasis is invisible in the recruiter view". | Resumee blog (above); FastApply blog, 2026-07-01. https://blog.fastapply.co/ats-resume-format-guide-2026 | Secondary (vendors); the Lever claim is not supported by a Lever document |
| A career office: "keeping some simple formatting such as bold, caps and bullet points will help to keep your resume attractive" next to ATS advice. | UIC Career Services, "Ensure your resume is read by ATS", 2013-08-08. https://careerservices.uic.edu/wp-content/uploads/sites/26/2017/08/Ensure-Your-Resume-Is-Read-ATS.pdf | Verified (search excerpt); 2013, old |
| An older rule: plain-text submissions lose bold ("Do not use bold, italic ... These will not transfer to plain text format"). Applies to pasting into a text box, not to PDF upload. | Vanderbilt Owen alumni guide, 2014-02-20. https://blogs.owen.prd.vanderbilt.edu/alumni/wp-content/uploads/sites/3/2014/09/Step-3-Resume-Writing-Guidelines.pdf | Verified (search excerpt); dated |
| No ATS vendor document I found says inline bold harms parsing. None says it helps matching. Bold does not add keyword weight. | Searches 2026-10-30 | Inference (absence) |

**What this means.**
- Mid-bullet bold: parse risk is low. It cannot become a heading, and it should not split a line. The one thing to check is the space at each bold/regular join.
- Bold first word of a line: the subsection fallback looks at the first item of each line. It only fires when the vertical gap finds nothing, and the bullet glyph is excluded. Low to medium risk, so it is the reason to prefer bolding a result over bolding a verb.
- A bold run that wraps onto the second line of a bullet starts line 2 with bold text. Line 2's first item is then bold. That can also trip the "first item is bold" fallback. Inference. Keep bold runs short and away from line ends.
- Test before shipping: build the PDF with the bold runs in, then run `pdftotext -raw` and `pdftohtml -xml` (both already installed per `resume-parsing.md`) and check the join spaces and which runs are `<b>`. The OpenResume run itself needs `pdfjs-dist`, which needs the job seeker's go-ahead to install (see `resume-parsing.md`, last section).

## 4. Options for this Resume

| Option | Gains | Gives up |
|---|---|---|
| **Nothing in bullets** (today) | Matches MIT, Harvard, Stanford GSB, Butterick; keeps the bold entry lines as the single strongest signal (Ladders); zero parse risk; one page stays calm | No help for a reader who skims the middle of bullets; the best result in a bullet looks like any other word |
| **Bold the result phrase** (e.g. "cut report time by 60%"), at most one run of 1 to 4 words, about a third of bullets | Digits already catch the eye (NN/g spotted pattern); puts outcome ahead of task, which Stanford, MIT and Ladders all want read first; sits mid-line, so little parse risk | Only Secondary support (coaches) and web-reading evidence; competes with bold entry lines if overused; bullets with no number (many here) have nothing to bold; the choice per bullet is a taste call |
| Bold the first action verb | At the left edge where Ladders says eyes run; MIT says verb first | Every bullet gets one, so nothing stands out; looks like a second set of headings; the only pattern with a documented path to a wrong subsection split (section 3); no source recommends it |
| Bold skills and keywords | A coach says it helps a skim match to a job description | Reads as keyword stuffing, which Ladders flags as a mark of the worst resumes; hard to keep to a small count; adds nothing for the ATS |
| Bold a lead phrase (3 to 5 words at the start) | NN/g's bullet-lead pattern; each bullet becomes a labelled chunk | Works for long web bullets, not for a one-line resume bullet; it is the same weight as the entry line; the bold first item raises the parse risk in section 3 |

## Sources

Fetched or searched 2026-10-30 unless noted. Most were search excerpts, not whole pages.

- Ladders, Eye-Tracking Study 2018 (2018-11-02): https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf ; summary article 2020-10-07: https://www.theladders.com/career-advice/why-do-recruiters-spend-only-7-4-seconds-on-resumes
- Butterick's Practical Typography: Bold or italic (cache 2026-10-13) https://practicaltypography.com/bold-or-italic.html ; Résumés (cache 2026-09-22) https://practicaltypography.com/resumes.html
- NN/g: How Users Read on the Web (1997-10-01) https://www.nngroup.com/articles/how-users-read-on-the-web ; Concise, SCANNABLE, and Objective (1997) https://www.nngroup.com/articles/concise-scannable-and-objective-how-to-write-for-the-web ; Applying Writing Guidelines to Web Pages (1998-01-07) https://www.nngroup.com/articles/applying-writing-guidelines-web-pages ; Text Scanning Patterns (2019-08-25) https://www.nngroup.com/articles/text-scanning-patterns-eyetracking/ ; 5 Formatting Techniques for Long-Form Content (2023-11-17) https://www.nngroup.com/articles/formatting-long-form-content ; 7 Tips for Presenting Bulleted Lists (2017-04-09) https://www.nngroup.com/articles/presenting-bulleted-lists
- MIT CAPD: Resumes (2021-06-22) https://capd.mit.edu/resources/resumes ; checklist (2022-06-16) https://capd.mit.edu/resources/resume-checklist ; Writing about your skills (2022-07-15) https://capd.mit.edu/resources/resumes-writing-about-your-skills ; first-year guide (2023-09-01) https://capd.mit.edu/blog/2023/09/01/enhance-your-resume-a-guide-for-first-year-undergraduates ; Career toolkit (2025-01-06) https://capd.mit.edu/resources/career-toolkit-crafting-an-effective-resume
- Harvard FAS Mignone Center (2024-07-11) https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/
- Stanford GSB (undated) https://www.gsb.stanford.edu/alumni/career-resources/job-search/resumes
- UC Berkeley Career Engagement (2022-06-09) https://career.berkeley.edu/prepare-for-success/resumes
- University of Denver (2026-09-03) https://career.du.edu/resources/resume-guide
- SIU (2025-08-25) https://careerdevelopment.siu.edu/student/learn/resume-formatting-checklist-8.2025-ats-friendly1.pdf
- UIC Career Services (2013-08-08) https://careerservices.uic.edu/wp-content/uploads/sites/26/2017/08/Ensure-Your-Resume-Is-Read-ATS.pdf
- Vanderbilt Owen alumni (2014-02-20) https://blogs.owen.prd.vanderbilt.edu/alumni/wp-content/uploads/sites/3/2014/09/Step-3-Resume-Writing-Guidelines.pdf
- San Diego City College slides (2020) https://www.sdcity.edu/faculty-staff/committees/classified-senate/docs/2020CAW/resume-and-cover-letter.pdf
- OpenResume: parser page https://www.open-resume.com/resume-parser ; source files `read-pdf.ts`, `group-text-items-into-lines.ts`, `extract-resume-from-sections/lib/subsections.ts` at https://raw.githubusercontent.com/xitanggg/open-resume/main/src/app/lib/parse-resume-from-pdf/ (fetched 2026-10-30, main branch)
- Greenhouse Support, Unsuccessful resume parse (2026-03-02) https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse
- Secondary: Resumee https://myresumee.com/blog/gxyy-should-you-bold-metrics-within-bullet-points-on-a-resume (undated); FastApply https://blog.fastapply.co/ats-resume-format-guide-2026 (2026-07-01); Reddit r/resumes https://www.reddit.com/r/resumes/comments/1f54ifn/is_there_a_consensus_on_bolding_relevant_portions (about 2024-09); Things Career Related https://thingscareerrelated.com/2021/09/15/to-bold-or-not-bold-text-on-your-resume-and-linkedin-profile-63-of-voters-opt-for-bold-text (2021-09-15)
- Repo: `docs/research/resume-solid-bullets-and-polish.md`, `docs/research/resume-parsing.md`, `docs/research/resume-density-and-white-space.md`, `resume/template.tex`
