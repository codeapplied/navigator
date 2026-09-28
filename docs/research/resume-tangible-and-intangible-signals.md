# Research: tangible and intangible signals on a one-page early-career Resume (GTM Engineer / GTM Ops / RevOps)

Sources retrieved 2026-09-28, for a one-page Resume (MBA IIM Udaipur 2026, B.Tech/M.Tech IIT Madras 2023), applying in India and internationally to GTM Engineer / GTM Ops / RevOps / SDR-adjacent roles.

**Builds on, does not repeat:** ADR 0002 (protects a character-signaling entry when its tagged trait matches the target role's culture, with a one-clause gloss); ADR 0003 (a bounded outlier tier admits an entry with a singular named external recognition, strictly backfill); `docs/research/resume-density-and-white-space.md` §2 and rules W2–W5 (what earns leftover space, the NACE 2022 tiebreaker table, the India-keeps-PoRs-and-scores vs. US-drops-school-era-by-year-5 finding, W4's "school-era activities stay off"); `docs/research/resume-fit-frameworks.md` (requirement mapping, verb ceiling, Number lock, term-reuse test); `docs/research/resume-self-assessment-steering.md` (the OPM competency-based self-report shape — rating plus the accomplishments that evidence it — and its S1–S4 strength-ordering rules, a different S-series from the one this file adds at the end).

**Confidence tags**, same scale as the files above:

- **Verified**: I fetched the page (or a paper's abstract on an author/repository-hosted copy) and the claim is on it.
- **Search-only**: seen only in a search-engine's summary of a page I could not open (paywall, 403, cookie wall).
- **Secondary**: a coach, vendor, community or media page, or a paper relaying another paper's finding, not the study itself.
- **Folk**: widely repeated, no primary source found.
- **Judgement**: my synthesis from the sources plus this project's Facts and rules. Not a sourced claim.

---

## Bottom line

1. **The traits with the strongest evidence are general employability traits, not GTM-specific ones**, and GTM/RevOps-specific guidance converges on a subset of them. NACE's Job Outlook 2025 survey (237 employers, **Verified**, fetched) ranks problem-solving (~90%), teamwork (~80%), written communication, initiative, strong work ethic, technical skills (all 70%+), verbal communication, flexibility/adaptability and analytical/quantitative skills (all >66%) as what employers look for on a resume. Role-specific sources (a RevOps VP's practitioner post, Clay's own hiring criteria, aggregated SDR-hiring blogs) name a shorter, overlapping list: ownership/bias-to-action, curiosity, resilience/grit, coachability, collaboration, customer-centricity. The overlap across both tiers is initiative/ownership, communication/collaboration and problem-solving.
2. **A leadership position or election raises perceived employability largely on its own, independent of the activity's relevance to the job.** Nemanick & Clark (2002, peer-reviewed, 219 raters, **Verified**): holding a leadership position had a main effect on perceived qualification, and "the relevance of the activity did not matter for those in leadership positions." Cole et al. (2003, peer-reviewed, 321 real applicants, **Verified**): "elected offices held" correlated with extraversion and lower neuroticism — a trait match for people-facing GTM/RevOps roles specifically. This is the single strongest piece of evidence for why an unrelated leadership entry can still earn its place (it supports ADR 0002's gate from the recruiter-perception side, not just the applicant-motive side ADR 0002 cited).
3. **What separates a credible non-work entry from padding, where evidence exists, is applied delivery, not membership.** Stout & Olson-Buchanan (2019, 152 recruiters, **Search-only**: I could read only the search engine's summary of the paywalled paper) found recruiters rated "applied experiences" (internships, mentoring, study abroad) more favorably than non-Greek organization membership on technical skills, interpersonal skills, employability and personal impression. A named role with a deliverable (organized an event, built a robot) sits closer to "applied experience" than "was a member of."
4. **Recruiters do try to read personality off a resume, but their own reading is weak — which cuts toward evidence over adjectives, not toward giving up on signaling.** Cole, Feild, Giles & Harris (2009, 244 recruiters, **Search-only**, search-summary only) found recruiters' personality inferences from resumes had low interrater reliability and, checked against applicants' real Big Five scores, no validity except possibly for extraversion and openness. A recruiter's read of "leadership" or "initiative" from a bare label is unreliable; a read anchored to a concrete, named, scaled action is the more defensible bet, though no study tested labeled-vs-evidenced trait claims head to head.
5. **Age of the activity has no primary-source answer for a post-MBA candidate, in either market, and the two markets differ in what they do have.** For the US/international side, only uncited coach blogs give a number (drop after ~5 years post-grad, with a relevance/no-other-experience/ongoing-involvement exception; **Secondary/Folk**). For India, IIT Madras's and IIM community resume structures keep a standing Positions-of-Responsibility bucket that is not filtered by year (**Secondary**, from IITM's guidelines and InsideIIM/community templates); nothing found states or implies a cutoff. `resume-density-and-white-space.md` already settled the one piece that *is* sourced: pre-college (school-era) activities have no source in favor for a post-MBA candidate (W4) — that gate is about school vs. college, not about years elapsed since college.
6. **"Reverse engineering" is a career-coaching term with no peer-reviewed study behind it** (Secondary/Folk, LinkedIn posts, vendor blogs). The one part of it that *is* evidenced, on the employer's own side, is the competency-based self-report / accomplishment-record shape already Verified in `resume-self-assessment-steering.md`: name the competency, then supply the accomplishment that evidences it. Section 3 below runs that shape backward from a GTM Engineer's named traits to an entry and its wording — it is this project's construction, not a cited method.
7. **"List hard skills, demonstrate soft skills" is a widely repeated coaching rule with no primary study behind it either way** (**Secondary/Folk** across every resume-builder page found). The one relevant peer-reviewed data point (Cole et al. 2009, point 4 above) supports the logic — an unaided trait-label is weakly perceived — but no study measured a resume's tangible/intangible word-count ratio against an outcome. Mark this Folk, per the instruction to mark where no evidence exists.

---

## 1. Which intangible traits recruiters look for, for GTM Engineer / GTM Ops / RevOps / SDR-adjacent early-career roles

### 1.1 General employer surveys (broadest samples, not role-specific)

| Trait | Evidence | Tag |
| --- | --- | --- |
| Problem-solving | NACE Job Outlook 2025 (237 respondents: 162 NACE employer members, 75 non-members; fielded Aug 5–Sep 16, 2024): ~90% of employers seek it on a resume `[NACE-2025]` | **Verified**, fetched |
| Teamwork | Same survey: ~80% `[NACE-2025]` | **Verified** |
| Written communication, initiative, strong work ethic, technical skills | Same survey: each 70%+ `[NACE-2025]` | **Verified** |
| Verbal communication, flexibility/adaptability, analytical/quantitative skills | Same survey: each >66% `[NACE-2025]` | **Verified** |
| Leadership (as a resume tiebreaker) | NACE Job Outlook 2022 (157 employers), rated 3.6/5 as a tiebreaker, above high GPA (3.1) `[NACE-2022]` (already Verified in `resume-density-and-white-space.md` §2.3; not re-fetched this session) | **Verified**, reused |
| Extracurricular activities (as a tiebreaker) | Same 2022 survey: 3.5/5 `[NACE-2022]` | **Verified**, reused |

NACE also defines Leadership formally as "Recognize and capitalize on personal and team strengths to achieve organizational goals" and Teamwork as "Build and maintain collaborative relationships to work effectively toward common goals" among its eight Career Readiness Competencies `[NACE-PDF]` (already Verified in `resume-self-assessment-steering.md`).

**Limit.** None of this is GTM/RevOps-specific. It is the floor every early-career candidate is measured against, in any function.

### 1.2 Role-specific sources: RevOps / GTM Ops

| Trait | Source | Tag |
| --- | --- | --- |
| Empathy, resilience, "mindset" (going past the obvious question), bias to action, problem-solving — named as outweighing narrow tool experience for early-career RevOps hires | RevOps Co-op Weekly #78, quoting Matt Gould (VP Sales/CS/Ops, Hatch): "If you've never really failed, have you ever really succeeded?"; technical knowledge has "a half-life of about two-and-a-half years" `[REVOPS-COOP]` | **Verified**, fetched (one practitioner's named opinion, not a survey) |
| Collaboration/cross-functional translation | Aggregated RevOps-hiring blogs: "76% of job descriptions list collaborative skills as the top requirement"; "someone who can influence without authority and translate between departments that speak different languages" `[REVOPS-HIRING-SEARCH]` | **Search-only**, uncited in the summaries themselves |
| Customer-centricity, "Business IQ" combined with "EQ" | Same aggregation `[REVOPS-HIRING-SEARCH]` | **Search-only** |
| For a candidate with no RevOps title yet: "a documented example of a problem you solved... real problem-solving evidence beats a resume line every time" | RevOps Careers 2026 guide, via search summary `[REVOPS-CAREER-SEARCH]` | **Search-only** |

### 1.3 Role-specific sources: GTM Engineer (Clay, the company that popularized the title)

Ownership, curiosity ("approaching every go-to-market puzzle like detectives"), learning ability, attention to detail, systematic problem-solving and clear communication are named as what Clay looks for in its own GTM engineering hires `[CLAY-SEARCH]`. **Search-only** (search-engine summary of Clay's own blog/careers content, not independently fetched); also a single company's stated preference, not a survey.

### 1.4 Role-specific sources: SDR-adjacent

Coachability, grit/resilience under rejection, intellectual curiosity, and "genuine interest in understanding customer problems" recur across SDR-hiring blogs (SDR Huddle, Markempa, Testlify, entr-tech) `[SDR-SEARCH]`. **Secondary/Folk**: these are practitioner blogs with no cited data, aggregated by a search engine, not fetched and confirmed individually. Ranked lowest of the four tiers here for that reason, despite being the closest role match to the job seeker's own target.

### 1.5 Peer-reviewed resume-screening studies, general population but directly on trait inference

- **Cole, Feild & Giles (2003)**, 321 real applicants (already Verified in `resume-fit-frameworks.md`'s companion file): "elected offices held" correlated with extraversion and lower neuroticism `[COLE-2003]`. Extraversion is a documented predictor of sales performance in the wider I-O literature (not re-verified this session; flagged as a plausible but unchecked link — **Judgement**).
- **Cole, Rubin, Feild & Giles (2007)**, 244 recruiters, 122 real graduate resumes: academic qualifications, work experience and extracurricular activities "interacted to predict" perceived employability, i.e., none of the three works alone `[COLE-2007]` (**Verified**, abstract, already in `resume-density-and-white-space.md`).
- **Cole, Feild, Giles & Harris (2009)**, "Do Paper People Have a Personality?", 244 recruiters: recruiters' personality inferences from resumes had low interrater reliability, and when checked against applicants' actual Big Five scores, the inferences had no validity except possibly for extraversion and openness `[COLE-2009]` (**Search-only**: full text is paywalled; this is a search engine's summary of the abstract, consistent across three independent search hits).

### 1.6 Ranking by evidence strength

1. NACE surveys (1.1) — largest samples, employer-reported, directly Verified, but generic across all majors/functions.
2. Peer-reviewed resume-screening studies (1.5, and Nemanick & Clark in §2) — smaller samples, but experimentally controlled and Verified (except Cole 2009, Search-only).
3. Named practitioner opinion for RevOps and GTM Engineer (1.2, 1.3) — on-topic and current, but single-source or uncited aggregations.
4. Aggregated SDR-hiring blog folklore (1.4) — closest role match, weakest evidentiary tier.

---

## 2. How recruiters read non-work entries; credible vs. padding; does age matter

### 2.1 The signaling frame, and what it actually covers

Roulin & Bangerter's paper on extracurricular activities in young applicants' résumés (2012/2013, *International Journal of Psychology*) frames ECAs within signaling theory: young applicants with similar credentials and thin work histories use ECAs to communicate knowledge, skills, abilities and other characteristics they can't otherwise show. Its own empirical contribution, however, is about applicant **motives** — why students join activities — not about how recruiters read the résumé afterward: surveying 197 students, it found ECA involvement is mostly internally motivated, but external ("résumé-building") motivation is stronger for activities begun closer to job-market entry, for volunteering (vs. sports or arts), and for leadership positions `[ROULIN-2013]` (**Verified**, abstract read on a Swiss institutional repository copy, sonar.ch). ADR 0002 cites this paper for the signaling-theory framing, which the paper does carry in its introduction; its measured result is narrower than "recruiters credit ECAs as signals" and belongs on the applicant side of the transaction, not the recruiter side. The recruiter-side evidence is Nemanick & Clark, Cole et al., and Stout & Olson-Buchanan below.

### 2.2 What actually predicts a favorable recruiter read

- **Leadership, mostly independent of relevance.** Nemanick & Clark (2002; 219 raters, 24 fictitious resumes; **Verified**, already in `resume-density-and-white-space.md`): main effects for number of activities, for holding a leadership position, and for relevance; "the relevance of the activity did not matter for those in leadership positions" `[NEMANICK]`.
- **Applied delivery beats membership.** Stout & Olson-Buchanan (2019; 152 recruiters, three categories of college resume items: Greek organizations, non-Greek organizations, "applied experiences" — internships, mentoring, study abroad): applied experiences were rated more favorably than non-Greek organization involvement on technical skills, interpersonal skills, overall employability and personal impression `[STOUT]` (**Search-only**). A role with a deliverable and a named scope reads closer to "applied experience" than a membership line.
- **Election as a specific, checkable signal.** Cole et al. (2003; **Verified**): elected offices correlated with extraversion and lower neuroticism, in real applicants' real resumes, not fictitious vignettes.
- **Cultural mismatch is the risk on the other side.** Rivera (2012, *American Sociological Review*, 120 interviews with elite-firm recruiters; **Search-only** this session — the primary PDF returned only its font/metadata layer to my fetch tool, so I have only the search engine's summary, itself consistent with ADR 0002's characterization): evaluators read candidates partly through a firm's own "personality" (contrasting "sporty"/"fratty" against "egghead"/"intellectual," "white-shoe"/"country club" against "gruff"/"scrappy"), so an activity unfamiliar to or coded wrong for the evaluator's own culture can read as poor fit rather than a neutral signal. This is the finding ADR 0002 already weighs against Roulin & Bangerter's signaling frame; nothing found this session changes that balance, only firms it up as Search-only rather than freshly Verified.

### 2.3 Credible vs. padding: four tests the sources support

| Test | What it checks | Support |
| --- | --- | --- |
| **Leadership/selection** | Was the person chosen — elected, appointed sole lead, or holding a named title — rather than a member among many? | Nemanick & Clark (leadership's main effect), Cole 2003 (elected offices) — both **Verified** |
| **Applied delivery** | Did the entry produce something (an event run, a device built, a film made, a role performed) rather than describe attendance or membership? | Stout & Olson-Buchanan (applied experience beats non-Greek membership) — **Search-only** |
| **Scale/recognition** | Does it carry a number (budget, headcount, participants) or a named external recognition (an award, a verified record)? | ADR 0003's own bar (singular named recognition); Nemanick & Clark's "number of activities" main effect — **Verified** |
| **Gloss for the unfamiliar** | Is there a one-clause explanation so a reader outside the activity's own context (a different country, a different institution) isn't left to guess or to mis-code it? | Rivera's cultural-mismatch risk (**Search-only**); ADR 0002's existing gloss requirement, which this reinforces rather than newly grounds |

No source drew a bright line between a credible non-work entry and padding beyond these four; this table is this project's synthesis (**Judgement**) from the findings above, in the same spirit as the "four checks" table in `resume-self-assessment-steering.md` §2.2.

### 2.4 Does the age of the activity matter, and how, India vs. internationally?

- **US/international coaching norm (uncited).** Several resume-builder pages converge on "remove extracurriculars ~5 years after graduation," with an exception when the activity is highly relevant, the person has little other experience, or involvement is ongoing `[AGE-SEARCH]`. No page cites a study; **Secondary/Folk**.
- **India: no cutoff found, structurally.** IIT Madras's resume guidelines keep a standing "Positions of Responsibilities" section with a proof standard, not a recency filter `[IITM-GUIDE]` (**Verified**, already read in `resume-density-and-white-space.md`). IIM-community CV structure keeps the same PoR bucket across "schools, colleges, and organizations" without a stated year limit `[IIM-POR-SEARCH]` (**Secondary/Search-only**). Neither source addresses a candidate two-plus years removed from the activity's institution, because Indian campus resumes are typically built and submitted from inside the same institution the PoR happened at.
- **What is already settled and still governs.** `resume-density-and-white-space.md` W4: school-era (pre-college) activities have no source in favor for a post-MBA candidate; college-era PoRs for this candidate (2019–2023) are 3–7 years old by 2026 and the recent-graduate studies (Nemanick & Clark, Cole et al.) were run on current students' activities, so they apply to IIT-era PoRs "by extension, not directly" (Judgement, already stated there). Nothing found this session narrows that extension further. The 2026 IIM Udaipur election is current by any measure and needs no such extension.
- **No source addresses this specific population** (a 2026 MBA graduate, international and Indian job markets, listing 2016–2025 non-work entries). Both the US 5-year rule and the India no-cutoff structure are Secondary-at-best and were built for different populations (a US new grad with no graduate degree; a same-institution Indian campus candidate). Treat any specific cutoff as **Folk** until a better source appears.

### 2.5 NCC and other unfamiliar-to-outsiders service activities

No peer-reviewed source was found specifically on NCC (India's National Cadet Corps) or military-service credibility with civilian recruiters. Resume-builder pages assert military service "signals... legitimate professional employment with leadership, technical skills"; NCC pages assert similar for "discipline, leadership, and social responsibility" `[NCC-SEARCH]` — both **Folk/Secondary**, uncited, and written by parties with a commercial interest in the reader believing it. The one concrete, transferable finding is the "44% of transitioning service members struggle to convert military experience into civilian terms" statistic `[NCC-SEARCH]` (**Search-only**, source of the statistic itself not traced) — it supports ADR 0002's own gloss requirement (translate into terms a reader without that context can parse) rather than adding new grounds for including or excluding NCC-type entries.

---

## 3. Reverse engineering: trait to entry to wording

No primary or peer-reviewed source uses "reverse engineering" as a named method for resumes; what search turned up is a career-coaching pattern with no data behind it (LinkedIn posts, vendor blogs) `[REVERSE-SEARCH]` (**Secondary/Folk**). The method below is this project's construction (**Judgement**), built only from pieces already Verified elsewhere:

1. **Name the target's traits from its own words, not a borrowed taxonomy.** Use the Job's stated language first (`resume-fit-frameworks.md` §1's requirement extraction); where the Job is silent, use a named competency framework only as a fallback label — NACE's eight Career Readiness Competencies `[NACE-PDF]`, or the role-specific lists in §1.2–1.4 here. This mirrors OPM's own competency-based self-report format: a competency label, then the accomplishments that evidence it, never the reverse `[OPM-ADG]` (already Verified in `resume-self-assessment-steering.md`).
2. **Search entries for evidence against the trait's actual definition, not a vibe.** Check the entry against the four tests in §2.3 (leadership/selection, applied delivery, scale/recognition, gloss-ready) before tagging it with a trait. This is `resume-self-assessment-steering.md`'s Trap T1 (label inflation) applied to non-work entries instead of Facts.
3. **Pick the entry with the strongest evidence, not the most recent or most flattering one.** Nemanick & Clark's finding that leadership transcends relevance (§2.2) means a strong, dated, unrelated leadership entry can outrank a weaker, on-topic one; this is a call the four tests make, not a preference.
4. **Word it trait-first, matching the entry's admission gate.** An entry admitted under ADR 0002 (culturally-matched trait) or ADR 0003 (singular recognition) is exempt from XYZ/quantified-metric bullet treatment — the activity's own reputation carries the signal (ADR 0002's existing consequence). Word order: the trait-bearing action verb first (bounded by the Number lock and verb ceiling already in `resume-fit-frameworks.md`), then a one-clause gloss if the activity is unfamiliar outside its own context, then the scale or recognition number, verbatim.
5. **Decide one-line vs. full bullet by what the entry answers, not by its emotional weight.** An entry that answers a stated Job requirement gets the full PAR/XYZ bullet treatment (`resume-fit-frameworks.md` §3); a character-signaling entry that answers no requirement, admitted only via ADR 0002 or 0003, gets the one-line treatment ADR 0002 already prescribes.

### Worked example: the five entries, for a GTM Engineer target

The target traits used below come from §1: ownership/initiative, curiosity, systematic problem-solving, collaboration/communication, and (from the general NACE tier) leadership and teamwork. Dates for entries 2 and 4 relative to IIT Madras enrollment are **unconfirmed** — flagged, not assumed, per this project's own rule on unconfirmed facts.

| Entry | Include for a GTM Engineer target? | Trait it would carry | Admission gate | Draft one-line wording |
| --- | --- | --- | --- | --- |
| **Cultural Core organizer**, IIT Madras research-festival closing cultural day, 2019 (150 performers, ~₹3L budget, infra/marketing/sponsorship sub-teams under one reporting line, Red Bull in-kind sponsor, layout redesign cut costs) | **Yes** | Ownership/leadership (built and led three sub-teams under one reporting line) and initiative (secured a named in-kind sponsor); both are in §1's top tier (NACE Leadership, Clay's "ownership," Pavilion's "bias to action") | ADR 0002 (trait match) — Nemanick & Clark's leadership-transcends-relevance finding is the strongest support for keeping it despite having no GTM connection | "Sole organizer, 150-performer closing cultural day, IIT Madras's week-long research festival (2019) — led infra/marketing/sponsorship sub-teams, ~₹3L allocated budget, secured Red Bull as in-kind sponsor" (Number lock: keep "~", "150", "~₹3L" verbatim) |
| **Swachh Bharat robot**, one of 45 robots, 270-student event, Asia Book of Records, provisional certificate (2017, enrollment-relative date unconfirmed) | **Backfill only, lowest priority** | No strong GTM-relevant trait: this is hands-on hardware build, not CRM/API/data work or a people-facing trait. Does not clear ADR 0002's trait-match gate for this target. | ADR 0003 only (singular named external recognition — the Asia Book of Records adjudication is the qualifying fact, not the robot-building itself) | "Built one of 45 robots in a 270-student Swachh Bharat event adjudicated by Asia Book of Records (2017, provisional certificate)" — gloss "adjudicated by Asia Book of Records" is required for a reader who has never heard of it; do not round "270" or drop "provisional" |
| **NCC Airwing cadet**, one year, no dates given | **No** | Candidate traits (discipline, service) fail the leadership/selection and applied-delivery tests in §2.3: no PoR, no election, no named deliverable, no scale, in the single year given | Neither gate: not a trait match under ADR 0002 (nothing to point to beyond membership) and not a singular recognition under ADR 0003 | Not a Resume line. Keep as interview-prep material (a Story card) per the "opinion-only" path in `resume-self-assessment-steering.md` §2.3 — it is a true fact, but one year of membership with no PoR is the padding case §2.3's tests are built to catch |
| **Short science film**, creative direction, NSS Film Fest 2016 finalist | **No, provisionally** | Creativity/initiative is a real signal (Roulin & Bangerter's finding that artistic activities develop creativity is about applicant motive, not recruiter reading, but the activity type itself doesn't map to any trait in §1's GTM/RevOps tiers) | Likely excluded before the gate question even arises: if 2016 predates IIT Madras enrollment (**unconfirmed** — confirm before deciding), W4 in `resume-density-and-white-space.md` already excludes school-era activities, no source found in favor for a post-MBA candidate | If confirmed college-era, not school-era: "Creative direction, short science film, finalist at NSS Film Fest (2016)" — but even then, weakest fit of the five for this specific target's traits; would need the trait-match gate re-argued, e.g., for a marketing/brand-adjacent GTM role instead |
| **Elected Subject Representative**, MBA peers, IIM Udaipur | **Yes** | Peer-selected leadership and cross-functional communication — matches the collaboration/"translate between departments" trait RevOps sources name (§1.2), and Cole et al. (2003)'s finding that elected offices correlate with extraversion, relevant to a people-facing GTM/RevOps role | ADR 0002 (trait match) — strongest of the five on the selection test in §2.3 (peer election, not self-appointment) and the most recent | "Elected Subject Representative by MBA peers, IIM Udaipur (2025–26)" — add one clause on scope only if a stored Fact supports it (e.g., what was represented, to whom); do not invent one |

---

## 4. Balance of tangible vs. intangible content

- **No study measured a tangible/intangible ratio against an outcome.** Every "X% hard skills, Y% soft-skills-through-evidence" rule found is a resume-builder blog with no citation `[BALANCE-SEARCH]`. **Folk**, marked as such per this file's brief.
- **The one relevant peer-reviewed finding cuts toward evidence over labels, not toward a ratio.** Cole et al. (2009)'s finding that recruiters' own unaided personality reads from a resume are largely invalid (§1.5) is consistent with "demonstrate, don't declare," but the study tested trait inference from ordinary resume content, not a controlled comparison of labeled traits vs. evidenced ones. Applying it to the labeled-vs-evidenced question is this project's inference (**Judgement**), not the study's own finding.
- **Traits inside work bullets vs. a separate section: no controlled study found either way.** The repeated coaching advice — list hard skills in a Skills section, prove soft skills through bullets, avoid a standalone "hard worker"/"team player" line — appears across many resume-builder pages with no citation `[BALANCE-SEARCH]` (**Folk**). It is consistent with, but not proven by, Ladders 2018's warning against "keyword stuffing" (already Verified in `resume-density-and-white-space.md`) and with ADR 0002's own choice to carry a trait through a described activity rather than a bare adjective.
- **What this leaves settled vs. open.** Settled by ADR 0002/0003 and the sources in §2: a character-signaling entry earns its place through what it describes (a scaled, selected, delivered activity), never through a trait adjective attached to it. Open, and marked Folk here: whether a one-page resume should target any particular proportion of tangible (numbers, tools, results) vs. intangible (traits shown through activity) content, or any particular count of trait-carrying entries. No source, at any confidence tier, gives a number.

---

## What this means for the rules

These extend ADR 0002 / `resume-density-and-white-space.md`'s W2–W3. They use a fresh **S**-prefix scoped to this file only — distinct from the S1–S4 strength-ordering rules already in `resume-self-assessment-steering.md`. For the user to decide; no skill or ADR has been changed.

| # | Candidate rule | Check | Evidence strength |
| --- | --- | --- | --- |
| S1 | **Leadership/election outranks relevance for a character-signaling entry.** When two non-work entries both clear ADR 0002's cultural-match gate, prefer the one where the person was elected or was the sole/lead role over one where they were a member or team contributor, regardless of which is more topically related to the target role. | Compare `role_in_work` and any election/selection language across candidate entries before ordering. | Moderate-strong: Nemanick & Clark's leadership main effect and Cole 2003's elected-offices finding are both Verified, peer-reviewed, though neither tested GTM/RevOps roles specifically. |
| S2 | **Applied delivery is the credibility floor for a non-work entry; bare membership is not enough on its own.** An entry needs a named deliverable, scope, or outcome (an event run, a device built, a role performed, a title held) to pass ADR 0002's gate; "member of X" with no PoR, scale, or output stays in interview-prep material, not the Resume. | For each candidate entry, name the deliverable. No deliverable, no Resume line. | Moderate: Stout & Olson-Buchanan's applied-experience finding is directly on point but Search-only this session (paywalled); Nemanick & Clark's "number of activities" effect supports it indirectly. |
| S3 | **Gloss every entry that crosses an institutional or national boundary the reader may not share**, one clause, naming what the recognition or activity actually is (already ADR 0002's rule for trait-matched entries; this extends it to ADR 0003 recognitions too, e.g. "adjudicated by Asia Book of Records" or "IIT Madras's week-long research festival"). | Every non-work entry has a parseable noun phrase a reader outside the candidate's own institution/country could look up or infer. | Moderate: Rivera's cultural-mismatch finding is Search-only this session but consistent with ADR 0002's existing text; the gloss requirement itself is already adopted, this just widens its scope to ADR 0003 entries. |
| S4 | **No flat age cutoff for a college-era (not school-era) non-work entry, for this candidate, in either market.** Neither the US "~5 years" coaching norm nor an India norm (none found) is sourced strongly enough to override S1–S2; use the trait-match (ADR 0002) or singular-recognition (ADR 0003) gate as the actual test, and carry the entry's year per `resume-fit-frameworks.md` §11's existing requirement, instead of dropping it on age alone. | An entry is cut for lack of a gate match, not for being more than N years old, as long as it is not pre-college (W4 already excludes that). | Weak-to-moderate: the age question itself has no primary source in either direction (§2.4); the redirect to the existing gates is this project's synthesis. |
| S5 | **A bare trait adjective ("leadership," "initiative," "team player") attached to a non-work entry adds nothing and should be cut on sight**; the entry's described action is the only thing that should carry the trait. | No non-work entry line contains an unqualified trait noun or adjective standing alone. | Moderate: consistent with Ladders 2018's keyword-stuffing warning (Verified, reused) and Cole et al. (2009)'s finding that recruiters' own resume-based trait reads are weakly valid (Search-only); no study tested labeled-vs-evidenced phrasing directly. |
| S6 | **Report, don't guess, when an entry's date relative to college enrollment is unconfirmed** (this file's own worked example hit this for the 2016 film and 2017 robot). Ask the user or check the record before applying W4's school-era exclusion. | Any non-work entry within ~1 year of a stated enrollment date gets a flag in the build report rather than a silent include/exclude decision. | Judgement: no source needed here; this is a process rule to avoid the mistake this file's own drafting nearly made. |

---

## Open uncertainties

- Cole et al. (2009) and Stout & Olson-Buchanan (2019) — the two most directly relevant recruiter-perception studies for §1.5 and §2.2 — were both read only as search-engine summaries of paywalled pages. Their full text (interrater-reliability numbers, effect sizes for the applied-experience comparison) would sharpen §1 and §2 considerably if the user can access them.
- Rivera (2012)'s PDF did not extract as text through this session's fetch tool (only font/metadata objects came through); the cultural-matching claims here rest on a search-engine summary of the same widely-covered paper ADR 0002 already cites, not a fresh independent read.
- No GTM Engineer or RevOps hiring source was a peer-reviewed study; all four are practitioner blogs, community posts, or a single named VP's opinion. This is a young job title (GTM Engineer, coined by Clay, "205% year-over-year" posting growth per one vendor's estimate `[GTM-SEARCH]`, itself Search-only) — a formal study is unlikely to exist yet.
- No Indian source (IIM or otherwise) addresses a resume age cutoff for non-work entries directly; the "no cutoff found" conclusion in §2.4 is an absence-of-evidence finding, not evidence of no cutoff.
- Whether extraversion (Cole 2003's correlate of elected office) actually predicts performance in a GTM Engineer/RevOps role specifically (as opposed to closing-sales roles, where the I-O literature is more established) was not checked this session — flagged as Judgement in §1.5, not verified.
- The enrollment-year question flagged in S6 and in the worked example (whether the 2016 film and 2017 robot predate IIT Madras enrollment) was not resolved — it needs the job seeker's own record, not a web search.

---

## Sources

Primary or institutional (fetched and read unless marked):

- `[NACE-2025]` NACE, What Are Employers Looking for When Reviewing College Students' Resumes? (Job Outlook 2025; 237 respondents, Aug 5–Sep 16, 2024): https://www.naceweb.org/talent-acquisition/candidate-selection/what-are-employers-looking-for-when-reviewing-college-students-resumes
- `[NACE-2022]` NACE, Internship Experience the Most Influential Factor in Tough Hiring Decisions (Job Outlook 2022; already Verified in `resume-density-and-white-space.md`): https://www.naceweb.org/talent-acquisition/candidate-selection/internship-experience-the-most-influential-factor-in-tough-hiring-decisions
- `[NACE-PDF]` NACE, Career Readiness Competencies (April 2024 PDF; already Verified in `resume-self-assessment-steering.md`): https://www.naceweb.org/docs/default-source/default-document-library/2024/resources/nace-career-readiness-competencies-revised-apr-2024.pdf
- `[OPM-ADG]` US Office of Personnel Management, Assessment Decision Guide (already Verified in `resume-self-assessment-steering.md`): https://www.opm.gov/policy-data-oversight/assessment-and-selection/reference-materials/assessmentdecisionguide.pdf
- `[IITM-GUIDE]` IIT Madras, Resume Guidelines, Internship Season 2025–26 (already Verified in `resume-density-and-white-space.md`): https://internship.iitm.ac.in/downloads/Internship_Resume_Guidelines_2025-26.pdf
- `[ROULIN-2013]` Roulin & Bangerter, Extracurricular activities in young applicants' résumés: what are the motives behind their involvement?, *International Journal of Psychology* (2012/2013) — abstract read on a Swiss institutional repository copy: https://sonar.ch/global/documents/266232
- `[NEMANICK]` Nemanick & Clark (2002), The Differential Effects of Extracurricular Activities on Attributions in Résumé Evaluation, *Int. J. Selection and Assessment* (already Verified in `resume-density-and-white-space.md`)
- `[COLE-2003]` Cole, Feild & Giles (2003), What Can We Uncover about Applicants Based on Their Resumes? A Field Study, *Applied HRM Research* (already Verified in `resume-density-and-white-space.md`)
- `[COLE-2007]` Cole, Rubin, Feild & Giles (2007), Recruiters' Perceptions and Use of Applicant Résumé Information: Screening the Recent Graduate, *Applied Psychology* (already Verified in `resume-density-and-white-space.md`)
- `[REVOPS-COOP]` RevOps Co-op Weekly #78, When it Comes to Hiring, Traits Outweigh Experience (quoting Matt Gould, VP Sales/CS/Ops, Hatch): https://revopscoop.substack.com/p/revops-co-op-weekly-78-when-it-comes

Secondary (fetched or reliably summarized; practitioner, vendor or aggregated, not the study/body itself):

- `[REVOPS-HIRING-SEARCH]` Aggregated RevOps-hiring blogs (RevPartners, Revenue Operations Alliance): https://blog.revpartners.io/en/revops-articles/mastering-revenue-operations-revops-and-hiring-the-right-revops-talent , https://www.revenueoperationsalliance.com/revops-hiring-strategies-for-building-a-powerhouse-team/
- `[REVOPS-CAREER-SEARCH]` RevOps Careers, The 2026 RevOps Career Guide: https://revopscareers.com/blog/the-2026-revops-career-guide-how-to-break-in-move-up-and-get-paid/
- `[CLAY-SEARCH]` Clay, GTM Engineering: What It Is and How to Hire in 2026, and Clay careers page: https://www.clay.com/blog/gtm-engineering , https://www.clay.com/careers
- `[SDR-SEARCH]` Aggregated SDR-hiring blogs: https://sdrhuddle.com/2020/02/16/five-characteristics-to-look-for-when-hiring-sdrs/ , https://www.markempa.com/top-sdr-traits/ , https://testlify.com/guide-to-hiring-a-sdr/ , https://entr-tech.com/qualities-to-screen-for-when-hiring-world-class-sdrs/
- `[IIM-POR-SEARCH]` IIM CV/PoR structure via search summary of InsideIIM and Scribd-hosted IIM CV templates: https://insideiim.com/how-to-build-a-shortlist-ready-resume , https://www.scribd.com/document/729931367/IIM-CV-Template , https://www.superheuristics.com/are-positions-of-responsibility-important-for-mba-placements/
- `[AGE-SEARCH]` Extracurricular-activity age guidance: https://resumeworded.com/blog/extracurriculars-on-resume/ , https://www.mbaandbeyond.com/blog/extracurricular-activities-for-mba-resume-2
- `[NCC-SEARCH]` Military/NCC resume credibility: https://bestmilitaryresume.com/blog/military-resumes/list-military-service-resume-complete-guide-veterans , https://wordscr.com/how-to-add-ncc-in-resume/
- `[REVERSE-SEARCH]` "Reverse engineering" as a resume-writing term: https://www.linkedin.com/posts/trycoachable_unlocking-the-power-of-reverse-engineering-activity-7089225258078982144-BR1v , https://blogs.oracle.com/jobsatoracle/reverse-engineer-your-resume-with-insights-from-our-expert-recruiter
- `[BALANCE-SEARCH]` Hard-skills-list/soft-skills-demonstrate coaching rule: https://www.resumly.ai/blog/designing-a-resume-that-emphasizes-both-hard-skills-and-soft-skills-equally , https://resumeoptimizerpro.com/blog/soft-skills-vs-hard-skills
- `[GTM-SEARCH]` GTM Engineer role growth claim (Bloomberry, via ZoomInfo pipeline blog): https://pipeline.zoominfo.com/sales/gtm-engineer-hype

Search-only (search-engine summary only; page itself returned 403, a cookie wall, or unparseable binary content):

- `[COLE-2009]` Cole, Feild, Giles & Harris (2009), Recruiters' Inferences of Applicant Personality Based on Resume Screening: Do Paper People Have a Personality?, *Journal of Business and Psychology* 24:5–18 — summarized via ResearchGate/Semantic Scholar search results, full text not reached
- `[STOUT]` Stout & Olson-Buchanan (2019), It's All Greek to Me: Recruiters' Perceptions of Résumé Items, *Journal of Career Development* — SAGE page returned 403; summarized via search results
- `[RIVERA-2012]` Rivera (2012), Hiring as Cultural Matching, *American Sociological Review* 77(6) — the Wharton-hosted PDF fetched as binary/font data only, no readable text; summarized via search results (consistent with ADR 0002's existing characterization)

Not reachable or checked and found silent:

- PubMed's Roulin & Bangerter abstract page (cookie-consent wall, no article text)
- SAGE journals (Stout & Olson-Buchanan) and ResearchGate (Cole 2009, Rivera): 403 on direct fetch
- No official Pavilion (community) publication was found stating hiring competencies for RevOps as an organization; `[REVOPS-COOP]` is one member's newsletter post, not a Pavilion institutional document
