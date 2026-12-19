# Research: the purpose of a resume, and the job of its Summary

Asked 2026-12-19. Sources searched and fetched on 2026-12-19 (a fetch's `acquired_at` stamp may be earlier; the page text is what the fetch returned).

**Question:** What is a resume for, and what is its Summary for in particular? (1) What each part does at each hiring step. (2) What a Summary carries that the body cannot, versus what belongs in the body. (3) How much a Summary may repeat the body. (4) Whether a Summary changes outcomes, and what the hiring research does and does not show.

Not repeated here, linked instead:

- Summary skeletons, length, verbs, metrics: `docs/research/resume-summary-structure.md`
- Whether recruiters read the Summary, early-career and India vs US: `docs/research/resume-summary-skills-sections.md`
- First-screen reading, the TheLadders 2012 and 2018 figures, spelling and layout rules with outcome evidence: `docs/research/resume-first-screen-reading.md`
- What predicts a shortlist, ATS rejection rules in Greenhouse, recruiter time per resume: `docs/research/cold-resume-review.md`
- Summary for a career changer or fresh MBA: `docs/research/resume-summary-and-spacing.md`
- Real Summaries, 92 of them (median 65 words; 61% of Summary words and all its numbers reappear in the body): `/home/joy/navigator-data/research/summary-resume-corpus/findings.md`

Evidence tags:

- **Verified**: fetched this session and the quoted words are in the fetched text.
- **Search-only**: seen in a search-result excerpt of the source's own page; not fetched.
- **Secondary**: a page relaying someone else's claim, or a career-office claim with no study behind it.
- **Inference**: my reasoning from the sources.
- **Unverified**: not checked.

"Outcome" means an interview, shortlist or hire decision. Ratings, gaze time and opinions are not outcomes.

## Answer

1. **Every source that states the resume's purpose says it is to win the next step, not to record a career.** IEEE Computer Society: "The primary function of a resume is to land you an interview." Harvard: "Although it alone won't get you a job or internship, a good resume is an important factor in obtaining an interview." Stanford GSB: "A resume is not a biography." (IEEE: Search-only; Harvard FAS: Search-only; Stanford: Verified.)
2. **An ATS does not read a resume; it fills fields, and recruiters then search the text.** Lever: parsing populates "name, work history, contact information". Workday: parsing "populates fields from a resume" but does not auto-fill "Languages" or "Skills". Greenhouse lists what breaks a parse, including "Resumes that have a columned layout" and "Resumes with the name and contact information in the header, footer, or text box". Greenhouse and Taleo both offer keyword search over the resume text. None of these documents describes a score or ranking of the Summary. (Lever, Workday: Search-only; Greenhouse unsuccessful-parse page: Verified; Greenhouse keyword page, Taleo: Search-only.)
3. **Career offices describe the Summary as the part that gives the rest a direction, and they say claims in it must be backed below.** Brandeis: "all claims must be substantiated later when you write the body of the resume". Chicago School: "what is captured in the summary should be supported throughout the resume". Brandeis also says it "Serves as a roadmap for the rest of your resume" and should "begin with a personal positioning statement which defines who you are". (Verified for Brandeis and Chicago School; both are university career-office pages, not studies.)
4. **No source found says a Summary must not restate bullets.** The direction of the advice is the opposite: the Summary makes claims, the body proves them. What the sources do say is "rather than summing up your entire career ... write about how you qualify for the next step" (Brandeis, Verified) and that a Summary is for "those who may need a short summary to tie together their experience across multiple pages" (Penn, Verified). The no-restating rule, if the project wants it, is its own rule (Inference), not a sourced one. See "How much to repeat".
5. **No study found compares a resume with a Summary against the same resume without one, and no field experiment isolates it.** What exists measures other things: spelling errors cost 18.5 percentage points of interview probability in a recruiter scenario experiment of 445 recruiters (PLOS One 2023, Search-only); clearer, more detailed, better-structured writing in resumes and cover letters went with more interviews per application in 183 co-op students (Wingate 2025, Search-only); Summary wording intensity was manipulated once, with lay raters, not recruiters (Springer 2016, Verified). The Summary's effect on outcomes is not established either way (Inference from the absence).

## Purpose by hiring step

The "Part that does the work" column is my reading of the sources (Inference where it is not quoted).

| Step | What the step does | Part of the resume that does the work | Source and tag |
|---|---|---|---|
| ATS parsing | Extracts text into profile fields: name, contact, work history, education; fills them automatically, with errors a person must fix | Plain text in a parseable file; contact details in the body; one column; clear section names; company names and full job titles | Greenhouse: "Resumes with incomplete job titles. For example, Sr. Account Exec instead of Senior Account Executive" (Verified). Workday: "Resume parsing results can vary based on resume format and order of words" (Search-only). SAP: "Resume parsing isn't always 100% accurate" (Search-only). Personio parses name, location, phone, email, "Current employer", "Current title", "Years of experience" (Search-only). The Summary is not a named parsed field in any of these. |
| ATS keyword search | A recruiter types terms (often Boolean) and gets candidates whose resume text matches | Any text on the page: Summary, bullets and skills are all searchable text | Greenhouse: "toggle Full Text Search"; "AND limits your search because you're requiring that any search term following AND must appear" (Search-only). Taleo: keyword search covers "Pasted resume", "Career objectives" and "All file attachments" (Search-only). Both are search over text, so no source ranks the Summary above the body (Inference). |
| Recruiter first screen (seconds) | Fit / no-fit on a glance | Titles, employers, dates, education; clean headings | TheLadders 2012 and 2018 are covered in `resume-first-screen-reading.md`; both are vendor studies and no seconds figure is reliable. Stanford GSB and MIT CAPD repeat "six to eight seconds" and "just a few seconds" with no study named: Secondary. |
| Hiring-manager read | Decides whether this person can do this job and is worth an interview | Evidence in the body (what was done, scope, results); the Summary only if it tells the manager where to look | NACE Job Outlook 2026 Spring Update: employers want "examples", "It is not enough ... for candidates to list their skills" (Search-only). Tsai 2011, 216 recruiters at campus recruiting in Taiwan: "applicant work experience and educational background increased recruiter hiring recommendations through recruiter perceived person-job (P-J) fit" (Search-only). |
| Interview use | The resume becomes the question list; the interviewer's first impression of the paper colours the interview | The body's claims, one by one; the Summary's claims too, since they are on the page | Macan 1994: interviewers "showed a biased interpretation of the interview performance ... the more favorable their paper credentials" (Search-only; a lab study of observers). IIT Madras: "The student must submit proofs for everything (except Institute PoRs) mentioned in the resume(s)" (Verified). Career offices tell candidates to "know your material inside and out" (Harvard HES, Search-only). I found no study of how interviewers pick questions from a resume (see Gaps). |
| Campus placement shortlisting, India | A company shortlists from resumes submitted through the placement portal, then runs a test, GD and interview | Eligibility fields first, then the resume; the placement office verifies the resume's points before it goes out | IIT Madras recruiter guide 2026-27: "The Companies should clearly communicate any explicit shortlisting criteria like CGPA, Departments, Programs" and "The resume submitted by students is pre-checked by the Placement Office to verify the authenticity of their Resume points" (Search-only). IIT Madras student guide 2023-24: companies "select students after 3-4 stages of evaluation ... Resume Shortlisting, Test, Group Discussion, Interview" (Verified). I found no placement-cell guide that says what the Summary does (see Gaps). |

## What the Summary carries vs the body

What the sources say a Summary is for:

| Job | Source for it | Tag |
|---|---|---|
| Positioning (who you are, the niche) | Brandeis: "A good summary conveys your professional niche while highlighting your most important and relevant skills"; "Begin with a personal positioning statement which defines who you are." Stanford GSB: "Communicates your core brand and competencies. Define what's unique and relevant to your target role." Chicago School: "Who you are: State who you are presently. Identify yourself by program, area of focus or industry." | Brandeis, Chicago School, Stanford: Verified (career-office pages, not studies) |
| The thread across roles | Penn: a short summary "to tie together their experience across multiple pages". MIT CAPD (CV page): put the "3-4 most notable skills, achievements, and knowledge areas" up top, "or capture those ideas in a summary statement" | Penn: Verified. MIT CAPD CV page: Search-only. |
| Direction (the next step, the target) | Brandeis: "you just need to write about how you qualify for the next step in your career: your resume job objective"; an objective "can be incorporated into the summary as the last sentence". Furtmueller and others (2011), a study of recruiters who search resume databases, found they wanted a "desired job" field to judge fit between aspirations and the opening | Brandeis: Verified. Furtmueller: Search-only (interview study, digital resume pools, not a screening experiment). |
| The transition (career change, new graduate) | Columbia: "If you are a career changer or have many years of experience, craft a powerful summary". Stanford GSB: "If career changing, consider organizing bullet points under functional categories" | Columbia, Stanford: Search-only for Columbia, Verified for Stanford. Neither names the transition as the Summary's task in those words; that reading is Inference. |
| A point of view | Brandeis: "Employers want to hear your unique voice and get a sense of your communication skills while reading the summary portion"; claims about "personal values, work ethic, background" are allowed. | Brandeis: Verified. "Point of view" as a stance on the work (rather than a voice) has no source; that is Inference. |
| An opening claim to be proved | Brandeis: "You're free to make claims ... and do your best to entice the reader to finish reading the resume." Brandeis: "If the reader read no further than your summary, he or she should have a good idea of what you can do." | Verified |

What belongs in the body instead (Inference, built from the quotes above): anything the reader has to believe rather than take on trust. Brandeis and Chicago School both treat the body as the place where Summary claims are "substantiated" and "supported". Harvard asks for resume language that is "Fact-based (quantify and qualify when possible)" (Search-only), and NACE says employers "want to see examples" of skills (Search-only). So: the Summary holds the claim, the position and the direction; the body holds dates, scope, numbers, tools and results.

One tension to keep: Penn limits the Summary to "PhD/postdocs and those who are further along in their careers", and UMN CLA calls it "Optional" and advises against an objective statement (Search-only). An early-career resume has less to "tie together"; for this project's case (an MBA with a short career and a pivot), the thread and the transition are the reasons Penn's and Columbia's pages give, so the Summary has a job to do there (Inference).

## How much to repeat

What I found, by claim:

| Claim | Found? | Source and tag |
|---|---|---|
| The Summary must not restate bullets | **No source found.** Searches for "should not repeat", "avoid repeating" and "restate" turned up none from a university, vendor or study. | Not found (Search-only absence; Unverified as a universal absence) |
| Claims in the Summary must be substantiated below | Yes | Brandeis: "all claims must be substantiated later when you write the body of the resume". Chicago School: "what is captured in the summary should be supported throughout the resume". Both Verified. |
| The Summary is a roadmap, so the body repeats its themes by design | Yes | Brandeis: "Serves as a roadmap for the rest of your resume. Ensure the rest of your resume supports the summary." Verified. |
| Every claim in the resume must be provable on demand | Yes, in a placement office | IIT Madras 2023-24 student guide: "Any point without a proof/certificate to attest for its authenticity will not be permitted on the resume". Verified. |
| Summary repeating the body is normal in real resumes | Yes | Corpus findings, linked above: 61% of Summary words and all numbers reappear in the body. |
| Summary text is searched like body text | Yes (full-text search) | Greenhouse "Full Text Search" and Taleo's keyword search, above. So repeating a keyword in both places costs nothing in search and gains nothing (Inference). |

Reading (Inference): the sourced rule is "no Summary claim without support below", not "no overlap". A Summary that restates a bullet word for word spends scarce top-of-page space on something the reader will meet two inches lower, but no source tests that. If the project wants a "no restating" rule, it should be labelled a project choice, with Brandeis's "the reader read no further than your summary" as the counter-argument: a Summary that holds no evidence leaves the reader who stops there with claims and no proof.

## What research shows about outcomes

What each study measured, and what it does not show about a Summary:

| Study | Design | What it found | What it does not show |
|---|---|---|---|
| Kessler, Low, Sullivan 2019, American Economic Review, "Incentivized Resume Rating" | Employers rated hypothetical resumes, randomising human capital characteristics and demographics of candidates, to be matched with real job seekers | Method paper; it measures employer preferences without deception | Does not vary a Summary. Abstract only (Search-only). |
| Tsai 2011, Applied Psychology | 216 recruiters at campus recruitment in seven Taiwanese universities; recruiters rated resume content and fit | Work experience and educational background raised hiring recommendations through perceived person-job fit | Rated "work experience" and "educational background" content; no Summary item reported in the abstract. Correlational (Search-only). |
| Cole and others 2007, Applied Psychology | 244 recruiters rated 122 real resumes of recent or soon-to-be graduates | Academic qualifications, work experience and extracurricular activities interacted to predict perceived employability | No Summary variable (Search-only) |
| Hakel, Dobmeyer, Dunnette 1970 | 22 interviewers and 20 students rated 24 constructed resumes; 3 content dimensions | Scholastic standing, experience and interests all mattered, in different weights between groups | 1970 paper, abstract only, no Summary (Search-only) |
| PLOS One 2023 (spelling) | Scenario experiment, 445 recruiters | Five spelling errors: 18.5 percentage points lower interview probability; two errors: 7.3 points lower | Hypothetical decisions, not callbacks (Search-only) |
| Wingate and others 2025, International Journal of Selection and Assessment | 183 co-op students in Canada tracked through their applications | One more point of writing quality in both resume and cover letter: "7% more interviews (relative to applications)", after controlling for experience, GPA, gender, visa status and tailoring | Observational, one programme; "writing quality" is a rating of the whole resume and letter, with no Summary measured separately (Search-only) |
| Springer 2016, Journal of Business and Psychology, impression management | Study 2: MTurk workers rated an applicant whose resume carried a "Summary of Qualifications" in a weaker or a stronger self-promotion wording | "ingratiation and lower intensity self-promotion were found to increase perceptions of job and organization fit" | Raters were online workers, not recruiters; the outcome is perceived fit, not an interview; there was no no-Summary condition in the appendix text I saw. So it tests how a Summary is worded, not whether to have one. Abstract and appendix fetched: Verified for the text quoted. |
| Unpublished Houston thesis, "Differential presentation of qualifications in the resume" | 123 graduate business students rated resumes with strongly worded opening and closing sections | "The use of strongly worded opening and closing paragraphs in personal attributes resumes did not make a difference in interview outcomes" (rating of "offer of interview") | Student raters, hypothetical, undated thesis, so weak. A personal-attributes style helped one applicant whose experience did not look relevant on paper. Search-only. |
| TheLadders 2018 (see first-screen note) | Eye tracking plus a speed stage, vendor | "An overview or mission statement" listed among top-resume traits | Vendor report; no outcome measured; no effect size. Covered in `resume-first-screen-reading.md`. |

What this adds up to (Inference):

- The published resume-screening work shows that content (experience, education), errors, and general writing quality move recruiter decisions. It does not isolate the Summary.
- The one experiment that varied a Summary used lay raters and measured perceived fit; it supports "keep Summary claims measured, not extreme" and nothing more.
- Field experiments on callbacks (the audit-study design) vary names, signals or video, not Summaries, in what I found. The video-resume field experiment (CIRANO 2021, Search-only) found video added 10 percentage points to callbacks, which shows resumes can be changed in a way that raises callbacks; it does not bear on a text Summary.
- A recruiter-side review argues resumes have weak validity as a screening tool and that application forms are better (Frontiers in Psychology 2022, Search-only). That is an argument about the resume as a whole, not the Summary.
- No India study was found. Every outcome study above is North American, European, Australian or Taiwanese, or an online panel.

## Sources

All accessed 2026-12-19.

| Name | URL | Date | Tag |
|---|---|---|---|
| Brandeis Graduate Affairs, "Writing your Summary of Qualifications" | https://www.brandeis.edu/graduate-affairs/career-professional/resume-summary-qualifications.html | undated | Verified (career office) |
| Chicago School, Career Services Resume Guide 2025 | https://www.thechicagoschool.edu/wp-content/uploads/2025/08/Resume-Guide-2025.pdf | 2025-08-06 | Verified (career office) |
| Penn Career Services, Write a Resume/CV | https://careerservices.upenn.edu/channels/resume | undated | Verified (career office) |
| Stanford GSB, Resumes & Cover Letters | https://www.gsb.stanford.edu/alumni/career-resources/job-search/resumes | undated | Verified; "six to eight seconds" is Secondary |
| MIT CAPD, Resumes | https://capd.mit.edu/resources/resumes | 2021-06-22 | Verified for the page; "few seconds" Secondary |
| MIT CAPD, CV content and formatting | https://capd.mit.edu/resources/cvs | 2021-06-09 | Search-only |
| Harvard FAS Mignone Center, HES impactful resumes | https://careerservices.fas.harvard.edu/resources/hes-create-impactful-resumes-and-cover-letters | 2025-07-29 | Search-only |
| Harvard College guide to a strong resume | https://careerservices.fas.harvard.edu/resources/create-a-strong-resume | 2024-07-11 | Search-only |
| Columbia Career Education, Resume Profile or Summary Statement | https://www.careereducation.columbia.edu/resources/how-write-resume-profile-or-summary-statement | undated | Search-only |
| UMN CLA, Resume Content | https://cla.umn.edu/undergraduate-students/career-services/getting-job-or-internship/resume/resume-content | undated | Search-only |
| IEEE Computer Society, What is the purpose of a resume | https://www.computer.org/publications/tech-news/build-your-career/what-is-the-purpose-of-a-resume | 2021-10-29 | Search-only (professional society) |
| Greenhouse, Unsuccessful resume parse | https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse | 2026-11-30 | Verified (vendor doc) |
| Greenhouse, Search resumes for keywords | https://support.greenhouse.io/hc/en-us/articles/115004600186-Search-resumes-for-keywords | 2022-06-06 | Search-only (vendor doc) |
| Greenhouse, Search candidates using Boolean queries | https://support.greenhouse.io/hc/en-us/articles/202360199-Search-candidates-using-Boolean-queries | 2026-11-30 | Search-only (vendor doc) |
| Lever, Understanding Resume Parsing | https://help.lever.co/hc/en-us/articles/20087345054749-Understanding-Resume-Parsing | 2026-01-03 | Search-only (vendor doc) |
| Workday admin guide, Concept: Resume Parsing | https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html | undated | Search-only (vendor doc) |
| SAP SuccessFactors, Configuring Resume Parsing | https://help.sap.com/docs/successfactors-recruiting/setting-up-and-maintaining-sap-successfactors-recruiting/configuring-resume-parsing | undated | Search-only (vendor doc) |
| Oracle Taleo, Candidate Advanced Search with Keywords | https://docs.oracle.com/en/cloud/saas/taleo-enterprise/otrcg/c-advancedsearchkeywords.html | 2025-08-13 | Search-only (vendor doc) |
| Personio, CV parsing for candidate profiles | https://support.personio.de/hc/en-us/articles/360010193018-CV-parsing-for-candidate-profiles | 2026-10-15 | Search-only (vendor doc) |
| IIT Madras Placement, Students' Guide 2023-24 | https://placement.iitm.ac.in/downloads/Students_Guide_%26_Policies_Document_Placements_2023-24.pdf | undated | Verified (placement cell) |
| IIT Madras Placement, Recruiters' Guidelines 2026-27 | https://placement.iitm.ac.in/downloads/Recruiters_Guidelines&Policies_Placements_2026-27.pdf | undated | Search-only (placement cell) |
| IMTIIM, How to Write a Resume for Campus Placements | https://www.imtiim.com/blogs/how-to-write-a-resume-for-campus-placements | 2026-02-02 | Secondary (training-institute blog; "roughly 20-second human scan", "no objective statement") |
| NACE, Key Skills Employers Seek on College Students' Resumes (Job Outlook 2026 Spring Update) | https://www.naceweb.org/talent-acquisition/candidate-selection/the-key-skills-employers-seek-on-college-students-resumes | 2026-04-20 | Search-only |
| Kessler, Low, Sullivan 2019, AER 109(11), "Incentivized Resume Rating" | https://www.aeaweb.org/articles?id=10.1257%2Faer.20181714 | 2019-11 | Search-only (abstract) |
| Tsai 2011, Applied Psychology 60(2) | https://iaap-journals.onlinelibrary.wiley.com/doi/10.1111/j.1464-0597.2010.00434.x | 2011-04 | Search-only (abstract) |
| Cole and others 2007, Applied Psychology | https://iaap-journals.onlinelibrary.wiley.com/doi/10.1111/j.1464-0597.2007.00288.x | 2007-04 | Search-only (abstract) |
| Hakel, Dobmeyer, Dunnette 1970, J. Applied Psychology 54 | https://psycnet.apa.org/record/1970-05740-001 | 1970 | Search-only (abstract) |
| PLOS One 2023, "Costly mistakes: spelling errors in resumes" | https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0283280 | 2023-04-05 | Search-only |
| Wingate and others 2025, Int. J. Selection and Assessment, "The Signals That Matter" | https://onlinelibrary.wiley.com/doi/full/10.1111/ijsa.70022 | 2025-08 | Search-only |
| Springer 2016, J. Business and Psychology, "Impression Management Use in Resumes and Cover Letters" | https://link.springer.com/article/10.1007/s10869-016-9470-9 | 2016-09-07 | Verified (abstract and appendix) |
| Macan 1994, J. Applied Social Psychology, effects of the application on interview processing | https://onlinelibrary.wiley.com/doi/10.1111/j.1559-1816.1994.tb00559.x | 1994 | Search-only (abstract) |
| Furtmueller and others 2011, "Managing recruitment and selection in the digital age" | https://ris.utwente.nl/ws/files/184243232/Furtmueller2011managing.pdf | 2011-12-23 | Search-only |
| Houston thesis, "Differential presentation of qualifications in the resume" | https://uh-ir.tdl.org/server/api/core/bitstreams/0a2d1276-7ab0-42d9-8bc3-c047359b09c5/content | repository date 2022-09-28; thesis year not seen | Search-only (unpublished thesis) |
| Frontiers in Psychology 2022, "Resumes vs. application forms" | https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2022.884205/full | 2022-07-28 | Search-only (perspective article) |
| CIRANO 2021, "Video Resumes and Job Search Outcomes: Evidence from a Field Experiment" | https://cirano.qc.ca/files/publications/2020s-45.pdf | 2021-01-29 | Search-only |

## Gaps

- **No source says a Summary must not restate bullets.** Only "substantiated" and "supported" were found. A no-restating rule has no outside support in what I read.
- **No Summary-vs-no-Summary experiment or field study.** Absence is from my searches only (Search-only); a journal search tool that reaches paywalled full texts might find one.
- **Journal articles were read as abstracts and search excerpts, not full texts.** Tsai 2011, Cole 2007, Kessler 2019, PLOS One, Wingate 2025 and Macan 1994 are Search-only. Wingate's and the PLOS paper's full texts are open; fetching them would settle whether either coded the Summary separately.
- **Interview use.** No study found of how interviewers draw questions from a resume. Macan 1994 shows the paper impression colours the interview rating; it does not show question selection. The IIT Madras proof rule shows a placement office treats every resume point as checkable.
- **Campus placement in India.** Only IIT Madras was read (one institute's student and recruiter guides). No IIM, ISB or XLRI placement-cell guide was found that says what the Summary does; the IIT Madras pages cover process and verification, not content. Company-side shortlisting beyond "CGPA, Departments, Programs" is not documented in what I saw.
- **ATS vendor docs.** Workday, Lever, SAP, Personio, Greenhouse and Taleo were read. iCIMS was seen only through a secondary summary and is not used. Nothing found says any ATS ranks or weights a Summary; absence in docs read, not a claim about every ATS.
- **Not reached.** Harvard OCS's own Summary page, MIT CAPD's resume-page Summary advice, and Wharton, Chicago Booth and XLRI guides did not come up in searches; no sign-in-gated pages were opened. NACE's resume survey is about skills employers look for on a resume, not Summary use.
- **TheLadders 2012 and 2018** were not re-fetched; they are taken from `resume-first-screen-reading.md`.
