# Research: how a screener reads a resume on the first screen, and which page-level rules have outcome evidence

Asked 2026-12-01 for issue #1045. Sources were fetched or searched on 2026-12-01 unless a row says otherwise.

**Question asked:** How do recruiters and hiring managers read a resume on the first screen, and which page-level rules have outcome or behavioural evidence (eye-tracking, field or audit experiments, randomised trials, incentivised rating studies, recruiter studies)? Name exactly three "standard reading" rules a resume must follow so a human screener does not reject it, each with a dated primary source. Let the evidence pick the three. Candidate context: IIT Madras B.Tech/M.Tech, IIM Udaipur MBA (2026), short GTM engineering and RevOps work, a one-page resume, India and international markets. Only a rule that actually costs an interview should stay a rule.

Settled elsewhere, and re-tested here only where the Ladders figures matter: `docs/research/resume-density-and-white-space.md` (says both Ladders reports were read as PDFs), `docs/research/cold-resume-review.md` (says the Ladders figures did not survive verification), `docs/research/resume-rules-evidence-audit.md` (cites Kessler, Low and Sullivan 2019 and Wiles, Munyikwa and Horton).

Tags on every claim:

- **Verified**: I fetched the page or file this session and the quoted words are in it.
- **Search-only**: seen only in a search-result excerpt of the source's own page; not fetched.
- **Secondary**: a page relaying someone else's study.
- **Inference**: my reasoning from the sources, not a sourced claim.

"Outcome" below means an interview, shortlist or hire decision. Gaze time, ratings of readability and self-reported opinions are not outcomes.

## Bottom line

1. **The Ladders conflict resolves as "both files were half right".** The figures exist in the primary PDFs, but not where the secondary pages put them. The 2012 PDF states 30 recruiters over 10 weeks, "6 seconds", and "almost 80%" of review time on six named data points. The 2018 PDF states "7.4 seconds" and gives no sample size and no 80% figure. The cold-review verifiers refuted claims on secondary pages that attached the 80% / six-points / 30-recruiters figures to the 2018 study; those claims are wrong as attributed, but the 2012 claims are in the PDF. The real weakness is method: the 2018 PDF's methodology implies (it does not say outright) that the timing came from the speed stage, where recruiters reviewed "a stack of resumes" without knowing they were timed, not from the eye-tracking stage, and the 2012 PDF is a marketing brochure for a resume-rewriting service. Both are vendor evidence, neither measured an interview.
2. **No study found shows that anyone reads for exactly six seconds.** The only other eye-tracking study with recruiters at scale (221 recruiters, one US state, computer-science resumes, simulated screen) measured a mean of 19.97 s of gaze per resume, 23.35 s for resumes moved forward and 17.19 s for rejected ones. Self-report surveys give other numbers. Treat first-screen time as "tens of seconds at most, shorter for rejects" and not as a fixed timer.
3. **Only three page-level rules have outcome evidence from recruiters or from a field experiment**, and none of the three is about length, white space, columns or section order:
   1. No spelling or grammar errors.
   2. A formal, conventional layout, not a "creative" or coloured one.
   3. Writing that is clear and easy to read in one pass (shares one source with rule 1, see below).
4. **Nothing found covers India.** Every outcome study is from the US, Canada, Norway, France or the Low Countries, or from an online labour market. Carrying them to Indian recruiters is Inference.
5. **Evidence strength is modest for all three.** The strongest design (Sterkens 2023) is a vignette experiment with hypothetical decisions, not a callback field experiment. Its authors say a field experiment is still needed.

## 1. The Ladders conflict, source by source

### 1.1 What each primary PDF says (Verified)

Fetched with curl and read with `pdftotext`: the 2018 report from the Wayback snapshot of 2020-05-08 (6 pages), the 2012 report from the copy hosted by Boston University (5 pages). The 2018 text also matches the live theladders.com page returned by search (dated 2018-11-02).

| | 2012 "Keeping an eye on recruiter behavior" | 2018 "Eye-Tracking Study" |
|---|---|---|
| What it is | A brochure for TheLadders. It ends "Click here to learn more about TheLadders resume re-writing services" and recommends "follow the style found on TheLadders.com". It cites an underlying report: Will Evans, *Eye Tracking Online Metacognition: Cognitive Complexity and Recruiter Decision Making*, TheLadders, 2012. I did not find or read that report. | A 6-page vendor summary. |
| Sample | "Thirty professional recruiters took part in the study during a 10-week period." | Not stated anywhere in the PDF. |
| Time figure | "recruiters spend only 6 seconds reviewing an individual resume" and "about 6 seconds on their initial 'fit/no fit' decision" | "the average initial screen clocking in at just 7.4 seconds in 2018" |
| How it was measured | Eye tracking ("gaze tracking"); the brochure does not describe the task | Methodology: "a 2-stage study. The first stage focused on speed, with recruiters (who were not aware they were being timed) reviewing a stack of resumes to identify potential candidates. The second stage ... used eye-tracking technology". The 7.4 s is presented in the introduction; the text does not say which stage produced it, but the speed stage is the timed one. |
| Where the eyes went | "almost 80% of their resume review time" on six data points: Name; Current title/company; Previous title/company; Previous position start and end dates; Current position start and end dates; Education. "Beyond these six data points, recruiters did little more than scan for keywords". | No 80% figure and no six-point list. Instead: "Recruiters in our study spent more time focusing on job titles than on any other element." Top resumes were "scanned ... on the left side ... evenly". |
| Layout findings | Professionally re-written resumes rated 6.2 against 3.9 for "usability" and 5.6 against 4.0 for clarity (1 to 7 Likert). The rewrites were done by the vendor's own service, so this is a rating of the vendor's product. | Top traits: "Clear, simple layouts", "F-pattern and E-pattern" layouts, "bold job titles supported by bulleted lists", "An overview or mission statement", "Clear fonts". Worst traits: "Cluttered look and feel, characterized by long sentences, multiple columns, and very little white space", poor headers, "keyword stuffing". No effect sizes, no comparison to interview outcomes. |
| Length | Not covered | "The two-page rule remains for more experienced job seekers"; time on page two "is strongly predicted by how compelling the first page is". |

Tool quirk: `pdftotext` returned the 2012 six-item list as shifted characters (`1DPH`, `(GXFDWLRQ`). Each character is 29 code points below the real one; decoded, the list is the one in the table. The same list is in the PDF's embedded text, so it is not a transcription guess.

### 1.2 Why the two repo files disagree (Inference from the above)

- `resume-density-and-white-space.md` quotes the PDFs correctly, with the right year on each claim.
- `cold-resume-review.md` records 0-3 and 1-2 votes against claims that came from secondary pages (resumeheatmap.com, perpportal.com, barclaysimpson.com). Some of those claims put the "30 recruiters", "80%" and "six fixation points" figures on the 2018 study, or "7.4 s" on the 2012 study. Those attributions are wrong against the PDFs: the 2018 PDF has no sample size and no 80% figure, and the 2012 PDF says 6 s.
- The 0-3 vote against "2012: about 80% of scan time went to six data points: name, current title, current company, previous title, previous company, and start/end dates" is partly explained by the claim's own list. The PDF's six items are Name; Current title/company; Previous title/company; Previous position dates; Current position dates; Education. The claim omits Education and splits title from company, so its list does not match. The "30 recruiters" and "almost 80%" parts do match the PDF.
- The 0-3 vote against "the 6-second figure measures only the initial triage glance" is also half supported: the 2012 PDF says recruiters "spent about 6 seconds on their initial 'fit/no fit' decision". What the PDF does not contain is the second half, that passing resumes get "a fuller read of minutes".
- Neither file is wrong about the weakness: the figures are vendor-reported, the sample (30) is small, and the PDFs give no task description, job types, seniority or repeat counts.

### 1.3 What can be relied on

- **Reliable enough to design for:** recruiters spend most of a first look on titles, employers, dates and education (2012, Verified), and clean section headers with bold titles help them (2018, Verified, vendor judgement, not tested against interviews).
- **Not reliable:** any exact seconds figure, the 80% figure as a general fact, and any claim that layout changes interview rates. Ladders measured gaze and ratings, never an interview.

## 2. Other behavioural evidence on how recruiters read

| Source | Date | Method and sample | What it found | Limits | Tag |
|---|---|---|---|---|---|
| Pina et al., "Using Machine Learning with Eye-Tracking Data to Predict if a Recruiter Will Approve a Resume", Mach. Learn. Knowl. Extr. 5(3) | 2023-06-28 | 221 recruiters (Tobii Spectrum, paid $50), computer-science resumes, a simulated screen, no time limit | Total time on the resume and time on Experience (and to a lesser extent Education) were among the strongest signals that a resume moved forward; the single strongest were looks at blank space "outside" the content. | Correlational. One US state, one field. The authors state "no insights are gained" on Skills, Projects, Introduction or Address and call the formatting takeaway a limitation. | Verified (MDPI page) |
| Petersheim, MS thesis, Texas A&M (same lab and data; 197 recruiters usable) | 2022-12 | Same recruiter eye-tracking set, 30 resumes each, checkbox "move to next level" | Mean gaze time per resume 19.97 s (SD 14.83); 23.35 s for resumes moved forward, 17.19 s for rejected. | Same dataset as Pina, so it is one study, not two. Computer-science resumes, US. | Verified (thesis text) |
| Osanami Törngren et al., Frontiers in Sociology 9:1222850 | 2024-03-07 | Eye-tracking of recruiters choosing between CVs, Sweden | Opens by saying "Eye-tracking research on how employers scrutinize CVs is sparse." Its subject is diversity and dwell on the face and name, not layout. | Not a layout study. | Search-only |
| Arnulf, Tegner and Larssen, "Impression making by résumé layout: Its impact on the probability of being shortlisted", Eur. J. Work Organ. Psychol. 19(2), 221-230 | 2010-04 (online) | 90 respondents (half professional recruiters, half students) ranked 12 candidates for one vacancy; each candidate shown equally often in three layouts: "formal on white paper, coloured, and 'creative'" | "formal designs were preferred over the 'creative' layouts"; "Professional recruiters were only slightly less influenced by the layout than nonprofessionals." | Ranking task, one vacancy, Norway, 2006 submission. Half the sample were students. The abstract gives no effect size. | Verified (publisher abstract) |
| Kessler, Low and Sullivan, "Incentivized Resume Rating", AER 109(11), 3713-44 | 2019-11 | Employers rated hypothetical resumes to be matched with real job seekers; "human capital characteristics and demographics" randomised | A design for eliciting employer preferences without deception. The abstract says human-capital characteristics and demographics were randomised; its appendix says the aim was realism, "not to test the effectiveness of different resume formats" (Search-only, NBER appendix excerpt), so it gives no layout evidence. | Prestigious-school seniors, US. No page-level rule comes out of it. | Search-only (AEA abstract) |
| CareerBuilder / Harris Poll, press release | 2018-08-24 | Online survey, 1,138 hiring and HR managers, 2018-06-21 to 07-15 (self-report) | "39 percent of hiring managers said they spend less than a minute looking at a resume and 23 percent spend less than 30 seconds." "Instant deal breakers": typos or bad grammar 77%, resume without quantifiable results 34%, long paragraphs of text 25%, more than two pages 17%. | What managers say, not what they do. US. | Search-only (press release) |
| ResumeGo "One or Two Page Resumes" (vendor) | 2019-01-22 | Hiring simulation, 482 participants, 7,712 resumes picked | 5,375 of the picked resumes were two pages; two-page resumes rated 8.6 against 7.1. | Vendor that sells resume writing; one-page versions were shorter in content too, so page count and detail rise together (a secondary reading, lumyhired.com, 2026-10-14). | Search-only |

## 3. Evidence on specific page-level rules

### 3.1 Spelling and grammar errors

| Source | Date | Design | Finding | Limits | Tag |
|---|---|---|---|---|---|
| Sterkens, Caers, De Couck, Van Driessche, Geamanu and Baert, "Costly mistakes: Why and when spelling errors in resumes jeopardise interview chances", PLOS ONE 18(4):e0283280 | 2023-04-05 | Factorial survey experiment: 445 real recruiters, 1,335 resumes, randomly assigned to eight fictitious vacancies (white- and blue-collar); zero, two or five errors per resume | "resumes featuring two (beta = -0.730, p < 0.001) and five (beta = -1.850, p < 0.001) errors receive lower interview probabilities": 7.3 percentage points lower with two errors, 18.5 with five. About half the penalty runs through perceived mental abilities (32.2%), conscientiousness (12.1%) and interpersonal skills (9.0%). Two errors cost about as much as volunteering earns. | "the hypothetical nature of participants' decisions is our methodology's main limitation"; the authors call for a correspondence (field) experiment. The stimulus errors were Dutch-language (wrongly conjugated verbs, words spelled phonetically), so carrying the size to English-language resumes is Inference. | Verified |
| Martin-Lacroux and Lacroux, "Do Employers Forgive Applicants' Bad Spelling in Résumés?", Bus. Prof. Commun. Q. 80(3), 321-335 | 2017-09 (online 2016-10-26) | 536 professional recruiters evaluated application forms | "the presence of spelling errors has the same detrimental impact on the chances of being shortlisted as a lack of professional experience, and recruiters' spelling skills also moderate their judgment." | French recruiters, banking account-manager vacancy. The moderation means some recruiters (poor spellers) did not penalise errors. | Verified (publisher abstract) |
| Earlier studies listed in Sterkens et al. Table 1 (Charney and Rayman 1989; van Toorenburg et al. 2015; Shore et al. 2021) | 1989-2021 | Survey experiments with 18 to 164 raters, five or more errors per resume | Every recruiter sample found lower ratings or interview odds for error-laden resumes; in Charney et al. 1992 the student raters (Study 2) gave "equal ratings", so students did not penalise errors. | Five or more errors each; relayed by Sterkens et al. Table 1, so Secondary here. | Secondary |
| Wiles, Munyikwa and Horton, "Algorithmic Writing Assistance on Jobseekers' Resumes Increases Hires", NBER w30886 (rev. 2023-10); Management Science 71(12):10144-10164 | 2023-01 / 2025-04-18 | Field randomised trial, "nearly half a million jobseekers" in an online labour market; treated jobseekers got writing assistance (spelling, grammar, clarity, style) | "Treated jobseekers were hired 8% more often." The treated group made "5% fewer errors", with larger effects on clarity-type errors such as commonly confused words and collocations. | Online freelance marketplace, new entrants, not a corporate resume screen. The treatment bundled errors and clarity, so the paper cannot say which part drove the 8%. | Verified (NBER PDF); journal abstract Search-only |

### 3.2 Layout, format and design

| Source | Finding | Strength | Tag |
|---|---|---|---|
| Arnulf et al. 2010 (above) | Formal layouts ranked above "creative" ones in shortlisting, for recruiters and students alike. | A randomised-order ranking experiment with a shortlist outcome, small and old. | Verified (abstract) |
| Ladders 2012 and 2018 (section 1) | "Clear, simple layouts", bold titles, headers; cluttered, multi-column, little white space did worst. | Vendor gaze and ratings, no outcome. | Verified |
| CareerBuilder 2018 | 25% say long paragraphs are an instant deal breaker. | Self-report. | Search-only |

### 3.3 Clarity of writing

| Source | Finding | Strength | Tag |
|---|---|---|---|
| Wiles et al. (above) | The paper tests a "clarity view" (better writing helps employers "ascertain ability") against a "signaling view" and says its "main substantive finding is evidence for the 'clarity view'". | Randomised field trial with a hire outcome; bundled treatment. | Verified |
| Wingate et al., Int. J. Selection and Assessment 33(3):e70022 (2025-08) | 183 Canadian co-op students; those whose resumes and cover letters "were written with more detail, clarity, and structure secured substantially more interviews (relative to the number of applications submitted)". | Observational, one programme; the authors could not read the documents, only existing ratings. | Search-only (publisher page) |

### 3.4 Length

The evidence conflicts and none of it is independent: Blackburn-Brockman and Belanger (Int. J. Business Communication, 2001; 570 Big Six accounting recruiters ranking one-page against two-page resumes) found two-page resumes ranked higher; a Clemson thesis (2024-06-20, policy-capturing, 64 recruiters) found one-page resumes led to more first choices; ResumeGo (2019, vendor) found two-page resumes preferred; Ladders 2018 keeps "the two-page rule" for experienced seekers. All Search-only. No study isolates page count from the amount of content, so none supports "one page" or "two pages" as a rule that costs interviews.

## What this means for the rules

Three standard-reading rules, picked by whether a source measured an interview, shortlist or hire.

1. **No spelling or grammar errors anywhere on the page, including names, tool names and headings.** Source: Sterkens et al., PLOS ONE, 2023-04-05 (two errors: 7.3 percentage points lower interview probability; five: 18.5 pooled and 12.2 in the white-collar subsample, the relevant one for this candidate; the two-error penalty showed little heterogeneity across applicant, job and recruiter traits), plus Martin-Lacroux and Lacroux, 2017 (errors cost a shortlist chance as much as lacking experience). **Evidence: moderate.** Two independent recruiter experiments with interview or shortlist outcomes, in the same direction as five earlier ones, plus a bundled field trial (Wiles). Limits: hypothetical decisions, non-English stimuli, and some recruiters do not penalise. Inference for this candidate: errors are the cheapest rejection cause to remove; whether the IIT and IIM names offset a penalty was not tested by any source.
2. **Use a formal, conventional layout: plain white page, restrained colour, standard section headers with bold job titles and a single clear reading path; no "creative" design.** Source: Arnulf, Tegner and Larssen, Eur. J. Work Organ. Psychol., 2010 (formal layouts preferred over creative and coloured ones when shortlisting 12 candidates); consistent with Ladders 2018 (vendor, no outcome). **Evidence: low to moderate.** One small, old ranking study with half students, Norway. It supports "do not go creative", not any specific choice such as columns, font or margin.
3. **Write each line so it reads in one pass: complete, plain, specific sentences.** Source: Wiles, Munyikwa and Horton, NBER w30886 (2023) / Management Science (2025-04-18): algorithmic writing assistance (error fixes and clarity suggestions together) raised hires 8% in relative terms in a field trial; supported by Wingate et al., 2025-08 (resumes and cover letters written with more "detail, clarity, and structure" secured more interviews per application; observational). **Evidence: low.** The only randomised hire outcome is on a freelance marketplace, and its treatment bundled error correction with clarity, so rules 1 and 3 share this source and it must not be counted twice. The only support for rule 3 that is separate from rule 1 is Wingate: one observational study, Search-only. Neither study tested paragraph or line length; Wiles's clarity effects are LanguageTool categories (commonly confused words, collocations), and "avoid long paragraphs" rests only on CareerBuilder's 25% self-report (Search-only).

**Reading behaviour that is well described but is not a rule with outcome evidence:** recruiters spend most of a first look on name, current and previous titles and employers, dates and education (Ladders 2012, Verified, vendor, 30 recruiters), and longer looks at Experience go with moving a resume forward (Pina et al. 2023, correlational). Making those items easy to find costs nothing, but no study shows that failing to do so costs an interview. Keep it as design advice, not a reject-level rule.

## Rules with no evidence either way

Searched in targeted queries on 2026-12-01 (columns, white space, section order, keyword stuffing, layout field experiments); no study with an interview, shortlist or hire outcome found:

- **White space and density.** Seen only in Ladders 2018 ("very little white space"), a vendor trait list. No test against interviews.
- **Single column against multiple columns.** Seen only in Ladders 2018 ("multiple columns") and one vendor test: Kickresume (write-up dated 2026-08-24, Search-only, Secondary) sent 204 real applications, 51 per version, and reports 31% positive replies for a single-column resume against 12% for a two-column one. The versions went out at different times to different postings, mostly customer-service and sales roles, and the write-up itself says it shows "associations rather than proof of cause and effect". Not outcome evidence.
- **Section order, summary at top, skills section.** Ladders 2018 lists "an overview or mission statement" among top traits. No outcome test found.
- **Keyword stuffing for a human screener.** Ladders 2018 says keywords should "appear in context". No outcome study found.
- **A 40-50% white-space target.** No source found for a number.

Not individually searched, so no claim either way: font choice and size, margins, file type, photo, email-address style (CareerBuilder's 35% for an unprofessional address is self-report, Search-only).

Evidence conflicts, so it is not "no evidence" but cannot settle a rule: **resume length** (section 3.4).

## Limits of this research

- The Ladders 2012 original report (Evans) was not found; the brochure is the only 2012 source read.
- Arnulf and Martin-Lacroux were read as publisher abstracts only (full texts are paywalled); Sterkens and Pina were read as fetched excerpts of the full articles, not line by line.
- Nothing covers India, GTM, RevOps or MBA career-changers. Every outcome study uses graduates or general occupations in other countries.
- A correspondence (field) experiment on resume layout or typos with real callbacks was not found.
- I did not fetch the live theladders.com PDF directly; the 2018 text was read from the Wayback copy and cross-checked against a search excerpt of the live page. A 2017 Tilburg student thesis on creative resume layouts and shortlisting (arno.uvt.nl, fid 145069) turned up in search and was not read.

## Sources

- TheLadders, "Keeping an eye on recruiter behavior" (2012; cites Will Evans, *Eye Tracking Online Metacognition*, TheLadders 2012), copy at https://www.bu.edu/com/files/2018/10/TheLadders-EyeTracking-StudyC2.pdf (Verified)
- TheLadders, "Eye-Tracking Study 2018", Wayback snapshot 2020-05-08 of https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf, live page dated 2018-11-02 (Verified)
- Sterkens et al., PLOS ONE 18(4):e0283280, 2023-04-05, https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0283280 (Verified)
- Martin-Lacroux and Lacroux, Bus. Prof. Commun. Q. 80(3), 2017, https://journals.sagepub.com/doi/10.1177/2329490616671310 (Verified, abstract)
- Arnulf, Tegner and Larssen, Eur. J. Work Organ. Psychol. 19(2), 2010, https://www.tandfonline.com/doi/abs/10.1080/13594320902903613 (Verified, abstract)
- Wiles, Munyikwa and Horton, NBER w30886 (Jan 2023, rev. Oct 2023), https://www.nber.org/papers/w30886 (Verified); Management Science 71(12), 2025-04-18, https://pubsonline.informs.org/doi/10.1287/mnsc.2024.04528 (Search-only)
- Pina et al., Mach. Learn. Knowl. Extr. 5(3), 2023-06-28, https://www.mdpi.com/2504-4990/5/3/38 (Verified)
- Petersheim, MS thesis, Texas A&M, 2022-12, https://oaktrust.library.tamu.edu/server/api/core/bitstreams/6430af69-8973-47a8-926a-126b764cf474/content (Verified)
- Osanami Törngren et al., Front. Sociol. 9:1222850, 2024-03-07, https://pmc.ncbi.nlm.nih.gov/articles/PMC10954785/ (Search-only)
- Kessler, Low and Sullivan, AER 109(11), 2019-11, https://www.aeaweb.org/articles?id=10.1257/aer.20181714 (Search-only)
- Wingate et al., Int. J. Selection and Assessment 33(3):e70022, 2025-08, https://onlinelibrary.wiley.com/doi/10.1111/ijsa.70022 (Search-only)
- CareerBuilder / Harris Poll press release, 2018-08-24, https://press.careerbuilder.com/2018-08-24-Employers-Share-Their-Most-Outrageous-Resume-Mistakes-and-Instant-Deal-Breakers-in-a-New-CareerBuilder-Study (Search-only)
- Blackburn-Brockman and Belanger, Int. J. Business Communication 38(1), 2001, https://journals.sagepub.com/doi/abs/10.1177/002194360103800104 (Search-only)
- ResumeGo, "One or Two Page Resumes", 2019-01-22, https://www.resumego.net/research/one-or-two-page-resumes (Search-only; vendor)
- Clemson policy-capturing thesis, 2024-06-20, https://open.clemson.edu/cgi/viewcontent.cgi?article=1306&context=all_theses (Search-only)
- Lumyhired, "How Long Should a Resume Be? (2026 Evidence)", 2026-10-14, https://www.lumyhired.com/blog/how-long-should-a-resume-be-2026 (Secondary)
