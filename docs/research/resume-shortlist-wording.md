# Research: how a Resume gets shortlisted, what a category or neighbouring-tool claim can honestly carry, and where "pitching beyond what was done" starts to cost

Researched 2026-10-31 for navigator issue #709, on the job seeker's words of that date: "research on how to include in the resume that will get me a job - example: suppose i know excel, that means i know how to work on sql too. or suppose i know how to manage pipedrive that means i know how crm works ... how to use words? how to make my resume to get a shortlist? how to make myself look unique and capable? ... i am confident to take care of the interview if a shortlist comes in ... the resume should pitch more than what i did because i am capable to handle things". On project-management tools: "notion, asana or trello same like any todo list ... similar to how github project board is, not instead of telling directly i can use the said tools, rather show that i have experience in project management tools." On evidence: "if its minute but the major jobs ask something like that - the minute thing should be amplified".

**Read first, built on, not repeated:** `docs/research/resume-honest-self-promotion.md` (fabrication / embellishment / omission; the compound, scope-up, frame, order, numbers moves), `docs/research/resume-summary-adjacent-capability.md` (the L0-L4 ladder: only L0-L2 on the Resume; potential words banned by P1), `docs/research/tool-fluency-and-exploration.md` (postings name tools as examples with "or similar"; tool names + category words + proof are layers), `docs/research/resume-rules-evidence-audit.md`, `resume-merging-result-numbers.md` (number lock and hedges), and by reference `docs/research/gtm-engineer-requirements.md`, `docs/research/resume-fit-frameworks.md` (Term-reuse test), `docs/adr/0001-requirement-translation-resolves-gaps.md`.

**Evidence tags.** **Excerpt** = read in a search-result excerpt of the source page; I fetched no page in full this session. **Vendor** = the source sells the thing it measures (resume tools, background checks, job boards). **Secondary** = a third-party relay of a primary. **Judgement** = my synthesis, no source states it. **Unverified** = could not be traced to a primary source. Anything not tagged is Judgement.

---

## Bottom line

1. **Shortlisting is two gates, and neither is a keyword score that rejects you.** Gate 1 is *findability*: the system parses the resume and a recruiter searches the pool by typed terms (Greenhouse full-text and Required/Preferred keywords, Naukri Resdex Any/All/Exclude and Boolean). Gate 2 is a *skim* of a few seconds (Ladders: 7.4 s in 2018, 6 s in 2012). Greenhouse states in writing that its matching does not auto-reject or auto-advance anyone; the automatic rejections the vendors document act on application-form answers (knockout questions), not on resume text. (Excerpt; Vendor docs.) What a missing keyword does is make you invisible in a search, which looks identical from the outside.
2. **A category word helps only where a human or a posting uses that category word; it never stands in for the tool name in a search for the tool.** Postings in this field mostly write a category plus examples and "or similar" ("Hands-on experience with Clay and CRM systems (HubSpot preferred)"; "HubSpot, Salesforce, or equivalent"), so "CRM administration (Pipedrive)" meets those honestly. A minority name one tool as the requirement ("2+ years hands-on in HubSpot"; "administering HubSpot"); one tool does not cover those, and a category phrase cannot make it cover them. Inference between tools holds inside a category and breaks across categories: Excel to SQL breaks, Pipedrive to HubSpot partly holds, GitHub Projects to Asana holds for the board model and not for the vendor's features.
3. **Amplify by position, size, wording and its own slot; never by scope.** The honest lever for a small-but-demanded item is *where it sits and in whose words it is written*, with the true size left in the sentence. The more prominent the item, the more interview follow-ups it draws, so an amplified item must survive three questions (what exactly, how, what happened).
4. **The distinctive profile in this field is evidence you built something that ran.** Postings for GTM engineer roles, including junior ones, ask to "show us what you've made", "something you built that people actually used", and say "builder role, not RevOps admin". That is a through-line the job seeker already has Facts for. No controlled study ties any wording choice to shortlist rates (searched 2026-10-31; absence of evidence, not evidence of absence).
5. **Background verification mostly checks the things a bigger pitch tempts people to stretch: employer, title, dates, degree, sometimes responsibilities and salary.** It is not documented to test tool proficiency. So the cost of an inflated *tool* claim lands at the interview, in a work-sample, or in probation; the cost of an inflated *title, date or scope* lands in a verification report, often after the offer. Published Indian discrepancy rates are 4-6% of white-collar cases overall and run higher for employment and "resume" checks (AuthBridge, vendor).
6. **Pitching beyond what was done has an honest form for each move:** claim the *activity* the Fact really is an example of (L2), name the real tool in brackets, put "same model, other tool" and "I can extend this" in the cover letter, LinkedIn About and interview where a limit can ride along, and keep the Resume to what survives one example question.

---

## 1. How shortlisting actually works

### 1.1 Gate 1: the system makes you findable or not (Excerpt; Vendor docs unless noted)

| System | What it documents | Source |
|---|---|---|
| **Greenhouse** | Talent Matching sorts applicants into match categories; "does not auto-reject or auto-advance any candidate"; "all disposition and hiring decisions are made by the hiring team". It warns the user "if a skill can't be parsed from the candidate's resume". | Greenhouse Support, Talent Matching FAQ, updated 2026-10-05 |
| | Recruiters can search resume text by keyword; Talent Filtering toggles each keyword between "Preferred" (OR) and "Required" (AND). | Greenhouse Support (2022-06-06); Greenhouse product page (Feb 2025) |
| **Lever** | Describes parse, extract criteria, apply "disposition rules" the team sets, with recruiters and hiring managers "in charge of reviews, exceptions, and final decisions". Lever says its own knockout questions auto-eliminate applicants below minimum criteria (relayed). | Lever blog 2026-09-08; knockout claim via sureshortlist.com 2026-09-01 (Secondary) |
| **Workday** | Reviewer takes "Move Forward" or "Decline". Resume parsing fills fields, but does not fill Languages or Skills; results "vary based on resume format and order of words"; best with resumes "that don't have images or image-based styles". | Workday docs, Review Candidate subprocess; Administrator Guide "Concept: Resume Parsing", 2023-06-23 |
| **Naukri Resdex (India)** | Recruiters enter keywords; the first is mandatory by default; "Any / All / Exclude" and Boolean AND/OR/NOT; filters on experience, location, salary. Naukri's own advice to recruiters: use core skills and "Tools & technologies: Excel, Salesforce, Python", avoid generic words, "Think like a candidate writing a resume, not like a recruiter writing a JD". An "AI personalized ranking" orders results by skills, experience, role relevance and past interactions. A fresher search is run with total experience set to 0 to 0 years, "relax[ed] to 0 to 1". | naukri.com/blog/recruiter-resdex (2026-05-14); naukri.com/faq/recruiter-resdex |

Reading: the keyword is a *search term typed by a person*, not a score threshold. What you control is (a) that the parser can read the text, (b) that the terms a recruiter types appear in the form candidates write them, and (c) on Naukri, the profile fields (headline, key skills, designation) the search runs over. Third-party Naukri guides say the same (applyvita.com 2026-05-29; atsscorechecker.io 2026-09-14), Vendor; Naukri's Resdex page is the primary.

The Harvard Business School / Accenture study (Fuller et al., September 2021; employer survey Jan-Feb 2020) puts a number on the filtering side: 88% of surveyed employers said qualified high-skills candidates are "vetted out of the process because they do not match the exact criteria established by the job description" (94% for middle-skills), and over 90% use a recruitment management system to filter or rank. The authors recommend "affirmative" filters (search for skills present) over "negative" ones (exclude for a gap). This is US/UK/Germany, 2020-21 data, and reports employer *belief*, not measured rejection. Excerpt; primary (HBS PDF).

### 1.2 Gate 2: the recruiter skim (Excerpt)

- Ladders eye-tracking study, November 2018: average initial screen "7.4 seconds", up from 6 seconds in the 2012 study; resumes that did well had "simple layouts and fonts", scannable job titles and subheads, "short declarative statements"; resumes that did badly showed clutter, little white space, multiple columns, long sentences, and "evidence of keyword stuffing". The 2012 study (30 recruiters; relayed by Forbes and ATD from Ladders' release) found about 80% of the glance on six items: name, current title/company, current dates, previous title/company, previous dates, education.
- Caveats: Ladders sells job listings for $100k+ roles (Vendor); US recruiters; the 2018 sample size was not in the excerpts I read (Unverified); eight years old. Use it for *direction* (the first lines of the page get the glance), not for a number.
- Resume Genius, 2026 Hiring Insights Report (Pollfish, 1,000 US hiring managers, published 2026-01-30; Vendor): 90% say a clear summary helps them evaluate faster; 85% expect a skills section; **56% say resumes that emphasize skills while downplaying work history make candidates harder to evaluate.** The last figure is the direct caution against answering a thin work history with a bigger skills list.
- NACE Job Outlook 2026 (employer members, collected Aug-Sep 2025): 70% of responding employers report using skills-based hiring; the skills sought on resumes are led by problem-solving and teamwork, and NACE's advice is to link each skill to evidence. For graduates; US employers.

### 1.3 What this means for India versus international

- India: the gate is Resdex plus a company ATS. A profile field (key skills) and filters (experience range, notice period, CTC) act silently. Naukri's own recruiter guide says a fresher is found with 0-0 or 0-1 years of experience set, so an entry-level resume is only in the pool recruiters hunt when the profile data matches (Excerpt; Vendor).
- International: Greenhouse, Lever, Ashby and Workday are common for the tech employers that hire GTM engineers (the postings I read link to Ashby, Lever, Personio, Workable and others). Recruiter keyword search plus a human skim.
- No India-specific eye-tracking or recruiter-skim study was found (Unverified). No source in this section measures how many candidates are shortlisted per keyword.

---

## 2. Category-level and transferable claims

### 2.1 How a posting writes the requirement decides what one tool can honestly cover (Excerpt; postings read 2026-10-31)

| Posting (company, role; page date) | The requirement as written | What a Pipedrive-trained candidate can honestly say |
|---|---|---|
| Eye-able, GTM Engineer (2026-10-28) | "Hands-on experience with Clay and CRM systems (HubSpot preferred)" | "CRM systems" is met in the posting's own wording by Pipedrive admin; "HubSpot preferred" is a preference, not a gate. Write Pipedrive in brackets. |
| CaptivateIQ, GTM Engineer | "Familiarity with MAPs, CRM, and sales engagement platforms (Salesforce, HubSpot, Outreach, or similar)" | Category with examples and "or similar". Category + real tool is the posting's own pattern. |
| OnPay, GTM Systems Engineer (2026-10-06) | "Strong experience with HubSpot or another enterprise CRM, including automation, data modeling, APIs, integrations" | "Another enterprise CRM" is open; "strong experience" and the four nouns are a depth bar. Claim only the nouns a Fact shows. |
| Albi, GTM Engineer (Built In) | "a major CRM/automation stack (HubSpot, Salesforce, or equivalent)" | Pipedrive is a CRM; "major" and "equivalent" are the posting's call. Name it, do not call it equivalent yourself. |
| Clasp, GTM Engineer | "2+ years hands-on in HubSpot" | Named tool, named duration. Not coverable by Pipedrive. Do not claim; the honest answer is the nearest true fact and a cover-letter line. |
| EnableComp, GTM Engineer (Lever) | "Demonstrated hands-on expertise administering HubSpot (workflows, lists, lifecycle stages, lead scoring, reporting)" | The nouns (workflows, lifecycle, scoring, reporting) are the transferable part; "HubSpot" is the named gap. |
| Clay Labs, GTM Engineer - Marketing | "Experience building in Clay ... is not required but is highly preferred (successful candidates with no experience in Clay will show increasing proficiency throughout the interview process)" | Even Clay's own posting does not make Clay a gate. |

Sample of seven, not a count; the earlier files hold the larger scans (Pipedrive in 0 of 37 postings, `gtm-engineer-requirements.md`). Reading: the category claim is *the posting's own sentence*, so it is both the honest and the effective form wherever a posting writes it. Where a posting names one tool and a duration, no phrasing makes another tool the same.

### 2.2 Official taxonomies do not agree on categories either (Excerpt, O*NET Technology Skills, v28.1-29.3 data files)

O*NET groups tools under UNSPSC commodity titles. In the files I saw excerpts of, Salesforce is under "Customer relationship management CRM software" (43232303), but HubSpot software is under "Sales and marketing software" (43231514); Microsoft Excel is "Spreadsheet" (43232110) and SQL sits under "Data base user interface and query software" (43232306); "Project management software" is its own commodity title. Lightcast job-posting data on O*NET (Jan-Dec 2025, 46.9M postings) lists HubSpot software in 64,515 postings and Asana in 44,167 (hot technologies). This shows (a) category boundaries are fuzzy even at the U.S. Department of Labor, so write the category the *posting* uses, and (b) Excel and SQL are different categories in the reference taxonomy.

### 2.3 Where tool-to-tool inference holds and breaks (Judgement, using 2.1-2.2 and the L-ladder)

| Inference | Holds? | Why | Honest form |
|---|---|---|---|
| Pipedrive admin → "CRM administration" | Yes (L1/L2) | Same task: fields, pipelines, automations, permissions, data quality. | "CRM administration (Pipedrive): ..." |
| Pipedrive → "knows how a CRM works" | Yes for the object model (people/orgs/deals/stages/activities), no for vendor depth | The model is shared; Salesforce admin (profiles, flows, Apex limits) is not. | Say what you ran; the "same model" sentence goes in the cover letter or interview. |
| Pipedrive → "HubSpot" or "Salesforce" as a skill | No on the Resume | A named tool the Facts don't show. Naming it fails B3/K1 and is the claim BGV-style or work-sample checks catch. | Name only where a Fact used it (the enrichment pipeline syncs to HubSpot; that sentence, not "HubSpot expert"). |
| GitHub Projects board → "project management" | Yes for the activity | Issues, statuses, milestones, dependencies, blockers, sprints are the same primitives as Asana/Trello boards. | "Ran delivery on an issue board with milestones and dependencies (GitHub Projects)." |
| GitHub Projects → "Asana, Notion, Trello" listed as skills | No | Naming three tools never opened. The posting wanting "Asana" will test it in a day. | Say the category; "same board model as Asana or Trello" is an interview/cover-letter sentence. |
| Excel → SQL | **No** | Different category in the reference taxonomy (2.2); SQL needs joins, sets, schemas. WeCloudData (Vendor) calls SQL "harder" initially and the two "complementary", not equivalent. | Claim SQL only for the Fact that used it (the SQLite table; "used SQL at Elocity"), at that size. |
| Clay → "data enrichment" | Yes | Same task, any vendor. | "Lead-enrichment pipeline (Clay, Hunter, RocketReach)". |
| Clay → "n8n / Make / Zapier" | No | Different tool, same family only at "workflow automation" level. | "Workflow automation (Pipedrive automations, API scripts)" if the Facts say so. |

Rule of thumb from the table: inference is safe when the claim is the *activity* the Fact is an example of, and fails when it is the *name of a product* or a *depth* the Fact doesn't show. This is the same test as `resume-summary-adjacent-capability.md` §2.1 ("would the sentence stay true if a reader asked for one example?").

### 2.4 How recruiters and systems treat a missing named tool (Excerpt)

- Search is term-level. Naukri's own ATS checker page lists "Skills only implied, never named" as a failure: "writing 'built automated reporting workflows' without naming the tool means a keyword search for that tool will not find you" (Naukri, 2026-03-16; Vendor). Greenhouse search is full-text keyword. So a category phrase alone is invisible to a search for the tool, and a tool name alone is invisible to a search for the category. **Both belong on the page** (category as the sentence's noun, tool in brackets), which is the pattern in `tool-fluency-and-exploration.md` §2.4.
- Recruiters tell Naukri what they type: tools and skills, not sentences. Filling Naukri "Key Skills" with one term per entry, in the form job posts use, is Naukri's own advice (Naukri recruiter guide; applyvita.com Secondary). A third-party guide says Naukri allows up to 30 skills (atsalign.com 2026-04-15, Secondary, Unverified at Naukri). The Resume itself is subject to rule K1 (a Skills item needs a Bullet); the Naukri profile field is a different surface and a decision for the job seeker (Open item 2).

---

## 3. Amplifying small but in-demand evidence

### 3.1 What can be moved without changing what was done (Judgement; positions supported by 1.2)

| Lever | Honest? | What it needs |
|---|---|---|
| **Position**: the first line of the Summary, the first bullet of the job, or the first group of the Skills line | Yes | The glance goes to the top lines and bolded titles (Ladders). Order is allowed by `resume-honest-self-promotion.md` ("order and omit"). |
| **Own bullet** instead of a clause inside a long bullet | Yes | One Fact, one result or one concrete object. A 5-word bullet is better than a diluted 30-word one. |
| **The posting's own noun** | Yes, under the Term-reuse test | (a) same activity, (b) the term adds no scope, seniority, tool or metric the Fact lacks, (c) dropping it loses nothing (`resume-fit-frameworks.md` §2). |
| **Own Skills-line slot** | Yes, under K1 | A Bullet on the page must show it. |
| **Bold / lead-in label** on the thing | Yes | Ladders: recruiters scan bolded titles and subheads. |
| **Size inflation** ("led", "owned", "built a system" for a script) | No | Moves from emphasis to embellishment (Henle et al. 2019 via `resume-honest-self-promotion.md`). |
| **Repeating the keyword** | Only where each use sits on a real Fact | Ladders lists "evidence of keyword stuffing" among what poor-performing resumes show. |

### 3.2 The limit that keeps amplification honest

Amplification raises how many questions the item draws. Resume Genius's 2024 report headline lists "lying and rude behavior" as the most critical interview red flags (Excerpt of the section title; Vendor), and its 2023 report says 38% of employers learn an applicant's skill set from references (Vendor). So: **an amplified item must survive three follow-ups, "what exactly", "how did you do it", "what happened"**, and the sentence must carry its true size ("one workflow", "a first version", "run manually") when the size matters to the claim. The hedge costs little in a skim and protects the interview. This is the number-lock / precision-hedge discipline from `resume-master-hedges-and-numbers.md` and `resume-merging-result-numbers.md`.

The job seeker's instinct, "the minute thing should be amplified", is right when the posting makes the minute thing a major requirement. It is wrong when the item is made to stand for a larger thing it is not (a one-time scoring sheet presented as a scoring *system*). The first is positioning; the second is scope.

---

## 4. Standing out among similar entry-level profiles

No study found that tests a positioning choice against shortlist rates (Unverified; searched 2026-10-31). What exists is what postings and employer surveys say they reward (Excerpt):

- **Built and shipped, with someone using it.** CaptivateIQ: "You've vibe-coded something interesting. Show us what you've made!" and "Demonstrated projects using ... Clay, or similar martech tools". A posting listed on MIT's career site (Cruitical, 2026-10-15): "Something you sold, marketed, or built that people actually used". Eye-able: "This is a builder role. Not RevOps admin." Clasp: "We weight the work heavily over the credential." SalesCaptain, a "Junior GTM Engineer" posting, still asks for 2+ years building outbound systems, so title and bar can disagree; read the requirement text.
- **Ownership across the chain.** Postings ask for signal-to-enrichment-to-CRM-to-sequence systems; the person who shows the whole path reads differently from the person who shows one tool.
- **A self-measured result.** Clay's own posting and others ask to "measure performance, adoption, and business impact of what you build". A number the job seeker can reproduce beats an adjective (number lock applies).
- **Written communication.** Several postings test it directly ("you'll be authoring the templates, prompts, and frameworks").

What this implies for the Resume (Judgement):

1. **One through-line, stated once, near the top**: what the job seeker does for a revenue team in a sentence a reader can repeat (for example "builds the data and automation path from lead signal to CRM to outbound"). Everything else is a Fact that proves it; items that don't prove it are candidates to drop (B3).
2. **A signature result per through-line**, not a list of ten: one dedup or enrichment figure the job seeker can walk through from raw to cleaned.
3. **Proof the reader can click**, since postings ask "show us what you've made": public repo or write-up, if one exists (Open item 4).
4. **Do not answer a thin history with a longer tools list.** Resume Genius 56% (1.2), and the "tool-operator" red flag in the Clay hiring guide (via `gtm-engineer-requirements.md`).

---

## 5. The line: what pitching beyond what was done costs

### 5.1 What background verification checks (Excerpt; Vendor)

| Check | What it compares | Source |
|---|---|---|
| Employment verification | Employer name, designation, tenure, reason for leaving; "confirm job titles, responsibilities, and work duration" via the previous employer's HR; EPFO/UAN records; reporting manager by WhatsApp in some products; dual employment (moonlighting) | AuthBridge (blog 2023-03-30, 2026-03-11), SpringVerify (2026-02, 2022-10), Asuraa (2026-10-13, Secondary) |
| Education verification | Degree, institution, year, with the registrar or authorised source | same |
| **CV validation** | "Comparing the facts mentioned by the candidate in the CV against the details filled in the Candidate Information Form ... for any inconsistencies in the Education and Employment checks" | AuthBridge, authbridge.com/checks/cv-validation |
| Others | Identity, address, criminal records, references | same |

I found no BGV vendor page listing a test of tool proficiency or software skill (Inference from absence in the pages read; Unverified as a universal). Skill claims are probed in the interview, a work sample or the first months. Consent is taken first and discrepancies "often emerge after a job offer is made" (AuthBridge, 2025-08-20).

### 5.2 Published discrepancy rates (Vendor; each vendor sells screening; "discrepancy" is the vendor's definition and includes honest errors and unreachable employers)

- AuthBridge, *Workforce Fraud Files 2025* (BGV data, October 2024 to March 2025, "lakhs of candidate cases"): 6% discrepancy for white-collar, 4% for gig workers; employment checks 13% and "resume checks at 17%" in the report's text (the press release gives 13% for employment; the 17% figure appears in the PDF excerpt and I could not reconcile what "resume checks" counts, Unverified); education checks 5%; IT/ITES overall 9.46% and "resume discrepancies in BPO/ITES/IT" 18.83%; BFSI 11.69%, with 29% of its cases showing employment misrepresentation (inflated tenure or company names, or an undisclosed termination).
- AuthBridge, *Workforce Fraud Files H1 FY26* (released 2026-02-16): white-collar 4.33%, on-demand 5.61%.
- First Advantage, India Employment Screening Trends, half-year 2025 (press release 2025-11-04): sectors named "much higher than the overall average of 13 percent" in Q2 2025; the excerpt does not say what the 13% is a rate of (Unverified wording).
- HireRight, 2025 Global Benchmark Report: more than three-quarters of businesses found candidate discrepancies in the last 12 months; globally 13% found on average at least one discrepancy per five candidates; undisclosed criminal convictions and education and employment discrepancies were most common.

Reading: the big, repeated categories are *employment* and *education* facts, not tool claims. A bigger-sounding title, a stretched date, or a responsibility the employer's HR will not confirm sits squarely in what is checked.

### 5.3 What happens on a finding (Excerpt)

- **United States:** an offer conditional on a background check can be rescinded for misrepresentation. In *Wittmer v. Phillips 66* (S.D. Tex. 2018; a Fifth Circuit opinion in the same case is summarised in a 2019-02-13 letter to the US Supreme Court, which is where I read the facts; Unverified beyond that summary), the employer rescinded after a HireRight report showed the applicant's stated employment end date did not match; the court held the misrepresentation was a legitimate, non-discriminatory reason. SHRM notes rescinding an offer is "not illegal in most cases" under at-will employment, and that US FCRA notice steps apply when a background report is the reason.
- **India:** the Supreme Court in *Satish Chandra Yadav v. Union of India* (2022-09-26, a uniformed-service case) accepted that false information or suppression on a verification form can justify termination but held that mere suppression need not be the sole reason and that objective criteria apply. That is a public-sector setting; I did not find a private-sector Indian authority this session (Unverified for private employers). In practice the offer letter's conditions and the company's policy decide, and a discrepancy is typically handled as a cleared/not-cleared status.
- **Interview probing:** Roulin, Bangerter and Levashina (2015) found interviewers poorer at spotting deceptive impression management than honest, and a 2023 BGSU study found each deceptive facet lowered perceived plausibility (both via `resume-honest-self-promotion.md`, Search-only there). So the risk of a *tool* over-claim is less a detected lie than a thin answer to "walk me through it".

### 5.4 Where the cost actually lands, by move (Judgement)

| Move | Cost if over-claimed | Honest form that keeps the gain |
|---|---|---|
| Inflate a title or tenure | Employment verification and CV validation; offer pulled or withdrawn after the fact | Use the title as the employer's HR would confirm, with a descriptor line for what the work was (E-rules already hold this). |
| Claim a tool never used (HubSpot, Asana) | Work sample / interview / probation; no BGV line, but "Skills I can't back" ends interviews | Name the category with the real tool in brackets; put "same model" in the cover letter. |
| Claim depth (expert, advanced, owned) beyond the Fact | Interview probe | Use the verb the Fact supports (verb ceiling) and keep the true size in the clause. |
| Claim an outcome number larger than recorded | CV validation does not check it; the interviewer or reference may | Number lock. |
| Claim an adjacent *function* (sales engineering, data engineering) | Interview, and an employer that hired for something you can't do | L3: cover letter / LinkedIn / interview as "the same work in a [function] setting", never as ability on the Resume. |

---

## 6. Concrete wording patterns (before, after). Hypothetical inputs, each run against the real Fact text by `/yaarjoy-navi-write` before use

Facts used as inputs are those named in `resume-summary-adjacent-capability.md` §2.2 (Pipedrive admin, a 222-field audit, 1,500 duplicates removed, a Clay/Hunter/RocketReach enrichment pipeline, a hand-run lead-scoring workflow, a SQLite table, GitHub Projects board). Figures are quoted from that file; they are not re-verified here.

**P1. Category with the real tool in brackets (Skills line and bullet noun)**
- Before: `CRM: Pipedrive, HubSpot, Salesforce`
- After: `CRM administration and data quality (Pipedrive)`; `Lead enrichment (Clay, Hunter, RocketReach)`
- Why: meets "CRM systems" / "or similar" postings in their words (2.1) and the keyword search for the tool name (2.4). HubSpot and Salesforce are dropped because no Fact shows them (K1/B3).

**P2. Use the posting's noun when the activity is the same**
- Posting says: "audits to identify missing, inaccurate, duplicate, or inconsistent CRM data".
- Before: `Cleaned up the CRM.`
- After: `Audited a 222-field CRM for missing and duplicate records and removed 1,500 duplicate organizations (Pipedrive).`
- Why: the noun is the posting's, the numbers are Facts, nothing is added (Term-reuse test passes).

**P3. Experience in a tool family by showing the activity, not the product list (project-management tools)**
- Before: `Tools: Asana, Notion, Trello, Jira`
- After (bullet): `Ran delivery as an issue board with statuses, milestones and blocked-by links (GitHub Projects), and kept the order of work visible to the team.` (if the Facts support "to the team"; otherwise drop the tail)
- Skills line: `Project management: issue boards, milestones, dependency tracking (GitHub Projects)`
- Cover letter / interview only: "A board is a board: issues, status, owner, due date, dependencies. I run mine in GitHub Projects and would expect to be working in Asana or Trello within a few days." The prediction is the job seeker's to stand behind, so it sits where a limit can ride along.
- Why: this is the job seeker's own instinct ("show that I have experience in project management tools"), at L1; the product names never enter the Resume as skills.

**P4. Amplify the small Fact the posting asks for (own bullet, true size)**
- Posting asks: "lead scoring, routing, and SLAs".
- Before (clause inside a long bullet): `... also did some lead scoring using Claude Code.`
- After (own bullet, top of the group): `Lead scoring and qualification: designed a fit score from company type, size, region and title with tiers and a qualify rule; tuned the cutoffs after reps flagged wrongly disqualified leads.`
- Left out on purpose: "automated" (the Fact says it ran by hand) and "routing" and "SLAs" (no Fact).
- Why: position + own bullet + the posting's noun. Scope unchanged.

**P5. SQL, because Excel does not imply it**
- Before: `Excel, SQL, data analysis` (SQL justified by Excel).
- After: only where a Fact exists: `Built a SQLite table for [the Fact's purpose] and queried it with SQL (Claude Code-assisted)`, with the level the Fact supports; Excel left out unless a Fact uses it.
- Why: the reference taxonomy treats them as different categories (2.2) and the Skills rule (K1) requires a Bullet.

**P6. Summary line: capability noun for done work (L2), never potential**
- Before: `Fast learner who can master any CRM and any automation tool.` (potential, banned by P1; also an unfalsifiable boast)
- After: `Builds lead-data, CRM and outbound automation for B2B sales teams: enrichment, deduplication, scoring and signal-timed sequences.` (each noun is a done Fact)
- Why: names the parent activities the Facts are examples of; passes the one-example test.

**P7. The beyond-what-I-did sentence, in the surfaces that can carry it (cover letter / LinkedIn About / interview)**
- `I have not administered HubSpot in production. What I have done in Pipedrive is the same set of tasks: field design, automations, dedup, reporting. I would start by mapping my Pipedrive setup onto HubSpot objects and workflows and show you that map in the first week.`
- Why: states the gap, names the transferable Fact, offers a check. This is the "I am capable" pitch with a limit attached, which `resume-summary-adjacent-capability.md` §1 finds is the only form that survives probing.

**P8. Title and date: no pitch beyond**
- Before (invented example): a title line of `Sales Operations Manager` where the employer's HR will confirm `Management Associate`.
- After: the title the employer confirms, with a descriptor line for what the work was (existing E-rules). This is the item BGV checks directly (5.1).

---

## 7. Rules that follow (Judgement; for the builder or the job seeker to adopt, nothing changed by this file)

1. **Write each claim in two layers: the category noun (the posting's word) and the real tool in brackets.** Never the tool alone when the category is what is asked, never the category alone when a search for the tool is likely.
2. **Match the posting's grammar before choosing the claim.** "X, Y, or similar" and "CRM systems" accept the category; "N+ years in <tool>" accepts only that tool. When the posting names one tool, write the nearest true Fact and take the gap to the cover letter.
3. **Cross-tool inference is allowed within one category and one activity.** It stops at a product name, a depth word (expert, advanced, owned) or a different category (Excel to SQL).
4. **Amplify by position, own bullet, the posting's noun and bold. Do not amplify by verb, scope or number.** Keep the true size in the clause when it changes what the reader infers ("by hand", "one", "first version").
5. **An amplified item must pass three follow-ups: what exactly, how, what happened.** If the answer to the third is weak, lower the prominence, not the honesty.
6. **A thin work history is not answered with a longer skills list.** Resume Genius's 56% says it reads worse.
7. **Everything that BGV compares (employer, title, dates, degree) is quoted as the employer will confirm it.** Pitching lives in the descriptor and the bullets, not the title line.
8. **"I can also do Y" lives in the cover letter, LinkedIn About and the interview, with the gap named and a check offered.** The Resume carries only L0-L2.
9. **The Resume's through-line is one sentence and the Facts prove it.** Drop what doesn't (B3).
10. **Check a changed Resume against both gates before sending:** does the text parse (no text in images, one column), and does the first screen carry the title line, the through-line and the strongest Fact.

---

## 8. Open items

1. **Which gate fails for this job seeker is not known.** No Outcome data in this file says whether applications are failing to be found or failing at the skim. The Outcomes in `docs/fit-playbook.md` may; I did not read the database this session. The answer decides whether to spend effort on keywords (gate 1) or on the top third of the page (gate 2).
2. **Naukri profile versus resume.** Resdex searches profile fields (headline, key skills). A key-skills line could carry category terms ("CRM administration", "Project management tools", "Lead enrichment") plus the real tools. Whether the K1 rule applies to a profile field is a decision for the job seeker.
3. **PM-tool category.** Whether "Project management (GitHub Projects)" belongs in the Skills line, a bullet, or neither depends on which Facts exist about the board (who used it, what was tracked). Not checked here.
4. **Public proof.** Postings ask "show us what you've made". Whether a public repo, write-up or demo exists to link is not known from this research.
5. **Gaps in the evidence.** No controlled study of resume wording against shortlist rates. No India recruiter-skim study. The Indian BGV rates are vendor data with vendor definitions. I found no BGV source that tests tool proficiency, but could not prove none does. No private-sector Indian case law on resume misrepresentation was found. Sample sizes of the 2018 Ladders study and the exact basis of First Advantage's 13% were not in the excerpts.
6. **Unverified, collected:** the 17% "resume checks" figure and how it relates to the 13% employment-check figure (AuthBridge 2025 PDF vs press release); Naukri's 30-skill cap (third-party only); Lever's knockout behaviour (relayed from a third party, not read at Lever's own page); whether Naukri's AI ranking weighs profile completeness or recency (third-party claims only).

---

## Sources (all read as search-result excerpts on 2026-10-31 unless noted; none fetched in full)

| URL | Date of page | Used for |
|---|---|---|
| https://support.greenhouse.io/hc/en-us/articles/41131886674075-Talent-Matching-FAQ | 2026-10-05 | No auto-reject or auto-advance; human decisions; unparsed-skill warning (1.1) |
| https://support.greenhouse.io/hc/en-us/articles/115004600186-Search-resumes-for-keywords | 2022-06-06 | Full-text keyword search (1.1) |
| https://www.greenhouse.com/product-features/greenhouse-talent-filtering-keyword-search | 2025-02-03 | Preferred (OR) / Required (AND) keywords (1.1) |
| https://www.lever.co/blog/ai-resume-screening | 2026-09-08 | Lever screening flow; humans decide (Vendor) |
| https://sureshortlist.com/blog/how-greenhouse-and-lever-parse-and-rank-resumes | 2026-09-01 | Knockout rules act on form answers; Lever knockout relayed (Secondary) |
| https://doc.workday.com/workday-education/en-us/course-manuals/recruiting-for-administrators/recruiting-subprocesses.html | undated | Review Candidate: Move Forward or Decline |
| https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html | 2023-06-23 | Parsing does not fill Skills or Languages; format sensitivity |
| https://www.hrlens.io/articles/how-workday-greenhouse-taleo-parse-your-resume | 2026-09-15 | Searchability and knockouts, not keyword rejection (Vendor, Secondary) |
| https://www.jobscan.co/blog/greenhouse-ats-what-job-seekers-need-to-know/ | 2026-09-25 | Greenhouse ranks, does not reject; use the job's terms (Vendor, Secondary) |
| https://www.naukri.com/blog/recruiter-resdex | 2026-05-14 | Resdex keyword logic, mandatory first keyword, tools-and-skills guidance, AI ranking (Vendor primary) |
| https://www.naukri.com/faq/recruiter-resdex | undated | Any/All/Exclude, Boolean, fresher search at 0-0 or 0-1 years |
| https://www.naukri.com/naukri360/ats-resume-checker | 2026-03-16 | "Skills only implied, never named"; automatic rejection only via knockout (Vendor) |
| https://www.naukri.com/blog/recruiter-job-posting | 2026-03-10 | Recruiters' key-skill examples: tools (Salesforce, Zoho CRM, Excel) and skill sets |
| https://www.applyvita.com/ats-guides/naukri ; https://atsscorechecker.io/portals/naukri ; https://www.atsalign.com/blog/how-to-pass-naukri-ats | 2026-05-29; 2026-09-14; 2026-04-15 | Secondary reads of Resdex; 30-skill cap (Unverified) |
| https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf | 2018-11-02 | 7.4 s skim; layout, bold titles, keyword-stuffing note (Vendor primary) |
| https://www.forbes.com/sites/susanadams/2012/03/26/what-your-resume-is-up-against ; https://www.prnewswire.com/news-releases/theladders-reveals-that-job-seekers-have-six-seconds-to-succeed-143629046.html | 2012-03-26; 2012-03-21 | 2012 study: 30 recruiters, 6 s, 80% on six items |
| https://www.hbs.edu/managing-the-future-of-work/Documents/research/hiddenworkers09032021.pdf (and https://www.accenture.com/content/dam/accenture/final/a-com-migration/r3-3/pdf/pdf-169/accenture-hidden-worker-report.pdf) | 2021-09 | 88% / 94% exact-criteria vetting; >90% use RMS to filter or rank |
| https://resumegenius.com/blog/job-hunting/hiring-insights-report | 2026-01-30 | 90% summary; 85% skills section; 56% skills-over-history reads worse (Vendor) |
| https://resumegenius.com/blog/job-hunting/hiring-trends-survey ; https://resumegenius.com/blog/job-hunting/in-demand-job-skills | 2024-06-13; 2023-09-22 | Lying as top interview red flag (section title); 38% learn skills via references (Vendor) |
| https://www.naceweb.org/about-us/press/2026/how-new-grad-job-seekers-can-stand-out-with-potential-employers | 2026-04-10 | 70% skills-based hiring; link skills to evidence |
| https://careers.onpay.com/jobs/8506586-gtm-systems-engineer ; https://eye-able.jobs.personio.com/job/2537332?language=en ; https://jobs.foundationcapital.com/companies/captivateiq/jobs/98097626-gtm-engineer ; https://jobs.ashbyhq.com/clasp-group/27bd4a50-6ea4-4c96-a10e-25acbb7f181e ; https://jobs.lever.co/enablecomp/84e03979-4a96-4646-a54a-2362757c6746 ; https://jobs.ashbyhq.com/claylabs/9f8067d1-61cf-42cd-aad7-0ac54de8b345 ; http://builtin.com/job/gtm-engineer/9883920 ; https://www.salescaptain.io/job/junior-gtm-engineer ; https://capd.mit.edu/jobs/cruitical-gtm-engineer-2/ | 2026-10-06; 2026-10-28; undated; undated; undated; 2025-08-05; undated; undated; 2026-10-15 | Requirement grammar, builder evidence, "show us what you've made" (2.1, 4) |
| https://www.onetcenter.org/dl_files/database/db_29_3_excel/Technology%20Skills.xlsx (and the 28.1 and 29.0 files) ; https://www.onetonline.org/search/hot_tech | Lightcast data Jan-Dec 2025 | Commodity categories (CRM, sales and marketing, spreadsheet, database query, project management); HubSpot 64,515 and Asana 44,167 postings (2.2) |
| https://weclouddata.com/blog/sql-vs-excel/ | 2025-12-02 | Excel and SQL complementary, SQL harder initially (Vendor) |
| https://authbridge.com/newsroom/authbridge-exposes-indias-hiring-red-flags/ ; https://authbridge.com/wp-content/uploads/2025/08/Workforce-Fraud-Files-2025.pdf | 2025-08-20 | 6% / 4%, employment 13%, education 5%, sector rates, discrepancies after offer (Vendor) |
| https://authbridge.com/newsroom/authbridge-releases-workforce-fraud-files-h1-fy26-hiring-discrepancies-persist-across-white-collar-and-gig-workforce | 2026-02-16 | 4.33% / 5.61% (Vendor) |
| https://www.prnewswire.com/in/news-releases/first-advantage-releases-half-year-2025-india-employment-screening-trends-report-302603940.html ; https://www.aninews.in/news/business/first-advantage-releases-half-year-2025-india-employment-screening-trends-report20251104172402 | 2025-11-04 | India half-year trends; "overall average of 13 percent" wording (Vendor, Unverified basis) |
| https://www.hireright.com/blog/hireright-releases-2025-global-benchmark-report | 2025 | Discrepancy finding rates (Vendor) |
| https://authbridge.com/checks/cv-validation/ ; https://authbridge.com/blog/how-do-companies-do-background-checks-in-india ; https://authbridge.com/blog/what-is-background-verification | 2023-07-31; 2023-03-30; 2026-03-11 | What BGV and CV validation compare (Vendor) |
| https://in.springverify.com/blog/how-the-background-verification-is-done/ ; https://support.springworks.in/portal/en/kb/articles/what-is-an-employment-verification | 2026-02-21; 2022-10-13 | Employment checks: designation, tenure, responsibilities, EPFO/UAN (Vendor) |
| https://asuraa.in/blog/employment-verification-letters-and-documents-india | 2026-10-13 | Employer HR confirms dates, designation, exit; EPFO service history (Secondary) |
| https://api.sci.gov.in/supremecourt/2019/27741/27741_2019_1_1502_38521_Judgement_26-Sep-2022.pdf | 2022-09-26 | Satish Chandra Yadav v. Union of India: suppression of facts, objective criteria (public-sector context) |
| https://www.supremecourt.gov/DocketPDF/18/18-107/88297/20190213155623953_2019.02.13%20Letter%20to%20Court%20re%20Wittmer%20opinion.pdf ; https://law.counselstack.com/opinion/wittmer-v-phillips-66-co-txsd-2018 | 2019-02-13; 2018-04-04 | Wittmer v. Phillips 66: offer rescinded after background-check discrepancy |
| https://www.shrm.org/topics-tools/news/talent-acquisition/beware-rescinding-job-offers-can-prompt-legal-consequences | undated | Rescinding is lawful in most at-will cases; FCRA adverse-action notice |
| Repo: `docs/research/resume-honest-self-promotion.md`, `resume-summary-adjacent-capability.md`, `tool-fluency-and-exploration.md`, `resume-rules-evidence-audit.md`, `resume-merging-result-numbers.md` | 2026-10-29 to 2026-10-31 | Henle et al. 2019, Bourdage et al. 2018, Roulin et al. 2015, BGSU 2023 (all Search-only there); L0-L4 ladder; K1/B3/P1 rules; Facts used in section 6 |
