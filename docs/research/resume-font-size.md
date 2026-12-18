# Research: font size on a resume, what employers and experts require or expect

Researched by Claude (Sonnet 5.5), 2026-12-18. Not yet read by a human against its sources. URLs were opened this session; "seen" dates are 2026-12-18 unless noted.

**Question.** What font size do recruiters and employers require or expect on a resume, and what do hiring authorities, typography authorities, ATS vendors, university career centres and parser docs recommend? Covers body size, heading and name size, minimum readable size, interaction with the one-page limit, margins and line spacing, ATS and parser effects, where sources disagree, and India vs US/international.

**Evidence tags**, same scale as the neighbouring notes:

- **[Verified]**: the quote is on a page I fetched this session (WebFetch or the parallel `web_fetch` tool).
- **[Search-only]**: seen only in a search engine's summary; the page was not opened or returned an error.
- **[Secondary]**: a vendor, coach or aggregator page. Commercial interest named.
- **[Inference]**: my synthesis. Not a sourced claim.
- **[Unverified]**: nothing found settles it.

---

## Summary

1. **No employer or ATS vendor found sets a required font size.** The 10-12 pt range for body text is a career-centre convention, repeated by MIT, Yale, Harvard, Bryn Mawr and Naukri. It is advice, not a rule.
2. **10 pt is the stated floor** wherever a floor is stated (Bryn Mawr: "No smaller than 10 pt."). 10 pt is inside the common range, at its bottom edge. One MIT programme (MBAn) *mandates* 10 pt Times New Roman, so 10 pt is not a penalty size by institutional standards.
3. **Typography authority (Butterick) says 10-12 pt for print**, and says the number depends on the font: judge by eye, and try half-points.
4. **Name and headings:** sources give 12-14 pt for the name (Yale), but 18-22 pt (Naukri) and 14-16 pt for headings (Naukri, Jobscan, both Secondary). Sources disagree. None is a study.
5. **ATS and parsers:** vendor docs (Lever, Workday) name file type, headers/footers, columns, tables and images as the parsing risks. None mentions font size. No controlled test of size alone was found. A text-based PDF is the documented requirement.
6. **Evidence on readability is thin for resumes.** The one resume-specific font-size experiment found is a small student project (12 pt rated slightly higher than 10 pt, ranking not significant). General reading research points to a critical print size well below 10 pt for normal-sighted readers, but it is not resume-specific.
7. **India vs US:** no India-specific *different* size was found. Naukri's guide gives the same 10-12 pt body range as US schools; it differs on the name (18-22 pt) and margins (1 in).

---

## 1. Body text size

**Confidence: high that 10-12 pt is the convention; low that any size is "required".**

1. **Career centres (US):**
   - MIT CAPD resume checklist: "Is your font size between 10 pt and 12 pt? Is the font easy to read (Arial, Calibri, or Times New Roman, etc.)?" Also "Have you kept it to one page? You may use two pages if you have an advanced degree or extensive experience (10+ years)." Page dated 2022-06-16 by the fetch tool [Verified: https://capd.mit.edu/resources/resume-checklist/, seen 2026-12-18].
   - MIT UPOP: "Font size: should be between 10pt-12pt." "Use 1/2" - 1" margins and keep document to one page." Dated 2023-06-27 [Verified: https://upop.mit.edu/wp-content/uploads/2024/02/UPOP_Resume_Guidelines.pdf].
   - MIT MBAn (class of 2021): "Keep the font (Times New Roman) and size (10pt.) that the template generates along with the margins". A mandated 10 pt [Verified: https://cdn.cdo.mit.edu/wp-content/uploads/sites/67/2020/10/MBAnResumeGuidelines-2021-FINAL.pdf].
   - Yale OCS: "Font size between 10-12 points", "Margins no smaller than 0.5inch", "Resumé to fit on one page". Dated 2022-07-27 [Verified: https://ocs.yale.edu/resources/resume-formatting/].
   - Bryn Mawr (social work career services): "No smaller than 10 pt. and no larger than 12 pt., with the exception of name, contact information, and headings." Also "Use default margins for resumes." [Verified: https://www.brynmawr.edu/socialwork/career-services/resumes].
   - Harvard FAS Mignone Center (graduate CVs, not resumes): "Times New Roman, using a font size of 10 to 12 point… Margins should be equal on all four sides and be ¾ to 1 inch in size." Dated 2026-05-31 [Verified: https://careerservices.fas.harvard.edu/resources/gsas-cv-cover-letter-guide-2/]. The Harvard FAS general resume page says only "Ensure your resume and cover letter are prepared with the same font type and size." and gives no number [Verified: https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/].
   - Cal State San Marcos, Oklahoma State, Webster, Nebraska Wesleyan: all reported as 10-12 pt in a search summary; the CSUSM PDF would not extract text [Search-only].
2. **Other authorities:**
   - Naukri (India's largest job board), 2022-07-04, with 2025 retitling: "Body Text: Stick to 10-12 pt for readability without straining the eyes." [Verified, via the `web_fetch` tool: https://www.naukri.com/blog/best-font-for-resume/].
   - Jobscan (resume-scanner vendor), 2026-09-16: "Stick to 10-12 pt for clarity and readability." and "Avoid shrinking your font just to fit more content." [Verified: https://www.jobscan.co/blog/best-fonts-resume-ats-recruiter/] [Secondary].
   - SHRM India's "resumes font size matters" page: the page loaded without any font-size text [Verified absent: https://www.shrm.org/in/topics-tools/news/career-advice-qa/resumes-font-size-matters]. Do not cite SHRM for a number.
3. **Where a higher number appears:** Glassdoor ("12 pt is typically easier to read") and CareerBuilder (12 pt for early-career, shorter resumes) were seen only in a search summary; both pages failed to load (timeout, 403) [Search-only: https://api.glassdoor.com/blog/guide/font-size-for-resume/, https://www.careerbuilder.com/advice/blog/the-best-resume-font-to-use].
4. **Net [Inference]:** every named source that gives a range gives 10-12 pt. None gives a reason a recruiter would reject 10 pt. The range appears to be a shared convention, not derived from recruiter testing.

## 2. Typography authority: Butterick

**Confidence: high (first-party page).**

- "In print, the optimal point size for body text is 10-12 point." The page suggests trying intermediate sizes such as 10.5 and 11.5, since "half-point differences are meaningful at this scale", and notes "Different fonts set at the same point size won't necessarily appear the same on the page." [Verified: https://practicaltypography.com/point-size.html]. Butterick writes for documents in general, not resumes.
- **Line spacing:** "For most text, the optimal line spacing is between 120% and 145% of the point size." He recommends "Exactly" in Word with a fixed measurement. "Line spacing affects the length of a document more than point size. If you need to fit a document onto a certain number of pages, try adjusting the line spacing first." Also: "fonts that run small will need less line spacing" [Verified: https://practicaltypography.com/line-spacing.html].
- **Implication [Inference]:** the typography authority treats point size as font-dependent and gives the page-fit lever as line spacing, not size. It also puts 120% as the bottom of its optimal zone.

## 3. Name, headings and hierarchy

**Confidence: low; sources disagree and none cites a study.**

| Element | Yale OCS [Verified] | Naukri [Verified] | Jobscan [Verified, Secondary] | Bryn Mawr [Verified] |
|---|---|---|---|---|
| Name | "slightly larger than the rest of the text (12-14pt)" | "around 18-22 pt" | not found | exempt from 10-12 pt cap |
| Section headings | not stated | 14-16 pt | 14-16 pt (paraphrase) | exempt from 10-12 pt cap |

- Yale's name range is about 1.2-1.4 times a 10 pt body; Naukri's is about 1.8-2.2 times. A 14.4 pt name is 1.44 times a 10 pt body, just above Yale's top [Inference, arithmetic only].
- Ladders' eye-tracking summary (secondary coverage seen only through search): recruiters scan "job titles and subheads", so bold them [Search-only; the Ladders PDF returned 404 at two hosts]. That is an argument for hierarchy by bold and placement, not by size [Inference].

## 4. Minimum readable size

**Confidence: medium for the physiology; low for the resume application.**

- **Career-centre floor:** 10 pt (Bryn Mawr, MIT, Yale, Harvard all start their range at 10). MIT CAPD's 2026 blog reportedly says to avoid going "below 10/11pts" and below 0.5 in margins; that page returned 410 Gone [Search-only: https://capd.mit.edu/blog/2026/06/23/interphase-2026-resume-resources/].
- **Reading science:** reading speed rises with print size up to a *critical print size* (about 0.2 degrees of visual angle for normally sighted readers) and then stays at maximum across a ten-fold range of sizes [Verified in the PNAS abstract excerpt: https://pnas.org/doi/full/10.1073/pnas.2007514117, 2020]. The Frontiers review adds that older adults prefer larger sizes and that critical size varies with the font and the person [Verified in search excerpt: https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.931646/full, 2022]. These papers do not name a point size for a printed page, so I cannot convert them to "10 pt is above or below the threshold" without assuming a reading distance [Inference].
- **Older readers:** Bernard et al. (CHI 2001) found 14 pt more legible than 12 pt for older adults reading *online text* [Verified: https://dl.acm.org/doi/10.1145/634067.634173]. This concerns screens and a 60+ cohort and does not transfer directly to a resume PDF.
- **x-height:** a 2025 JOV study (N = 60) reports that at small print sizes, larger x-height gave marginally faster reading (248 vs 232 words per minute) [Verified in abstract: https://jov.arvojournals.org/article.aspx?articleid=2809535]. This supports Butterick's "fonts differ at the same point size" [Inference]. Whether Calibri/Carlito has a large or small x-height relative to Times or Arial was not checked here [Unverified].
- **Resume-specific experiment:** a university student project (Dudik, 2006, course page) found a 12 pt resume rated "more positively than 10-point font" (M = 3.48 vs 3.25, p < .05) but no significant effect on rankings [Verified in search excerpt: https://www.laurenscharff.com/courseinfo/497studentproj/CherylDudik.pdf]. Low weight: a class project, not peer reviewed, unclear sample.
- **Recruiter policy-capturing study** (Clemson thesis, 2024): font and presentation correlated with overall presentation quality, and "excessive text (lack of blank space)" correlated negatively; the thesis argues content may matter more than style and font [Verified in search excerpt: https://open.clemson.edu/cgi/viewcontent.cgi?article=1306&context=all_theses]. It does not test size.

## 5. Size, one page and white space

**Confidence: medium.**

- Career centres pair the size floor with a one-page limit for most candidates: MIT ("one page… two pages if advanced degree or 10+ years"), Yale (one page; two for master's), Bryn Mawr (up to two for master's/doctoral) [all Verified above]. So the pressure to shrink type comes from the one-page rule, which these same sources set.
- Jobscan: "Avoid shrinking your font just to fit more content." [Verified, Secondary].
- Butterick: adjust line spacing before point size when fitting to a page count [Verified above].
- Ladders eye-tracking (2012; 2018 follow-up): recruiters did best on simple layouts and worst on pages with "long sentences, multiple columns, and very little white space"; in the 2018 update an engaged recruiter spent as much time on a second page as the first [Search-only, relayed through a search summary; the study PDF returned 404 at bu.edu and csuglobal.edu]. The Ladders study is by a job-matching company, n = 30 [Secondary]. See `docs/research/resume-density-and-white-space.md` for the fuller treatment.
- Net [Inference]: the evidence that dense text hurts comes from white-space and density, not from point size alone. A 10 pt resume with generous spacing and short bullets is a different object from a 10 pt resume packed to the margins.

## 6. Margins and line spacing

**Confidence: medium for margins; medium for line spacing (one authority).**

- **Margins, US:** MIT CAPD 0.5-1.0 in; MIT UPOP 1/2-1 in; Yale "no smaller than 0.5 inch"; Harvard FAS Mignone (graduate CV) 3/4-1 in; Bryn Mawr "default margins" [all Verified above]. Harvard OCS reportedly "at least half an inch" in a search summary [Search-only].
- **Margins, India:** Naukri says "Use 1-inch margins and a single-column format for clarity" and "one page is ideal" [Verified: https://www.naukri.com/blog/best-font-for-resume/].
- **Line spacing:** Butterick 120-145% of point size, exact spacing preferred (above). No career centre fetched gives a line-spacing number.
- **Disagreement:** the 0.5 in margin is a floor at MIT, Yale and Harvard OCS, and the default at Naukri and Harvard's graduate office is 0.75-1 in. A 0.5 in margin is accepted by some and avoided by others [Verified].

## 7. ATS and parser effects

**Confidence: high that vendors document no size dependence; medium that size has no effect (absence of evidence).**

- **Lever help centre** (updated 2026-09-28): lists file types and says "Lever cannot parse information from image files (like JPG or PNG). A simple test to gauge if a file's content is parseable is to try highlighting text in the document with your cursor." No font size mention [Verified in search excerpt: https://help.lever.co/s/article/Understanding-Resume-Parsing].
- **Workday developer docs** (Resume REST API): "PDF - Must contain text that's not image-based." Guidelines: avoid personal information in the header and footer, "Avoid visual objects such as images, text boxes…", "Avoid tabular and column formats", use proper headings such as EDUCATION and EXPERIENCE, put the name at the top on its own line, start names with initial capitals or FULL CAPITALS [Verified in search excerpt: https://developer.workday.com/documentation/GUID-f07adb7f-630e-42a2-9de9-a39652e34ec5-enHYPHENus/ResumeRESTAPI]. No size guidance.
- **Workday admin guide** (last updated 2023-06-23): "Resume parsing results can vary based on resume format and order of words. For best results, use resumes that don't have images or image-based styles." [Verified in search excerpt: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html].
- **Greenhouse, Taleo, iCIMS, SmartRecruiters, Textkernel, Affinda:** only seen through aggregators (atsprep.com, strongercv.com, a GitHub research note). Those relay vendor docs naming columns, headers, images and file type as failure causes. None, as relayed, names font size [Secondary / Search-only]. I did not open the vendor pages myself.
- **Jobscan** says it "tested how the top applicant tracking systems (ATS) parse different resume fonts" but names no products, sample size or method, and gives no size threshold [Verified absent detail; Secondary: https://www.jobscan.co/blog/best-fonts-resume-ats-recruiter/].
- **What a parser reads [Inference]:** parsers read the text layer of a PDF or DOCX. Font size is formatting, not text, so a size change should not alter extracted words. A parser that infers headings from size or bold would be a different matter; no vendor doc found says any does. Workday's docs instead ask for clear heading words and the name on its own line.
- **Scanned or rasterised PDFs:** a 10 pt page saved as an image yields zero text (StrongerCV's own test: 0 of 64 words from an image PDF) [Secondary: https://strongercv.com/blog/can-ats-read-pdf, 2026-12-14]. That is a file-type issue, not a size one.
- **Where sources disagree:** Jobscan says "Using the right size ensures your resume is easy to read for both hiring managers and applicant tracking systems", linking size to ATS success, but gives no mechanism. The vendor docs link ATS success to text layer and structure instead. The vendor docs are the stronger source.

## 8. Market differences: India vs US/international

**Confidence: low; one primary Indian source found.**

- Naukri: body 10-12 pt, headings 14-16 pt, name 18-22 pt, 1-inch margins, one page ideal, Calibri/Arial/Georgia as safe fonts [Verified: https://www.naukri.com/blog/best-font-for-resume/].
- A guide aimed at India (Jobrise) and Resume Genius give narrower body ranges (about 10.5-11 pt Calibri; 11-12 pt Times New Roman) [Search-only, Secondary]. Their method is unknown.
- No Indian source found sets a *different required* size from the US range. The visible differences are a larger name and 1 in margins, and one local guide suggesting Times New Roman for government exams [Search-only, Secondary].
- IIT or placement-cell resume rules were not found [Unverified]. Many Indian campus templates are mandated by the cell; check the actual template [Inference].
- **Unverified:** whether Indian recruiters read dense one-page resumes differently from US ones. No study found.

## 9. Where sources disagree

| Point | One side | Other side |
|---|---|---|
| Body size | 10-12 pt, floor 10 (MIT, Yale, Bryn Mawr, Naukri) | 12 pt "easier to read" (Glassdoor, Search-only); 11 pt standard (one Google Docs guide, Search-only) |
| Does 10 pt cost anything? | MIT MBAn mandates 10 pt Times | A class project rated 12 pt higher than 10 pt |
| Name size | 12-14 pt (Yale) | 18-22 pt (Naukri) |
| Margins | 0.5 in floor (MIT, Yale) | 0.75-1 in (Harvard graduate, Naukri) |
| Size and ATS | Size matters for ATS (Jobscan, no mechanism) | Parser docs list layout and file type only (Lever, Workday) |
| Fitting to a page | Do not shrink font (Jobscan) | Adjust line spacing first (Butterick); one-page rule set by the same career centres |

---

## Your settings against the sources

The resume is one page, 10 pt Carlito, 0.5 in margins, 12 pt line spacing, name about 14.4 pt. This section compares and does not decide.

| Setting | What sources say | Position |
|---|---|---|
| Body 10 pt | 10-12 pt range everywhere; floor 10 | **At the floor of the range, not below it.** Inside every stated range found. Nothing found sets 10 pt as too small. |
| Font | Calibri is named in MIT's and Naukri's lists | Carlito is metric-compatible with Calibri by design, but I did not check that this session [Unverified]. Butterick says same point size looks different by font; Calibri's size relative to Times or Arial was not measured here. |
| Name 14.4 pt | Yale 12-14 pt; Naukri 18-22 pt | Just above Yale's range; well below Naukri's. Sources disagree, so neither is a clear target. |
| Margins 0.5 in | Floor at MIT and Yale; 0.75-1 in at Harvard graduate and Naukri | **At the floor**, not below. Some sources would prefer more. |
| Line spacing 12 pt | Butterick 120-145% | If "exactly 12 pt" on 10 pt text, that is **120%, the bottom of Butterick's range**. If it is Word's "single", the value differs [Unverified: check the build's setting]. |
| ATS | No vendor doc names font size; text layer, headers, columns and images matter | Size is not a documented parsing factor. A text-based PDF is the documented requirement. |

**Plain verdict:** 10 pt is *at* the evidence's floor, not below it. Three settings (10 pt, 0.5 in, 120% leading) all sit at the lower limit of their ranges at once. No source says that combination fails, and none tests it. The sources support these options, each with a cost [Inference]:

- Keep 10 pt. Sources allow it and MIT mandates it for one programme. The cost is the thin margin of safety on all three settings at once.
- Try 10.5 pt (Butterick's half-point step). The cost is page space; Butterick says to recover it through line spacing or trimming.
- Check that line spacing is genuinely exact 12 pt, or raise it toward 12.5-13 pt (125-130%) if space allows.
- Raise the name toward 16 pt only if the user wants it closer to Naukri's range; the evidence does not push either way.
- If any target employer or placement cell gives a template or a size, that overrides all of the above.

## Open questions

- No recruiter survey or eye-tracking study isolating font size on a resume was found. The Ladders PDFs returned 404 and could not be read.
- No controlled test of font size alone on ATS parsing was found. Greenhouse, Taleo, iCIMS and SmartRecruiters docs were seen only through aggregators; their primary pages were not opened.
- Whether Carlito at 10 pt looks as large as Calibri at 10 pt in the PDF was not tested. Carlito's metric compatibility with Calibri and the x-height of each were not checked.
- The Harvard OCS "at least half an inch" and MIT 2026 blog "below 10/11 pts" statements are Search-only.
- Glassdoor and CareerBuilder pages failed to load; their 12 pt advice is Search-only.
- Whether Indian recruiters or campus placement cells differ from US norms on size is unsettled.
- Whether line spacing in the resume build is "exact 12 pt" or a multiple should be read from the build config.

## Sources

Verified (opened this session):

- MIT CAPD resume checklist: https://capd.mit.edu/resources/resume-checklist/
- MIT UPOP guidelines: https://upop.mit.edu/wp-content/uploads/2024/02/UPOP_Resume_Guidelines.pdf
- MIT MBAn guidelines 2021: https://cdn.cdo.mit.edu/wp-content/uploads/sites/67/2020/10/MBAnResumeGuidelines-2021-FINAL.pdf
- Yale OCS: https://ocs.yale.edu/resources/resume-formatting/
- Bryn Mawr social work career services: https://www.brynmawr.edu/socialwork/career-services/resumes
- Harvard FAS Mignone, GSAS CV guide: https://careerservices.fas.harvard.edu/resources/gsas-cv-cover-letter-guide-2/ ; resume page: https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/
- Butterick, point size: https://practicaltypography.com/point-size.html ; line spacing: https://practicaltypography.com/line-spacing.html
- Naukri: https://www.naukri.com/blog/best-font-for-resume/
- Lever help: https://help.lever.co/s/article/Understanding-Resume-Parsing
- Workday developer docs and admin guide: URLs in section 7
- PNAS (Legge et al., 2020): https://pnas.org/doi/full/10.1073/pnas.2007514117
- Bernard et al. (CHI 2001): https://dl.acm.org/doi/10.1145/634067.634173

Secondary or Search-only:

- Jobscan: https://www.jobscan.co/blog/best-fonts-resume-ats-recruiter/
- StrongerCV: https://strongercv.com/blog/can-ats-read-pdf
- atsprep.com: https://atsprep.com/ats
- Dudik resume font experiment (class project): https://www.laurenscharff.com/courseinfo/497studentproj/CherylDudik.pdf
- Clemson recruiter policy-capturing thesis: https://open.clemson.edu/cgi/viewcontent.cgi?article=1306&context=all_theses
- JOV x-height study: https://jov.arvojournals.org/article.aspx?articleid=2809535
- Frontiers review: https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.931646/full
- Glassdoor, CareerBuilder, Jobrise, Resume Genius: URLs in the sections above
- Ladders eye-tracking (via search summaries): https://www.hrdive.com/news/eye-tracking-study-shows-recruiters-look-at-resumes-for-74-seconds/541582/
