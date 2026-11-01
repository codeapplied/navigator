# Cold resume review: what predicts a shortlist

Researched 2026-10-31 by the deep-research workflow (run `wf_6448959b-bfa`, 22:33 to 22:55 IST), a rerun of the issue-709 run `wf_38130109-e15` that the VM shutdown cut off at 20:59 IST. Saved on the job seeker's "save it" (2026-11-01). Each claim was voted on by three verifier agents; `vote` is confirm-refute. Not yet read by a human against its sources.

**Question asked:** How should a cold review of a resume work, to predict whether it gets shortlisted? Research from scratch, using independent primary and high-quality sources: how recruiters actually screen (eye-tracking and time-per-resume studies, ATS parsing and keyword matching), what a reviewer should judge (relevance to the role, evidence and results, credibility of claims, clarity and scannability, red flags), how to set up the reviewer (what information it should and should not be given, persona and role, rubric versus holistic read, bias and consistency problems, whether an LLM reviewer is reliable against human recruiters), and what output format is most useful to the candidate (ranked fixes, a first-impression read, checks that a human can verify). Context: the resume is for GTM engineering, RevOps and sales-ops roles at startups and mid-size companies, in India and internationally, for a career changer with an engineering degree and an MBA. Do not assume any existing reviewer design. Report what the evidence says a good cold review contains, how strong the evidence is for each point, and where sources disagree.

## 1. Summary

The verified evidence supports a narrow set of conclusions about cold resume review. Resume ratings by humans have very low criterion validity for job performance (r about .04 to .06), so a review should be framed as a prediction of screening reaction and not of candidate quality. LLM reviewers are unreliable if used naively: they miss the more qualified resume in controlled pairs, disagree with each other (39% of judgments differ), agree only weakly with humans zero-shot (r about 0.34 to 0.38), and favour AI-polished text. Structured prompting (chain-of-thought with examples) narrows the gap with humans, so a rubric with worked examples is better supported than a holistic read. The verified set did not confirm the time-per-resume figures, eye-tracking fixation claims, ATS keyword filtering, or the output-format question, so those parts of the question remain unanswered by this evidence. Only the weakly sourced point stands that employers report rigid criteria exclude qualified people (88% to 94%, self-reported).

## 2. Findings that survived verification

### 2.1 LLM reviewers are not reliable as simple pairwise or ranking judges

LLM reviewers are not reliable as simple pairwise or ranking judges: in controlled pairs with known ground truth, many models pick the more qualified resume less than 90% of the time when one qualification differs and less than 95% at two. They do not abstain when candidates are equal and select different demographic groups at different rates. Reliability improves with larger differences (k=3) and bigger models.

- **Confidence:** medium · **Vote:** 3-0 (both)
- **Evidence:** Castleman et al., Feb 2026, 9 models, synthetic resumes built from 186 Greenhouse job descriptions. Preprint, single study; the scale effect was not directly verified. Votes 3-0 on both claims.
- **Sources:**
  - https://arxiv.org/pdf/2602.18550

### 2.2 Unrefined (zero-shot) GPT-4 Turbo agrees only weakly with trained human raters on resume constructs (mean correlation about 0

Unrefined (zero-shot) GPT-4 Turbo agrees only weakly with trained human raters on resume constructs (mean correlation about 0.38 Skills, 0.34 Certifications), but chain-of-thought prompting with examples substantially improves alignment (exact matches on Certifications rose from 34 to 122). This favours a rubric with worked examples over a bare holistic prompt.

- **Confidence:** medium · **Vote:** 2-1 (both)
- **Evidence:** Vaishampayan et al., Findings of NAACL 2025, 736 real resumes, gold standard from trained human raters. Verifiers read an aggregator page and not the paper table. Only GPT-4 Turbo tested, and the task is resume-to-job match, not shortlisting. Votes 2-1 on each.
- **Sources:**
  - https://lacuna.tiptreesystems.com/work/human-and-llm-based-resume-matching-an-observational-study/wrk_5218ff2ea6fd766edac49c74431a6308
  - https://aclanthology.org/2025.findings-naacl.270

### 2.3 Different frontier LLM judges disagree with each other

Different frontier LLM judges disagree with each other: three OpenAI models gave different final high/low judgments on 39% of 1,655 resumes, and one model scored systematically higher. A single LLM reviewer's calibration is model-specific, so use a fixed model, fixed rubric and ideally several runs or models. The same paper's accuracy figures use LLM-made ground truth, not recruiter decisions, so they say nothing about agreement with real shortlisting.

- **Confidence:** medium · **Vote:** 3-0 (both)
- **Evidence:** AutoScreen-FW, Mar 2026 preprint, Japanese job-hunting resumes, quality labels not shortlist outcomes, all three judges from one vendor, no repeat-run test. Votes 3-0 on both claims.
- **Sources:**
  - https://arxiv.org/pdf/2603.18390

### 2.4 LLM screeners prefer AI-generated resume text over human-written text of equivalent content (self-preference about 67% to 82%), and in simulated pipelines candidates using the same LLM as the evaluator were 23% to 60% more likely to be shortlisted

LLM screeners prefer AI-generated resume text over human-written text of equivalent content (self-preference about 67% to 82%), and in simulated pipelines candidates using the same LLM as the evaluator were 23% to 60% more likely to be shortlisted. A reviewer should be told to judge substance and not polish, and prompt design should control for style. Simple interventions are reported to reduce the bias, but that specific claim was refuted in verification (1-2) so its size is unconfirmed.

- **Confidence:** medium · **Vote:** 3-0 and 2-1
- **Evidence:** Xu, Li and Jiang, 2,245 resumes, 24 occupations, simulated hiring, working paper with non-archival conference versions; figures changed between versions (v1 68-88%). Press article is secondary. One study, no replication found. Votes 3-0 and 2-1.
- **Sources:**
  - https://www.rhsmith.umd.edu/news/ai-hiring-tools-may-favor-their-own-work-smith-study-finds
  - https://arxiv.org/abs/2509.00462

### 2.5 Human resume ratings have very low criterion validity

Human resume ratings have very low criterion validity: in a second study, resume assessments related to job performance at only r = .04 to .06 and favoured male and moderately aged applicants (adverse impact potential). A cold review should therefore claim to predict how a screener will react, not how good the candidate is, and should be checked for bias.

- **Confidence:** low · **Vote:** 2-1
- **Evidence:** Seminar abstract (Dec 2025), not the paper; no sample or authors beyond the speaker given. A search found a similar independent abstract (about .04 to .07) and another study at about .05, but a related claim that resume ratings predicted turnover at r = -.25 was refuted 0-3. Vote 2-1.
- **Sources:**
  - https://acem.sjtu.edu.cn/academic/92082.html

### 2.6 ATS auto-rejection in Greenhouse is a rule on a candidate's answer to a Yes/No, Single-select or Multi-select question, with a rejection reason and optional tag and email; the documentation describes no score or ranking of resume content

ATS auto-rejection in Greenhouse is a rule on a candidate's answer to a Yes/No, Single-select or Multi-select question, with a rejection reason and optional tag and email; the documentation describes no score or ranking of resume content. For the candidate, knockout questions (work authorisation, location, years, notice period) matter in screening as much as resume wording. This applies to Greenhouse only, and the stronger form that wording can never trigger it was refuted 1-2.

- **Confidence:** medium · **Vote:** 3-0
- **Evidence:** Vendor documentation, updated Jan 2026. The claim that it is not a score rests on the article's silence. Vote 3-0 for the narrow claim; 1-2 against the broader no-keyword claim.
- **Sources:**
  - https://support.greenhouse.io/hc/en-us/articles/360000653472-Auto-reject

### 2.7 Employers report that rigid job-description criteria exclude qualified people

Employers report that rigid job-description criteria exclude qualified people: 88% (high-skills) and 94% (middle-skills) agree qualified candidates are vetted out for not matching exact criteria. This supports checking explicit match against the posting's stated requirements, especially for a career changer, but it is opinion and not measured rejection.

- **Confidence:** medium · **Vote:** 3-0
- **Evidence:** HBS/Accenture Hidden Workers survey, 2021, over 2,250 executives, US, UK and Germany only, agreement with a leading statement. Does not cover India. The related claim that over 90% of employers use RMS filtering was refuted 1-2. Vote 3-0.
- **Sources:**
  - https://www.hbs.edu/managing-the-future-of-work/Documents/research/Hidden%20Workers%20Executive%20Summary.pdf

### 2.8 The widely quoted recruiter time-per-resume numbers rest mostly on self-report; only TheLadders (eye-tracking) and Workopolis (site tracking) used quantitative behavioural methods, per one recruiter-firm blog

The widely quoted recruiter time-per-resume numbers rest mostly on self-report; only TheLadders (eye-tracking) and Workopolis (site tracking) used quantitative behavioural methods, per one recruiter-firm blog. No specific seconds figure, fixation-point share, or 'initial glance versus full read' claim survived verification.

- **Confidence:** low · **Vote:** 3-0
- **Evidence:** Secondary recruitment-firm blog (2022). The claim is a faithful report of the page, not verified against the original studies; 'most compelling' is the blog's opinion. All specific 6-second, 7.4-second and 80%-of-attention claims were refuted or failed verification (0-3 or 1-2), and the claim that published times range from 6 s to 3 min 14 s was refuted 0-3. Vote 3-0.
- **Sources:**
  - https://www.barclaysimpson.com/how-long-do-recruiters-spend-looking-at-cv/

## 3. Caveats

Many of the strongest-looking claims did not survive verification: the 6-second and 7.4-second figures, the six fixation points covering about 80% of attention, the over-90% RMS filtering figure, the six-month gap filter, resume validity predicting turnover, and the finding that instructing an evaluator to ignore origin plus majority voting cut bias by half were all refuted or split. So the evidence says little about how recruiters scan, how ATS keyword matching works, or what output format helps candidates. Nothing was verified for India or for GTM/RevOps/sales-ops roles or for career changers. The LLM studies are mostly 2025 to 2026 preprints on synthetic or non-Western resumes with single models, and they measure resume quality or match, not shortlisting. Model behaviour changes quickly, so figures may not carry over to current models. Several confirmed claims rest on secondary sources (an aggregator page, a seminar abstract, a press article). Nothing here tests ranked-fix lists, first-impression reads or checkable-claim formats.

## 4. Open questions

- How well does an LLM reviewer with a rubric and worked examples predict real recruiter shortlisting decisions for GTM, RevOps and sales-ops resumes, as opposed to agreeing with other LLMs or raters?
- What do recruiters actually look at, and for how long, in the first screen, using a behavioural study with a clear sample and not self-report or a vendor blog?
- How do keyword and parsing systems used in India and by startups and mid-size companies treat resumes with a career change and an MBA, beyond Greenhouse knockout questions?
- Which review output (ranked fixes, first-impression read, or claims a human can verify) leads candidates to better outcomes, and does it matter whether the reviewer sees the job posting?

## 5. Refuted or split claims

| Claim | Vote | Source |
|---|---|---|
| Greenhouse auto-reject is triggered only by applicants' answers to custom job-post questions of type Yes/No, Single-select or Multi-select. It does not use resume content, keywords or parsing, so a resume's wording cannot trigger it in Greenhouse. | 1-2 | https://support.greenhouse.io/hc/en-us/articles/360000653472-Auto-reject |
| More than 90% of employers surveyed use their recruiting management system to initially filter or rank candidates (94% for middle-skills, 92% for high-skills roles). | 1-2 | https://www.hbs.edu/managing-the-future-of-work/Documents/research/Hidden%20Workers%20Executive%20Summary.pdf |
| The TheLadders 2018 eye-tracking study of 30 recruiters found an average initial resume screen of 7.4 seconds, up from about 6 seconds in the 2012 study. | 1-2 | https://resumeheatmap.com/eye-tracking-study |
| Six fixation points (name, current title, current company, employment dates, previous title and company, education) captured nearly 80% of recruiter attention in initial screening. | 0-3 | https://resumeheatmap.com/eye-tracking-study |
| The widely cited '6-second' resume figure measures only the initial triage/fit glance, not total review time; resumes that pass can get a fuller read of minutes. | 0-3 | https://perpportal.com/six-second-resume-myth-eye-tracking-study/ |
| TheLadders' 2012 eye-tracking study (about 30 recruiters) found about 80% of scan time went to six data points: name, current title, current company, previous title, previous company, and start/end dates. | 0-3 | https://perpportal.com/six-second-resume-myth-eye-tracking-study/ |
| The evidence is weak on precise seconds: the sample is small, job types, seniority and resume length were not specified, the publisher is a job-search company with a marketing interest, and a critic says the 2018 study did not disclose how many times its process was repeated. Scanning patterns (top-left dominance, F-shape) are better supported. | 1-2 | https://perpportal.com/six-second-resume-myth-eye-tracking-study/ |
| Published figures for recruiter CV screening time range widely, from about 6 seconds (TheLadders) to about 3 min 14 s (New College of the Humanities). Most are self-reported, so the range does not settle the question. | 0-3 | https://www.barclaysimpson.com/how-long-do-recruiters-spend-looking-at-cv/ |
| The Harvard Business School 'Hidden Workers' study (Sept 2021) reports ATS software is used by about 75% of US employers to filter job candidates. | 1-2 | https://www.cnet.com/tech/automated-hiring-software-rejects-millions-of-qualified-job-candidates-by-mistake |
| Many employers configure ATS/RMS to automatically screen out resumes with a work-history gap of more than six months, so a recruiter never sees the application. This is a negative filter that can reject candidates who meet the requirements. It is relevant to a career changer. | 0-3 | https://www.cnet.com/tech/automated-hiring-software-rejects-millions-of-qualified-job-candidates-by-mistake |
| Across a study of resume criterion validity, resume assessments were essentially unrelated to job performance (r = .05) but modestly predicted turnover (r = -.25). | 0-3 | https://acem.sjtu.edu.cn/academic/92082.html |
| Telling the AI evaluator to ignore a resume's origin, plus majority voting across multiple models, cut self-preference bias by more than half. | 1-2 | https://www.rhsmith.umd.edu/news/ai-hiring-tools-may-favor-their-own-work-smith-study-finds |
| TheLadders' 2012 eye-tracking study put the average initial recruiter scan at 7.4 seconds, based on a small sample of 30 recruiters; the page says the headline figure oversimplifies the research. | 0-3 | https://resumeheatmap.com/how-long-recruiters-look-at-resumes |

## 6. Sources fetched

| Source | Quality | Angle | Claims |
|---|---|---|---|
| https://resumeheatmap.com/eye-tracking-study | secondary | Recruiter screening behavior | 4 |
| https://perpportal.com/six-second-resume-myth-eye-tracking-study/ | secondary | Recruiter screening behavior | 5 |
| https://resumeheatmap.com/how-long-recruiters-look-at-resumes | blog | Recruiter screening behavior | 5 |
| https://www.barclaysimpson.com/how-long-do-recruiters-spend-looking-at-cv/ | secondary | Recruiter screening behavior | 5 |
| https://jobcannon.io/blog/how-long-do-recruiters-spend-on-a-resume | blog | Recruiter screening behavior | 5 |
| https://arxiv.org/pdf/2603.18390 | secondary | Recruiter screening behavior | 5 |
| https://support.greenhouse.io/hc/en-us/articles/360000653472-Auto-reject | primary | ATS parsing and keyword matching | 4 |
| https://help.lever.co/s/article/Understanding-Resume-Parsing | unreliable | ATS parsing and keyword matching | 0 |
| https://www.hbs.edu/managing-the-future-of-work/Documents/research/Hidden%20Workers%20Executive%20Summary.pdf | primary | ATS parsing and keyword matching | 4 |
| https://atsgrader.com/guides/ats-platform-comparison | blog | ATS parsing and keyword matching | 5 |
| https://scale.jobs/blog/greenhouse-ats-does-it-automatically-reject-your-resume | blog | ATS parsing and keyword matching | 5 |
| https://www.cnet.com/tech/automated-hiring-software-rejects-millions-of-qualified-job-candidates-by-mistake | secondary | ATS parsing and keyword matching | 5 |
| https://arxiv.org/pdf/2602.18550 | primary | Resume evaluation criteria and validity | 5 |
| https://acem.sjtu.edu.cn/academic/92082.html | secondary | Resume evaluation criteria and validity | 5 |
| https://home.ubalt.edu/tmitch/645/session 4/Schmidt & Oh validity and util 100 yrs of research Wk PPR 2016.pdf | unreliable | Resume evaluation criteria and validity | 0 |
| https://www.rhsmith.umd.edu/news/ai-hiring-tools-may-favor-their-own-work-smith-study-finds | secondary | LLM reviewer reliability and bias | 5 |
| https://www.researchgate.net/publication/401133161_Measuring_Validity_in_LLM-based_Resume_Screening | unreliable | LLM reviewer reliability and bias | 0 |
| https://lacuna.tiptreesystems.com/work/human-and-llm-based-resume-matching-an-observational-study/wrk_5218ff2ea6fd766edac49c74431a6308 | primary | LLM reviewer reliability and bias | 5 |
| https://revnu.partners/blog/gtm-engineer-hiring | blog | GTM/RevOps role hiring context and feedback format | 5 |
| https://www.revsearch.io/blog/gtm-engineer-vs-revops-leader | blog | GTM/RevOps role hiring context and feedback format | 5 |
| https://www.herohunt.ai/blog/how-to-hire-gtm-engineer-2026/ | blog | GTM/RevOps role hiring context and feedback format | 5 |

## 7. Run stats

angles 5 · sourcesFetched 21 · claimsExtracted 87 · claimsVerified 25 · confirmed 12 · killed 13 · unverified 0 · afterSynthesis 8 · urlDupes 0 · budgetDropped 9 · agentCalls 103
