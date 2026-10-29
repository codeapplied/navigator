# Audit: which Resume rules rest on hiring-outcome evidence, which clash, which may have expired

Asked 2026-10-29. The job seeker: "my rules might clash, and i might set rules without evidence or proper research. Or my rules might have expired. so if the probability of getting a job is high even changing the rules then suggest by providing explicit proof and evidence."

Scope: the rules in `.claude/skills/yaarjoy-navi-write/quality-bar.md` and ADR 0006, for a candidate with an IIT Madras B.Tech/M.Tech, an IIM Udaipur MBA (2026), about 4.5 months of GTM work plus an internship, targeting GTM engineer, RevOps, marketing ops and sales engineer roles in India and abroad. The Honesty rules in `SKILL.md` are out of scope and nothing below proposes inventing, inflating or hedging a claim to look stronger.

Settled in three files written today and cited, not repeated: `resume-summary-role-agnostic-adjacent-roles.md` (what the adjacent roles' postings say; career-centre advice to tailor), `resume-section-order-skills-vs-experience.md` (Skills vs Experience order, Ladders limits, ATS vendor docs on position), `resume-solid-bullets-and-polish.md` (bullet anatomy, template measurements). Those files live in sibling worktrees (`agent-a477363500c57ac91`, `agent-a14602bf307897a6e`, `agent-a52007dd72a200ae3`) and are not on `main` yet.

## How to read the tags

- **Verified (fetch)**: I fetched the page this session (2026-10-29) with the fetch tool; the tool returns relevant excerpts, not a guaranteed full page, so "Verified" means the quoted words are in the returned text.
- **Verified (search excerpt)**: the words are in a search-result excerpt of the source's own page. Held to the same standard as the sibling files use.
- **Secondary**: a vendor blog, news piece or page relaying someone else's study. **Folk**: advice with no traceable study.
- **Arithmetic / Inference**: my calculation or reasoning, labelled.
- "Hiring-outcome evidence" ranks: field experiment or audit study (callbacks) > randomised trial on hires > simulated hiring task > recruiter survey or eye-tracking > vendor correlation > advice.

## Bottom line

1. **No rule in `quality-bar.md` is contradicted by a hiring-outcome study, and none of the contested ones (B1, one page, 10pt, bullet count, section order) is settled by one.** For each, the best available evidence is a vendor simulation, a vendor correlation or career-centre advice. Nothing found justifies overturning a rule on "high probability of more interviews" grounds. That is the honest answer to the question asked.
2. **The one causal field experiment on tailoring found is about cover letters, not resumes.** ResumeGo (7,287 fictitious applications, 2019-20): a tailored cover letter drew about 53% more interviews than none (16.4% against 10.7% as relayed). This supports ADR 0006's split (one Base Resume, tailoring in the per-Job Documents) and gives the strongest reason to keep sending a tailored cover letter or note wherever a form accepts one.
3. **The job seeker's own application outcomes cannot settle B1.** To tell a 5% interview rate from a 10% one at 80% power takes about 430 sent Applications per title family (arithmetic, section 1). B7's plan to "compare screening by family" will not reach a verdict in one season.
4. **Six wording clashes or stale terms are real and cheap to fix** (section 9): U1's "2-3 lines" against its own two-line source; O2 against P2/P3; D5 against the live Resume (8 bullets for the latest role); W1's 10pt against the template's 9pt headings; D2/W2 still speaking of "the Job's Requirements" after ADR 0006; a three-tool example in T1 against D2's three-item threshold.
5. **One external fact to re-check, not change:** E2's NIRF range. IIT Madras's #1 overall rank for 2019-2025 is on its own press release (Verified, search excerpt). News dated 2026-10-12 and 2026-10-16 says NIRF 2026 was not yet released; I did not check nirfindia.org this session. IIM Udaipur's AACSB accreditation is on the institute's own page (Verified, search excerpt).

## 1. B1 and ADR 0006: one unchanged Base Resume against tailoring per posting

**What was found**

| Evidence | Method and size | Result | Label |
|---|---|---|---|
| ResumeGo cover-letter field experiment, run 2019-07-15 to 2020-01-10 | 7,287 fictitious applications to job-board postings (ZipRecruiter, Glassdoor, Indeed), three groups: no cover letter, generic, tailored; interviews counted within 30 days | Tailored cover letter: "53% higher callback rate" than none; the vendor's data sheet gives 16.4% against 10.7% | Verified (fetch) for the 53% and the design; 16.4% / 10.7% Secondary (Jobscan data handout, search excerpt, 2026-07-15). Vendor study, not peer reviewed, US boards, not GTM |
| Jobscan, State of the Job Search 2025 (2025-02-25) | 2.5 million applications by Jobscan's own users | Title on the resume matching the posting's title: interview rate 10.6 times higher | Verified (search excerpt). Correlational; a matching title also tracks real fit; Jobscan sells tailoring. The repo already files this as Secondary |
| Jobscan recruiter survey, Feb-Mar 2025 | 384 recruiters, online survey | 99.7% use ATS filters; 76.4% filter by skill keywords, 59.7% by education, 55.3% by job title, 50.6% by certifications | Verified (search excerpt). Self-report; vendor |
| Greenhouse Talent Matching FAQ (2026-10-05) | Vendor documentation | "Talent Matching does not auto-reject or auto-advance any candidate"; recruiters set the criteria | Verified (search excerpt) |
| Enhancv recruiter interviews (2025-26) | 25 US recruiters | 23 said their ATS does not auto-reject on formatting; 2 reject on a match score by choice | Verified (search excerpt of the vendor's page); small, vendor |
| Wiles, Munyikwa, Horton, Management Science 71(12), 2025 (NBER w30886) | Randomised field experiment, nearly half a million job seekers in an online labour market; treated got algorithmic writing help on their resumes | Hired 8% more often at 10% higher wages; no sign employers were less satisfied | Verified (search excerpt of the abstract). Strongest causal result found, and it is about clarity of writing, not tailoring |
| An audit study that varies tailoring | Looked for one | None found. A 2026 survey of the claims (22skills, 2026-09-07) says the same: "We found no audit study that varies tailoring" | Secondary for that sentence; consistent with `resume-dimensions-and-storytelling.md` ("No study compares tailored with family-level resumes") |

**What the evidence does and does not say.** Tailoring a cover letter has a measured, large relative effect. Matching the title shows a large association, which cannot be separated from fit. Nothing measures a tailored resume against a family-level one. ATS filters are set by recruiters, so exact words can matter at the search step; Greenhouse says it suggests synonyms, so exact spelling is not required there (candidates.greenhouse.com blog, undated, search excerpt).

**Power calculation (Arithmetic).** With interview rates of 5% and 10% in two families, 80% power and 5% two-sided significance, the standard two-proportion formula gives about 430 Applications per family. For 10% against 20% it is about 195. Baselines in published audit studies are 10.4% (Farber, Silverman and von Wachter, NBER w21689, Verified, search excerpt) to 16.6% (Nunley et al. internship audit, Auburn WP 2014-03, Verified, search excerpt), both US and for different jobs; this candidate's own baseline is unknown. A season of applications will not reach those counts.

**Verdict: keep B1 and ADR 0006; no evidence either way on the Resume itself.** Two edits follow from the evidence, neither a reversal:

- Add to B7: "Every Application whose form accepts a cover letter or note gets one written for that posting (a field experiment found about 53% more interviews than none, ResumeGo 2019-20). Outcome comparison by title family is a signal, not a test: about 430 Applications per family are needed to tell 5% from 10%."
- Do not allow a per-Job Summary role noun on this evidence. The only support is Jobscan's confounded 10.6 times, and Claim limits 39 and 40 already forbid "GTM Engineer" as a title. If the job seeker wants it anyway, it is a judgment call, not an evidence-backed one.

## 2. U1: Summary names no tools and is two lines

- **Ladders 2018 eye-tracking** (30 recruiters; initial screen 7.4 seconds): top-performing resumes had "an overview or mission statement at the top of the first page"; the worst had "evidence of keyword stuffing"; "keywords should be presented in context" (Verified, search excerpt of the Ladders PDF and its archived article). So a summary helps, and keyword lists hurt on the human read.
- **Tools listed without proof barely move employers.** In the Kessler, Low and Sullivan incentivized resume rating (University of Pennsylvania, employers rating hypothetical resumes, American Economic Review 2019), randomly added technical skills (Python, R and the like) did not move hiring interest; the authors suggest employers treat listed skills as cheap talk (Verified, search excerpt of the working paper). As relayed by a later paper, the effect on a 1-10 scale was 0.05 for technical skills against 0.90 for a top internship (Secondary, search excerpt). Penn seniors and US recruiters, not GTM.
- **ATS position does not matter.** The sibling file read Workday, Greenhouse, Lever and Ashby documentation: none says section position changes matching; Greenhouse recruiters run full-text search. A tool in a Bullet or Skills line is found wherever it sits.
- **Length.** The two-line rule rests on the job seeker's own decision (issue #157, 2026-10-28). Institutional sources cluster at 3-5 lines (Stanford GSB four lines, NACE three to five; in `resume-summary-skills-sections.md`). No outcome study separates two lines from three.
- **Discrepancy to know about:** the section-order sibling file says "the Summary already names three tools". The committed Base (`data/resumes/current/Navaneeth-Joypal-Resume-I.json`) names none; it says "lead-enrichment pipeline, CRM cleanup and automation".

**Verdict: keep.** "No tools" is consistent with the evidence (tools are findable in Bullets and Skills; unproven tool lists carry little weight). "Two lines" has no evidence either way; keep as the job seeker's decision. Fix the inconsistency: change the U1 heading "2-3 line Summary" to "2-line Summary", and "Checked by: reviewer (present, 2-3 lines" to "(present, 2 lines".

## 3. O2: delete a recalled figure that needs "estimated"

- **Hiring-outcome evidence on hedged or estimated figures: none found.** No audit study, simulation or survey tests "an estimated 3 hours" against a bare number or against no number. The repo's own file says the same: "No source addresses a provenance tag on a resume either way" (`resume-master-hedges-and-numbers.md`). The one hedging experiment it cites (Durik et al. 2008) is about hedges in scientific text, not resumes.
- **Evidence that favours deletion (Inference):** employers discount claims they cannot check (the cheap-talk reading in Kessler et al.), and Indian campus processes check points. IIT Madras's 2025-26 resume guidelines state that every point needs proof and that rounding scores is prohibited (Verified in `resume-density-and-white-space.md`); InsideIIM and an IIM verification Q&A say points get probed in interviews (Secondary). An estimate the candidate cannot document is the point most likely to be probed.
- **Evidence for keeping an honest estimate:** none beyond the existing Precision hedges rule in `wording.md` and `SKILL.md` ("an estimated 3 hours"), which allows it.
- **The clash.** O2 forbids "estimated" on a Resume, but P2 rung 4 ("speed or replacement against a baseline") and P3 ("speed with a baseline") are the signals most often available only as recalled figures, and `wording.md` "Build first" is written for "recalled or approximate" numbers. As worded, P3 can send the writer to a signal O2 then forbids.
- **Verdict: keep O2 (it is the job seeker's confirmed critique and the conservative side), and close the gap.** Proposed new last sentence of O2: "A figure that would need "estimated" (a `recalled` basis) is verified against a document, restated at a lower rung that is documented (P2), or deleted; it never prints with "estimated"." Proposed addition to P3: "Speed with a baseline counts only when the time and the baseline are both `documented`; a recalled speed goes to the recall session." The Precision hedges rule stays for the Documents that are not Resumes.

## 4. O2 against P2: "never end on adoption alone" or "adoption is rung 2 and satisfies O1"

- **No hiring-outcome evidence either way.** Evidence is only about the value of a stated result: the Wiles RCT (clearer writing, +8% hires) and Nunley et al. (an internship raises interview requests 14%, Verified, search excerpt) show employers reward a clearly shown result or experience, not which kind of ending.
- **The clash.** O2: "A line never ends on adoption alone ('used by the CEO')". P2: "(2) adoption or use ... Rungs 2-5 satisfy O1". P3 even asks for "who asked, who used it". Read together, a rung-2 Bullet is both required to exist and forbidden to end where it ends.
- **Reconciliation (Inference):** O2's real target is adoption with no count ("used by the CEO"). P2's rung 2 is acceptable when adoption is counted against its base, which O2's first sentence already demands. Proposed O2 sentence in place of "A line never ends on adoption alone": "A line may end on adoption (P2 rung 2) when the adoption is counted against its base ("used in all 8 biweekly sales reviews"); a bare "used by the CEO" ends instead on the countable change it led to, drops to rung 3-5, or is deleted." Verdict: no evidence either way; adopt for consistency.

## 5. One page (spec decision 5)

**The ResumeGo 2018 study, read at source (Verified, fetch of resumego.net/research/one-or-two-page-resumes/):**

- Method: 482 recruiters, hiring managers, HR professionals and executives, 2018-10-15 to 2018-11-02, in a simulated hiring task; 7,712 resumes chosen; 5,375 were two pages (the "2.3 times"). Each one-page resume (350-500 words) was paired with a two-page counterpart (700-850 words) "representing a candidate with similar work experiences, academic achievements, and skills". Outcome: which resumes participants picked, and a 0-10 score for "how well" the resume summarised credentials (8.6 against 7.1). Reading time 2:24 against 4:05.
- By job level: entry-level 1.4 times (CNBC relays 58% against 42%), mid-level 2.6, managerial 2.9.
- Limits, from the study's own text and the facts of its design: run by a paid resume-writing service; a simulation, "not real hiring outcomes"; the two-page resumes carried twice the words, so the preference may be for more evidence, not for a page count; not peer reviewed; US-style paper resumes; no India sample. Jobscan's own data handout flags that the entry-level effect "may partly reflect a confound" (Secondary, search excerpt).
- Counter-evidence: Ladders 2018 says "the two-page rule remains for more experienced job seekers" and that an engaged recruiter spends as much time on page two as page one (Verified, search excerpt of the archived article). Thoms et al. 1999 found one-page preferred (Secondary, relayed in `resume-density-and-white-space.md`).
- **India:** every source found saying "one page strictly" for campus is a resume-tool vendor blog (CVForge 2026-03, ATSAlign 2026-04, Hire Resume 2026-05): Folk or Secondary. IIM Udaipur's own placement booklet says only that selection "generally consists of resume-based shortlisting" through the placement committee (Verified, search excerpt, placements.iimu.ac.in); I found no page-limit statement from it.

**Verdict: keep one page; no evidence either way.** The simulation's smallest effect is for entry-level, it is confounded by content volume, and this candidate's evidence already fills one page (13 Bullets). For a second page to help, there would have to be additional, non-duplicate evidence; the Portfolio's left-off Facts are routed to Story cards (P4). The one-page rule is the job seeker's convention, supported by India campus norm (Secondary) and not contradicted by any outcome study.

## 6. D5: bullet count

- **Evidence:** none on outcomes. MIT asks for one- to two-line bullets; Stanford GSB "3-4 bullet points of no more than 2 lines each"; a Wisconsin MBA template shows three bullets per role (all career-centre guidance, in `resume-density-and-white-space.md`). Ladders: worst-performing resumes were cluttered with "long sentences" and little white space (Verified, search excerpt). In Wingate et al. 2025 (183 students, co-op; Secondary in the repo) detail, clarity and structure went with more interviews, which cuts toward evidence, not toward a count.
- **The clash with the live Resume (Verified by reading `data/resumes/current/Navaneeth-Joypal-Resume-I.json`):** Elocity, Apr-Aug 2026, about 4.5 months, has 8 Bullets; Easy Flux, Apr-Jun 2025, has 5; D5 says 3-4 and 2-3. The rule is labelled "Folk" and "never fails a draft", so nothing is broken, but the reviewer will mention it every build.
- **Verdict: no evidence either way; change the wording so the rule describes the real constraint (C1 distinct evidence, plus one page).** Proposed D5: "**D5. Bullet count (guideline).** The count follows C1: every Bullet proves something no other Bullet proves. About 3-5 for the most recent relevant role and 2-3 for a secondary one; beyond that the reviewer asks whether two Bullets can merge (keeping-bullet-value rules) and the job seeker decides. Evidence for any count is Folk; the reviewer mentions and never fails." The Elocity role then needs a conscious decision (merge, route to a Story card, or accept 8), not silence.

## 7. Section order: Education first or Experience first (India version)

- **Skills against Experience** is settled in the sibling file. This is the other question.
- **Evidence:** no study varies Education-first against Experience-first. Ladders found education among the six fields recruiters fixate on (about 80% of review time on name, current and previous title and company, dates, education; 30 recruiters over 10 weeks; Secondary, relayed by MarketingProfs). So both sections are scanned if both sit on one page above the fold. Nunley et al. (resume audit of 1,248 resumes, Verified, search excerpt): internship experience raised interview requests about 14% and business degrees showed no effect; the sample was US business graduates and tested majors, not institution tier. Jobscan: 59.7% of recruiters filter by education (vendor survey).
- **India practice:** campus vendor blogs say Education directly after contact for freshers and Experience first for lateral hires (Secondary and Folk; `resume-fit-frameworks.md` §6, §8 already adopt this). For campus drives the placement committee collects resumes (IIMU booklet, Verified, search excerpt); whether it imposes a CV template is not stated in what I read, so I mark it unverified. IIT Madras does require its template (in repo, Verified).
- **Current state:** both `-I` and `-G` Base files put Experience, then Education. The India version therefore already follows the lateral pattern.
- **Verdict: no evidence either way; keep Experience-first.** The candidate's differentiator is the work, the education line sits in the first screen on a one-page file, and the effect of reordering two adjacent blocks is unmeasured. One thing to confirm, not assume: ask the IIM Udaipur placement committee whether campus drives require its own CV format; if they do, the Base is not used for those.

## 8. W1: the 10pt floor against the template's ~9pt contact line and section titles

- **Evidence base for 10pt:** MIT Career Advising: fonts "between 10 pt and 12 pt" and, on the ATS page, "at least 10pt or higher"; Stanford GSB 11-12 (an alumni page that allows two pages); Butterick 10-12 for print (Verified, excerpts, in the sibling polish file). All are advice from career centres or a typographer. No callback, interview or recruiter study that varies font size was found. ResumeGo, Ladders and Kessler et al. report no font-size result in anything I read. Ladders lists "clear fonts" as a trait of better-performing resumes, without sizes.
- **The clash (Measured in the sibling file, `pdftotext -bbox-layout`):** body is 10pt; the contact line and section titles are 9pt (`\small`); W1 says "type at least 10pt". The template's comment ties the 9pt to a parser-spacing choice.
- **Verdict: no evidence either way on the number; resolve the contradiction by wording, not by shrinking the floor.** Proposed W1 clause: "type at least 10pt for the name, Bullets and all running text; the contact line and bold small-caps section titles may be 9pt." Alternative the job seeker may prefer: raise those two items to 10pt and re-run the parse check; the sibling file notes this needs a re-parse. Either is consistent; leaving the rule and the template in conflict is the one option the evidence does not support.

## 9. Other clashes, missing or stale sources in `quality-bar.md`

Ordered by how likely they are to cause rework or a wrong reviewer flag.

1. **U1 length (internal).** Heading and Checked-by say "2-3 line"; the newest Source line says two lines and "reversing the 3-4 lines". Fix as in section 2.
2. **D2 and W2 still speak of the Job's Requirements.** After ADR 0006 no Resume is built per Job. D2: "Keep at most the one item the Job's Requirements name" and W2: "(a) it answers a Requirement" have nothing to read. Proposed: "the Base's Requirement list (SKILL.md step 2)". Also D1 "stays ... in every build" is fine.
3. **T1 against D2.** T1's example "(Clay, Hunter, RocketReach)" is a three-item tool list; D2 says "a list of three or more parallel attributes, sub-steps or tools ... keep at most the one item". Resolution: add to D2 "tools named under T1 are exempt up to three per Bullet". No outcome evidence; the ATS evidence says position, not repetition, finds a tool.
4. **E2 expiry.** Its NIRF range must "match the latest NIRF edition". IIT Madras: #1 overall for the 7th straight year in 2025 (IIT Madras press release, Verified, search excerpt); news dated 2026-10-12 and 2026-10-16 (Jagran Josh, Secondary) says the 2026 list was not yet out. Re-check nirfindia.org when it is. AACSB for IIM Udaipur: on iimu.ac.in/rankings-and-accreditation (Verified, search excerpt).
5. **Sources that are old or vendor-only.** The 7.4-second figure and the six fixation fields trace to Ladders (2018, 30 recruiters, method not peer reviewed; the Ladders PDF itself returned HTTP 403 in the sibling run, and this run saw only a search excerpt of it). Jobscan 2025 figures are vendor surveys. These support W1/D1-D4 only as plausible guidance. They carry weight in `resume-density-and-white-space.md`; the weakness is already stated there.
6. **Rules whose Source is the job seeker's critique alone (valid by the file's own "Adding a rule" test):** O1-O4, C1-C8, K3, T1, E3, U2. No change needed; the file allows these.
7. **B1's text against `resume-fit-frameworks.md` §5 "Keyword reuse and tailoring" and the older "Building for a Job" wording** (flagged in `resume-dimensions-and-storytelling.md` §"What this changes"). Not re-checked against the live `resume.md` this session; `resume.md` now reads as ADR 0006 (Fit check, no build). Treat as probably resolved.
8. **D5, W1 and the live Resume** are covered in sections 6 and 8.

## Ranked recommendations (by likely effect on getting interviews)

| # | Recommendation | Likely effect | Evidence strength |
|---|---|---|---|
| 1 | Keep the split in ADR 0006 and make the per-Job cover letter or note a standing step wherever a form accepts one (B7 edit, section 1) | Largest measured: about +53% interviews against no cover letter (16.4% against 10.7%) | Moderate: field experiment, 7,287 applications, but vendor-run, unreplicated, US job boards |
| 2 | Keep the Bullets result-first, specific and clearly written (O1, O3, C3-C8, D3) | Writing help alone: +8% hires, +10% wages in an RCT of about 500,000 job seekers | Moderate to strong for clarity, on a freelance marketplace; not about GTM |
| 3 | Keep the real experience prominent (Experience before Skills; Skills lists do not substitute) | Internship experience +14% interview requests (US audit); listed technical skills ~0 in an employer-rating study | Moderate (Nunley 2016, Kessler et al. 2019); US graduates |
| 4 | Do not add a per-Job role noun or tailored Resume on current evidence | Possible large effect (10.6 times, title match) but unseparated from fit | Weak: vendor correlation, confounded |
| 5 | Keep one page; do not add a second page | ResumeGo entry-level preference 1.4 times in a simulation, confounded by 2x word count | Weak both ways |
| 6 | Reconcile O2 against P2/P3 and edit D5, W1, U1, D2/W2 wording (sections 2-4, 6, 8, 9) | Negligible direct effect; avoids rework and reviewer false flags | No outcome evidence; consistency fixes |
| 7 | Keep Summary at two lines, no tools; keep Experience-first in the India version; keep 10pt body | Unmeasured | None either way |
| 8 | Re-check E2's NIRF range when NIRF 2026 is out | Avoids a stale claim on the International version | Documentary, not outcome |

Net: the evidence does not support loosening any rule to raise the interview probability. The rules that could be tightened are consistency fixes. The practical lever the evidence does favour is outside the Resume: the tailored cover letter or note, and writing clarity inside the Bullets.

## Not found and not checked

- Any audit or field experiment that varies resume tailoring, resume length, font size, section order, or hedged figures. None found in this session's searches; absence in a search is not proof of absence.
- The Ladders 2018 PDF and the Jobscan State of the Job Search report were read only as search excerpts this session; ResumeGo pages were fetched (excerpts); Wiles et al., Nunley et al., Farber et al. and Kessler et al. were read as abstracts and excerpts, not in full.
- The Kessler coefficients (0.05 against 0.90) came through a later paper's excerpt, not the original table.
- nirfindia.org was not opened; IIM Udaipur's placement committee CV rules were not found.
- Whether IIM or other Indian recruiters' preference for one page is measured anywhere: only vendor blogs found.

## Sources

- ResumeGo, "Settling the Debate: One or Two Page Resumes", 2018-11 (page dated 2019-01-22): https://www.resumego.net/research/one-or-two-page-resumes/
- ResumeGo, "Cover Letters: Just How Important Are They?", 2020-01-21: https://www.resumego.net/research/cover-letters/
- Jobscan, Career Services Mythbusters data companion, 2026-07-15 (16.4% against 10.7%, entry-level confound note): https://info.jobscan.co/hubfs/B2B/Downloadable%20Resources/Mythbusters%20-%20Data%20Companion%20Handout.pdf
- Jobscan, The State of the Job Search in 2025, 2025-02-25: https://www.jobscan.co/state-of-the-job-search
- 22skills, "Does Tailoring Your Resume Increase Interview Rates?", 2026-09-07: https://www.22skills.com/blog/does-tailoring-your-resume-increase-interview-rates
- Wiles, Munyikwa, Horton, NBER w30886 (2023-02-13): https://www.nber.org/papers/w30886 ; Management Science 71(12), 2025: https://pubsonline.informs.org/doi/abs/10.1287/mnsc.2024.04528
- Kessler, Low, Sullivan, "Incentivized Resume Rating", AER 109(11), 2019: https://pubs.aeaweb.org/doi/10.1257/aer.20181714 ; working paper: https://users.nber.org/~kesslerj/papers/KesslerLowSullivan_IncentivizedResumeRating_2019.pdf
- Nunley, Pugh, Romero, Seals, "College major, internship experience, and employment opportunities", Labour Economics, 2016: https://www.sciencedirect.com/science/article/pii/S0927537115001207 ; Auburn WP 2014-03: https://cla.auburn.edu/econwp/archives/2014/2014-03.pdf
- Farber, Silverman, von Wachter, NBER w21689, 2015-10-28: https://www.nber.org/system/files/working_papers/w21689/w21689.pdf
- Ladders eye-tracking study 2018: https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf ; archived article: https://web.archive.org/web/20201013020109/https://www.theladders.com/career-advice/why-do-recruiters-spend-only-7-4-seconds-on-resumes ; summary of the six fields: https://www.marketingprofs.com/charts/2014/25190/eye-tracking-study-how-recruiters-view-resumes
- Greenhouse, Talent Matching FAQ, 2026-10-05: https://support.greenhouse.io/hc/en-us/articles/41131886674075-Talent-Matching-FAQ ; Greenhouse candidate blog (no keyword stuffing): https://my.greenhouse.com/blogs/what-really-happens-after-you-apply-for-a-job
- Enhancv, ATS research hub (25 recruiters): https://enhancv.com/ats-hub/ ; relay: http://kireev.us/blog/algorithmic-fortress-job-market-2025
- CNBC on ResumeGo (58% against 42% entry-level), 2018-12-19: https://www.cnbc.com/2018/12/19/resumego-hiring-managers-prefer-candidates-with-two-page-resumes.html
- IIM Udaipur second-year placement booklet (placement process), 2024-08-23: https://placements.iimu.ac.in/wp-content/uploads/2025/07/IIMU_SECOND_YEAR_MBA_PLACEMENT_2023-25_AUG_23.pdf ; rankings and AACSB: https://www.iimu.ac.in/rankings-and-accreditation/
- IIT Madras, NIRF 2025 release: https://www.iitm.ac.in/happenings/press-releases-and-coverages/celebrating-decade-excellence-iit-madras-tops-nirf-once ; NIRF 2026 status news, 2026-10-09 to 2026-10-16: https://www.jagranjosh.com/news/nirf-ranking-2026-live-updates-top-management-engineering-medical-colleges-know-parameters-latest-updates-lb-206789
- India campus resume vendor blogs (Folk/Secondary): https://www.cvforge.in/blog/resume-for-campus-placements-india ; https://www.atsalign.com/blog/resume-for-campus-placement-india ; https://hireresume.ai/blogs/campus-placement-resume-guide-indian-engineering-students-2026
- Sibling research of 2026-10-29: `resume-summary-role-agnostic-adjacent-roles.md`, `resume-section-order-skills-vs-experience.md`, `resume-solid-bullets-and-polish.md`
- In-repo files read: `.claude/skills/yaarjoy-navi-write/quality-bar.md`, `SKILL.md`, `wording.md`, `resume.md`, `docs/adr/0006-one-base-resume-for-every-job.md`, `docs/specs/2026-09-24-resume-builder-retrofit.md` (decision 5), `docs/research/resume-dimensions-and-storytelling.md`, `resume-density-and-white-space.md`, `resume-fit-frameworks.md`, `resume-summary-skills-sections.md`, `resume-master-hedges-and-numbers.md`, `data/resumes/current/Navaneeth-Joypal-Resume-I.json`
