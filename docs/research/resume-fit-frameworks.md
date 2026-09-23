# Resume fit frameworks for MBA and India-market roles

Research for issue #3 (part of the resume machine map, issue #1). Retrieved 2026-09-20.

**Question.** Which frameworks, concepts and practices fit a resume to a target, and which can an agent apply as rules to stored Facts without overclaiming?

**How to read this file.** Every framework has four parts: what it is, when to use it, how to apply it to Facts, and the overclaiming trap. Rules the agent can execute are marked **RULE**. Each claim carries a source tag such as `[MIT-TOOLKIT]`, resolved in the Sources section. Confidence tags:

- **Verified**: I fetched the page and the claim is on it.
- **Search-only**: seen only in a search-result excerpt; I could not fetch or read the page.
- **Secondary**: a coach, blog, media or resume-builder page, not the body that owns the practice.
- **Folk**: widely repeated, with no primary source I could find.
- **Judgement**: my recommendation, derived from the sources plus the Fact/Framing constraint. Not a sourced claim.

## Summary

1. No source I found treats the resume as anything other than a truthful selection from what the person really did. Institutions state it as a rule: IIT Madras placement disallows a student "from the placement for the rest of the academic year" for non-genuine resume details `[IITM]`; MIT calls falsifying application materials "a legal and ethical breach" `[MIT-ATS]`. The Fact database plays the role of a "master CV": every resume is a subset.
2. What the sources allow is exactly what issue #1 allows: choose, order, trim, reuse the Job's terms for things really done. MIT: "if you have done something that the job description mentions... 'copy + paste + personalize'" `[MIT-ATS]`.
3. The sources' quantification advice ("quantify", "replace vague words like various") conflicts with the no-overclaim rule when the number is not stored. Resolve it in favour of the Fact: keep the Fact's exact figure and qualifier, or drop the claim. Never invent a number to fix a vague word.
4. ATS risk is real for layout (header contact info, columns, text boxes, images) and small for content. Greenhouse says people review applications and AI does not score or rank them `[GH-REAL]`. The only automatic rejection there is a recruiter-set knockout question `[GH-AUTO]`. Answer form questions truthfully. The current resume's table layout is a parse risk (see "ATS-safe layout").
5. Canada-market and India-market resumes differ in personal details and length. Canada: no photo, no age, no marital status, one to two pages `[JOBBANK][OHRC]`.

## Five rules an agent should follow first

1. **Number lock.** Render a stored number and its qualifier verbatim ("~1,500", "500+ of ~10,000", "3-4"). Never drop a "~" or add a "+".
2. **Term-reuse test.** Use the Job's wording for a Fact only if the Fact describes that same activity. Otherwise leave the Fact's own wording and log the mismatch.
3. **Verb ceiling.** The action verb may not imply more ownership than the Fact's stated role (sole, led, contributed, collaborated, as part of N people).
4. **Coverage before writing.** Map every Job requirement to Facts as `direct`, `adjacent` or `gap` first. Only `direct` and `adjacent` content goes on the page. Every `gap` goes into a report to the user.
5. **Prune by relevance, not by rewording.** To fit one page, drop the lowest-relevance bullets and whole sections. Do not compress a bullet in a way that loses a qualifier.

---

## 1. Reading a Job description into requirements

**What it is.** Splitting a posting into requirements ranked by importance, plus the terms the employer uses.

**Evidence.**
- Postings separate must-have from good-to-have. Government of Canada postings call these "essential" (must meet each) and "asset" ("good to have", may be "a deciding factor") qualifications `[VAC]`. Private postings use "required"/"preferred" without a formal definition; treat the mapping as an assumption (Judgement).
- Importance signals inside a posting: the most important items tend to come first; the core 2-3 bullets capture the role; terms repeated across sections signal priority `[AUGSBURG]` (university career office; the ordering claim is a rule of thumb, **Folk-level** as a universal). MIT says "the placement of the bullet points in the job description is reflecting the importance" `[MIT-TOOLKIT]`.
- Recruiters search resume data by keywords, titles and skills. LinkedIn Recruiter's resume search extracts "relevant skills and job titles" from the resume and shows them on the candidate card `[LI-RECRUITER]`.
- Application form questions can auto-reject. In Greenhouse, an admin sets a question, an answer and an auto-reject rule; the example is "No" to a driver's licence question `[GH-AUTO]`.

**When to use.** First step for every Job.

**How to apply (RULE).** Produce a requirements list per Job with these fields: `text` (verbatim), `tier` (`must` | `preferred` | `context`), `position` (order in posting), `repeats` (times the term recurs), `knockout` (true if it also appears as a form question or a hard filter such as a licence, years, location, work authorisation). Where the posting does not label tiers, infer the tier from position and repeats and mark it `inferred`. Report inferred tiers to the user.

**Trap.** Inferring a "must" tier and then stretching a Fact to cover it. Tier only changes what leads and what is reported as a gap. It never changes what a Fact may say.

## 2. Mapping requirements to evidence

**What it is.** A requirements-to-evidence matrix. No named source I found publishes this as a formal framework; it is the implied method behind "connect your qualifications to job requirements" `[HARV]` and the Canadian public service's demand to prove each criterion with an example `[PSC]`. **Judgement** on the exact form.

**When to use.** After step 1, before any writing.

**How to apply (RULE).** For each requirement, search Facts and Framings and assign one status:

| Status | Test | What the agent may do |
| --- | --- | --- |
| `direct` | A Fact describes doing this activity or using this tool/skill | Lead with the Fact. Reuse the Job's term if the term-reuse test passes. |
| `adjacent` | A Fact shows a related but different thing (e.g. the Job asks Salesforce, Facts hold Pipedrive) | Show the Fact in its own words. Do not relabel it. Tell the user the adjacency. |
| `gap` | No Fact supports it | Put nothing on the page. Report to the user. |

**Term-reuse test (RULE).** Reuse the Job's term for a Fact if all hold: (a) the Fact describes the same activity, not a neighbouring one; (b) the Job's term does not add scope, seniority, tool or metric the Fact lacks; (c) removing the Job's term and keeping the Fact's own term would lose no information. Example: Job says "lead generation"; Fact says "converted 7,670 Canadian EV-market records into 634 contacts, 309 leads". Reusing "lead generation" passes. Job says "Salesforce"; Fact says "Pipedrive". Fails (b). Keep "Pipedrive".

**Abbreviations.** MIT advises spelling out important terms rather than abbreviating `[MIT-ATS]`. Expanding an acronym adds no information, so it is allowed.

**Trap.** "Adjacent" drifting into "direct". A university career office says employers often accept a similar platform `[AUGSBURG]`. That is a point for the user to make in a cover letter or interview. It does not license writing the missing tool onto the resume.

## 3. Bullet structures: PAR, CAR, STAR, XYZ

| Framework | Shape | Source | Confidence |
| --- | --- | --- | --- |
| PAR / APR | Project (or Problem), Action, Result. MIT: start with an action verb, then the project, then the result `[MIT-SKILLS]`. Yale: action + project + result `[YALE]`. | MIT, Yale | Verified |
| Action + task + impact | MIT: "Include the subject. Briefly state what you did. And then include the end result" `[MIT-TOOLKIT]` | MIT | Verified |
| XYZ | "Accomplished [X] as measured by [Y] by doing [Z]" `[BOCK]` | Laszlo Bock, LinkedIn post | Verified (author's own post; he is a former Google HR head; the formula is advice, not an ATS requirement) |
| STAR | Situation, Task, Action, Result. The Canadian Public Service Commission recommends it for answering screening questions: "write a full answer... to prove you have the experience" `[PSC]` | Government of Canada | Verified for screening answers, not for resume bullets |
| CAR (Challenge/Context, Action, Result) | Same shape as PAR under another name | Indeed Canada, other coaches | Secondary (search-only; I could not fetch the page) |

**When to use.**
- Resume bullet: PAR or XYZ. They are compact and put the result last or first.
- Screening question or cover-letter paragraph: STAR (the Situation and Task give room for context).
- Not every Fact has all parts. A missing Result is fine: MIT allows scale ("size of your department, event, budget, or data set") instead of a result `[MIT-SKILLS]`, and a search summary of several university pages says to state scope when there is no number (**Search-only**).

**How to apply (RULE).** Store Facts in slots: `action`, `object/project`, `result` (nullable), `metric` (nullable, verbatim string), `scale` (nullable), `role_in_work`, `tools`. Render a bullet by filling only slots that hold data. A bullet with a null `result` is valid. Never write "resulting in improved X" when `result` is null.

**Traps.**
- XYZ nudges toward a metric. Bock's own examples add comparison baselines ("compared to an average of 70 customers... for my peers") `[BOCK]`. Add a baseline only if a Fact stores it.
- "Outcome" language can turn an activity into an impact. Fact "Evaluated AI vs. hand-built scraping on coverage, reliability, and cost to pick the production approach" states a decision and its criteria. It does not state a result number. Do not add one.
- Yale advises focusing on "YOUR individual contributions, not team efforts" `[YALE]`. That is the pressure that produces ownership inflation. The Fact's `role_in_work` overrides it. Fact "as a 2-person team" must stay attached to the claim it qualifies.

## 4. Action verbs and the ownership ceiling

Sources agree that bullets start with a verb that reflects the skill applied `[MIT-TOOLKIT][HARV][JOBBANK]`. Harvard is reported to group verbs by kind of work (Search-only, from a Harvard summary page). No source addresses matching verb strength to the truth of the claim, so this rule is **Judgement**:

**RULE (verb ceiling).** Each Fact has `role_in_work` from a fixed scale. The agent may use a verb at or below its ceiling:

| `role_in_work` | Allowed verbs (examples) | Never |
| --- | --- | --- |
| `sole` (did it alone) | built, launched, designed, ran, analysed | (none) |
| `led` | led, managed, directed | (none) |
| `team_member` | built, developed, contributed to, worked on, as part of a N-person team | led, owned, spearheaded, drove |
| `collaborated` | collaborated on, contributed to, supported | built, led, owned, delivered |

"Independently launched" needs `sole`. "Cold-pitched ~150 prospects... as a 2-person team" carries the team qualifier as part of the Fact. If `role_in_work` is null, use the most conservative verb and flag the Fact as needing a role value.

## 5. Keyword reuse and tailoring

- MIT: "Try to reasonably incorporate keywords from the job description" `[MIT-ATS-SEARCH]`; use the "copy + paste + personalize" approach only for things actually done `[MIT-ATS]`.
- Canada public service: "Use the exact keywords and skills from the screening question in your answer. Do not use synonyms" `[PSC]`. This is for screening questions in government hiring, which are read against a rubric. Do not assume private employers score this way.
- Greenhouse says recruiters see resumes "exactly as you sent them", applications are read by people in order received, and candidates do not need to stuff keywords, since AI suggests related search terms to recruiters `[GH-REAL]`. This is Greenhouse's own claim about its product, not a claim about every ATS.
- Workday says parsing results "can vary based on resume format and order of words" `[WD]`.

**How to apply (RULE).**
1. Tailoring means selecting, ordering and reusing terms. It never means adding.
2. Reuse the Job's exact term when the term-reuse test passes. For a government posting, or wherever the Job asks a screening question, use the question's exact words.
3. Do not repeat a term to raise its count. One honest occurrence in the right place is enough (MIT and Greenhouse sources both frame keywords as meaningful use, not repetition; the "keyword-density" claims on resume-builder sites are **Folk**).
4. Skills section: list only skills that have at least one supporting Fact (Judgement; no source states this rule, but it follows from the no-overclaim rule and from the IITM standard that a point needs proof `[IITM-SEARCH]`). Reuse the Job's term for a skill if the Fact supports it.

## 6. Ordering and pruning to one page

**Sources.**
- MIT: one page, or two with an advanced degree or 10+ years; sections "in order of importance to the employer"; margins 0.5 to 1.0 inch; fonts 10 to 12 pt `[MIT-CHECK]`. MIT also says keep fonts at 10 pt or higher `[MIT-ATS]`.
- Harvard: reverse chronological within headings; headings in order of importance `[HARV]`.
- Job Bank Canada: limit to two pages and 5 to 7 bullets per section or sub-section `[JOBBANK]`.
- IIM community practice: the CV is distilled from a Master CV. Points that fit a leadership, innovation and target-driven framing are favoured. Point content should survive interview questions `[INSIDEIIM]` (Secondary).

**When to use.** Every build. The user's hard limit is one page.

**How to apply (RULE).**
1. Order sections by the Job's importance (education first for campus MBA hiring, experience first for lateral hiring; see section 8), then reverse chronological within a section unless relevance clearly outweighs recency (Judgement; MIT orders sections by importance to the employer, and Harvard's rule is reverse chronological within headings).
2. Order bullets within a role by relevance to the Job's `must` requirements, then `preferred`.
3. To make a page fit, drop in this order: (a) bullets mapped to no requirement, (b) whole low-relevance sections or entries, (c) bullets mapped only to `context` terms. Keep at least 2 bullets for any experience entry that is kept.
4. Never fit a page by shrinking fonts below 10 pt, cutting margins below 0.5 inch, or merging bullets in a way that drops a qualifier. Never truncate a number.
5. When even the pruned content does not fit, stop and report which lowest-relevance content was cut. Do not squeeze. (The builder's fit behaviour is open in issue #1.)
6. Trim vague words ("various", "multiple", "several" `[MIT-ATS]`) only by deleting them or by inserting a stored number. Never by inventing one.

## 7. Business-school (IIM-style) placement norms

**What is documented, and how well.**

- **Institutional (Verified).** IIT Madras placement: students must follow the institute resume template, details "have to be genuine", violators are "disallowed from the placement for the rest of the academic year" `[IITM]`. A search summary of IITM's placement guide adds that a master resume must contain every point on any submitted resume, and that any point without proof or certificate is not permitted (**Search-only**; the PDF is not text-extractable through my tools `[IITM-SEARCH]`).
- **IIM-specific official guidance (not found).** I could not find a public, official CV guideline from IIM Udaipur, IIM Ahmedabad, IIM Bangalore or IIM Calcutta. IIM Udaipur's placement committee page lists resume reviews but I could not fetch it. The IIMB recruiters page returned 403. Nothing below is "IIM policy". Confirm the actual template with IIM Udaipur's placement office before any campus submission.
- **Community and coach descriptions (Secondary).** InsideIIM describes IIM CVs as one page, built from a Master CV in buckets: academic and co-curricular achievements, internships and projects, work experience, position of responsibility, extra-curricular; every point starts with a power verb; achievements are quantified; third person, no pronouns `[INSIDEIIM]`. Several other coach pages (Scribd templates, blogs) repeat similar rules; they vary and are not authoritative.

**When to use.** Campus final placements and internships at IIM Udaipur, where the school's template applies. Not automatically for lateral or Canada hiring.

**How to apply.**
1. Treat the Fact database as the Master CV. A resume is a subset with re-ordering (matches the IITM model above and the InsideIIM Master CV advice).
2. Keep the current template's sections (Experience, Projects, Academics, Positions of Responsibility, Extra-curricular, Skills) when the school template requires them. Order within a section by relevance.
3. Positions of Responsibility and Extra-curricular sections exist to show leadership and breadth `[INSIDEIIM]`. The `led` versus `collaborated` distinction matters most here. The current resume says "Collaborated in a production crew" for the documentary crew but "Led creative direction" for the film itself. Keep that split.
4. Any point may be probed in interviews `[INSIDEIIM]` (Secondary). Every Fact should be explainable by the user. Store the detail behind each Fact (the DB "rich context" in issue #1) so the user can prepare.

**Trap.** IIM-community advice pushes for "spikes" and quantification. Do not raise numbers for spike effect.

## 8. India-market versus Canada-market norms

| Item | Canada | India | Source and confidence |
| --- | --- | --- | --- |
| Photo | Not the norm; "can actually lower your chances" | Naukri guidance (via search excerpt): avoid a photo unless requested | Canada: `[JOBBANK]` Verified. Employer-side: Ontario's human rights commission says employers should not request photos, age or marital status on application forms `[OHRC]` Verified. India: `[NAUKRI-SEARCH]` Search-only. |
| Personal details (age, marital status, height, weight, religion) | Omit `[JOBBANK]` | Not established | Canada Verified. India: Judgement: omit by default. |
| Length | One to two pages; two-page maximum `[JOBBANK]` | One page is the campus convention `[INSIDEIIM]` (Secondary) | as stated |
| Academics | Education is brief; school-level percentages and entrance ranks are not covered in the sources I read | School scores and entrance ranks (CAT percentile, JEE rank) are shown on IIM-style CVs; the current resume includes them | India: current resume plus `[INSIDEIIM]` (Secondary). Canada: Judgement: drop Class X and XII percentages unless the Job asks. |
| Bullet count | 5 to 7 per section `[JOBBANK]` | not stated | Verified for Canada |

**RULE (market flag).** Each build declares `market` (`india_campus`, `india_lateral`, `canada`, or other). The market controls: whether to show school-level scores and ranks, whether to add photo or personal details (never for Canada), and page-length ceiling (the user's own hard limit stays one page). The agent may omit a stored Fact for a market but never rewrite it.

**Caveat.** I found no primary source on India lateral hiring norms (for example Naukri's own resume-length guidance; its article returned 403). Treat India lateral norms as unverified.

## 9. ATS-safe layout

**What vendors say (Verified unless marked).**
- Greenhouse: parsing fails on resumes with "the name and contact information in the header, footer, or text box", "columned layout" or graphics; files over 2.5 MB are not parsed; resumes must be document files, not images `[GH-PARSE]`. Accepted upload types are .doc, .docx, .pdf, .rtf, .txt `[GH-FORMATS]`.
- Workday: parsing "populates fields from a resume" for recruiter review; results "can vary based on resume format and order of words"; use resumes without images; it does not populate Languages or Skills fields from the parse `[WD]`.
- Oracle Taleo: accepts PDF among many formats `[TALEO]`.
- Textkernel (a parser vendor): at least 15% of CVs use column layouts; its column handling improved "well-rendered CVs" from 62% to 90%, so roughly one in ten column CVs in their evaluation set still rendered badly `[TK]`.
- MIT: avoid graphics, tables and text boxes; boring is better; convert to plain text to test; and avoid "unconventional tools (Canva, LaTeX, online builders)" `[MIT-ATS]`. The MIT advice on LaTeX has no stated evidence. Treat it as **Folk-level**: it is plausible for image-like output, but a LaTeX PDF with real text and a Unicode text map extracts as text (see below).
- LinkedIn Recruiter compares resume positions with the LinkedIn profile and marks a position "identical on their LinkedIn profile and resume" as a "Job confirmation" `[LI-RECRUITER]`. Keep titles, employers and dates consistent between the resume and LinkedIn.
- Claims that two-column resumes parse fine come from a resume-builder company's blog `[ENHANCV]` (Secondary; commercial interest; it also concedes older rule-based engines still struggle). The vendor sources above support avoiding columns.

**LaTeX specifics (Judgement, verify by test).** pdfTeX documentation references `\pdfgentounicode` and `\input glyphtounicode` for making PDF text searchable and copyable `[PDFTEX-SEARCH]` (Search-only). Because this machine has no LaTeX engine yet, the render prototype should test: build the PDF, extract text with a PDF-to-text tool, and confirm reading order, ligatures ("fi", "ti") and bullets. This is the MIT "convert to plain text" test `[MIT-ATS]` applied to the real output.

**RULE (Template constraints for the agent and template).**
1. Single column. No text boxes. Name and contact in the page body, not in a header or footer.
2. No images, icons or graphics. Standard fonts at 10 pt or larger. Keep the file well under 2.5 MB.
3. Standard section headings (Experience, Education, Skills, Projects).
4. Avoid tables for layout. The current resume uses boxed section headers (fine as rules or shading) and side-by-side label plus bullets in a table for Projects, Positions of Responsibility and Extra-curricular. That grid puts the label, the bullets and the date in separate cells, which a linear parser may reorder. Also, in the text layer I read from the current PDF, the Skills grid gave "AI Willingness‐to‐Pay" as one phrase where the layout shows "AI" and "Willingness‐to‐Pay" in separate columns. The reader cannot tell which is intended. My observation; not a vendor claim. Skills should be one per line or comma-separated.
5. Test the output: extract text and check order.

**Keywords versus knockouts.** Greenhouse: "AI doesn't score or rank applications, nor does it make any decisions"; auto-rejection uses recruiter-controlled rules `[GH-REAL][GH-AUTO]`. Other ATS vendors may differ; I did not find primary documentation from Lever, iCIMS or SmartRecruiters. Claims that "75% of resumes are rejected by ATS" and similar figures circulate without a primary source (**Folk**). Do not use them to justify padding.

## 10. Honest tailoring and gaps

**Ethical floor (Verified).** MIT: falsifying application materials "is both a legal and ethical breach and may result in dismissal from the search" `[MIT-ATS]`. MIT on AI use: modifications and suggestions must "align with your true experiences" `[MIT-TOOLKIT]`. Job Bank: "Lying on your resume is never a good idea" `[JOBBANK]`. IITM placement: non-genuine details lead to disqualification `[IITM]`.

**When a requirement has no Fact (RULE).**
1. Do not add anything for it: no skill, tool, title, metric, date or scope.
2. Include it in a gap report to the user, with: requirement text, tier, whether it is a knockout question, the closest `adjacent` Facts if any.
3. Offer the user options, and only those the user can do truthfully: (a) apply anyway if the gap is a `preferred` item; (b) add a new Fact if the user did do it and has not recorded it; (c) address it in a cover letter or interview in their own words; (d) skip the Job (in this repo, `skipped` with a `skip_reason`).
4. For a `must` gap that is also a knockout question, warn the user that answering "No" may auto-reject `[GH-AUTO]`. The user answers the form, not the agent.

**Whether to apply at all (Folk-level heuristic).** A university career office says: apply if you meet at least about 50% of the qualifications, since postings describe a dream candidate `[AUGSBURG]`. This is a rule of thumb from one office. It helps the user's apply/skip decision, not the resume.

**Fact hygiene the agent should enforce (Judgement, derived).**
- Numbers are stored as the exact source string plus a parsed value if useful. Only the string is rendered.
- Ranges stay ranges ("3-4 reaching bid submission" stays "3-4", never "3+" or "4").
- Approximation markers ("~") stay.
- Dates are the stored month and year. "Present" is not converted into an end date or extended.
- Titles are the stored title. A "Management Trainee (Sales and Marketing)" may not become "Sales Manager".
- Derived percentages ("~30%") are rendered only if stored.
- Ratios are reproduced in the stored form ("9 of 22" is not "41%").

## 11. Worked examples from the current resume

These use the Facts on `joypalnavaneeth_6369555936.pdf`. They illustrate the rules. They are not a recommendation of any content.

| Situation | Result |
| --- | --- |
| Job: "Lead generation" plus "CRM hygiene" | `direct`. Lead with "Engineered a 3-stage pipeline converting 7,670 Canadian EV-market records into 634 contacts, 309 leads" and the dedup bullet. Keep "~1,500 duplicate orgs (~30%)" and "500+ of ~10,000 duplicate contacts" as written. |
| Job: "Salesforce" | `gap` for Salesforce. `adjacent`: Pipedrive restructure and audit. Write "Pipedrive". Report the adjacency. |
| Job: "Tender/RFP experience" | Term reuse passes for "tender". The Fact says "Promoted 9 of 22 tracked tenders into CRM deals, with 3-4 reaching bid submission". Do not write "won" or "submitted bids". |
| Job: "Team leadership" | The Elocity and Easy Flux bullets have no led-a-team role (the pitching Fact is "as a 2-person team"). `direct` support is in "Led sub-teams (infra, marketing, sponsorship)" from Cultural Core, 2019. Show that with its year. Do not present it as recent. |
| Job: "Amazon marketplace" | `direct`: "Independently launched a full Amazon storefront". The `sole` role allows "launched". |
| Job: "SQL" | `gap`. The Skills list has "Python Scripting for APIs" only. Do not write SQL. |
| One page overflows | Drop the lowest-relevance bullets first (for example, Elocity bullets mapped to no Job requirement). Do not shorten a surviving bullet by cutting its qualifier: if the pitch bullet stays, "as a 2-person team" stays. |
| Canada Job | Market flag `canada`: consider omitting Class X and XII percentages and JEE rank (Judgement). No photo or personal data (none is on the current resume). |

## 12. Open uncertainties

- No official IIM Udaipur (or any IIM) CV guideline found. Confirm the school's template and any required section order and word or page limits with the placement office.
- IITM placement guide: the "master resume" and "proof for every point" rules are from a search summary, not a text I could read.
- No primary ATS documentation found for Lever, iCIMS, SmartRecruiters or Ashby. Greenhouse, Workday and Taleo docs were read. All state parsing is imperfect but none gives precise layout rules beyond Greenhouse's.
- India lateral-hiring norms (length, photo, personal details) rest on a Naukri search excerpt. The page itself returned 403.
- MIT's "avoid LaTeX" is unevidenced. The Unicode-map approach for LaTeX is from a search result. Both need a real test on this project's output.
- CAR is documented only on job-platform and coach pages. PAR (MIT, Yale), XYZ (Bock) and STAR (Canada PSC) are on primary or near-primary pages.
- "Quantify" advice and "no invented numbers" conflict. The rule here is Judgement, not a sourced practice.
- Verb-ceiling and market-flag rules are my synthesis. No source defines them.

---

## Sources

Primary or institutional (fetched and read unless marked):

- `[MIT-ATS]` MIT CAPD, Make your resume ATS-friendly: https://capd.mit.edu/resources/make-your-resume-ats-friendly/
- `[MIT-ATS-SEARCH]` MIT CAPD, resume guidance via search summary (tailoring keywords, "reasonably incorporate keywords"): https://capd.mit.edu/resources/career-toolkit-crafting-an-effective-resume/ (Search-only for that quote)
- `[MIT-TOOLKIT]` MIT CAPD, Career toolkit: Crafting an effective resume: https://capd.mit.edu/resources/career-toolkit-crafting-an-effective-resume/
- `[MIT-SKILLS]` MIT CAPD, Resumes: Writing about your skills: https://capd.mit.edu/resources/resumes-writing-about-your-skills/
- `[MIT-CHECK]` MIT CAPD, Resume checklist: https://capd.mit.edu/resources/resume-checklist/
- `[HARV]` Harvard FAS Mignone Center, Guide to creating a strong resume: https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/
- `[YALE]` Yale Office of Career Strategy, Writing impactful resume bullets: https://ocs.yale.edu/resources/writing-impactful-resume-bullets/
- `[AUGSBURG]` Augsburg University career office, Understanding job descriptions: https://careers.augsburg.edu/resources/understanding-job-descriptions/
- `[JOBBANK]` Government of Canada Job Bank, How to write a good resume: https://www.jobbank.gc.ca/findajob/resources/write-good-resume
- `[PSC]` Public Service Commission of Canada, How to apply: https://www.canada.ca/en/public-service-commission/jobs/services/gc-jobs/applying-government-canada-jobs-how-to-apply.html
- `[VAC]` Veterans Affairs Canada, How to read a job advertisement (essential vs asset): http://www.veterans.gc.ca/en/education-and-jobs/finding-a-job/federal-government-jobs/read-job-posting
- `[OHRC]` Ontario Human Rights Commission, Designing application forms: https://www.ohrc.on.ca/en/iv-human-rights-issues-all-stages-employment/4-designing-application-forms
- `[IITM]` IIT Madras Placement Cell, Students page: https://placement.iitm.ac.in/students
- `[IITM-SEARCH]` IIT Madras placement guide PDFs (text not extractable by my tools; claims via search summary): https://placement.iitm.ac.in/downloads/Students_Portal_Registration_Guide_Placements_2025-26.pdf and https://internship.iitm.ac.in/downloads/Internship_Resume_Guidelines_2025-26.pdf
- `[GH-PARSE]` Greenhouse Support, Unsuccessful resume parse: https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse
- `[GH-FORMATS]` Greenhouse Support, Supported formats for resumes: https://support.greenhouse.io/hc/en-us/articles/360052218132-Supported-formats-for-resumes-cover-letters-and-other-candidate-uploads
- `[GH-AUTO]` Greenhouse Support, Auto-reject: https://support.greenhouse.io/hc/en-us/articles/360000653472-Auto-reject
- `[GH-REAL]` Greenhouse, What really happens after you apply: https://my.greenhouse.com/blogs/what-really-happens-after-you-apply-for-a-job
- `[WD]` Workday documentation, Concept: Resume Parsing: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html
- `[TALEO]` Oracle Taleo documentation, attachments: https://docs.oracle.com/en/cloud/saas/taleo-enterprise/22d/otrcg/c-attachment.html
- `[LI-RECRUITER]` LinkedIn Recruiter Help, Resume Search: https://www.linkedin.com/help/recruiter/answer/a770588/discover-candidates-with-resume-search-in-recruiter?lang=en
- `[TK]` Textkernel, Improving extraction from column resumes: https://www.textkernel.com/learn-support/blog/improving-extraction-from-column-resumes/
- `[BOCK]` Laszlo Bock, My personal formula for a winning resume (LinkedIn, 2014): https://www.linkedin.com/pulse/20140929001534-24454816-my-personal-formula-for-a-better-resume

Secondary, search-only or lower trust (do not cite as authority):

- `[INSIDEIIM]` InsideIIM (student media), The pathway to writing a compelling resume: https://insideiim.com/the-pathway-to-writing-a-compelling-resume-1
- `[ENHANCV]` Enhancv (resume-builder vendor), ATS and two-column resumes: https://enhancv.com/blog/ats-resume-parsing/
- `[NAUKRI-SEARCH]` Naukri Campus, Resume keywords (403 on fetch; search excerpt only): https://www.naukri.com/campus/career-guidance/resume-keywords
- `[PDFTEX-SEARCH]` TUGboat, Font-specific issues in pdfTeX (search result only): https://tug.org/TUGboat/tb29-1/tb91thanh-fonts.pdf
- CAR method, Indeed Canada (search excerpt only): https://ca.indeed.com/career-advice/resumes-cover-letters/challenge-action-result-resume
- Columbia Career Education and other university bullet guides, for "state scope when no numbers" (Columbia page returned 403; claim via search summary): https://www.careereducation.columbia.edu/resources/resumes-impact-creating-strong-bullet-points
