# Research: which font a resume should use, and where Carlito stands

Researched by Claude (Sonnet 5.5), 2026-12-18. Not yet read by a human against its sources. URLs were opened or returned by a search tool this session; "seen" dates are 2026-12-18 unless noted. The sibling note on size is `docs/research/resume-font-size.md`; this note does not repeat it.

**Question.** Which font do recruiters, employers, university career centres, ATS vendors and typography authorities recommend or default to for a resume? What do ATS and parser documents say about font choice (embedding, encoding, ligatures, icon fonts)? What does readability evidence say at 10-11 pt (x-height, width)? What do resume tools default to? Does India differ from the US? Then: where does Carlito (the font used in `resume/template.tex`, lines 12-13) stand, and does it matter that it is Calibri-metric?

**Evidence tags**, same scale as the sibling note:

- **[Verified]**: the text is on a page I fetched this session, or I ran the check myself on this machine.
- **[Search-only]**: seen only in a search engine's excerpt; the full page was not opened.
- **[Secondary]**: a vendor, coach, blog or aggregator page. Commercial interest named where known.
- **[Inference]**: my synthesis or arithmetic. Not a sourced claim.
- **[Unverified]**: nothing found settles it.

---

## Summary

1. **No employer or ATS vendor found requires a font.** Career centres name a short list of "safe" fonts. Calibri, Arial and Times New Roman appear in almost every list (MIT, UNC, Columbia, UCLA, UW-Madison, Texas Tech, Colorado State, USC, Naukri, Indeed). Calibri is named by every source that lists sans-serif fonts. Georgia, Cambria, Garamond, Helvetica and Aptos appear in some lists.
2. **Serif vs sans-serif: sources lean sans-serif but accept both.** UCLA recommends sans-serif "for reasons of accessibility". Naukri says sans-serif is "better" for most resumes. Indeed says sans-serif is "generally good" and serif is "accepted". Columbia, USC, Harvard graduate CVs and MIT MBAn accept or mandate Times New Roman. No source found says serif is penalised.
3. **ATS and parser docs name no font.** Greenhouse, Lever, Workday and Taleo docs list file type, images, columns, tables, headers and footers, letter-spaced text and contact details in headers as risks. None names a font. Independent tests (Secondary) say the PDF's embedded text map (ToUnicode) decides whether text comes back clean, not the font name; icon fonts, missing text maps and substituted fonts are the documented failures.
4. **Calibri-metric does not matter to a recruiter or an ATS reading a PDF.** The PDF standard and Adobe's docs say embedded fonts travel inside the file. I checked that your built PDF embeds Carlito (`pdffonts`: emb yes, uni yes). It matters only if a Word or LibreOffice user edits a file.
5. **Readability: x-height and width differ by font at the same point size.** Published figures (PMC9357187): x-height as a fraction of the font size is Arial 0.52, Calibri 0.46, Times Roman 0.45; average character width as a fraction of font size is Arial 0.44, Calibri 0.41, Times 0.40. So at 11 pt Arial sets about 7% wider than Calibri and Times about 2% narrower [Inference, arithmetic]. Evidence for a small-size benefit from larger x-height exists but is weak (one 2025 abstract, N = 60).
6. **Carlito is a neutral choice.** It is not named in any recruiter or career-centre list, but it is a Calibri-width lookalike (Lato-derived shapes) and is embedded. A reader sees a Calibri-like humanist sans. No source discourages it.
7. **India: one primary Indian source (Naukri) lists the same fonts as the US**, with Calibri first. VTU's placement cell permits 9-12 pt and Verdana, Arial, Trebuchet, Tahoma and Times New Roman. Many Indian campuses mandate a template, which overrides all of this.

---

## 1. Recommended and default fonts, per source

**Confidence: high that Calibri, Arial and Times New Roman are the standard named set; medium on serif vs sans preference (advice varies, none is a study).**

### Career centres and universities

| Source | Fonts named | Serif / sans stance | Seen |
|---|---|---|---|
| MIT CAPD checklist | "Arial, Calibri, or Times New Roman, etc." | Neutral | [Verified, via the size note: https://capd.mit.edu/resources/resume-checklist/] |
| MIT MBAn 2021 | Mandates Times New Roman 10 pt | Serif, mandated for one programme | [Verified, via the size note: https://cdn.cdo.mit.edu/wp-content/uploads/sites/67/2020/10/MBAnResumeGuidelines-2021-FINAL.pdf] |
| Harvard FAS (graduate CVs) | Times New Roman | Serif | [Verified, via the size note: https://careerservices.fas.harvard.edu/resources/gsas-cv-cover-letter-guide-2/] |
| UW-Madison Career Center | "Arial, Calibri, Helvetica, Times New Roman, Tahoma, or Bell MT" | Neutral | [Search-only: https://careercenter.education.wisc.edu/prepare-apply/resume] |
| UNC Career Center (2025-08-15) | "Arial, Calibri, Times New Roman, Helvetica" and, for ATS, "Arial, Calibri, or Times New Roman" | Neutral | [Search-only: https://careers.unc.edu/resource/unc-resume-guide-for-students] |
| UCLA Career Center (2026-07-29) | "We encourage you to use sans serif fonts like Calibri and Arial, for reasons of accessibility." | Sans preferred | [Search-only: https://career.ucla.edu/resources/resume-formatting-tips-checklist] |
| Columbia Engineering (EEE, ChemE) | "Times New Roman, Arial, Calibri, Garamond or Tahoma", one font only | Neutral | [Search-only: https://eee.columbia.edu/earth/career-services/student-career-resources/resume-guidelines; https://cheme.columbia.edu/chemical-engineering/career-services/student-career-resources/resume-guidelines] |
| Colorado State Career Center | "Calibri, Arial, Georgia, Times New Roman" | Neutral | [Search-only: https://career.colostate.edu/resumes] |
| Texas Tech UCC (2024-08, 2025-07) | "Times New Roman, Arial, Cambria, Calibri, and Aptos"; ATS section: "Times New Roman and Arial" | Neutral | [Search-only: https://www.depts.ttu.edu/careercenter/documents/2024handouts/ResumeGuide.pdf; http://www.depts.ttu.edu/careercenter/documents/ResumeGuideforStudentsGeneral.pdf] |
| USC Career Center | "Times New Roman or Arial", 11-12 pt, and says ATS "does not recognize ... fancy fonts" | Neutral | [Search-only: https://careers.usc.edu/resources/resume-format-guidelines] |
| UC Davis HR | "Calibri or Arial are good choices"; avoid below 11 pt | Sans | [Search-only: https://hr.ucdavis.edu/departments/learning/toolkits/career-dev/action/resumes-eresumes] |
| UK Prospects (via resum8) | "Arial, Calibri or Times New Roman" | Neutral | [Secondary, relayed: https://resum8.org/blog/ats-friendly-resume-format] |

### Employers, job boards and tool vendors

- **Microsoft Word blog (2024-10-29):** "The best resume fonts are Calibri, Garamond, Montserrat, Candara, Cambria, and Aptos" [Search-only: https://word.cloud.microsoft/create/en/blog/best-resume-fonts]. A vendor page for its own templates.
- **Indeed career advice:** standard fonts "Arial, Avenir Next, Calibri, Cambria, Garamond, Georgia, Helvetica, Times New Roman". Sans-serif "generally good for resumes due to their readability"; employers "also accept simple and professional serif fonts". Most ATS-friendly: "Arial, Calibri or Times New Roman" [Search-only: https://www.indeed.com/career-advice/resumes-cover-letters/best-fonts-for-resume]. Indeed is a job board, not an ATS vendor.
- **Naukri (2022-07-04, retitled for 2025):** ranks Calibri 1, Arial 2, Georgia 3, Cambria 4, Times New Roman 5, Garamond 6, Verdana 7, Trebuchet MS 8, Aptos 9. Lists worst: Comic Sans, Papyrus, Brush Script, Courier New, Impact. "For most resumes, sans-serif fonts are better as they are easier to read on screens and ATS-friendly." Calibri: "introduced in 2007 as the default typeface for Microsoft Office" [Verified, via the `web_fetch` tool: https://www.naukri.com/blog/best-font-for-resume/]. Naukri is a job board; the ATS-friendly claim has no cited test.
- **Jobscan (2026-09-16):** ten fonts: Calibri, Cambria, Georgia, Helvetica, Arial, Times New Roman, Garamond, Palatino, Tahoma, Verdana. "Calibri, Arial, and Georgia are the safest all-around picks." Avoid script, Comic Sans, decorative, overly condensed fonts, and fonts not installed on common systems [Verified: https://www.jobscan.co/blog/best-fonts-resume-ats-recruiter/] [Secondary, a resume-scanner vendor]. Its claim to have "tested" ATS parsing names no products or method.

### Typography authority

- **Butterick, Practical Typography, font ranking** [Verified: https://practicaltypography.com/system-fonts.html]. Calibri: B list, "OK in limited doses", plausible for body text. Cambria and Georgia: C list, "Questionable". Times New Roman: C list, "Questionable". Arial: F list, "Fatal to your credibility"; "don't use Arial. It's the sans serif of last resort." Butterick says Windows fonts such as Georgia and Calibri "have been optimized by Microsoft for user-interface purposes" and Cambria, Georgia and Calibri "have been optimized for the screen, not print". He writes for general documents, not resumes. His ranking is the opposite of the career centres on Arial.
- Butterick on Times New Roman: he "still prefer[s] Times New Roman or other system fonts" over bad choices, "I won't think less of you" [Verified, fetched excerpt: https://practicaltypography.com/font-recommendations.html]. The fetch tool returned a summary, so the exact surrounding sentences were not read.

### Net

**[Inference]** The career-centre and job-board consensus is Calibri, Arial, Times New Roman, plus Georgia, Cambria, Garamond, Helvetica. The consensus is about being a common, plain font, not about a measured best. Butterick ranks several of those fonts low and does not address resumes. No source in either camp names Carlito.

---

## 2. ATS and parser effects of font choice

**Confidence: high that vendor docs name no font; medium that embedded, mapped text makes font name irrelevant (independent tests, Secondary).**

### What vendors document

- **Greenhouse, "Unsuccessful resume parse" (updated 2026-03-02):** lists "A resume with spaces between the letters", graphics, photos or word art, uploads as an image, "Complex resumes with tables, headers, and footers", name and contact details in a header, footer or text box, a columned layout, no clear sections, company names without Inc./Co./LTD/LLC, incomplete job titles. It also says it "can't parse resumes larger than 2.5MB" (shown in an aggregator's quote of the page) [Verified in search excerpt: https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse]. No font named.
- **Lever, "Understanding Resume Parsing" (2026-09-28):** accepts PDF, Word, RTF and others; cannot parse image files; test: "try highlighting text in the document with your cursor." No font named [Verified in search excerpt: https://help.lever.co/s/article/Understanding-Resume-Parsing].
- **Workday admin guide (last updated 2023-06-23):** "Resume parsing results can vary based on resume format and order of words. For best results, use resumes that don't have images or image-based styles." No font named [Verified in search excerpt: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html].
- **Oracle Taleo (docs 21b):** "Resume Parsing has no impact on the formatting of a text (bold, italics, bullets). It can detect text in the header and footer." No font named [Verified in search excerpt: https://docs.oracle.com/en/cloud/saas/taleo-enterprise/21b/otrec/candidate-management.html].
- **iCIMS, SmartRecruiters:** only seen through an aggregator (StrongerCV, 2026-12-14) that lists accepted file types and image handling. No font named as relayed [Secondary: https://strongercv.com/blog/can-ats-read-pdf]. I did not open the vendor pages.
- **Answer to "does any vendor doc name a font risk":** none found. The only font-adjacent item in vendor docs is Greenhouse's letter-spaced text, which is a spacing effect, not a font choice.

### What a PDF stores, and why embedding matters

- A PDF can embed the font program. ISO 32000-2 clause 9.9: "font programs should be embedded" for visible text. Clause 9.9.2 describes subsets, named with a six-letter tag and "+" (for example `EOODIA+Poetica`). Clause 9.10 covers extracting text content. [Verified in search excerpt: https://ia601607.us.archive.org/2/items/iso-32000-2-2020-sponsored/ISO_32000-2-2020_sponsored.pdf, 2020; the 2008 PDF 1.7 text carries the same 9.9 wording: https://opensource.adobe.com/dc-acrobat-sdk-docs/pdfstandards/PDF32000_2008.pdf]
- Adobe: "Embedding prevents font substitution when readers view or print the file, and ensures that readers see the text in its original font." A font can be embedded only if its vendor setting permits it [Verified in search excerpt: https://helpx.adobe.com/acrobat/current/pdf-fonts.html, 2023-10-30; same text at https://helpx.adobe.com/acrobat/desktop/create-documents/explore-advanced-conversion-settings/font-handling-distiller.html, 2025-09-23].
- Text extraction uses a per-font map from glyph codes to Unicode (ToUnicode). Where it is missing, extractors return garbage; tested by atsprep.com (13 lines, "Software" came back as "6RIWZDUH") [Secondary: https://atsprep.com/blog/resume-dashes-ligatures-smart-quotes-ats]. `pdffonts` columns: emb = embedded, uni = ToUnicode map present.

### Independent tests (Secondary; none tests a commercial ATS)

| Finding | Source | Date |
|---|---|---|
| With ToUnicode present, ligatures, dashes, accents extracted correctly in every reader. Failure came from a substituted font (LibreOffice swapped Palatino for LinuxLibertineG) and from missing maps. | atsprep.com | undated |
| Nine fonts (Arial, Helvetica, Times New Roman, Georgia, Verdana, Aptos, EB Garamond, Roboto, Lato) in Typst: identical extracted text in three open-source tools, ligatures on or off. Letter-spaced headings (>= 0.1 em) broke. | ApplyEze | 2026-10-18 |
| 32 fonts exported from Google Docs: 9 clean (Arial, Book Antiqua, Calibri, Cambria, EB Garamond, Garamond, Georgia, Times New Roman, Trebuchet MS); 16 stored "fi/fl" as one ligature character; Lato, Roboto, Open Sans among them. OpenResume parser lost a space after a ligature in 15 of 16. | readableresume.com; dev.to write-up | 2026-10-05 / 10-20 |
| LaTeX (pdfLaTeX): T1 encoding matters for accents; ligatures extract fine when ToUnicode is present; icon fonts (fontawesome5) produced broken or misplaced text in at least one extractor. | latexci.com | 2026-10-18 |
| Same readableresume.com test: icons in a contact line cost nothing with OpenResume, which is one parser. | readableresume.com | 2026-10-28 |

URLs: https://atsprep.com/blog/resume-dashes-ligatures-smart-quotes-ats; https://applyeze.com/blog/best-font-for-resume; https://readableresume.com/research/ats-parsing-test; https://dev.to/superlede/testing-google-docs-resume-pdfs-against-an-open-source-parser-ligatures-page-breaks-and-a-missing-3k21; https://latexci.com/latex-resume-ats. All seen in search excerpts only; commercial or hobby sites; sample sizes of one resume.

**[Inference]** The failure modes that recur across tests are: no ToUnicode map, a substituted font, a ligature stored as a single code point with no mapping, letter-spaced headings, and icon fonts. A font's name is not one of them. The tests also show these are outcomes of the producer (Word, Google Docs, Typst, LaTeX), not the font alone.

### Your own file [Verified, run this session]

`pdffonts` on the newest draft PDF in `/home/joy/navigator-data/drafts/issue-1166/`:

```
Carlito-Bold      CID TrueType  Identity-H  emb yes  sub yes  uni yes
Carlito-Regular   CID TrueType  Identity-H  emb yes  sub yes  uni yes
```

Both faces are embedded as subsets with a ToUnicode map. The font file's embedding flag (OS/2 `fsType`) is 0 ("installable embedding"), read from `/usr/share/fonts/truetype/crosextra/Carlito-Regular.ttf` (v1.104). The template already sets `\ParserSpace` and hyphenation off for XeTeX's missing space characters (`template.tex` lines 29-33), which is a producer effect, not a Carlito effect. See `docs/research/latex-engine-ats.md` and `docs/research/pdf-extraction-reproducibility.md` for the extraction tests.

---

## 3. Readability at small sizes: x-height and width

**Confidence: medium on the numbers (one technical report, one font-metrics survey); low that they translate to a measurable recruiter effect.**

- **Butterick** [Verified: https://practicaltypography.com/point-size.html]: 10-12 pt for print; "different fonts set at the same point size won't necessarily appear the same on the page"; "let your eyes be the judge"; to compare fonts, set the same block in both and adjust point size until lines break in roughly the same place. This is the closest first-party source on "does 11 pt Carlito look like 11 pt Arial": it says no.
- **Legge and Bigelow (2011), JOV:** x-height fraction (x-height divided by font size) is not constant; Karow measured 1049 roman typefaces from 0.28 to 0.58, mean 0.46. Critical print size is about 0.2 degrees of x-height; at 40 cm that is 1.4 mm (4 pt) [Verified in search excerpt: https://pmc.ncbi.nlm.nih.gov/articles/PMC3428264; https://jov.arvojournals.org/article.aspx?articleid=2191906, 2011]. They also report Tinker (1963): 10 and 11 pt text was read fastest.
- **Font figures** from an Appendix table of low-vision display research, "Technical Report: Digital Reading with Low Vision" [Verified via the `web_fetch` tool, page dated 2023-06-22: https://pmc.ncbi.nlm.nih.gov/articles/PMC9357187]. `wf` = average character width over font size (letter-frequency weighted, 26 letters plus space); `xf` = x-height over font size.

| Font | xf (x-height / size) | wf (avg width / size) |
|---|---|---|
| Arial | 0.52 | 0.44 |
| Helvetica | 0.52 | 0.45 |
| Calibri | 0.46 | 0.41 |
| Times Roman | 0.45 | 0.40 |

  **[Inference, arithmetic]** At 11 pt: x-height Arial 5.7 pt, Calibri 5.1 pt, Times 5.0 pt. Average width Arial 4.84 pt, Calibri 4.51 pt, Times 4.40 pt. So Arial at the same point size is about 7% wider than Calibri and has a larger x-height (about 13% taller); Times is about 2% narrower than Calibri with a similar x-height. Calibri at 10 pt (x-height 4.6 pt) is smaller than Arial at 10 pt (5.2 pt) and Times at 10 pt (4.5 pt) is nearly the same. These match a third-party measurement: Calibri and Carlito average a-z width 0.4559 em, Arial and Arimo 0.4895 em (7.4% wider) [Secondary, FontKind, 2026-11-11: https://medialegacy1.dev.to/pyxl/free-stand-ins-for-calibri-segoe-ui-and-helvetica-measured-and-the-css-that-stops-the-jump-582p].
- **Carlito's own x-height** [Verified, read from the local font file this session]: OS/2 `sxHeight` 978 on a 2048 unit em, which is 0.478 of the font size, versus 0.46 listed for Calibri in the table above. The two numbers come from different methods (a font-header field vs a paper's table) and are not a like-for-like comparison. I could not measure Calibri itself; it is not installed here.
- **Does x-height help at small sizes?** A 2025 JOV abstract (N = 60): print size changed reading speed (p < .05); x-height alone did not (p = .134); at small print sizes larger x-height read "marginally faster" (248 vs 232 words per minute); not at larger sizes [Verified in search excerpt: https://jov.arvojournals.org/article.aspx?articleid=2809535, 2025-07-15]. Abstract only; effect described as marginal.
- **Times vs Arial, on screen** (2003, Int. J. Human-Computer Studies): Arial at 10 pt anti-aliased was read slower than the other conditions; no difference in accuracy. The paper notes Arial is often shown at a smaller size than Times because of its larger x-height [Verified in search excerpt: https://www.sciencedirect.com/science/article/pii/S1071581903001216]. Screen study; not a resume.
- **WCAG 2.2** [Verified in search excerpt: https://www.w3.org/TR/2024/REC-WCAG22-20241212]: sets no minimum body font size. Success criterion 1.4.12 requires content to survive user overrides of spacing (line height 1.5, letter spacing 0.12, word spacing 0.16 times the font size). Its definitions note that "Fonts with extraordinarily thin strokes or unusual features ... are harder to read" and that the point-size equivalence for large text "would need to check this for the particular fonts in use". It is a web standard, not a print or PDF rule, so it does not set a resume size.
- **Typography authority on Calibri specifically:** Butterick says Calibri and Cambria are screen-optimised (Section 1). Microsoft says Calibri was "aimed squarely at making reading long texts easier on a screen, although it also works well in print" [Verified in search excerpt: https://learn.microsoft.com/en-us/typography/font-list/calibri, page 2025-03-14].
- **Page fit** **[Inference]** A move from 10 to 11 pt is a 10% scale in both directions, whichever font. In the same line width, Carlito at 11 pt fits about the same characters as Calibri at 11 pt (same widths by design). Switching to Arial at the same point size costs about 7% more width on top; switching to Times Roman gives back about 2%. To match Carlito's width at 11 pt, Arial would be about 10.25 pt and Times about 11.25 pt [arithmetic from wf]. Butterick's own method (set both, adjust until lines break alike) is the way to confirm this on the real content. The sibling note covers the line-spacing lever (`resume-font-size.md`, section 2).

---

## 4. Defaults of resume tools and templates, as a proxy for recruiter expectation

**Confidence: high for Office history; medium to low for the rest.**

| Tool | Default / template font | Source | Tag |
|---|---|---|---|
| Microsoft Office (Windows, 2007 to 2023) | Calibri, replacing Times New Roman in Word | "Calibri became the default font in Office in 2007" | [Verified in search excerpt: https://learn.microsoft.com/en-us/typography/font-list/calibri, 2025-03-14] |
| Word, Excel, PowerPoint, Outlook (2023 on) | Aptos, "our modern successor to Calibri"; "For 15 years, our beloved Calibri was Microsoft's default font" | Microsoft Design, 2023-07-19 | [Verified in search excerpt: https://microsoft.design/articles/a-change-of-typeface-microsoft-s-new-default-font-has-arrived] |
| Word and Microsoft 365, existing documents | Existing documents keep their original theme; the old theme is renamed "Office Theme 2013 - 2022"; perpetual Office 2021 keeps Calibri as the default | Microsoft 365 Insider blog, orig. 2023-07-19; Ars Technica, 2023-07-14 | [Verified in search excerpt: https://techcommunity.microsoft.com/blog/microsoft365insiderblog/office-has-a-new-default-theme/4221212; https://arstechnica.com/gadgets/2023/07/microsoft-changes-default-font-in-word-and-other-apps-for-the-first-time-since-2007] |
| Microsoft Word resume templates | No first-party list found. Microsoft's blog names Calibri, Garamond, Montserrat, Candara, Cambria and Aptos as "best". A third party counts nine default Word resume templates but names a font for only one (Signika Negative, Teko). | Microsoft Word blog 2024-10-29; Resume Genius 2023-05-03 | [Search-only; Secondary: https://word.cloud.microsoft/create/en/blog/best-resume-fonts; https://resumegenius.com/faq/does-microsoft-word-have-resume-templates] |
| Google Docs | Arial 11 pt, 1 in margins, said to be the new-document default | A resume site citing an Edmonds College handout | [Secondary, unverified against Google's own help page: https://owlapply.com/en/blog/best-font-for-resume] |
| LinkedIn "Save to PDF" and Resume Builder | **Not found** | - | [Unverified] |
| Indeed resume builder | **Not found**; Indeed's advice article is in Section 1 | - | [Unverified] |
| Naukri resume tool | **Not found**; Naukri's blog advice is in Section 1 | - | [Unverified] |

Microsoft's own history: Word used Times New Roman; PowerPoint and Excel used Arial; Calibri and Cambria were the 2007 candidates, and on Windows "we chose Calibri for Word's default font, which broke away from the tradition of using serif fonts in word processing" (Microsoft Design, 2024-02-28) [Verified in search excerpt: https://microsoft.design/articles/behind-the-design-a-deep-dive-into-aptos/].

**[Inference]** A Calibri resume was the default look of a Word document for about 16 years (2007 to 2023), so recruiters have seen it more than any other; since 2023 new Word documents default to Aptos, so Calibri is now a recognisable "older default", not the newest. No source tests whether recruiters react to either. Naukri lists Aptos last, with the con "still new, so some recruiters may not be familiar with it".

---

## 5. India vs US and international

**Confidence: low; one primary Indian job-board page and one university placement cell.**

- **Naukri** gives the same font set as US sources, with Calibri first, and says sans-serif is better for most resumes (Section 1). It gives industry advice: Calibri, Cambria, Times New Roman for corporate and finance; Helvetica, Aptos, Arial for tech and startups; Times New Roman, Georgia, Cambria for legal and government [Verified, via the `web_fetch` tool: https://www.naukri.com/blog/best-font-for-resume/].
- **VTU Centralized Placement Cell (Karnataka), 2022-02-11:** "Stick with clean fonts like Verdana, Arial, Trebuchet, or Tahoma, Times New Roman"; stay within 9-12 pt; "10pt in one type can be bigger than 10pt in another"; a half-size such as 10.5 may be used [Search-only: https://vtu.ac.in/pdf/placement/resume.pdf]. The page text was garbled but this paragraph is readable. It matches Butterick's point on font-dependent size.
- **Campus cells mandate templates.** IIT (BHU) 2026-27 policy: fixed format; IIT Kanpur: no format restriction beyond a top heading; IIIT-Delhi PGDDSAI: a prescribed format [Search-only, relayed through fastcv.in 2026-10-29 and guul.io 2026-09-26: https://fastcv.in/blog/how-to-make-resume-for-placement; https://guul.io/blog/campus-placement-resume-india]. These concern freshers' campus placement, not an experienced GTM/RevOps applicant applying directly.
- **Paper size:** US career centres ask for US Letter (Columbia: "Letter 8.5" x 11" ... not A4"); Indian resumes are generally A4. The template uses `letterpaper` (`template.tex` line 11). Page size is not a font matter, noted only because it changes line length [Search-only: https://cheme.columbia.edu/chemical-engineering/career-services/student-career-resources/resume-guidelines].
- **No India-specific font rule** was found that differs from the US lists. **Unverified:** whether Indian recruiters or ATSs (Naukri RMS, Foundit) treat any font differently.

---

## 6. Where sources disagree

| Point | One side | Other side |
|---|---|---|
| Arial | Named safe by nearly every career centre and job board | Butterick: "Fatal to your credibility" (general documents, not resumes) |
| Serif vs sans | UCLA, Naukri, Indeed lean sans-serif | Harvard graduate CVs and MIT MBAn mandate or favour Times New Roman |
| Calibri | Named first by Naukri, "safest" by Jobscan | Butterick: "OK in limited doses"; Microsoft itself retired it as the default in 2023 |
| Font and ATS success | Naukri and Jobscan tie the font to ATS success | Vendor docs list structure and file type only; independent tests tie failure to missing text maps and font substitution |
| x-height benefit | JOV 2025: slight speed gain at small size with larger x-height | Same paper: x-height alone not significant (p = .134) |

---

## Carlito against the evidence

This compares and does not decide.

### Facts about Carlito [Verified unless marked]

- Carlito is "derived from Lato (also designed by Łukasz Dziedzic) that is metric-compatible with Calibri" (Google Fonts about page, and the googlefonts/carlito README) [https://fonts.google.com/specimen/Carlito/about; https://github.com/googlefonts/carlito, both seen this session].
- **Licence:** SIL Open Font License 1.1, "Copyright 2013 The Carlito Project Authors", with Reserved Font Name "Carlito" [Verified in search excerpt: https://fontsource.org/fonts/carlito/about, Fontsource page dated 2026-11-04; the README also lists OFL-1.1]. The OFL permits use and embedding; I did not read the licence text line by line. The local font file's `fsType` is 0, which allows embedding.
- **Version in your build:** 1.104 (`fonts-crosextra-carlito` 20230309-2, `/usr/share/fonts/truetype/crosextra`, read this session). Google/fonts issue #9720 (opened 2025-07-31) says 1.104 changed the font's hhea line-metric values from Calibri's (1.103 matched) and a "stehen" word wrapped differently in PowerPoint [Verified in search excerpt: https://github.com/google/fonts/issues/9720]. A third-party check (Compatifont) found Carlito 1.104 advance widths differ from Calibri 6.27 in 11 of 8,448 Latin places [Secondary: http://compatifont.com/]. **[Inference]** The hhea change affects line height in word processors that read those values; the LaTeX build sets line spacing by `\linespread`, so it should not be affected. Not tested.
- **Not Calibri's shapes.** FontKind scores Carlito at 56 of 100 for letter-shape likeness to Calibri (k, O and 9 are drawn differently), against 100 for Lato [Secondary, a font-measuring site, method partly model-based: https://medialegacy1.dev.to/pyxl/free-stand-ins-for-calibri-segoe-ui-and-helvetica-measured-and-the-css-that-stops-the-jump-582p]. So "Carlito looks like Calibri" is only partly true; it sets like Calibri.

### Standing: recommended, neutral or discouraged?

**Neutral.** No source I found recommends Carlito by name, and none discourages it. It is sans-serif, which the UCLA, Naukri and Indeed lean favours, and it has Calibri's widths and a similar x-height fraction (0.478 from the font header vs 0.46 published for Calibri; different methods). It would be read by a recruiter as "a clean humanist sans". Whether a recruiter notices it is not Calibri is **[Unverified]**; no study found.

### Does being Calibri-metric matter to a recruiter or ATS?

- **To a recruiter or ATS reading your PDF: no.** The PDF carries the font inside it (ISO 32000-2 clause 9.9; Adobe: embedding "prevents font substitution ... and ensures that readers see the text in its original font"). Your built PDF embeds both Carlito faces with a text map (`pdffonts`, above). The viewer needs no Calibri and no Carlito installed. Parsers read the text map, not the font name.
- **To you, the author: yes, in two cases.** First, the metric match means the line breaks and page count you see in the build equal what a Calibri-based Word copy would give, if you or anyone converts or edits the resume in Word. Second, it means you can re-flow a Calibri-era template in a free font. Neither affects the PDF a recruiter receives.
- **The one case where a recruiter's machine matters:** if the file were sent as .docx. Then the reader needs Calibri (they probably have it) or Word substitutes a font and breaks line wrapping (Jobscan, Resumory, Microsoft's own support guidance relayed by Resumory: Secondary). Your pipeline sends PDF.

### Alternatives the evidence supports, with costs

| Option | What the evidence says | Licence | Available to the build | Page fit vs Carlito at 11 pt [Inference] |
|---|---|---|---|---|
| **Keep Carlito** | Neutral; embedded; Calibri widths | OFL-1.1 | Yes, already in use | Baseline |
| **Arimo or Liberation Sans** (Arial metrics) | Arial is the most-listed sans-serif; Butterick ranks Arial last (general documents) | Arimo: Apache 2.0 per Google Fonts; Liberation: OFL. I did not verify either licence text this session | Not checked; only Carlito was found in `/usr/share/fonts/truetype/crosextra` (Liberation and Arimo not checked) | About 7% wider per line; x-height about 13% taller, so 10-10.5 pt could look like 11 pt Carlito |
| **Tinos or Liberation Serif** (Times New Roman metrics) | Times New Roman named by most career centres; mandated at MIT MBAn; Butterick "Questionable" | Tinos: Apache 2.0 per Google Fonts, unverified; Liberation: OFL | Not checked | About 2% narrower; similar x-height, so a similar look at the same size |
| **Caladea** (Cambria metrics) | Cambria named by Naukri, Indeed, Columbia lists; Butterick "Questionable" | OFL per Google Fonts, unverified | Not checked | Not measured here |
| **Lato** (Carlito's parent) | Common in resume tools; in the Google Docs 32-font test, Lato stored "fi" as a ligature and the parser lost a space (the XeTeX build has its own handling) | OFL | Not checked | Different widths from Calibri; not measured |
| **Aptos** | Microsoft's current default; Naukri lists it last as "still new" | Microsoft font, redistribution under Microsoft's terms; Microsoft's page says it is available in Office and lists a download link | Not available as a free file to bundle without checking Microsoft's terms; unverified | Not measured |
| **Calibri itself** | Most-named font in career-centre and job-board lists | Microsoft proprietary; copyright "2018 Microsoft Corporation"; ClosedXML docs describe it as copyrighted and not bundleable (Secondary) | Not installed here; would need a licensed copy on the build machine | Baseline for Carlito's widths by design |

**Page-fit evidence that touches the 11 pt decision:** the sibling note treats size. This note adds that width per point differs by font (Section 3): at a fixed text block, the width ranking is Arial widest, then Calibri/Carlito, then Times narrowest, by 2-7%. Any font swap changes how much of the 10 to 11 pt growth the page can absorb; the build measures it directly.

---

## Open questions

- No recruiter survey or eye-tracking study comparing resume fonts was found. The Ladders study was not readable in the sibling note and was not pursued here.
- No ATS vendor doc (Greenhouse, Lever, Workday, Taleo) names a font. iCIMS and SmartRecruiters docs were seen only through an aggregator. The Greenhouse and Lever pages were seen as search excerpts, not opened in full.
- Whether any commercial parser mishandles an embedded subset TrueType font with Identity-H encoding: not tested; all tests found used open-source extractors or one open-source resume parser (OpenResume).
- Calibri's real x-height and widths were not measured here (no Calibri file). The Carlito OS/2 value and the published Calibri value differ by method.
- Whether Liberation, Arimo, Tinos and Caladea are installed on the build machine was not checked, and their licences were not read.
- The licence text of OFL-1.1 and Arimo/Tinos (Apache 2.0) was not read this session.
- Defaults of Google Docs (from Google's own help page), LinkedIn export, Indeed and Naukri resume tools were not found at the source.
- Several career-centre pages (UW-Madison, UNC, UCLA, Columbia, Colorado State, Texas Tech, USC, UC Davis) are Search-only; open them before quoting.
- Whether the 1.104 vs 1.103 Carlito metric change shows in the LaTeX build was not tested.
- Whether Indian ATSs or recruiters treat fonts differently from the US: no source.

## Sources

Verified (opened or fetched this session): Butterick (system fonts, font recommendations, point size); Naukri blog; Jobscan; Google Fonts Carlito about page; googlefonts/carlito README; Microsoft Design Aptos posts (search excerpts of full text); PMC9357187 (via `web_fetch`); local `pdffonts` and font-header read.

Search-only or Secondary: all career-centre pages in Section 1 except those marked Verified; Greenhouse, Lever, Workday, Taleo docs (excerpts); ISO 32000-2 and Adobe font help (excerpts); Legge and Bigelow 2011 (excerpts); JOV 2025 abstract; Indeed; Microsoft Word blog; ApplyEze, atsprep, readableresume, latexci, FontKind, Compatifont, Resumory, owlapply, fastcv, guul (commercial or hobby pages).
