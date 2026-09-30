# Research: Summary identity label, missing platform keywords, and Skills grouping (conflicts 6, 7 and F-G3)

Written 2026-09-30. Scope: the reviewer-tool feedback on Base Resume v4n (`resume/build/gtm-engineering-base-india-v4n/`) against the current rules. Nothing in the rules, skills, drafts or the DB was changed.

Evidence tags, matching `docs/research/resume-bullet-wording-hedges-order-outcomes.md`:

- **[cited: URL]**: I fetched the page this session (2026-09-30) and the quote is on it.
- **[cited: URL, search-only]**: the page would not load (401, 403) or the claim comes from a search tool's summary; not a quote I read myself.
- **[repo: path]**: read from this repo (rule, prior research, Fact, Claim limit) this session.
- **[posting]**: a live posting quoted in earlier research (`docs/research/resume-missing-keywords-functions.md`, `gtm-engineer-requirements.md`); not re-read here.
- **[inference]**: my reasoning from cited facts, not stated by any source.
- **[unverified]**: could not be confirmed either way.
- **[model: <name>, opinion]**: a pal-mcp model's answer. Models do not browse; never evidence.

Vendor and resume-builder pages are marked **(secondary, commercially motivated)**.

## Verdicts

1. **Conflict 6, Summary label: the feedback is half right.** "GTM systems builder" is not fully coined (a "GTM Systems" family of titles exists in postings [repo: gtm-engineer-requirements.md]), but "builder" is a descriptor, not a title, and the phrase matches no posting string exactly. The feedback's fix ("GTM and revenue operations builder") is the wrong one for a GTM-engineering Base Resume: RevOps claims a cross-functional scope the Facts do not show, and the string "revenue operations" already sits once in the Skills group label, so the ATS-routing gain from the Summary is close to nil [inference]. **Change the rule, not to RevOps but to standard function terms**: propose "GTM engineering and CRM operations builder" (Facts 233, 239, 262, 236, 234). RevOps and sales-ops words stay a per-Job swap.
2. **Conflict 7, missing keywords: the rule is right on the Facts, and the "close the gap" ideas that survive are small.** The honest levers are (a) category word plus the real tool ("CRM (Pipedrive)", "outbound sequencing (Pipedrive Sequences)"), which the rules already require, (b) per-Job wording and cover-letter or form disclosure, and (c) accepting a residual cost. The literal tools (Salesforce, Outreach, Salesloft, Tableau, Power BI) and the functions with no Fact (revenue forecasting, demand generation, GTM strategy) stay unclaimed. "Sales engagement" is a fair category label for the Pipedrive Sequences work if the tool is named beside it. "Marketing automation" is not fair for what the Facts show.
3. **F-G3, Skills grouping: partly already done.** v4n has three labelled groups. The only supported change is to split the 9-item `Tools` line by function (CRM, enrichment, other) if page space allows, because a group label can carry the category word "CRM" next to "Pipedrive". Renaming `Tools` to `Platforms & tools` is not evidenced. Secondary.
4. **The pal-mcp consensus ran but returned little.** Gemini (native) and GPT-5.2 (OpenRouter) failed on quota and credits; only one model (Nemotron) answered, and its answer contains unsupported claims. See "Model opinions". The verdicts rest on the cited sources.

## Two facts that shape both conflicts

- **A Claim limit already governs the title word.** Claim limit 39 (Elocity) and 40 (Easy Flux) allow "did GTM engineering work; built GTM systems; work that is GTM engineering in practice" and forbid "'GTM Engineer' as a job title, or anything suggesting Elocity gave that title". The limit carries the pattern `\bGTM\s+engineer\b` [repo: `builder_claim_limit` ids 39, 40]. So "GTM engineer" as a Summary noun trips the regex, and "GTM engineering" (the discipline) does not, because the pattern needs a word boundary after "engineer". This is very likely why the label was coined.
- **The recruiter "title" filter reads the title field, not the Summary.** Jobscan's survey says 55.3% of recruiters filter by job title as a keyword [cited: https://www.jobscan.co/state-of-the-job-search] (secondary, commercially motivated; 384 recruiters, Feb-Mar 2025, per that page). The Elocity title on record is "Management Associate - Sales & Marketing Engineer" and Claim limit 3 keeps it. A Summary noun cannot change what a title filter sees [inference]. The Summary's job is the human six-second read and full-text keyword hits.

---

## Conflict 6: Summary identity label

### Current rule and source

`resume.md` (`summary`): "a role noun for the story ('GTM systems builder'), the degrees as its descriptor ... For a Job, the role noun, the results chosen and the keywords follow the posting." Source: `docs/research/resume-summary-structure.md`, confirmed by the job seeker 2026-09-30 [repo]. Issue #68 Q1: "GTM engineering stays the only Base Resume. RevOps and sales ops are tailored per Job." [cited: `gh issue view 68`].

What that research established: five institutional sources open the summary with a role-identity noun (Columbia "professional role", Brandeis "personal positioning statement", SUU "working title and experience level", Harvard Extension sample) [repo: resume-summary-structure.md, Verified there]. What it inferred: that the noun is a role-family label supplied before the reader reaches Experience. It did not test coined against standard nouns, and no institutional source in it addresses coined titles [repo].

### The feedback and its why

F-S1: "GTM and revenue operations builder ..." Why: "Recruiters often use the summary to classify a candidate within seconds; naming the function supported by the experience helps route the resume to GTM, sales operations, and revenue operations roles." The cold recruiter read added: "'GTM systems builder' is a coined title", and F-G2: "uses a distinctive title rather than a standard target title."

### Mechanism

Two readers classify from different fields.

1. **Human skim.** Recruiters' first fixations after the name go to current title and company (Ladders, relayed by ResumeHeatMap) [repo: resume-summary-structure.md, secondary, n = 30]. A Summary noun supplies a role-family label early [inference]. A phrase the reader has to decode ("builder") costs a beat; a phrase that contains a known function word does not.
2. **ATS or database search.** The systems differ.
   - Greenhouse: quotation marks keep a phrase "intact in the exact word order stated"; unquoted words are ANDed; `*` catches variants; the system "doesn't appear to handle synonyms automatically", so a recruiter lists `trainer OR instructor OR teacher` by hand [cited: https://support.greenhouse.io/hc/en-us/articles/202360199-Search-candidates-using-Boolean-queries]. The companion page does not say how matching works [cited: https://support.greenhouse.io/hc/en-us/articles/115004600186-Search-resumes-for-keywords].
   - Taleo (Oracle docs): three modes. Exact Term returns "words that match exactly"; Related Terms adds "related terms determined by the system" plus words sharing the same first 6 letters (Administration finds administrative, administrator); Conceptual takes a block of text and "finds the right concepts". Default: words are ANDed [cited: https://docs.oracle.com/en/cloud/saas/taleo-enterprise/21c/otrcg/c-advancedsearchkeywords.html]. "Related" is system-decided, not a promise that RevOps and GTM engineering are related.
   - Workday: Skills Cloud is a skills graph; the vendor says "you shouldn't have to rely on keyword mapping" and that "someone highly skilled in Excel will likely have skills in data analysis, reporting" [cited: https://blog.workday.com/en-us/foundation-workday-skills-cloud.html]. Suggested skills come from "the entire uploaded resume, not just the Skills section", including Summary and Objective; the candidate accepts or removes them [cited: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/recruiting-setup/qqz1592342635105.html]. A recruiter search by skill shows only applications where that skill was added (secondary, search-only) [cited: search summary, Workday recruiting pages]. Whether the graph links "Pipedrive" to "Salesforce" is [unverified].
   - Lever: stemming and AND/OR/NOT are stated in a search summary of Lever's help page; the page itself returned 401 [cited: https://help.lever.co/hc/en-us/articles/20087317030685-Searching-the-database-for-candidates, search-only].
   - iCIMS: the help pages returned 401. Only vendor-marketing claims of "semantic search" were found (secondary, search-only) [unverified for how candidate search matches].
   - LinkedIn (a sourcing channel, not an ATS): ML maps member-entered titles to standardized titles, and a search for "Software Engineer" expands to related standard titles [cited: https://www.linkedin.com/help/talent-insights/answer/a187044]. That is Talent Insights; Recruiter's exact behavior is [unverified].

Net: the mix is exact-match systems (Greenhouse, Taleo default) and normalizing systems (Workday, LinkedIn). A phrase built from standard terms is safe in both; a coined phrase is safe only in neither [inference].

### Does naming RevOps in a GTM-engineering Base help or blur?

- **For:** postings list the two as alternatives: "GTM Engineering, Revenue Operations, or a closely adjacent technical role" (WorkOS), "GTM Engineering, Revenue Operations, Sales Engineering, Growth Engineering" (Sierra), "GTM Systems, RevOps, Growth Ops" (Harvey) [posting; repo: resume-missing-keywords-functions.md finding 2]. RevOps appears in 42 of 102 scanned postings, sales operations in 32 [repo, rough, US-tech-weighted, Greenhouse and Ashby only].
- **Against:**
  - Function definitions differ. HubSpot's definition has RevOps aligning "sales, marketing, and customer success around shared data, processes, and goals" [repo: finding 1, cited there]. The Facts show one sales team. The Term-reuse test (b) blocks a term that adds scope the Fact lacks; the earlier research said RevOps "may appear in Summary or Skills only if scope was more than one team's tooling" [repo: resume-missing-keywords-functions.md, table row "Revenue Operations"].
  - Practitioner sources separate the roles: GTM engineering "designs and ships new systems ... while revenue operations maintains, reports on, and optimizes what already exists" (search summary of vendor blogs, e.g. Apollo, Clay; secondary, commercially motivated) [cited: search-only, see Sources]. A Base that says "revenue operations builder" reads as either.
  - The RevOps string is already on the page: the Skills group `GTM & revenue operations` [repo: v4n JSON]. A full-text search for "revenue operations" already hits it, so the ATS routing gain from the Summary is about zero [inference].
- **Cost of the coined label:** the one measured link is Jobscan's claim that resumes whose job title matches the target title had a 10.6 times higher interview rate [cited: https://www.jobscan.co/state-of-the-job-search] (secondary, commercially motivated, correlational). It concerns job titles, which the job seeker cannot change (Claim limit 3). It shows title-word matching matters; it does not measure Summary nouns.

### Model opinions

- [model: nemotron (nvidia/nemotron-3-super-120b-a12b), opinion, argued the feedback side]: choose "GTM and revenue operations builder". Its stated reasons include that Greenhouse's exact match "guarantees a hit" for both terms and that Taleo, Workday and LinkedIn "treat these as synonymous". Neither claim is supported by the vendor pages above (Greenhouse has no synonyms; Taleo "related" is system-determined). I discount the answer. Its own strongest counterargument matches mine: the RevOps noun dilutes the GTM-engineering match.
- [model: gemini-3.1-pro-preview, no opinion]: 429 quota error. Retries on gemini-3.8-flash hit the daily free-tier limit (20).
- [model: openai/gpt-5.2, no opinion]: 402, OpenRouter credits too low for the requested output size. gpt-5-mini, o4-mini and deepseek-r1 failed the same way; other OpenRouter ids returned 404.
- **The two-provider consensus the task asked for was not obtained.** Re-run after credits or quota are restored if the job seeker wants it.

### Verdict

Keep a role noun, drop the coined-only phrase, and do not put RevOps in the Base. The claim that the summary is how recruiters "route" a resume is partly true for a human read and weak for ATS filters. The claim that a standard target title beats a distinctive one is supported for title-word matching in general. It is a reason to build the noun phrase from standard terms; it is not a reason to claim RevOps scope.

**Proposed rule change** (`resume.md`, `summary`, first item), replacing "a role noun for the story ('GTM systems builder')":

> a role noun phrase built from function terms that target postings use ("GTM engineering and CRM operations builder"), never a coined phrase alone. It names GTM engineering as the discipline, never "GTM Engineer" as a title (Claim limits 39, 40). It uses RevOps, sales ops or another function's name only in a Job's tailored Resume, and only when the Facts cover that function's scope in the posting's own terms.

**Proposed wording, Base Resume, with Fact ids** (the Fact ids that back each clause; the current Summary cites 233, 239, 5, 234, 10, 21, 339):

> GTM engineering and CRM operations builder with an IIT Madras B.Tech/M.Tech and an IIM Udaipur MBA. At Elocity, converted 7,670 Canadian EV-market records into 634 decision-maker contacts, removed about 1,500 duplicate organizations from the CRM (Pipedrive), and automated tender discovery in Python.

- "GTM engineering" is a `may_say` term in Claim limit 39 (work that is GTM engineering in practice), backed by Facts 233, 239, 5 (enrichment waterfall), 10, 21, 339 (tender system).
- "CRM operations" is backed by Facts 262 (Pipedrive admin: data fields, automations, permissions), 236 (222-field audit), 234 (dedup, about 1,500 organizations). Add 262 and 236 to the Summary's cited Facts.
- Alternative if "CRM operations" reads too close to a job title for the job seeker: "GTM systems and CRM operations builder" (same Facts, keeps the current "GTM systems" wording that postings also use).
- Not proposed: "GTM and revenue operations builder" (scope), "Revenue operations analyst" (scope plus a title-like claim), "GTM engineer" (trips the Claim limit pattern).

Per Job: swap the first phrase to the posting's own family (for a RevOps posting: "Revenue operations builder" only if the posting's tasks are CRM administration, routing and pipeline reporting, which Facts 262, 257, 351, 352 show; for a marketing-ops posting, do not).

### Open questions for the job seeker

1. Is "CRM operations" a term you would use for the Elocity work, given your title was Management Associate? (Alternative: "GTM systems and CRM operations".)
2. The Skills group label `GTM & revenue operations` already names RevOps. Keep it, rename it to `GTM & CRM operations` for consistency with the Summary, or leave it? [Not decided here; the earlier research allows RevOps in Skills only when a set of bullets earns it.]
3. Do you want the Base Resume to be the one sent to RevOps postings unedited? Issue #68 Q1 says no; this file assumes it stays no.

---

## Conflict 7: missing platform keywords

### Current rule and source

- ADR 0001: a Requirement translation resolves a Gap only when the substitute Fact performs the same task, decision or output, "not merely the same category label" (Gick and Holyoak), and "the translated Bullet still names the literal substitute, since ATS platforms still hard-filter on literal keywords" [repo: docs/adr/0001-requirement-translation-resolves-gaps.md].
- `wording.md`, "Wording a Requirement translation": lead with the category the posting recognizes ("CRM", "data enrichment"), keep the literal tool in the same sentence's specifics [repo].
- Quality bar K1: a Skills item prints only when a Bullet on the same page shows it [repo].
- Issue #68 Q1: "No Salesforce, forecasting or Tableau without a confirmed Fact."
- Prior research: Salesforce, Marketo and Tableau are red-lined as used [repo: resume-missing-keywords-functions.md findings 11-13, 21-22]. It established these from 102 scanned postings; it did not query the Facts and marked every Pipedrive example hypothetical until checked [repo, "Unverified, collected"]. This file checks them.

### The feedback and its why

F-G2 lists Salesforce, revenue forecasting, marketing automation, sales engagement, Outreach, Salesloft, Tableau, Power BI, GTM strategy and demand generation as missing, "only if the candidate has used them". The job seeker's earlier instruction (2026-09-28) was to use the CRM as the hook and mention Pipedrive after it, for any category, not just CRM [repo: quality-bar.md, rule source quote]. The question is therefore not whether to invent, but how far a true category label may go.

### Mechanism: what a gap costs

- Recruiter search is exact or near-exact. Greenhouse: no automatic synonyms, phrases match in exact order [cited: Greenhouse Boolean page above]. A recruiter who types `Salesforce` will not reach a Pipedrive-only resume. Taleo Related Terms and Workday's graph could widen matches, but the vendor pages do not say a CRM maps to a different named CRM [unverified].
- The scale of the cost is unknown for this candidate. Fuller and Raman (Harvard Business School, 2021) report that 88% of surveyed employers say their systems filter out qualified candidates who do not match exact criteria [cited: search summary of the HBS white paper, search-only; the PDF text was not readable and the Harvard Gazette article does not contain the figure]. The Gazette does quote the screening pattern: reviewers look "in the self-description for keyword capabilities that fit with the job description" [cited: https://news.harvard.edu/gazette/story/2021/09/new-study-says-hidden-workers-are-being-excluded/].
- The market signal: in the 102-posting scan, Salesforce appears in 74 and Pipedrive in 0; about 38 Salesforce mentions carry an "or similar/equivalent/comparable" phrase (a loose upper bound) [repo: resume-missing-keywords-functions.md]. In the 37-posting GTM scan, Salesforce 25/37, HubSpot 10/37 [repo: gtm-engineer-requirements.md]. So a Pipedrive-only candidate misses the literal string in most postings and can meet the "or comparable CRM" ones on the task [inference, per that file's finding 9].
- No employer documents that a missing keyword ends an application at Greenhouse: the vendor stance, as relayed by secondary blogs, is that humans reject, and AI or search orders the queue (secondary, search-only) [cited: search results, Jobscan and Enhancv blogs]. So the gap costs visibility in searches and rank, not necessarily rejection [inference].

### Honest closing moves, ranked

| Move | Honest? | Effective? | Verdict |
|---|---|---|---|
| Category word plus the real tool ("CRM (Pipedrive)", "outbound sequencing (Pipedrive Sequences)") | Yes, if the Fact shows the same task (ADR 0001) | Matches the category string, and the tool string for Pipedrive postings; misses the Salesforce string | Keep; already the rule |
| A Skills group label carrying the category ("CRM & sales platforms: Pipedrive, HubSpot") | Yes | Puts "CRM" in the text stream next to the tool; ATS treat a Skills line and a bullet as text [repo: latex-engine-ats.md, resume-summary-skills-sections.md 2.5] | Recommended, see F-G3 |
| "Sales engagement" as the category for Pipedrive Sequences | Yes, if the tool is named beside it (below) | Matches "sales engagement" in postings that list Outreach/Salesloft as examples | Allow, see below |
| "Marketing automation" for Pipedrive Campaigns or automations | No, not on these Facts (below) | n/a | Do not use |
| "Salesforce-equivalent", "familiar with Salesforce-style CRM" in Skills | No: adds a tool association the Facts do not show; already a red line [repo: finding 13] | Would hit the string | Do not use |
| Disclosure in the cover letter or form answer ("I have administered Pipedrive, not Salesforce") | Yes | Puts the string in front of a filter, and tells a human reader the comparison; per-Job judgement [repo: finding 13] | Per Job, job seeker's call |
| Accept the gap and add the term to a learning plan | Yes | Zero now | Honest default for Tableau, Power BI, Outreach, Salesloft |
| Learn the tool, then claim it | Yes, after the fact | The only way to get the literal string | Out of scope here |

### The ten terms, against the Facts

Facts read from `builder_fact`, `builder_skill`, `builder_claim_limit` (all `builder_*` views) on 2026-09-30.

| Term | Adjacent Facts | Fair label on the page | Not claimable |
|---|---|---|---|
| Salesforce | 262 admin settings (fields, automations, permissions); 236 222-field audit; 258 parent-child records; 234 dedup | "CRM administration and data hygiene (Pipedrive)" (rule G3, already in EL3) | "Salesforce" anywhere; Flow, Apex, certification |
| Outreach, Salesloft | 255 sequences and bulk mailing in Pipedrive; 290 sending from reps' mailboxes via the Pipedrive and Azure APIs; 254 ran most outreach; 291 100 emails per rep per two weeks | Category "sales engagement": "outbound sequencing (Pipedrive Sequences)" | Either tool name; "administered a sales engagement platform" (they set up sending, did not run an Outreach-type platform) |
| Sales engagement | Same Facts | Allowed as a category, see below | "Owned the sales engagement stack" |
| Marketing automation | 284 Pipedrive campaign and bulk-mailing features for outbound (open and click tracking); 262 automations; 242 lead scoring | None | Fact 242 says scoring was "kept in a spreadsheet and scripts and run by hand"; 284 is rep-directed outbound. The earlier research already separates sales engagement from marketing automation in how employers list tools (Okta, Ashby postings) [posting; repo: finding 18] |
| Tableau, Power BI | 351 Pipedrive Insights dashboards and saved reports for reps, the CEO and the marketing manager; 352 funnel reporting | "CRM dashboards (Pipedrive Insights)", "dashboarding and reporting" (already a Skill, id 105) | Any BI tool name. "BI" as a label is weaker: postings write "Salesforce, Tableau, SQL, or similar business intelligence and CRM platforms" [posting: Dropbox], and the Facts show an in-CRM report, not a BI platform. The job seeker's call |
| Revenue forecasting | 352 says the funnel reporting "was funnel reporting on past results, not a forecast of future deals or revenue"; 295 says the dedup "added value to the CRM's projections and forecasting" | None. 295 is a side benefit of clean data, not a forecast | "Forecasting", "forecast inputs" (the earlier research allowed "stage probabilities and close dates maintained" only if a Fact shows it; none does) |
| Demand generation | 331 pitched 29 publications for Top-N lists (digital PR); 259 research briefs | None; 331 is visibility and PR, and Skill 99 is "Digital PR" | "Demand generation" (a marketing function; needs campaigns tied to pipeline) |
| GTM strategy | Claim limits 41, 42 forbid claiming a sales playbook; no strategy Fact | None | "GTM strategy". Also Claim limit 50 (the founder's North America strategy deck is not the job seeker's work) |

### Is "sales engagement" a fair category label?

- **Category definition (vendor-owned).** Salesforce: "A cadence is a defined series of sales outreach steps, such as phone calls, emails, and LinkedIn messages"; reps add leads to cadences and the sequence stops when a prospect replies [cited: search summary of https://developer.salesforce.com/docs/sales/sales-engagement/guide/sales-cadence-overview.html, search-only]. Secondary vendor blogs define the category by multi-step sequences with CRM sync (secondary, search-only).
- **Pipedrive's words for the same feature.** Sequences are "step-by-step flows designed to engage leads over time with a mix of emails and follow-up tasks" [cited: https://www.pipedrive.com/en/products/sales/sales-sequences, https://support.pipedrive.com/en/article/difference-between-sequences-and-automations]. That page does not use the phrase "sales engagement" (checked; no occurrence). The word is the category's, not the vendor's.
- **Structural test (ADR 0001).** Same task: a defined series of outbound email steps to prospects, sent from reps' mailboxes, timed on signals (Facts 252, 254, 255, 290). Same output: replies, demos, opportunities (288, 292, both `contributed`). The Facts also say Sequences were "among several setups" (255) and part of the sending ran through the API (290), so the task is sequencing, not administering a sales engagement platform.
- **Verdict:** "outbound sequencing (Pipedrive Sequences and Campaigns)" is true today in EL5. Adding the category word is honest if the tool stays in the same sentence, for example "sales-engagement outbound sequences in Pipedrive". It does not satisfy an Outreach or Salesloft admin requirement, and it should not sit in Skills as a bare item (K1 wants a Bullet that shows it; EL5 does). [inference from the sources above]

### Model opinions

- [model: nemotron, opinion, feedback side]: use standard keywords wherever a true Fact supports them. I found no usable answer on Q2 in its reply beyond the Summary suggestion; treat as no opinion on the keyword question.
- No second provider answered (see conflict 6).

### Verdict

Keep the rule: no claim of a tool or function with no Fact. Two things follow from the checked Facts that the rule text does not yet say:

- **Proposed addition to `wording.md`, "Wording a Requirement translation"** (one sentence): "A category word may sit beside the real tool only when the Fact shows the category's own defining task (sequences for sales engagement, in-CRM dashboards for CRM dashboarding). The category's tool names (Outreach, Salesloft, Tableau, Power BI, Salesforce) and its function labels (marketing automation, forecasting, demand generation, GTM strategy) stay off the page without their own Fact."
- **Proposed line for `SKILL.md`, "Requirement translation"**: when a Requirement names a tool the job seeker lacks, record the Gap, use the category word only per the sentence above, and offer the cover letter or form answer as the place for a plain disclosure. This is the job seeker's call, per Job.

### Wording proposals (checked against the Facts; not applied)

- EL5 (current: "Ran outbound sequencing (Pipedrive campaigns, Outlook) from 2 reps' mailboxes at 100 emails per rep every two weeks, timed on buying signals like new tenders ..."): the bullet could read "Ran sales-engagement outbound sequencing in Pipedrive and Outlook ...". Facts 254, 255, 252, 291, 288, 292. Optional; the current wording already contains "outbound sequencing" and "campaigns".
- EL4 (dashboards): current wording already reads "CRM dashboards in Pipedrive Insights". Keep. Do not add BI tool names.
- Nothing to add for Salesforce, Outreach, Salesloft, Tableau, Power BI, forecasting, marketing automation, demand generation, GTM strategy.

### Open questions for the job seeker

1. Do you want "sales engagement" as a category word in EL5, given that the Pipedrive docs never use the phrase and postings use it for Outreach or Salesloft-type platforms? [Recommended: yes, tool named; low cost, reversible.]
2. Is it acceptable to disclose "Pipedrive, not Salesforce" in cover letters and form answers for postings that name Salesforce as required (not "or similar")? [Per Job.]
3. Did the Elocity outreach setup include any real automation rules (triggers that enroll a lead into a sequence, Pipedrive Automations firing on stage change)? Fact 262 says "automations" in the admin settings; Fact 255 says sequences; no Fact says which automations. If yes, "workflow automation (Pipedrive)" may become claimable, a new Fact through a Read-back. [unconfirmed]
4. Did any Elocity work touch forecast fields (stage probabilities, expected close dates), or was 352's "not a forecast" the whole picture? Fact 295 hints at side value only. [unconfirmed]
5. K1 check (side observation, not part of the conflicts): HubSpot, RocketReach and Azure appear in the v4n `Tools` line, and the v4n Bullets' words do not show them (EL1 names Clay and Hunter; EL5 names Outlook, not Azure). If `verify` passes them because a cited Fact is linked, the writer's second half of K1 ("the Bullet's words show the skill") is not met. HubSpot is a real keyword (10 of 37 GTM postings), so the fix would be a Bullet clause, not removal. [unverified: I did not run `verify`.]

---

## F-G3: Skills grouping (secondary)

- **Current:** three labelled groups, `GTM & revenue operations` (11 skills), `Data & scripting` (4), `Tools` (9) [repo: v4n JSON]. The rule labels groups by function [repo: resume.md].
- **The feedback:** long comma lists are hard to scan; use consistent categories such as "Platforms & tools".
- **Evidence:** category headings are common practice with no controlled study: "Categorising ... under headings is common secondary practice with no controlled study either way", and Harvard's own template uses category labels [repo: resume-summary-skills-sections.md, findings 2 and 108-109]. Workday reads skills from the whole resume, not just the Skills section [cited: Workday admin guide, above]; no vendor doc says a Skills-section keyword weighs differently from a bullet [repo: resume-summary-skills-sections.md 2.5].
- **Mechanism:** a group label is text too. "CRM & sales platforms: Pipedrive, HubSpot" puts the category word "CRM" beside the tool in the Skills line; "Tools: Pipedrive, HubSpot" does not [inference]. That is the same category-plus-tool move the Requirement translation rule wants, at no cost in claims.
- **Verdict:** do not rename `Tools` to `Platforms & tools` (adds a word, not information). If the page has a line to spare, split `Tools` by function, each group with one `kind`: `CRM & sales platforms` (Pipedrive, HubSpot), `Enrichment` (Clay, Hunter, RocketReach), and `Other` (Outlook, Azure, ElevenLabs, SQLite), and only with items that pass K1. Otherwise leave as is. Rule change: none.

---

## Sources

Fetched this session (2026-09-30):

- Greenhouse, Boolean search: https://support.greenhouse.io/hc/en-us/articles/202360199-Search-candidates-using-Boolean-queries
- Greenhouse, search resumes for keywords: https://support.greenhouse.io/hc/en-us/articles/115004600186-Search-resumes-for-keywords
- Oracle Taleo Enterprise, Candidate Advanced Search with Keywords: https://docs.oracle.com/en/cloud/saas/taleo-enterprise/21c/otrcg/c-advancedsearchkeywords.html
- Workday, Skills Cloud foundation: https://blog.workday.com/en-us/foundation-workday-skills-cloud.html
- Workday admin guide, skills in Recruiting: https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/recruiting-setup/qqz1592342635105.html
- LinkedIn Talent Insights, data and title standardization: https://www.linkedin.com/help/talent-insights/answer/a187044
- Jobscan, State of the Job Search 2025 (recruiter survey; secondary, commercially motivated): https://www.jobscan.co/state-of-the-job-search
- Pipedrive, Sales Sequences: https://www.pipedrive.com/en/products/sales/sales-sequences
- Pipedrive, Sequences vs Automations: https://support.pipedrive.com/en/article/difference-between-sequences-and-automations
- Harvard Gazette on the Hidden Workers study: https://news.harvard.edu/gazette/story/2021/09/new-study-says-hidden-workers-are-being-excluded/
- Jobscan, Greenhouse ATS (secondary, commercially motivated): https://www.jobscan.co/blog/greenhouse-ats-what-job-seekers-need-to-know/

Search-only (page returned 401 or was known only from a search summary):

- Lever help center, searching the database: https://help.lever.co/hc/en-us/articles/20087317030685-Searching-the-database-for-candidates
- iCIMS community, candidate keyword search: https://community.icims.com/s/article/Person-Searches-Candidate-Keyword-Search
- Fuller and Raman, Hidden Workers: Untapped Talent (HBS, 2021; the 88% figure): https://www.hbs.edu/managing-the-future-of-work/research/hidden-workers-untapped-talent
- Salesforce, Sales Engagement cadences: https://developer.salesforce.com/docs/sales/sales-engagement/guide/sales-cadence-overview.html
- GTM engineering vs RevOps (vendor blogs, secondary): https://www.apollo.io/insights/gtm-engineer-vs-revops, https://www.clay.com/guides/gtm-engineering
- CRM operations roles (job-board and vendor pages, secondary): https://www.indeed.com/q-Crm-Operations-Manager-jobs.html

Repo files read: `docs/adr/0001-requirement-translation-resolves-gaps.md`, `.claude/skills/yaarjoy-navi-write/{quality-bar,wording,resume,SKILL}.md`, `docs/research/{resume-summary-structure,resume-summary-skills-sections,resume-missing-keywords-functions,resume-parsing,gtm-engineer-requirements,latex-engine-ats}.md`, `resume/build/gtm-engineering-base-india-v4n/gtm-engineering-base-india-v4n.json`, `portfolio/portfolio.md`, `portfolio/portfolio.db` (`builder_fact`, `builder_skill`, `builder_claim_limit`, read-only), issue #68 (via `gh`).

## Unverified, collected

- Lever and iCIMS search behavior (help pages behind login).
- Whether Workday's Skills Cloud or LinkedIn Recruiter relates "Pipedrive" to "Salesforce", or "GTM engineering" to "revenue operations".
- The 88% figure's exact wording (HBS PDF text not readable).
- Whether `verify` passes HubSpot, RocketReach and Azure under K1.
- Whether Pipedrive Campaigns counts as marketing automation to the reader; Fact 284 does not say which product carried the campaigns.
- A two-provider consensus: not obtained (quota and credit errors).
