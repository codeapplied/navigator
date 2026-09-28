# Research: bullet density, and white space vs filler on a one-page Resume

Sources were read on 2026-09-28. Two questions, for a one-page Resume for an early-career GTM Engineer (MBA IIM Udaipur 2026, B.Tech/M.Tech IIT Madras 2023, about 5 months as a sales and marketing management trainee plus a 3-month BD internship; applying in India and abroad):

1. **Density.** Does detail inside a bullet (attribute lists, sub-steps, tool lists) help or hurt? How many bullets per role? Which qualifiers survive a cut? Does the proposed split hold: *truth qualifiers* always stay, *detail lists* may move to the interview?
2. **White space.** Is a one-page Resume that isn't full penalised? Where does the repo's "40–50% white space healthy, under ~40% content thin" rule come from? For thin experience, what earns leftover space?

Settled elsewhere and not repeated: a 2-line bullet is fine and 3+ lines is too long (`docs/research/resume-bullet-line-wrapping.md`). The Number lock, Verb ceiling and "prune by relevance, not by rewording" rules are in `docs/research/resume-fit-frameworks.md`. This file adds evidence to those rules where it found some.

Confidence tags, reused from `docs/research/resume-fit-frameworks.md`:

- **Verified**: I fetched the page (or the paper's abstract record) and the claim is on it.
- **Search-only**: seen only in a search-result excerpt; I could not fetch or confirm the wording.
- **Secondary**: a coach, blog, media or resume-builder page, or a paper relaying another paper's finding.
- **Folk**: widely repeated, no primary source found.
- **Judgement**: my synthesis from the sources plus this project's context. Not a sourced claim.

## Bottom line

1. **Less, clearer text wins the first screen.** Both Ladders eye-tracking reports (2012 and 2018, primary PDFs read) found that recruiters make the first fit/no-fit call from titles, employers, dates and education. The 2012 report says a resume's "detail and explanatory copy became filler and had little to no impact on the initial decision". The 2018 report lists "long sentences" and "very little white space" among the traits of the worst-performing resumes and says "avoid the temptation to cram". CareerBuilder's 2018 Harris Poll: 25% of hiring managers call "long paragraphs of text" an instant deal breaker. (Verified.)
2. **But detail is not the enemy; unfocused detail is.** A 2025 field study of 183 co-op students found that resumes and cover letters "written with more detail, clarity, and structure" got substantially more interviews (Wingate et al., abstract Verified, full text not fetched). 34% of hiring managers reject a resume "without quantifiable results" (CareerBuilder 2018, Verified). Weak items do cost something: evaluators *average* rather than *add*, so mildly positive items dilute strong ones (the "presenter's paradox", peer-reviewed, not tested on resumes; Verified abstracts). Net: keep the detail that makes a claim specific and checkable (number, scope, role, tool). Cut the detail that only enumerates.
3. **The truth-qualifier / detail-list split is supported, with one refinement.** Nothing found argues for cutting a qualifier. Embellishing scope and responsibilities is one of the most common lies employers catch: "embellished responsibilities" 55%, "embellished skill set" 57% (CareerBuilder 2014, Verified). 51% would automatically dismiss a candidate caught in a lie. Peer-reviewed work defines embellishment as "misrepresenting your involvement in a project" (Henle, Dineen & Duffy 2019, Verified via their school's summary). That is exactly what "as one of two interns" prevents. IIT Madras forbids even rounding a CGPA ("7.99 is NOT 8"; Verified), the same logic as keeping "about". Refinement: a detail list stays when removing it would widen the claim, which makes it a truth qualifier. Example: "for EV charger OEMs" narrows scope; cutting it makes the bullet sound broader than the work.
4. **Bullets per role:** no primary source gives an early-career number. The sources that do give numbers (Canada Job Bank 5–7 per section; Wisconsin MBA template 3 per role; Extern 3–5 recent, 2–3 older) are the only ones found. For a 5-month role and a 3-month internship, 3–4 and 2–3 bullets are within every range found. (Verified for the sources; the numbers themselves are Folk.)
5. **The repo's "40–50% white space" rule is Folk.** It entered the repo in commit `c479ed4` (2026-09-23) as "Research backing this", with no citation. The exact quote "may cause recruiters to question your experience" appears nowhere online. The nearest pages are resume-builder blogs (cv4me: 40–50%; Cruit: 40–60%; others 15–30% or 25–30% white). They disagree with each other, cite nothing, and never define how white space is measured. Institutional sources (MIT, Harvard, WashU) say only "leave enough white space" / "balance white space". No institution sets a percentage, and none says an unfilled page is penalised. On this repo's template (Letter, 0.5in margins) the margins alone are ~20% of the page, so the rule can't be checked as written.
6. **No evidence that a not-full one-page Resume is penalised.** The claim that a thin page makes recruiters "question your experience" is only on coach/builder blogs (Secondary, uncited). The evidence cuts the other way: Ladders 2018 says don't cram; the Wisconsin MBA guide says "every weak bullet... can detract from your strongest" and to drop a bullet with no result; the presenter's-paradox research says weak additions dilute.
7. **What earns leftover space, by evidence strength.** Recent-graduate research consistently finds that leadership positions and extracurriculars raise recruiter ratings, especially relevant ones. NACE employers rate "leadership position" 3.6/5 and "extracurricular activities" 3.5/5 as tiebreakers, above "high GPA" (3.1) (Verified). Nemanick & Clark 2002 find main effects for number of activities, holding leadership, and relevance (Verified abstract). In India campus norms, Positions of Responsibility are a standard section, and 10th/12th scores and entrance ranks are expected (IIT Madras guidelines Verified; IIM practice Secondary). Test scores are conditional even in MBA guidance (Wisconsin: "GMAT (if over ~680)"; Verified). School-era items: US career services say drop high school by sophomore year (Richmond, Verified). Indian campus templates keep Class X/XII scores. School-era activities have no source in favour for a post-MBA candidate.
8. **Summary/profile:** evidence exists on both sides and is out of scope. Ladders 2018 lists "an overview or mission statement at the top" among top-performing traits; the Wisconsin MBA guide calls a profile optional, most useful for career-switchers. No recommendation here.

---

## 1. Bullet density

### 1.1 What the recruiter-behaviour studies measured

- **Ladders 2012** ("Keeping an eye on recruiter behavior", citing Will Evans, *Eye Tracking Online Metacognition*, TheLadders 2012). Thirty professional recruiters over 10 weeks. Recruiters spent "almost 80% of their resume review time" on six data points: name, current title/company, previous title/company, start and end dates for both, and education. "Beyond these six data points, recruiters did little more than scan for keywords... an individual resume's detail and explanatory copy became filler and had little to no impact on the initial decision making." Professionally rewritten resumes "had less data, were evenly formatted and were described as 'clearer'" and scored 5.6 vs 4.0 on a 7-point clarity scale `[LADDERS-2012]` (**Verified**, full PDF text read from a Boston University–hosted copy). Caveat: TheLadders sold resume rewriting, and the report's first recommendation is "Turn to a professional for resume rewrites". Commercial interest, small sample, no peer review.
- **Ladders 2018** update. Average initial screen "7.4 seconds". Top performers had "Clear, simple layouts", "bold job titles supported by bulleted lists of accomplishments", and "An overview or mission statement". Worst performers had a "Cluttered look and feel, characterized by long sentences, multiple columns, and very little white space", plus "Evidence of keyword stuffing". Recommendations: "avoid the temptation to cram as much information onto the page as possible"; "short declarative statements are easier to process... than paragraph-length descriptions"; keywords "should appear in context" `[LADDERS-2018]` (**Verified**). The live PDF returned a bot-check page; I read the Wayback Machine snapshot of 2020-05-08, same URL. The 2018 PDF text I read describes a 2-stage method but gives no sample size. The "30 recruiters" figure for 2018 comes from press coverage `[HRDIVE-SEARCH]` (**Search-only**).
- **What these do not show.** Neither study varied bullet content. "Filler" in 2012 refers to all descriptive copy during the 6-second first pass, not to qualifiers specifically. The finding supports *making the six data points and bullet openings easy to find*. It does not license cutting words that make a claim true (Judgement).

### 1.2 Studies that point the other way: detail and specificity help

- **Wingate, Robie, Powell & Bourdage (2025)**, *International Journal of Selection and Assessment*. They tracked 183 students applying for paid jobs through a Canadian co-op programme. "Applicants whose cover letters and resumes were written with more detail, clarity, and structure secured substantially more interviews... These effects remained strong after controlling for content factors (work experience and achievement) and tailoring" `[WINGATE]` (**Verified**, abstract via OpenAlex. The full text returned 403, so I could not see how "detail" was coded or whether it rewards length or specificity.) This is the closest study to this job seeker's situation (early-career, real applications, real outcomes).
- **Levitt, Lindner & Huh (2019)**, *International Leadership Journal*. 200 qualified resumes shown to hiring managers. "Achievements" listed on the resume predicted interview selection (p < .000), after relevant experience and degree `[LEVITT]` (**Verified**, full text). Caveat: candidates averaged 9.2 years of experience, so this is not early-career.
- **Thoms, McMasters, Roberts & Dombkowski (1999)**, *Journal of Business and Psychology*. As relayed by Levitt: employers preferred "specific objective statements over general ones, one-page résumés over two-page résumés, listing grade point averages above 3.0, relevant coursework, and accomplishment statements" `[LEVITT][THOMS-SEARCH]` (**Secondary** relay of a primary; I could not open the paper).
- **CareerBuilder 2018** (Harris Poll, 1,000+ hiring and HR managers, June–July 2018). Instant deal breakers: typos 77%, "Resume without quantifiable results" 34%, "Resume with long paragraphs of text" 25%, "Resume is generic, not customized to company" 18% `[CB-2018]` (**Verified**, press release). The same survey penalises both vagueness and bulk.

**Reconciling 1.1 and 1.2 (Judgement).** The sources agree on *short, specific* over *long, general*. What recruiters reward is specificity: a number, a scale, a named result, an achievement. What they punish is bulk: long sentences, paragraphs, crammed pages, keyword lists. A bullet can be short and specific together, and that is the target.

### 1.3 Why weak additions can subtract: averaging, not adding

- **Presenter's paradox** (Weaver, Garcia & Schwarz 2012, *Journal of Consumer Research*, seven studies): "perceivers' judgments show a weighted averaging pattern, which results in less favorable evaluations when mildly favorable information is added to highly favorable information". Presenters don't anticipate this and include "all of the favorable information available" `[WEAVER]` (**Verified**, abstract).
- Connelly, Ketchen & Zhou (2023, *Journal of Management*) apply the same finding to journal submissions: "adding low-value information alongside high-value information reduces the overall effectiveness" `[CONNELLY]` (**Verified**, abstract; argument paper, not new data).
- Knouse (1994), as relayed by Levitt: impression-management statements helped when job-related. Knouse, Giacalone & Pollard (1988): statements unrelated to the job "negatively affected résumé evaluations" `[LEVITT]` (**Secondary** relay).
- **Limit:** none of these tested resume bullets directly. The averaging model is a strong prior from impression-formation research, not a measured resume effect (Judgement).

### 1.4 Tool lists and attribute lists inside a bullet

- No source tested a bullet with a list of tools or attributes against one without.
- MIT's own example names one tool inside a result: "Analyzed 10,000 data points and created visualizations using Tableau" `[MIT-TOOLKIT]` (**Verified**). MIT's checklist puts skills in a skills section: "Have you included all relevant skill types...? Did you list all relevant skills within each skill type?" `[MIT-CHECK]` (**Verified**).
- Ladders 2018 flags "keyword stuffing" and asks that keywords "appear in context" `[LADDERS-2018]` (**Verified**). A tool named *in* the action it served is in context. A string of five tools is closer to stuffing (Judgement).
- ATS: Workday does not fill Skills fields from the parse; LinkedIn Recruiter extracts skills and titles from the resume text (`resume-fit-frameworks.md` §9, Verified there). A tool present anywhere in the text is searchable, so moving a list to the Skills line loses no keyword match (Judgement).

### 1.5 Truth qualifiers: evidence on embellishment and credibility

- **How common embellishment is, and how it's punished.** CareerBuilder 2014 (2,188 hiring and HR managers, ±2.1 pts): 58% had caught a lie. Most common: "Embellished skill set – 57 percent", "Embellished responsibilities – 55 percent", dates 42%, title 34%. "Half of employers (51 percent) said that they would automatically dismiss a candidate if they caught a lie"; 40% said it depends on the lie `[CB-2014]` (**Verified**). CareerBuilder 2017 (2,575 managers): 75% had caught a lie `[CB-2017]` (**Verified**).
- **What counts as embellishment.** Henle, Dineen & Duffy (2019, *Journal of Business and Psychology*) built a measure with three dimensions: fabrication, embellishment and omission. Their school's summary defines embellishment as "more of an exaggeration, such as misrepresenting your involvement in a project" `[HENLE][PURDUE]` (**Verified** for the definition; the prevalence figures in the paper were not reachable). Dropping "as one of two interns" or "with the director's confirmation" turns a true claim into an embellishment by that definition (Judgement).
- **Institutional rule on precision.** IIT Madras 2025–26 resume guidelines: "Rounding of CGPA or any scores is strictly prohibited"; "7.99 is NOT 8, and 8.56 is NOT 8.6"; every point needs proof; an unregistered startup must be labelled as such `[IITM-GUIDE]` (**Verified**, PDF text extracted today. This corrects `resume-fit-frameworks.md`, which could only read it via search summary.) Harvard's guide asks for bullets that are "Fact-based (quantify and qualify)" `[HARV]` (**Verified**).
- **Does "about" / "~" cost credibility?** Consumer research: people read sharp numbers as more factual than round ones (Schindler & Yalch 2006 `[SCHINDLER-SEARCH]`, **Search-only**). But when an estimate is later shown to be wrong, imprecise estimates keep more trust than precise ones, "even if the imprecise estimate is objectively more incorrect" (Peña-Marín & Wu 2019, *Journal of Consumer Psychology*, four studies plus a meta-analysis) `[PENAMARIN]` (**Verified**, abstract). For a Resume that will be probed in interview (IIM verification, reference checks), a figure the job seeker can defend beats a sharper figure they can't (Judgement).
- **Checkable detail signals truth, weakly.** Deception research (the "verifiability approach"): when warned that statements will be checked, truth-tellers give more verifiable details than liars (Nahari, Vrij & Fisher 2014, `[NAHARI]`). A preregistered replication confirmed it at less than half the original effect size (d = 0.49 vs 1.14) `[VERSCHUERE]` (**Verified**, abstracts). This is a forensic setting, not recruiters, so treat it as indirect support for keeping checkable anchors ("confirmed by the director") (Judgement).
- **No source found argues for cutting a qualifier** to save space, at any trust level.

### 1.6 Bullets per role

| Source | Number | Tag |
| --- | --- | --- |
| Canada Job Bank | 5–7 bullets per section or sub-section | Verified (`resume-fit-frameworks.md`) |
| Wisconsin MBA template | 3 bullets per role shown; "If you don't have a result to brag about -- consider whether you need to include that bullet point at all" `[WISC-MBA]` | Verified |
| Extern | 3–5 per recent job (up to 6 if highly relevant); older or less relevant 2–3, cites only the Ladders scan time `[EXTERN]` | Secondary, Verified |
| MIT, Harvard | no number; MIT: condense or remove "less relevant details or duplicative tasks" to fit `[MIT-TOOLKIT]` | Verified |

No study measured bullet count against outcomes. The numbers are Folk.

---

## 2. White space vs filler

### 2.1 Tracing the "40–50% white space" rule

- **In this repo:** first written in commit `c479ed4` (2026-09-23) as "Research backing this: ~40-50% white space reads as healthy; past ~60% white space... 'may cause recruiters to question your experience'". No source is cited there or in `docs/`. It was then copied into `docs/superpowers/plans/2026-09-24-writing.md` and `.claude/skills/yaarjoy-navi-write/resume.md` §Fill (checked with `git log -S` and grep).
- **The quoted phrase:** an exact-phrase web search returned no page containing it.
- **Nearest sources, all resume-builder or coach blogs, none cited:**
  - cv4me (2026-04-06): "approximately 40-50% white space across the entire page"; "Below 30% white space: wall of text. Recruiters skip."; "Above 60% white space: looks empty. Recruiters question your experience." The author bases it on reviewing "200+ resumes per week" `[CV4ME]` (**Secondary**, Verified; no citation).
  - Cruit (2026-03-02): "Aim for roughly 40-60% of your page to be white space" `[CRUIT]` (**Secondary**, Verified; no citation).
  - Careerflow: too much white space "Creates a Thin Impression... could make hiring managers question your qualifications", no percentage `[CAREERFLOW]` (**Secondary**, Verified; no citation).
  - Other pages in search excerpts: 70–75% content / 25–30% white, and 70–85% content / 15–30% white `[WS-SEARCH]` (**Search-only**). These contradict 40–50%.
  - A "Resume Genius survey (2024)" (73% prefer visually appealing resumes) was relayed in a search summary with no link `[WS-SEARCH]` (**Search-only**, not traced).
- **Institutions:** MIT: "Have you left enough white space to make it easy to read?" and "leave some white space... margins at least 0.5 inches, ideally 0.75" `[MIT-CHECK][MIT-TOOLKIT]`. Harvard: "balancing white space" `[HARV]`. WashU: margins, single spacing, text blocks no longer than six lines, no percentage `[WASHU]` (all **Verified**). Every institution treats white space as a readability floor. None gives a target percentage or a fill minimum.
- **The rule can't be measured as written** (Judgement, arithmetic). "White space" is undefined: ink vs background, or text blocks vs gaps? This repo's template is Letter with 0.5in margins (`resume/template.tex`). The margins alone are 1 − (7.5×10)/(8.5×11) ≈ 20% of the page. Measured by ink, even a dense page is mostly white. Measured by text-block area, a page of normal single-spaced bullets sits near the band. So the same page can pass or fail depending on the method, and no script measures it (`resume/verify.ts` checks layout edges and gaps only).

**Verdict: Folk.** A single uncited figure has been repeated across blogs with conflicting numbers, and the repo's version is an uncited paraphrase of it.

### 2.2 Is a not-full page penalised?

- **For "yes":** only the Secondary blogs above ("thin impression", "question your experience"), uncited. One search excerpt claims a half-page resume "signals... you either lack experience or did not put effort" `[WS-SEARCH]` (**Search-only**, unattributed).
- **For "no", or "weak filler costs more":** Ladders 2018 says don't cram `[LADDERS-2018]`. The Wisconsin MBA guide: "every weak bullet (lacking results, just listing tasks) can detract from your strongest" `[WISC-MBA]`. The presenter's-paradox averaging effect is covered in §1.3. All **Verified**.
- **What the evidence doesn't cover:** no study compared a ~70%-filled page with a full page of equal-quality content. There is also a real, unmeasured possibility that a visibly short page reads as "little experience" (Judgement). The honest answer is *unknown, not penalised by any evidence found*.

### 2.3 What earns leftover space for a thin early-career Resume

| Candidate content | Evidence | Tag |
| --- | --- | --- |
| **Positions of Responsibility / leadership** | NACE Job Outlook 2022 (157 employers), tiebreaker ratings on a 1–5 scale: internship with the organisation 4.4, industry internship 4.3, major 3.8, general work experience 3.7, **leadership position 3.6**, **extracurricular activities 3.5**, high GPA 3.1, volunteer work 2.7, school attended 2.6 `[NACE-2022]`. Nemanick & Clark 2002 (219 raters, 24 fictitious graduate resumes): main effects for number of activities, holding leadership positions, and relevance; with few activities, career-related ones rated higher `[NEMANICK]`. Cole et al. 2003: "elected offices held" was related to extraversion and to lower neuroticism in 321 real applicants `[COLE-2003]`, relevant to a sales-facing role. Cole et al. 2007 (244 recruiters, 122 real graduate resumes): academics, work experience and extracurriculars "interacted to predict" employability `[COLE-2007]`. Counterpoint: for experienced candidates (avg 9.2 yrs), a leadership index did not predict interview selection `[LEVITT]` | Verified (NACE table, abstracts, Cole 2003 full text, Levitt full text) |
| **PoRs in India campus norms** | IIT Madras guidelines have a dedicated "Positions of Responsibilities (PORs)" section with a proof standard `[IITM-GUIDE]`. IIM CVs use a PoR bucket for leadership, and IIM verification asks for participant/footfall numbers per point `[INSIDEIIM][IIM-VERIFY-SEARCH]` | IITM Verified; IIM Secondary / Search-only |
| **Academic achievements, test scores** | IITM requires 10th/12th grade sheets and exact CGPA; allows department rank only if in the top 5 `[IITM-GUIDE]`. Wisconsin MBA: "GMAT (if over ~680)", conditional on the score `[WISC-MBA]`. NACE: high GPA is the weakest academic tiebreaker (3.1) `[NACE-2022]`, and its use as a screen is declining (38.3% screen on GPA, `[NACE-GPA-SEARCH]`, Search-only). Thoms 1999: GPA ≥ 3.0 listed beat omitted `[LEVITT]` (Secondary relay). CAT percentile and JEE rank: shown on IIM-style CVs `[INSIDEIIM]` (Secondary); no source for non-Indian employers | mixed, as marked |
| **Skills section** | MIT and Harvard templates include one `[MIT-CHECK][HARV]`; Ladders warns against keyword stuffing `[LADDERS-2018]` | Verified |
| **Projects** | MIT's checklist asks for "the project, activity, and results for each experience" `[MIT-CHECK]`. (GitHub projects are excluded by the job seeker's decision; not considered here.) | Verified |
| **Summary / profile** | Out of scope. Evidence exists: Ladders 2018 (overview statement among top performers) `[LADDERS-2018]`; Wisconsin MBA (optional, most useful for career-switchers) `[WISC-MBA]` | Verified |

### 2.4 School-era and 5+-year-old activities

- US career services: Richmond: "omit high school by sophomore year" `[RICHMOND]`. MIT allows high-school items for students "just starting at MIT" `[MIT-TOOLKIT]`. Harvard lists high-school information as optional `[HARV]` (all **Verified**). Cornell and UW–Madison say similar in search excerpts (**Search-only**).
- India campus: school scores (Class X/XII) are a required part of the IITM master resume `[IITM-GUIDE]` (**Verified**). Secondary pages say IIM PoRs may include school positions `[INSIDEIIM-SEARCH]` (**Search-only**).
- No source addresses a *post-MBA* candidate listing school-era activities. The only direct guidance (US) is to drop them early (Judgement: school *scores* follow the market flag already in `resume-fit-frameworks.md` §8; school *activities* have no supporting source for this candidate).
- College-era (2019–2023) PoRs for a 2026 MBA graduate are 3–7 years old. The recent-graduate studies above were run on current students' college activities, so they apply to IIT-era PoRs by extension, not directly (Judgement). `resume-fit-frameworks.md` §11 already requires such items to carry their year.

---

## What this means for the rules

Candidate rules, each checkable, each tagged with its evidence strength. They are for the user to decide on; no skill has been changed.

### (1) Cutting and keeping detail inside a bullet

| # | Candidate rule | Check | Evidence |
| --- | --- | --- | --- |
| D1 | **Qualifier test.** A phrase is a truth qualifier if deleting it widens the claim's scope, role, certainty or precision ("about", "~", "as one of two interns", "with the director's confirmation", "for EV-charger OEMs"). Truth qualifiers stay in every build. | Delete the phrase and re-read. If the bullet now claims more than the Fact, the phrase stays. | Strong: CareerBuilder 2014 (embellished responsibilities 55%, 51% auto-dismiss), Henle et al. definition, IITM no-rounding rule, Harvard "quantify and qualify". Supports the job seeker's split. |
| D2 | **Enumeration test.** A list of three or more parallel attributes, sub-steps or tools that fails D1 is a detail list. Keep at most one item (the one the Job's requirements name) and move the rest to the Skills line or the interview Story card. | Count comma-separated parallel items. If ≥3 and D1 passes on deletion, trim. | Moderate: Ladders 2012 ("detail and explanatory copy became filler") and 2018 ("long sentences", "cram", keyword stuffing), CareerBuilder long paragraphs 25%; presenter's-paradox averaging. No study tested lists directly. |
| D3 | **Specificity survives.** One number, scale, result or named tool that makes the bullet checkable is not a detail list, and stays. | Each kept bullet has at least one checkable anchor, or the build logs why not. | Moderate: Wingate 2025 (more detail and clarity → more interviews), CareerBuilder 34% "no quantifiable results", Levitt 2019 achievements, MIT's Tableau example. |
| D4 | **Cut a bullet, not a qualifier.** When space is short, drop the weakest whole bullet before shortening any bullet past D1. (Already rule 5 in `resume-fit-frameworks.md`; this adds evidence.) | No build shows a D1 phrase removed while a lower-relevance bullet survives. | Strong for the honesty side (D1 sources); moderate for "weak bullets detract" (Wisconsin MBA, presenter's paradox). |
| D5 | **Bullet count.** 3–4 for the trainee role, 2–3 for the internship; a bullet with no requirement match and no result goes first. | Count per Entry. | Weak: Folk numbers (Job Bank, Wisconsin, Extern); no outcome study. |

### (2) Leftover space: fill it or leave it white

| # | Candidate rule | Check | Evidence |
| --- | --- | --- | --- |
| W1 | **Retire the percentage.** Replace "~40–50% white space / under ~40% content thin" with the readability floors the institutions do state: margins ≥ 0.5in, type ≥ 10pt, text blocks ≤ 6 lines, visible gaps between Sections. | These are measurable from the PDF and `template.tex`. | Rule removal: Folk (untraceable, contradictory, unmeasurable). Floors: Verified (MIT, WashU). |
| W2 | **Content earns space by passing a bar, not by filling one.** An item goes into leftover space only if it (a) maps to a Job requirement or is an Outlier recognition (ADR 0003), and (b) is at least as strong as the weakest item already on the page. Otherwise leave the space white. | For each backfill item, name the requirement or recognition and the weaker item it beats. | Moderate: presenter's paradox (Verified abstracts), Wisconsin "every weak bullet can detract", Ladders "don't cram". No resume-specific fill study exists either way. |
| W3 | **Backfill order for this candidate.** (1) a PoR or leadership item with a stated scale, relevant items first; (2) academic distinctions that pass the market flag (IIT/IIM honours; CAT percentile/JEE rank on `india_campus`/`india_lateral` builds); (3) Skills entries backed by a Fact. | Order in the Selection JSON follows this list. | Moderate for (1): NACE 3.6/3.5, Nemanick & Clark, Cole 2003/2007 (all recent-graduate). Weak to moderate for (2): IITM Verified for India; test scores conditional in Wisconsin MBA; GPA the weakest NACE tiebreaker. Judgement for (3). |
| W4 | **School-era activities stay off**; school *scores* follow the market flag. | No pre-college activity in any build; Class X/XII only on India builds. | Moderate: Richmond, MIT, Harvard (US drop-early norm), IITM (India keeps scores). No source in favour of school activities for a post-MBA candidate. |
| W5 | **Report sparse pages, don't pad them.** If the page looks sparse after W2–W3, report it to the user with the items W2 rejected and why, and let the user choose between white space and a weaker item. | The build log lists rejected backfill candidates. | Judgement: the penalty for a sparse page is unmeasured (§2.2), so this is the user's call, not the agent's. |

## Open uncertainties

- Wingate et al. (2025) is the most relevant study, but I read only its abstract. How "detail" was coded (length vs specificity) decides whether it supports D2 or cuts against it. The full text (Wiley, SSRN) returned 403 or bot-check pages. Worth reading if the user can open it.
- No study compared a partly filled one-page resume with a full one. §2.2 is "no evidence of a penalty", not "evidence of no penalty".
- Every recruiter study here is US, Canadian or Taiwanese. No peer-reviewed study of Indian recruiters' resume screening was found. India norms rest on the IITM guidelines (Verified) and IIM community pages (Secondary). No IIM Udaipur document was found (same gap as `resume-fit-frameworks.md` §12).
- Ladders reports are vendor studies with ~30 recruiters and a commercial interest in rewriting, not peer-reviewed. The 2018 sample size comes from press coverage, not the PDF text I read.
- Thoms 1999, Knouse 1994 and the Cole 2007 "one strong factor beats three" point reached me only through Levitt 2019's literature review (Secondary). I did not include the Cole 2007 claim in the rules for that reason.
- Presenter's-paradox and verifiability-approach findings are from consumer and forensic research. Applying them to resumes is an inference.

---

## Sources

Primary or institutional (fetched and read unless marked):

- `[LADDERS-2018]` Ladders, Eye-Tracking Study 2018 (PDF; read via Wayback snapshot 2020-05-08, live URL returned a bot-check page): https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf, snapshot https://web.archive.org/web/20200508105955/https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf
- `[LADDERS-2012]` TheLadders, Keeping an eye on recruiter behavior (2012; copy hosted by Boston University): https://www.bu.edu/com/files/2018/10/TheLadders-EyeTracking-StudyC2.pdf
- `[WINGATE]` Wingate, Robie, Powell & Bourdage (2025), The Signals That Matter: Resumes, Cover Letters, and Success on the Job Search, *Int. J. Selection and Assessment*, doi:10.1111/ijsa.70022 (abstract via OpenAlex; full text 403): https://onlinelibrary.wiley.com/doi/10.1111/ijsa.70022
- `[LEVITT]` Levitt, Lindner & Huh (2019), Résumé factors that predict candidate selection for interviews, *International Leadership Journal* 11(3) 114–125 (full text): https://www.workplacegroup.com/wp-content/uploads/2019/10/ILJ-Fall-2019-Resume-Factors-Predicting-Interviews.pdf
- `[WEAVER]` Weaver, Garcia & Schwarz (2012), The Presenter's Paradox, *Journal of Consumer Research*, doi:10.1086/664497 (abstract via OpenAlex)
- `[CONNELLY]` Connelly, Ketchen & Zhou (2023), The Presenter's Paradox: More Is Not Always Better, *Journal of Management*, doi:10.1177/01492063231155982 (abstract via OpenAlex)
- `[PENAMARIN]` Peña-Marín & Wu (2019), Disconfirming Expectations: Incorrect Imprecise (vs. Precise) Estimates Increase Source Trustworthiness and Consumer Loyalty, *Journal of Consumer Psychology*, doi:10.1002/jcpy.1117 (abstract via OpenAlex)
- `[NAHARI]` Nahari, Vrij & Fisher (2014), The Verifiability Approach: Countermeasures Facilitate its Ability to Discriminate Between Truths and Lies, *Applied Cognitive Psychology*, doi:10.1002/acp.2974 (abstract via OpenAlex)
- `[VERSCHUERE]` Verschuere et al. (2021), preregistered direct replication of Nahari, Vrij & Fisher (2014b), *Applied Cognitive Psychology*, doi:10.1002/acp.3769 (abstract via OpenAlex)
- `[NEMANICK]` Nemanick & Clark (2002), The Differential Effects of Extracurricular Activities on Attributions in Résumé Evaluation, *Int. J. Selection and Assessment*, doi:10.1111/1468-2389.00210 (abstract via OpenAlex)
- `[COLE-2007]` Cole, Rubin, Feild & Giles (2007), Recruiters' Perceptions and Use of Applicant Résumé Information: Screening the Recent Graduate, *Applied Psychology* 56:319–343, doi:10.1111/j.1464-0597.2007.00288.x (abstract via OpenAlex)
- `[COLE-2003]` Cole, Feild & Giles (2003), What Can We Uncover about Applicants Based on Their Resumes? A Field Study, *Applied HRM Research* 8(2) 51–62 (full text): https://citeseerx.ist.psu.edu/document?doi=c837c8accab14d9d348d33f414432b4709f25dc0&repid=rep1&type=pdf
- `[HENLE]` Henle, Dineen & Duffy (2019), Assessing Intentional Resume Deception: Development and Nomological Network of a Resume Fraud Measure, *Journal of Business and Psychology* 34(1) 87–106, doi:10.1007/s10869-017-9527-4 (metadata only; abstract elided)
- `[PURDUE]` Purdue Krannert, Measuring intentional resume deception among job seekers (definitions of fabrication, embellishment, omission): https://business.purdue.edu/news/features/?research=5135
- `[CB-2014]` CareerBuilder / PR Newswire, Fifty-eight Percent of Employers Have Caught a Lie on a Resume (2014): https://www.prnewswire.com/news-releases/fifty-eight-percent-of-employers-have-caught-a-lie-on-a-resume-according-to-a-new-careerbuilder-survey-270277731.html
- `[CB-2017]` CareerBuilder / PR Newswire, 75% of HR Managers Have Caught a Lie on a Resume (2017): https://www.prnewswire.com/news-releases/75-of-hr-managers-have-caught-a-lie-on-a-resume-according-to-a-new-careerbuilder-survey-300517331.html
- `[CB-2018]` CareerBuilder / PR Newswire, Employers Share Their Most Outrageous Resume Mistakes and Instant Deal Breakers (2018): https://www.prnewswire.com/news-releases/employers-share-their-most-outrageous-resume-mistakes-and-instant-deal-breakers-in-a-new-careerbuilder-study-300701888.html
- `[NACE-2022]` NACE, Internship Experience the Most Influential Factor in Tough Hiring Decisions (Job Outlook 2022): https://www.naceweb.org/talent-acquisition/candidate-selection/internship-experience-the-most-influential-factor-in-tough-hiring-decisions
- `[NACE-2025]` NACE, What Are Employers Looking for When Reviewing College Students' Resumes? (Job Outlook 2025; attributes, no tiebreaker data): https://www.naceweb.org/talent-acquisition/candidate-selection/what-are-employers-looking-for-when-reviewing-college-students-resumes
- `[NACE-2026]` NACE, The High-Impact Skills College Students Should Showcase on Their Resumes (Job Outlook 2026 Spring Update): https://www.naceweb.org/about-us/press/2026/the-high-impact-skills-college-students-should-showcase-on-their-resumes
- `[IITM-GUIDE]` IIT Madras, Resume Guidelines, Internship Season 2025–26 (PDF, text extracted with pdftotext): https://internship.iitm.ac.in/downloads/Internship_Resume_Guidelines_2025-26.pdf
- `[MIT-CHECK]` MIT CAPD, Resume checklist: https://capd.mit.edu/resources/resume-checklist/
- `[MIT-TOOLKIT]` MIT CAPD, Career toolkit: Crafting an effective resume: https://capd.mit.edu/resources/career-toolkit-crafting-an-effective-resume/
- `[HARV]` Harvard FAS Mignone Center, Guide to creating a strong resume: https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/
- `[WASHU]` WashU Center for Career Engagement, White Space in Your Resume (2025-03-18): https://careers.washu.edu/blog/2025/03/18/white-space-in-your-resume-best-practices-examples/
- `[RICHMOND]` University of Richmond Career Services, Step-by-step resume guide: https://careerservices.richmond.edu/resources/how-to-make-a-resume/
- `[WISC-MBA]` Wisconsin School of Business, MBA Career Management Résumé Guide (PDF): https://business.wisc.edu/wp-content/uploads/2021/07/wisconsin-mba-resume-guide.pdf

Secondary (fetched; practitioner or relayed, not the owner of the finding):

- `[CV4ME]` CV4ME, Resume White Space and Margins: Formatting Guide (2026-04-06): https://cv4me.pro/blog/resume-white-space-margins-guide
- `[CRUIT]` Cruit, Resume White Space Rules (2026-03-02): https://www.askcruit.com/resume/design/resume-white-space
- `[CAREERFLOW]` Careerflow, Is Too Much Space on a Resume Bad?: https://www.careerflow.ai/blog/too-much-space-on-resume
- `[EXTERN]` Extern, How Many Bullet Points Per Job on Resume?: https://www.extern.com/post/resume-bullet-points-guide
- `[INSIDEIIM]` InsideIIM, The pathway to writing a compelling resume (as cited in `resume-fit-frameworks.md`): https://insideiim.com/the-pathway-to-writing-a-compelling-resume-1

Search-only (excerpt seen, page not fetched or not confirmed):

- `[THOMS-SEARCH]` Thoms, McMasters, Roberts & Dombkowski (1999), Resume Characteristics as Predictors of an Invitation to Interview, *J. Business and Psychology* 13:339–356 (Springer login wall; abstract elided in OpenAlex/Semantic Scholar): https://link.springer.com/article/10.1023/A:1022974232557
- `[SCHINDLER-SEARCH]` Schindler & Yalch (2006), It Seems Factual, But Is It? Effects of Using Sharp versus Round Numbers in Advertising Claims, *Advances in Consumer Research*: https://www.researchgate.net/publication/279544736
- `[HRDIVE-SEARCH]` HR Dive, Eye tracking study shows recruiters look at resumes for 7 seconds (2018; source of the "30 recruiters" figure for 2018): https://www.hrdive.com/news/eye-tracking-study-shows-recruiters-look-at-resumes-for-7-seconds/541582/
- `[NACE-GPA-SEARCH]` NACE, GPA screening at 38.3% of employers (search excerpt, page not fetched): https://www.naceweb.org/about-us/press/9f2803b3-d485-4591-a5eb-b1609e85fe65
- `[IIM-VERIFY-SEARCH]` IIM CV-point verification (participants and footfall per point), via Shiksha / Collvera search excerpts: https://ask.shiksha.com/how-are-cv-points-calculated-at-iims-for-summer-placements-qna-4316849
- `[INSIDEIIM-SEARCH]` IIM PoRs may include school positions, via search excerpt of InsideIIM and similar pages
- `[WS-SEARCH]` White-space percentage variants (70–75% content, 70–85% content), the "Resume Genius survey (2024)" figure, and the "barely fills half a page" claim, from search excerpts of resume-builder pages (1template.io, resumewriting.net, resumeworded.com and others)

Not reachable or checked and found silent:

- Oxford Careers Service CV page: 403.
- TheLadders live 2018 PDF: bot-check page (read via Wayback instead).
- Wingate et al. full text on Wiley and SSRN: 403 or bot-check.
- The exact repo phrase "may cause recruiters to question your experience": no page found containing it.
