# Skills above Experience, or below? One-page GTM resume

Researched 2026-10-29 for the question: should Experience stay above Skills, or should a grouped stack move near the top (job seeker asked for "proof and evidence")? An outside LLM review proposed: name and links, three-line summary, grouped stack (CRM, enrichment, sequencing, automation), experience, education, citing hrlens.io for "gets past a 10-second scan".

Settled elsewhere and not repeated: section order and India/MBA norms (`resume-fit-frameworks.md` §6-§9), whether to have a Summary and keywords in it (`resume-summary-skills-sections.md` §3), the Ladders six-field first pass (`resume-density-and-white-space.md` §1), GTM postings and the "no source prescribes a GTM section order" finding (`gtm-engineer-requirements.md`, Structure), PDF parsing (`latex-engine-ats.md`).

Tags: **Verified** = read at the source this session; **Secondary** = read through a relay or a vendor blog; **Inference** = my reasoning. Caveat on "Verified": the page fetcher returns a model-written summary of the page, and search results return excerpts, so quotes below are as the tool returned them, not read in a browser. The Ladders PDF itself returned HTTP 403 again this session.

## 1. The hrlens claim: does it hold?

- **The source exists and is a vendor blog, not a study.** The relevant page is "What does a GTM engineer resume need in 2026?", by Jacob Levi ("Tech Writer"), published 2026-10-02, https://www.hrlens.io/articles/gtm-engineer-resume-what-it-needs-2026 [Verified]. HRLens sells a CV-analysis and CV-builder product, so it has a commercial interest [Verified: site pages show "Check your CV free", "CV builder"].
- **What it says:** one page in this order: "a three-line summary naming the role, a grouped stack section, experience in reverse chronology", then selected workflows, certifications, education. Reason given: "the first screen is a keyword check against an unfamiliar ad" [Verified, fetch summary].
- **What it does not say:** it has no "10-second scan" claim. Its only scan-time line, "a recruiter can scan it in four seconds", sits inside an illustrative example. It cites no study, survey or named hiring manager for stack-before-experience; the advice rests on the author's judgment [Verified, fetch summary]. The reviewer's "10-second scan" wording and "Clay, Pipedrive, Python, SQL in the first screen" are the reviewer's own additions.
- **HRLens is not consistent across articles.** Its SDR (Clay and Outreach) article, 2026-05-07, orders "header, summary, core skills, experience, education" but says experience "carries the most weight by far" [Verified]. Its chip-design article, 2026-10-15, also puts a skills block before experience [Verified, search excerpt]. Its finance article groups skills but says "let the experience section prove them" [Verified, search excerpt]. A different vendor, HireFlow (2026-08-10), says the opposite: "Skills above Experience on senior resumes ... looks like keyword stuffing without proof", "Usually no" except for a new grad with thin work history [Secondary, search excerpt: https://hireflow.net/blog/best-resume-section-order-for-ats].
- **Verdict on the claim:** the layout is a real practice among resume vendors, but "gets past a 10-second scan" is unsourced. It does not hold as evidence. [Inference from the above.]

## 2. What the first-screen / 6-10 second evidence says, and its limits

- **Ladders 2018 press release:** average initial screen 7.4 seconds (6 seconds in 2012). It says only that a "group of professional recruiters" took part; it gives no sample size, no per-section breakdown, no discussion of skills sections or section order, and lists "a reliance on keyword stuffing" among the worst-performing traits [Verified: https://www.prnewswire.com/news-releases/ladders-updates-popular-recruiter-eye-tracking-study-with-new-key-insights-on-how-job-seekers-can-improve-their-resumes-300744217.html].
- **Methodology as relayed:** 30 recruiters, 10 weeks, hundreds of resumes; the six fixation fields (name, current title, current company, dates, previous title and company, education) took "nearly 80%" of attention [Secondary: https://resumeheatmap.com/eye-tracking-study, a resume-tool vendor]. The same relay says the full method was never peer reviewed, job types screened are undisclosed, and Ladders had a business incentive [Secondary].
- **No Ladders finding on skills.** The one relay that says skills sections at the bottom are "often never reached in 7.4 seconds" labels that its own inference, not a result [Secondary: ResumeHeatMap summary]. So the study neither supports putting Skills first nor shows Skills last is harmful.
- **Not a decision rule.** 7.4 seconds is the average time to a first pass/no pass, by recruiters in an unspecified mix of jobs. It says nothing about GTM hiring or India campus and MBA-placement review, and the study does not test two orderings of the same resume. [Inference.]
- **Other numbers disagree.** University of Michigan's career centre says "most employers take 30-60 seconds per resume during their first glance" [Verified, search excerpt: https://careercenter.umich.edu/article/resume-resources, undated]. A range of 7 to 60 seconds shows no single number is settled.
- **What the first pass does reward** (carried over, `resume-density-and-white-space.md` §1): titles, employers, dates, education. Those are Experience and Education lines. A Skills block above them is not among the fields recruiters were recorded fixating. [Inference, from Secondary data.]

## 3. Career-centre guidance on section order

- **Harvard College:** "List headings (such as Experience) in order of importance"; the template ends with "skills and interests" [Verified, search excerpt: https://careerservices.fas.harvard.edu/resources/create-a-strong-resume, 2024-07-11]. Harvard Extension adds "in order of importance for the specific role" [Verified, search excerpt, 2025-07-29].
- **Colorado State:** main parts are Header, Profile/Summary, Education, Experience; Skills is listed as optional [Verified, search excerpt: https://career.colostate.edu/resumes, 2025-10-06].
- **University of Michigan:** Experience before "Skills (Optional)" [Verified, search excerpt, as above].
- **Santa Monica College (STEM presentation, 2021-07-26):** for "students and new professionals", list Skills "at the top of your resume, following your Education section" [Verified, search excerpt: https://www.smc.edu/student-support/career-services/get-the-job/stem/documents/career-guides/stem-resume-research-focused-presentation-speaker-notes-accessible.pdf]. This is the only guide found that puts Skills high, and it is for STEM students with lab and technical skills.
- **Naukri (India, undated):** skills near the top for freshers, below experience for working professionals [Secondary, search summary: https://www.naukri.com/career-advice/resume-basic-skills].
- **Reading across:** the mainstream university answer is Experience (and Education) before Skills; Skills-high is the minority answer and is tied to "no substantial experience" or a STEM fresher. [Inference.] For this candidate that cuts both ways: ~4.5 months of GTM work is thin experience, but the Summary already carries the tool names, which is what a high Skills block would add.

## 4. Does placement affect ATS keyword matching?

- **Vendor docs read: none says section position changes matching.**
  - Workday: "Candidate Skills Match" derives skills from the application and resume, compares them with the requisition, and does not consider recency of skills, how long they were used, or total experience years [Verified, search excerpt: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/candidate-skills-match/bmj1604095304483.html]. Workday resume parsing "results can vary based on resume format and order of words" and does not auto-fill Skills or Languages fields [Verified, search excerpt: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html, last updated 2023-06-23]. That "order of words" is about text order in the extracted file, not a ranking weight [Inference].
  - Greenhouse: recruiters can run Full Text Search on resumes and see a snippet of where terms occur [Verified, search excerpt: https://support.greenhouse.io/hc/en-us/articles/115004600186-Search-resumes-for-keywords, 2022-06-06]. Parse failures come from file size over 2.5 MB, fake resumes, image files [Verified, search excerpt: https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse, 2026-03-02]. Nothing about section position.
  - Lever: parser fills name, organisation, work history, contact [Verified, search excerpt: https://help.lever.co/s/article/Understanding-Resume-Parsing, 2026-09-28].
  - Ashby: parse fills candidate details from the uploaded file [Verified, search excerpt: https://docs.ashbyhq.com/candidate-profile]. No ranking detail found.
- **Vendor-blog claims are unproven.** HireFlow says parsers "weight dated Experience bullets heavier than a Skills cloud", while ResumeAI (2026-06-15) says a "dense, comma-separated skills line near the top" helps Lever search because it "favours terms that appear close together" [Secondary: https://www.cvai.dev/blog/how-lever-ats-reads-your-resume]. Neither links to vendor documentation, and they contradict each other on which order helps. Not usable as evidence. [Inference.]
- **What recurs across all sources:** single column, real text, standard headings (Experience, Education, Skills), exact tool names; a skills sidebar or columns can reorder the extracted text [Secondary: HireFlow; techinterview.org 2026-07-02, https://www.techinterview.org/post/3233476076/check-if-ats-can-read-your-resume/]. This candidate's single-column LaTeX PDF already meets that (`latex-engine-ats.md`).
- **Net [Inference]:** a tool named in Summary, Skills, or an Experience bullet is found by full-text search wherever it sits. Moving the Skills block does not change matching; naming Clay, Pipedrive and SQL in the Summary, in Experience bullets and in Skills is what helps. Workday's skills match counts skills "derived from the job application and resume", not their location.

## 5. GTM-specific evidence

- **Clay (the company that coined the title) does not describe a resume layout.** Its hiring guide says nothing on resumes or portfolios. It says tools are "nice to have" ("Familiarity with Clay, n8n, Zapier, Lovable, Bolt, TypeScript, Python, or SQL is nice to have"), "the real signal is a willingness to learn by tinkering", and it asks candidates "Tell me about the last process you built from scratch" and sets take-home assignments [Verified, fetch summary: https://thegtme.com/p/how-to-hire-a-gtm-engineer, 2025-07-17]. Clay's GTM engineering guide also notes "backgrounds vary so widely" and "the reflex is the constant, not the resume" [Verified, search excerpt: https://www.clay.com/guides/gtm-engineering, 2026-06-02].
- **Read as support for proof over stack lists** [Inference]: the hiring side looks for built workflows, and a tool list near the top says the tools are known, not that anything was built. This matches the job seeker's "proof and evidence" request and `gtm-engineer-requirements.md` §2.1 (postings asking for a built workflow).
- **No primary source found** for early-career or technical-sales resumes that tests Skills-first against Experience-first. No ATS vendor, university or recruiter study tests it. Everything above is guidance, not experiment.

## 6. Options

| Option | Gains | Gives up |
|---|---|---|
| A. Keep current order (Summary, Experience, Education, Leadership, Skills) | Matches Harvard, Michigan, Colorado State; first-pass fields (title, company, dates, education) sit high; no layout change | Skills at the page foot; a reader who wants the stack must reach the bottom (the Summary already names three tools) |
| B. Move Skills to directly after Experience, before Education | Stack still visible on a one-page scan; Experience stays first; low cost | Education (IIT, IIM, a strong first-pass field) drops lower; Michigan and Colorado State place Education high |
| C. Outside reviewer's order (stack above Experience) | Tools visible at once; matches HRLens and the SMC "students" advice | Unsourced scan claim; pushes the only proof (Experience) down; HireFlow warns of "keyword stuffing without proof"; tools already in the Summary, so repeated |
| D. Keep order; put a one-line grouped "Stack:" under the Summary | Gives the keyword check at the top without moving a section; reversible | Adds a line on a full page; repeats Summary tools |

## 7. Verdict in plain language

The claim that a stack above Experience "gets past a 10-second scan" has no evidence behind it. The page it points to is a company blog that sells a CV tool, it gives no study for that advice, and it never says "10 seconds". The best eye-tracking study (Ladders, 30 recruiters, unpublished method) says recruiters first look at names, job titles, companies, dates and education. It says nothing about skills lists. Career-centre guides from Harvard, Michigan and Colorado State keep Experience ahead of Skills. The ATS vendor pages I read do not say section position changes keyword matching. A tool is found by search wherever it appears.

Recommendation [Inference, judgment call]: keep Experience above Skills. The job seeker wants proof, and Experience is where proof sits. If the Skills block feels buried, option B (Skills right after Experience) or D (a one-line stack under the Summary) is a small, reversible step that the evidence neither backs nor blocks. Do not adopt option C on the strength of the hrlens claim. If a recruiter or an interview outcome later says the stack was missed, change it then (`resume-outcome-feedback-methodology.md`).

## Not found / open

- The Ladders 2018 PDF (403 again); participant count and selection rest on a vendor relay.
- Any controlled test of Skills-first against Experience-first for early-career or GTM resumes.
- Ashby and Lever ranking documentation (only parsing pages found).
- India-specific guidance beyond Naukri's undated advice.

## Sources

- HRLens GTM article, 2026-10-02: https://www.hrlens.io/articles/gtm-engineer-resume-what-it-needs-2026
- HRLens SDR article, 2026-05-07: https://www.hrlens.io/articles/sales-development-rep-resume-clay-outreach
- HRLens chip design, 2026-10-15: https://www.hrlens.io/articles/chip-design-engineer-resume-2026
- HRLens finance analyst, 2026-05-06: https://www.hrlens.io/articles/finance-analyst-resume-ai-automation
- HireFlow section order, 2026-08-10: https://hireflow.net/blog/best-resume-section-order-for-ats
- Ladders 2018 release: https://www.prnewswire.com/news-releases/ladders-updates-popular-recruiter-eye-tracking-study-with-new-key-insights-on-how-job-seekers-can-improve-their-resumes-300744217.html
- ResumeHeatMap: https://resumeheatmap.com/eye-tracking-study
- Harvard College: https://careerservices.fas.harvard.edu/resources/create-a-strong-resume
- Harvard Extension: https://careerservices.fas.harvard.edu/resources/hes-create-impactful-resumes-and-cover-letters
- Colorado State: https://career.colostate.edu/resumes
- University of Michigan: https://careercenter.umich.edu/article/resume-resources
- Santa Monica College STEM: https://www.smc.edu/student-support/career-services/get-the-job/stem/documents/career-guides/stem-resume-research-focused-presentation-speaker-notes-accessible.pdf
- Naukri: https://www.naukri.com/career-advice/resume-basic-skills
- Workday skills match: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/candidate-skills-match/bmj1604095304483.html
- Workday resume parsing: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html
- Greenhouse keyword search: https://support.greenhouse.io/hc/en-us/articles/115004600186-Search-resumes-for-keywords
- Greenhouse unsuccessful parse: https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse
- Lever parsing: https://help.lever.co/s/article/Understanding-Resume-Parsing
- Ashby candidate profile: https://docs.ashbyhq.com/candidate-profile
- ResumeAI on Lever: https://www.cvai.dev/blog/how-lever-ats-reads-your-resume
- techinterview.org ATS test, 2026-07-02: https://www.techinterview.org/post/3233476076/check-if-ats-can-read-your-resume/
- Clay hiring guide: https://thegtme.com/p/how-to-hire-a-gtm-engineer
- Clay GTM engineering guide, 2026-06-02: https://www.clay.com/guides/gtm-engineering
