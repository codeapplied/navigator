# Research: skills implied by a credential or role, on a Resume and in a skill profile

Researched 2026-11-05 for issue #756. Not yet read by a human against its sources.

Evidence tags, matching `docs/research/resume-bullet-wording-hedges-order-outcomes.md`:

- **[cited: URL]**: I fetched the page myself and the wording is on it (read 2026-11-05).
- **[cited: URL, search-only]**: the claim comes from a search tool's excerpt of that page; I did not open the full page. Held to a lower bar. Almost everything below is this kind, except the AACSB standards, which I fetched.
- **[inference]**: my reasoning from cited facts, not stated by any source.
- **[unverified]**: I could not confirm it either way.

Vendor blogs and resume-builder sites are marked **(secondary, commercially motivated)**.

## Question

How should skills that a person's credentials and roles imply be handled on a Resume and in a skill profile? Example: "give live presentation", which the profile holds at level 4 (O*NET 0-7 scale) from an IIT Madras dual degree (B.Tech + M.Tech), an IIM Udaipur MBA and roles, with no work file of its own. The draft rule says a Skill prints on the Resume only when work (a role or an outcome) backs it; a skill backed by courses alone never prints. The job seeker says a credential and a role imply skills everywhere. Five parts: (1) do recruiters and screening systems credit implied skills, (2) how ESCO and O*NET link occupations and qualifications to skills and whether a taxonomy-implied skill can be claimed, (3) whether accreditation outcomes count as evidence a graduate holds a skill, (4) what resume and recruiting sources recommend, (5) a rule for navigator.

## Short answer

1. **Systems infer; people are not asked to print.** Workday, Eightfold and LinkedIn infer skills from job history, titles and resumes on their own. LinkedIn says its inferred skills are never shown to members or recruiters and are used for ranking. So an implied skill can earn matching credit without being printed. No first-party source says a degree alone makes a system credit a named skill, and I found none for Greenhouse. Lightcast and iCIMS extract skills from text; I found no inference from degrees in their docs.
2. **Taxonomies describe occupations, not people.** ESCO's essential/optional links say what is "usually required" in an occupation. O*NET rates the skill's importance and level an occupation needs, scored by analysts. Neither says a given person holds the skill. A taxonomy-implied skill is a reason to look for evidence, not a claim.
3. **Accreditation outcomes are programme-level.** The Washington Accord graduate attribute WA9 names "make effective presentations". AACSB asks each school to set its own competency goals and measure them; it does not name oral communication in the text I read. Both show a programme is designed to produce the skill, not that this graduate holds it at a level.
4. **Credible advice: skills in bullets, a few verifiable ones in a Skills line.** HBS says each listed skill needs a proof statement among the accomplishments. Several sources call bare soft-skill lists filler.
5. **Recommended rule:** three tiers, below. Print in the Skills line only with own-work evidence. Show through a Bullet or the Summary only with a specific, checkable episode. Everything else counts for matching and gap reports only, marked "implied".

---

## 1. Do recruiters and screening systems credit implied skills?

### 1.1 Systems that infer skills

| System | What the first-party source says | Source |
| --- | --- | --- |
| Workday Skills Cloud | Machine learning "looks at plain text across the platform to infer skills", including "position history, job history, job requisition text fields, feedback, project history, certifications, candidate resumes, learning content titles and descriptions". It also lists "Verifications / leveling: How do I know someone truly has a certain skill and their skill level/strength?" as a separate, open problem. Workday ebook, Apr/Oct 2024. | [cited: https://forms.workday.com/content/dam/web/en-us/documents/ebooks/putting-your-skills-strategy-into-action-ebook-enus.pdf, search-only] |
| Eightfold | Infers "Likely Skills" that "the individual is highly likely to have, but that the individual has not specifically claimed", "frequently ... for a role in which the individual has listed a job title and company, but no further information". Also "Skills to Validate": claimed but not confirmable from similar profiles. Blog dated 2019-12-23; the product page (2022-10-28) says it infers skills from "education, on-the-job experience, gigs, projects". | [cited: https://eightfold.ai/blog/trust-but-validate, search-only]; [cited: https://eightfold.ai/solutions/skills-intelligence, search-only] |
| LinkedIn Skills Graph | A LinkedIn Director of Engineering (podcast transcript, 2023-12-13) says implicit and inferred skills "are never explicitly visible to anybody, recruiters or members themselves, but they are very highly leveraged to do the recommendation and ranking". LinkedIn's own skill-extraction pipeline reads profile Summary and Experience text and uses job titles as context. | [cited: https://podscripts.co/podcasts/orchestrate-all-the-things/how-linkedin-is-moving-towards-a-skills-based-economy-with-the-skills-graph-featuring-linkedin-director-of-engineering-sofus-macskassy, search-only]; [cited: https://www.zenml.io/llmops-database/building-and-deploying-large-language-models-for-skills-extraction-at-scale, search-only] (secondary summary of LinkedIn engineering posts) |
| LinkedIn Recruiter search | The Skills filter searches the member's Skills section; Keywords searches the whole profile. LinkedIn reports the average profile lists fewer than 10 skills. Article dated 2026-02-10, a third-party summary. | [cited: https://www.leonar.app/blog/linkedin-recruiter-search-filters, search-only] (secondary, commercially motivated) |
| Lightcast | Extracts skills "from raw text within job postings, resumes, professional profiles, and course descriptions". Its model scans text for word sequences in context. A syllabus extractor exists. No statement that a degree title alone yields skills. | [cited: https://lightcast.io/our-data/taxonomies/open-skills/faqs, search-only]; [cited: https://docs.lightcast.io/data/docs/lightcast-skills-taxonomy, search-only]; [cited: https://docs.lightcast.io/lightcast-api/reference/extract-skills, search-only] |
| iCIMS | "Talent Cloud AI extracts the candidate's skills, education history, experience, and job objective" from an uploaded resume to recommend jobs. Extraction from the resume's own text, not inference from a credential. Page dated 2025-10-10. | [cited: https://community.icims.com/s/article/Understanding-iCIMS-ARI, search-only] |
| Greenhouse | Its keyword suggestions are "generated based on the job description" and used for filtering. I found no statement of skill inference from a candidate's degree. Page dated 2026-08-06. | [cited: https://support.greenhouse.io/hc/en-us/articles/41476323569563-Keyword-suggestions, search-only] |

What this supports: [inference] a system may credit an implied skill without the Resume printing it, so printing is not needed for matching. What it does not support: a claim that printing an implied skill earns more credit than the system's own inference. I found no first-party study measuring that.

Not verified: LinkedIn's own help page on "inferred skills" (I did not find one); a Lightcast doc on education-to-skills inference; a Greenhouse or iCIMS statement on inferring skills from degrees. A 2026-05-25 blog says LinkedIn models "can infer likely skills from work history, education, credentials" ([cited: https://www.positioniseverything.net/linkedins-skills-graph-paving-the-way-for-the-skills-first-economy-with-ai-and-ontology, search-only], secondary): treat as [unverified].

### 1.2 Cautions from HR-technology sources

- Mercer (undated) warns against using inferred skills for pay, succession or project decisions because they "are often inferred from past experiences, prior jobs, or other data sources and may not be" accurate. [cited: https://www.mercer.com/insights/talent-and-transformation/skill-based-talent-management/measuring-skills-in-the-age-of-agile-work/, search-only]
- A vendor blog (2025-11-10) says clients "completely misunderstand why certain candidates were being surfaced" because they did not know what the algorithm was inferring. [cited: https://blog.udder.rocks/the-udder-blog/skills-validation-vs-skills-inference-why-your-skills-based-hiring-strategy-needs-both, search-only] (secondary, commercially motivated)

### 1.3 What human recruiters do with skills and credentials

- **Credentials still lead.** iCIMS June 2025: 95% of recruiters say they use skills-based practices, but only 28% rank skills the most important factor for entry-level candidates, behind experience (37%) and education (34%). [cited: https://www.icims.com/blog/icims-june-workforce-report-entry-level-hopefuls-face-a-tougher-climb, search-only] (vendor survey)
- **Skills-based hiring is thin in practice.** Burning Glass Institute and Harvard Business School, Feb 2024: dropping degree requirements translated to "not even 1 in 700 hires"; a Higher Ed Dive summary adds that about 45% of announcing firms made a change in name only. [cited: https://www.hbs.edu/ris/Publication%20Files/Skills-Based%20Hiring_80b90afa-f6b5-4de9-b7f8-5d8232ce20e2.pdf, search-only]; [cited: https://www.highereddive.com/news/employers-failing-at-skills-based-hiring/707967/, search-only]
- **Employers doubt resume skill claims.** TestGorilla 2025 (vendor): 86% of US employers report problems with resumes; 34% could not tell from a resume whether the candidate had the right skills; 39% were not sure the resume was accurate. [cited: https://www.testgorilla.com/skills-based-hiring/state-of-skills-based-hiring-2025/, search-only] (secondary, commercially motivated: sells skills tests)
- **Soft skills matter to Indian hiring managers.** TimesJobs, 690 hiring managers (2017): 60% say soft skills are critical; communication skills 33%, leadership 30%, teamwork 26% as the top picks. Dated, and it says what they want, not that a Skills-line word earns it. [cited: https://www.prnewswire.com/in/news-releases/timesjobs-study-reveals-what-recruiters-look-for-in-a-resume-628550643.html, search-only]
- **A Skills section is expected, proof is expected with it.** Resume Genius, about 1,000 US hiring managers, reported by Forbes 2026-03-25: about 85% expect a skills section. The same piece lists "no proof or context" as a fault. [cited: https://www.forbes.com/sites/rachelwells/2026/03/25/85-of-hiring-managers-want-a-resume-skills-section-is-yours-ready, search-only]
- SHRM's skills-based-hiring report: I did not locate it this session. [unverified]

---

## 2. ESCO and O*NET: how occupations and qualifications link to skills

### 2.1 ESCO

- **Occupation to skill is binary.** Each occupation links to essential and optional knowledge, skills and competences. "Essential" are those "usually required when working in an occupation, independent of the work context or the employer"; "optional" may be required "depending on the employer, on the working context or on the country". [cited: https://esco.ec.europa.eu/en/about-esco/escopedia/escopedia/two-pillar-structure-esco, search-only]
- **Relevance is only group-level.** ESCO's 2022 concept note says the link is "binary ... essential or optional", that relevance exists only for skill groups, "not individual skills", and separates skill relevance to an occupation from skill level (proficiency), which "can differ from one occupation to another". [cited: https://esco.ec.europa.eu/system/files/2024-03/ESCO%20MSWG%20focus%20meeting_Defining%20skills%20relevance%20in%20occupational%20profiles_final08112022.pdf, search-only]
- **Qualifications link to skills only through annotation.** ESCO's handbook: "the relationship between occupations and qualifications is indirect, via the skills pillar"; the organisation that awards a qualification "can annotate learning outcomes descriptions with ESCO skills terminology". A qualification is "the formal outcome of an assessment and validation process" showing a body found "that an individual has achieved learning outcomes to given standards". Qualification data comes from national databases and appears in Europass. [cited: https://esco.ec.europa.eu/system/files/2021-07/Handbook.pdf, search-only]; [cited: https://esco.ec.europa.eu/en/about-esco/escopedia/escopedia/two-pillar-structure-esco, search-only]
- ESCO has a transversal-skills branch, which is where a skill like presenting sits. [cited: https://esco.ec.europa.eu/en/about-esco/escopedia/escopedia/skills-pillar, search-only] I did not look up the specific ESCO concept for "give live presentation" in the portal this session. [unverified]

### 2.2 O*NET

- **Importance and Level are properties of the occupation.** Importance runs 1-5 and Level 0-7, both standardised to 0-100. O*NET's help gives the example that "speaking" is important for lawyers and paralegals but lawyers need a higher level. The anchors of the Level scale are unique to each variable. [cited: http://www.onetonline.org/help/online/scales, search-only]
- **The ratings come from analysts for the occupation.** A Canadian LMI Institute report says trained occupational analysts rate all 35 skills by importance and level for each of 968 occupations, from the occupation's title, definition, tasks, knowledge and work context; a level is rated only when importance is 2 or higher. [cited: https://lmic-cimt.ca/publications-all/lmi-insight-report-no-31-what-skills-do-i-need-making-the-us-onet-system-work-for-canadians, search-only]

### 2.3 Can a taxonomy-implied skill be claimed?

[inference] No, not as a claim about the person. Both taxonomies state what an occupation needs, not what a person has: ESCO says "usually required", O*NET rates what the occupation demands, and ESCO itself splits relevance from proficiency. A taxonomy link is a valid reason to prompt a question ("a lawyer-like role implies speaking; do we have an episode?") and a valid basis for a gap report. For a person's level, O*NET's anchors are descriptions of work tasks, so a profile level like "4 on the 0-7 scale" is a claim that a person performs at that anchor, and needs episodes of that kind. Whether a level 4 anchor for "Speaking" matches what a seminar or thesis defence demonstrates is something I did not check against the O*NET anchor text. [unverified]

---

## 3. Accreditation and programme outcomes as evidence

### 3.1 Washington Accord, NBA, ABET

- **WA9 is a programme-profile statement.** The International Engineering Alliance's Graduate Attributes and Professional Competencies (2021): a Washington Accord programme graduate can "communicate effectively and inclusively on complex engineering activities ... such as being able to comprehend and write effective reports and design documentation, make effective presentations". It describes the attributes of "a graduate of a Washington Accord accredited program", called "individually assessable outcomes that are the components indicative of the graduate's potential to acquire competence to practise" (the 2009 version's wording). [cited: https://www.internationalengineeringalliance.org/assets/Uploads/IEA-Graduate-Attributes-and-Professional-Competencies-2021.1-Sept-2021.pdf, search-only]; [cited: https://www.enaee.eu/wp-content/uploads/2018/11/IEA-Grad-Attr-Prof-Competencies-v2.pdf, search-only]
- **India's NBA mirrors it.** NBA's programme outcomes follow the Washington Accord; the communication outcome repeats "make effective presentations". India's NBA has been a Washington Accord signatory since 2014. [cited: http://www.gvpcew.ac.in/COs/POs.pdf, search-only] (a college's copy of the NBA outcomes); [cited: https://www.internationalengineeringalliance.org/accords/washington-accord, search-only]
- **ABET** defines student outcomes as "what students are expected to know and be able to do by the time of graduation". [cited: https://www.abet.org/accreditation/accreditation-criteria/criteria-for-accrediting-engineering-technology-programs-2025-2026, search-only] (the Engineering Technology criteria page, not the engineering one)
- **Limits.** The IEA calls these "potential to acquire competence" in 2009, and the accord accredits programmes, not individuals. Whether the user's IIT Madras B.Tech programme, or the M.Tech part of a dual degree, was NBA-accredited in the user's years: [unverified].

### 3.2 AACSB (the MBA)

- AACSB's 2020 standards (text updated 2023, fetched) require "well-documented assurance of learning (AoL) processes that include direct and indirect measures". AoL "demonstrate[s] that learners achieve learning competencies for the programs in which they participate". "AACSB accreditation is concerned with broad, program-level, focused competency goals for each degree program." "Not all content areas need to be included as competency goals. Competency goals should be aligned with the mission of the school." The standards do not name oral communication in the text I retrieved; each school sets its own goals. [cited: https://www.aacsb.edu/-/media/documents/accreditation/2020-aacsb-business-accreditation-standards-june-2023.pdf?rev=c19884b1643f4f37851b0d3e342ec6d7]
- Direct measures are "evidence from learner work such as examinations, quizzes, assignments, and internship ... feedback". The standard's unit is the degree programme's competency goals, not an individual graduate's record. [cited: same URL]
- Whether IIM Udaipur holds AACSB accreditation, and what its MBA learning goals say about oral communication: [unverified]. No IIM Udaipur document was read this session (same gap noted in `docs/research/resume-summary-skills-sections.md`).

### 3.3 Do they count as evidence the graduate holds the skill?

[inference] They are evidence that the programme set out to teach and test the skill across the cohort, so they raise the prior that this graduate has some level of it. They are not evidence of this graduate's level or of any named episode. That makes them good grounds for tier (c) below and weak grounds for printing.

---

## 4. What credible resume and recruiting sources recommend

| Source | Advice on implied or transferable skills | Source |
| --- | --- | --- |
| HBS Alumni career resources (undated) | Skills list is "a great way for the reader to quickly evaluate your skill set". "For each skill, you will need a proof statement in the form of an accomplishment stated in the professional experience section." Suggested heading "Key Areas of Expertise" or "Core Competencies", 3-4 per column. | [cited: https://www.alumni.hbs.edu/career-resources/job-search-networking/resume-cover-letter, search-only] |
| Wharton Executive Education (2022-04-18) | For a career-change resume, a skills summary where each skill has bullet points of when it was used; the work section "is all about transferable skills". | [cited: https://executiveeducation.wharton.upenn.edu/thought-leadership/wharton-online-insights/how-to-write-a-career-change-resume, search-only] |
| Stanford GSB alumni (undated) | Summary of "core brand and competencies"; career changers "consider organizing bullet points under functional categories" (skills-based template). | [cited: https://www.gsb.stanford.edu/alumni/career-resources/job-search/resumes, search-only] |
| Yale Office of Career Strategy (2022-07-28) | "Pitch Your Skills": highlight transferable skills such as research, communication, teamwork through specific bullets with details. | [cited: https://ocs.yale.edu/resources/writing-impactful-resume-bullets, search-only] |
| Emory Career and Professional Development (2024-12-13) | Bullets must "highlight your achievements and transferable skills"; do not list daily duties. | [cited: https://cpd.emory.edu/resources/creating-impressive-resume-bullets/, search-only] |
| University of Houston Bauer career center (2024-11-08) | "Instead of simply stating 'Strong communication skills' say 'Led cross-functional team meetings that improved project timelines by 15%'"; mention top soft skills in the summary. | [cited: https://careercenter.bauer.uh.edu/blog/2024/11/08/10-soft-skills-employers-want-in-2024-plus-how-to-highlight-them-on-your-resume/, search-only] |
| IIT Madras placement office, guidelines 2025-26 | A resume item "without a proof/certificate" will not be approved; a master resume holds every point and its proof. For skills and hobbies, "No proof is required". Course projects must match the official grade sheet and course content. The same document stresses soft skills, communication and presentation. | [cited: https://internship.iitm.ac.in/downloads/Internship_Resume_Guidelines_2025-26.pdf, search-only]; [cited: https://placement.iitm.ac.in/downloads/Students_Portal_Registration_Guide_Placements_2025-26.pdf, search-only] |
| ForwardThink Careers (2019), Resume Worded (2021), Workplacea (2026-07-20) | Bare soft-skill words are filler: "Most recruiters consider them resume filler"; "Don't list communication in your skills section"; show it in accomplishments. Workplacea allows one soft skill the posting names, once, for search. | [cited: https://www.forwardthinkcareers.com/soft-skills-on-resume, search-only]; [cited: https://resumeworded.com/communication-skills-resume-key-advice, search-only]; [cited: https://www.workplacea.com/blog/soft-skills-for-resume, search-only] (all secondary, commercially motivated) |
| Jobscan (2018-06-18) | The contrary view: a short soft-skills block of no more than three, tailored per job. | [cited: https://www.jobscan.co/blog/soft-skills-resume, search-only] (secondary, commercially motivated) |

Reading across [inference]: the institutions agree on one point, that a listed skill needs a proof statement in the experience. Elite career offices do not say to leave transferable skills to the degree line; they say to show them in bullets or a functional grouping. They are silent on a skill the degree implies with no episode. The only source that treats credentials as needing proof is IIT Madras's own placement office, and it exempts the Skills line from proof, which is a campus rule for students and not a recruiter finding. "Presentation skills" in a bare Skills line: sources that address it call it filler (the three secondary sources above); none of the elite offices endorse it. I found no controlled study that tests the effect of a bare soft-skill word on shortlisting. [unverified]

Existing evidence in this repo: `docs/research/resume-summary-skills-sections.md` §2.2 and §2.4 (recruiters discount soft skills; should every skill be evidenced in a bullet) and `docs/research/resume-density-and-white-space.md` §1.4 (tool and attribute lists) cover the same ground; this file adds the implied-skill case.

---

## What this means for the rules

Candidate rules for the job seeker to decide on. No skill or database has been changed.

### Three tiers for a skill that a credential or role implies and no own-work file backs

| Tier | Where it goes | Evidence threshold | Why |
| --- | --- | --- | --- |
| (a) Print in the Skills line | A hard, nameable skill or tool (Excel, Python, CAD software, financial modelling) | **Own work exists**: a Fact in the portfolio of something the person made or did with it, a role task, a project with an output, or a graded course project whose artifact or grade sheet entry exists. A target that names the skill raises its priority; it never lowers the evidence bar. Soft skills (presenting, teamwork) do not go in this line as bare words; the one exception is a skill the posting names, once, with a tier (b) episode on file. | HBS: each listed skill needs a proof statement. Only skills that can be tested keep their value in a line. |
| (b) Show through a Bullet or the Summary | A skill the target needs and a specific episode shows | A **specific, checkable episode** recorded as a Fact: what, where, when, audience or scale, result. A programme, degree or title alone is not an episode. A credential-based episode counts if it happened (a thesis defence before a named panel, a final-round case presentation, a fest where the person pitched). The wording shows the skill through the episode; it does not name the level. | Wharton, Yale, Emory, Bauer: transferable skills show in bullets. Credential programmes make episodes likely, which makes them quick to ask the user for. |
| (c) Matching and gap reports only | Everything implied by a credential, programme or title with no episode | The **credential or role is on file and a taxonomy or programme-outcome link exists** (O*NET occupation, ESCO transversal skill, WA9/NBA outcome, the degree's published goals). Level stays capped and is marked "implied". Never printed. Used to avoid reporting a false gap and to prompt the user for the episode that would lift it to (b). | ESCO and O*NET describe occupations, not people. Accreditation outcomes are cohort-level. Systems infer the same skill without it being printed. |

### Worked examples

1. **Presentations ("give live presentation", level 4).** An IIT Madras dual degree and an IIM Udaipur MBA, plus roles, put it at (c) today: programme-level evidence, WA9 "make effective presentations", no episode on file. It moves to (b) when the portfolio has one episode, for example "defended M.Tech thesis before a panel of N", "presented the final case to the faculty and a company panel", or a client demo in a role with audience size and outcome. Not in the Skills line as "Presentation skills". The profile level 4 should state which tier its evidence sits in; a level derived only from programme evidence is a prior, not a measurement. [inference]
2. **Teamwork.** (c) while the only evidence is group projects in a programme. Moves to (b) with a Fact such as a team size, a role in it and an output. Never in the Skills line; the sources consistently call it filler there.
3. **Excel and financial modelling from an MBA.** A hard skill and the most testable of the four. Coursework alone is the case that decides between the draft rule ("courses alone never print") and a refinement. Recommendation: keep the draft rule for coursework with no artifact (tier c), but let a **graded course project with an output on file** (a model built, a valuation done) count as own work for tier (a), since IIT Madras's own placement rules accept a course project that matches the grade sheet as resume content, and the person can show the file in an interview. This is a judgement; the job seeker should decide whether a course project counts as "work". If it is the only evidence, name the tool in the Skills line and the project in one bullet.
4. **CAD from an engineering degree.** A tool claim an interviewer can test in minutes. If the degree or a project used a named CAD tool and an output exists (a drawing, a model, a design report), it is tier (a) and a bullet; if the claim is only "engineering degrees usually include CAD", it is tier (c) and must not print, because it fails the first test an interviewer applies. For a GTM or operations target it also fails the relevance test, so it is likely off the page even with evidence. [inference]

### Why not print everything the credential implies

- It adds words that a system infers anyway (Workday, Eightfold, LinkedIn) and that human recruiters discount when bare (section 4).
- It sets up questions the person cannot answer from the page. Employers already doubt resume skill claims (TestGorilla 2025: 39% unsure resumes are accurate).
- It breaks the repo's own house rule that the Resume claims only what a Fact backs (`docs/research/resume-bullet-wording-hedges-order-outcomes.md`).

### What changes if the job seeker's view ("a credential and a role imply skills everywhere") is adopted in full

The cost is that the profile treats a prior as a fact. The gain is fewer false gaps. Tier (c) gets the gain without the cost: the implied skill still counts for matching and gap reports and drives questions, but never prints without an episode or artifact.

## Open uncertainties

- Almost every source is a search excerpt, not a full read. Only the AACSB standards were fetched in full-text excerpt form.
- First-party proof of "credit for implied skills" exists for Workday and Eightfold (inference from titles, history, resumes) but not for a degree alone, and not for Greenhouse or iCIMS. Whether LinkedIn infers skills from education is unconfirmed.
- No study found on whether printing an implied soft skill changes shortlisting. Advice against it comes from career coaches and resume-builder blogs, which have a commercial motive.
- SHRM's skills-based-hiring report was not located; I did not read a Lightcast statement on degree-to-skill inference; I did not check the O*NET anchor text for "Speaking" at level 4; I did not read the ESCO concept for presenting.
- IIM Udaipur's AACSB status and learning goals, and the NBA accreditation status of the user's IIT Madras programmes in their years, are unchecked.
- The TimesJobs survey is from 2017; the HBS and IITM pages are undated or only dated by version.

## Sources

Fetched and read 2026-11-05:

- AACSB, 2020 Guiding Principles and Standards for Business Accreditation (updated 2023): https://www.aacsb.edu/-/media/documents/accreditation/2020-aacsb-business-accreditation-standards-june-2023.pdf?rev=c19884b1643f4f37851b0d3e342ec6d7

Search excerpts only, 2026-11-05 (primary or institutional):

- ESCO two-pillar page: https://esco.ec.europa.eu/en/about-esco/escopedia/escopedia/two-pillar-structure-esco
- ESCO handbook (2021): https://esco.ec.europa.eu/system/files/2021-07/Handbook.pdf
- ESCO skills relevance concept note (2022-11-08): https://esco.ec.europa.eu/system/files/2024-03/ESCO%20MSWG%20focus%20meeting_Defining%20skills%20relevance%20in%20occupational%20profiles_final08112022.pdf
- ESCO skills pillar: https://esco.ec.europa.eu/en/about-esco/escopedia/escopedia/skills-pillar
- O*NET OnLine scales: http://www.onetonline.org/help/online/scales
- LMI Institute (Canada) on O*NET ratings (2020-07-17): https://lmic-cimt.ca/publications-all/lmi-insight-report-no-31-what-skills-do-i-need-making-the-us-onet-system-work-for-canadians
- IEA Graduate Attributes and Professional Competencies (2021): https://www.internationalengineeringalliance.org/assets/Uploads/IEA-Graduate-Attributes-and-Professional-Competencies-2021.1-Sept-2021.pdf
- IEA Washington Accord page (2025-04-25): https://www.internationalengineeringalliance.org/accords/washington-accord
- ABET criteria (2025-26): https://www.abet.org/accreditation/accreditation-criteria/criteria-for-accrediting-engineering-technology-programs-2025-2026
- Workday ebook (2024): https://forms.workday.com/content/dam/web/en-us/documents/ebooks/putting-your-skills-strategy-into-action-ebook-enus.pdf
- Eightfold: https://eightfold.ai/blog/trust-but-validate, https://eightfold.ai/solutions/skills-intelligence
- Lightcast: https://lightcast.io/our-data/taxonomies/open-skills/faqs, https://docs.lightcast.io/data/docs/lightcast-skills-taxonomy, https://docs.lightcast.io/lightcast-api/reference/extract-skills
- iCIMS: https://community.icims.com/s/article/Understanding-iCIMS-ARI, https://www.icims.com/blog/icims-june-workforce-report-entry-level-hopefuls-face-a-tougher-climb
- Greenhouse: https://support.greenhouse.io/hc/en-us/articles/41476323569563-Keyword-suggestions
- Burning Glass Institute and HBS, Skills-Based Hiring (2024-02-09): https://www.hbs.edu/ris/Publication%20Files/Skills-Based%20Hiring_80b90afa-f6b5-4de9-b7f8-5d8232ce20e2.pdf
- HBS Alumni resume guidance: https://www.alumni.hbs.edu/career-resources/job-search-networking/resume-cover-letter
- Stanford GSB: https://www.gsb.stanford.edu/alumni/career-resources/job-search/resumes
- Wharton Executive Education: https://executiveeducation.wharton.upenn.edu/thought-leadership/wharton-online-insights/how-to-write-a-career-change-resume
- Yale OCS: https://ocs.yale.edu/resources/writing-impactful-resume-bullets
- Emory CPD: https://cpd.emory.edu/resources/creating-impressive-resume-bullets/
- IIT Madras resume guidelines 2025-26: https://internship.iitm.ac.in/downloads/Internship_Resume_Guidelines_2025-26.pdf, https://placement.iitm.ac.in/downloads/Students_Portal_Registration_Guide_Placements_2025-26.pdf
- LinkedIn Director of Engineering podcast transcript (2023-12-13): https://podscripts.co/podcasts/orchestrate-all-the-things/how-linkedin-is-moving-towards-a-skills-based-economy-with-the-skills-graph-featuring-linkedin-director-of-engineering-sofus-macskassy

Secondary or commercially motivated (cross-check only):

- TestGorilla, State of Skills-Based Hiring 2025: https://www.testgorilla.com/skills-based-hiring/state-of-skills-based-hiring-2025/
- TimesJobs via PR Newswire (2017-06-15): https://www.prnewswire.com/in/news-releases/timesjobs-study-reveals-what-recruiters-look-for-in-a-resume-628550643.html
- Forbes on Resume Genius survey (2026-03-25): https://www.forbes.com/sites/rachelwells/2026/03/25/85-of-hiring-managers-want-a-resume-skills-section-is-yours-ready
- Higher Ed Dive (2024-02-21): https://www.highereddive.com/news/employers-failing-at-skills-based-hiring/707967/
- Mercer: https://www.mercer.com/insights/talent-and-transformation/skill-based-talent-management/measuring-skills-in-the-age-of-agile-work/
- Udder blog (2025-11-10): https://blog.udder.rocks/the-udder-blog/skills-validation-vs-skills-inference-why-your-skills-based-hiring-strategy-needs-both
- Leonar on LinkedIn Recruiter filters (2026-02-10): https://www.leonar.app/blog/linkedin-recruiter-search-filters
- ZenML summary of LinkedIn skill extraction: https://www.zenml.io/llmops-database/building-and-deploying-large-language-models-for-skills-extraction-at-scale
- Positioniseverything on the Skills Graph (2026-05-25): https://www.positioniseverything.net/linkedins-skills-graph-paving-the-way-for-the-skills-first-economy-with-ai-and-ontology
- GVP College copy of NBA programme outcomes: http://www.gvpcew.ac.in/COs/POs.pdf
- ENAEE copy of the 2009 IEA attributes: https://www.enaee.eu/wp-content/uploads/2018/11/IEA-Grad-Attr-Prof-Competencies-v2.pdf
- University of Houston Bauer career center (2024-11-08): https://careercenter.bauer.uh.edu/blog/2024/11/08/10-soft-skills-employers-want-in-2024-plus-how-to-highlight-them-on-your-resume/
- ForwardThink Careers (2019): https://www.forwardthinkcareers.com/soft-skills-on-resume
- Resume Worded (2021): https://resumeworded.com/communication-skills-resume-key-advice
- Workplacea (2026-07-20): https://www.workplacea.com/blog/soft-skills-for-resume
- Jobscan (2018): https://www.jobscan.co/blog/soft-skills-resume
