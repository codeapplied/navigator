# Research: how an expert GTM engineer runs chained (waterfall) enrichment and trains an agent, mapped onto the Elocity contact pipeline (Resume I, Elocity bullet 2)

Sources retrieved 2026-12-18. The ask: the job seeker says the lead-enrichment pipeline did NOT take 3 hours; it took a couple of weeks, with them training the agent daily, finding its mistakes and correcting them, until it ran without garbage data. It is chained (one tool's output feeds the next; Tavily, Hunter, Clay, Apollo and web search were all named). They cannot explain the detail. Find how experts do this, map it onto the local evidence, and give honest Resume lines. Rule for every number: derivable from a local file or confirmable by a named person; calculate, compare and reframe, never invent.

**Tags.** **Source** = a file read or page seen this session, named. **Source (search-only)** = web page seen only as a search excerpt, not fetched in full. **Judgement** = mine. **Unverified** = could not be checked. Dates in `inbox/elocity` files are the dates the files carry. Nothing here is a Fact until a Read-back (`portfolio/portfolio.md`). Privacy: colleagues are written as roles; no prospect company names, workbook passwords, owner IDs or contact details are printed.

**Builds on, does not repeat:** `resume-achievement-building.md` (4.2 is this bullet's earlier math), `resume-story-wording-repeats.md` (the "nobody was calling" and "3 hours" flags), `resume-impact-math.md`, `gtm-engineer-requirements.md`, `gtm-engineer-resume-examples.md`, `resume-bullet-line-wrapping.md`.

---

## Short answer

1. **The files do not support "ran without garbage data", and they do not show a fully automated run.** The job seeker's own handover (dated 2026-08-19) calls the August phase "Work unfinished" and says web-search domains reach "65% accuracy" and Hunter contacts "are not very reliable". An independent count in the daily task log (2026-08-14) agrees: of 437 domains already marked high-confidence, a website check confirmed 292 (66.8%). The last log entry (2026-08-14) is a plan for a production run (575 developers pending, an estimate of "2-3 hours"), not a result. **Source** (handover, Daily Tasks). Do not print "without garbage data" or "fully automated" anywhere until a file or a named person shows it. Both words stay the job seeker's word, unconfirmed by a file.
2. **What the files do show is a real correction loop, and it is worth more than the "3 hours".** A sales director reviewed the imported leads (326 notes, 197 tagging the job seeker, 2026-06-16 to 2026-07-14). The job seeker sorted them into 10 error classes (109 entries in the report's register). Later work turned classes of error into code: a block list of about 130 domains, 22 manual domain entries, name-pattern pre-filters, a type gate that rejects charities, congregations and councils, a government-prefix skip, a confidence gate on import, a website validator, and a 29-case true/false check that all passed (2026-08-14). **Source** (report, handover, Daily Tasks).
3. **"A couple of weeks" splits in two.** First working pipeline: 2026-06-09 (first dry runs) to 2026-06-17 (last lead batch): 9 calendar days, **supported by dates**. Hardening: 2026-07-21 to 2026-08-14, still unfinished at handover: **not "a couple of weeks to fully automated"**. Daily Tasks shows enrichment entries on 21 of 60 logged days, so "daily" is not shown (the log may be incomplete). "Couple of weeks" and "trained daily" stay **the job seeker's word, unconfirmed by a file**.
4. **The Resume's tool story is wrong for the 634 contacts.** Bullet 2 says "Claude Code waterfall using Clay, Hunter and web search" for the 7,670-to-634 chain. The pipeline report names "Tavily (domain discovery) then Hunter.io (contacts)" for that chain, and confirmed Fact 553 says the same ("Tavily for company websites and then Hunter for contacts, as scripts, for the Toronto project list"; the Clay waterfall was for "inbound and outreach prospects"). Clay appears in Daily Tasks only as a feasibility test (2026-07-23), and its live test was still "To Do" on 2026-08-09. **Correction by the job seeker, 2026-12-18: Clay was used on real records; the "To Do" row is a log status, not proof Clay went unused. Their word is the source; no file dates the Clay runs.** Apollo appears in no dated build step (the job seeker confirms it ran on real records too). **Source.** Fix this before the next build.
5. **Terms matter to a GTM reader.** The June chain is *chained enrichment*: the domain from step 1 is the input to step 2. A *waterfall* tries several providers for the same field in order. The July multi-source domain finder (Serper, then a Tavily cross-check, a HEAD ping, a name-slug fallback, disagreement = NOT FOUND) is the file-shown waterfall. **Judgement**, matched to Clay's definition below.

---

## 1. Local evidence

### 1.1 Files read (read-only, this session)

| ID | File | What it holds | Tag |
|---|---|---|---|
| L1 | `inbox/elocity/workFiles/export/sp/CRM & Pipeline/GWPDIBU2B7HK_*_pipeline_report.pdf` (32 pages, "Prepared by" the job seeker, 2026-07-14), read with `pdftotext -layout` | Status snapshot, 3 phase logs, issue register (109 entries, A-J), script reference, 3-session changelog | Source |
| L2 | `.../export/sp/Documents/Y3QAJCZIWUQ4_Daily Tasks.xlsx`, sheet "Daily Tasks" (616 rows, 60 dated days, 2026-06-09 to 2026-08-14) | Dated sub-tasks of the build: the best dated record | Source |
| L3 | `.../CRM & Pipeline/I75JASUG2S4W_Handover Data Enrichment.docx` (2026-08-19, "Documented by" the job seeker) | Process, tools, the rule lists, the dry-run rule, pending issues | Source |
| L4 | `.../CRM & Pipeline/FDA5LV46XT5U_ESA_Contractors_..._FinalVerified.xlsx`, sheet "Summary" | ESA contractor run (June 2026): 1,861 domains, 491 contacts | Source |
| L5 | `inbox/elocity/workFiles/phase2/drafts.md` D25, D29-D33 | Earlier reads of L1-L4, mail-based rep feedback, tracking sheet | Source |
| L6 | `pipedrive.db` (export 2026-10/11), table `lead` | Which owner holds the leads each script created (counted; IDs not printed) | Source |
| L7 | portfolio.db Facts 233, 239, 246, 247, 248, 353, 490, 543, 553 and their `fact_source` quotes; chunk 86 (the job seeker's own words, 2026-09-27) | The job seeker's confirmed account | Source |
| L8 | `inbox/elocity/rebuilds/data-enrichment-system-README.md` | A from-scratch public rebuild; shows the design the job seeker later wrote down (confidence gate, parked "needs_review", dry-run default). Not the original code | Source; not evidence of the original |

Not found: the original code, the agent's prompts or any CLAUDE.md-style rule file, the run logs, or any file after 2026-08-19 about enrichment. **Unverified:** what the "daily training" consisted of beyond code rules.

### 1.2 Dated timeline (from L1, L2, L3, L5, L6)

| Date (2026) | What the file shows | Source |
|---|---|---|
| 05-30 | A "[RAW]" version of the ESA contractor workbook exists (modified date in the SharePoint listing) | L5 (listing) |
| 06-09 | "Iteration day": built the status-by-city sheet and a first clean developer list; patched 376 rows with no developer to "Developer Unknown"; domain finder v1 (Clearbit autocomplete + DuckDuckGo, 10 developers), reviewed its quality, v2 (scoring logic iterated), Tavily connectivity test, v3 (Serper + domain construction fallback, 50 developers). 10 logged sub-tasks | L2 |
| 06-11 | Run on 4,291 unique developers (7,670 projects): Tavily domain discovery (896 unique domains; tiers HIGH 549, MED 137, LOW 491, NOT FOUND 122; 468 rows errored on a credit limit and were parked); Hunter on 896 domains, 284 with contacts ("32% hit rate"); 920 contacts (722 executive, 198 senior; 687 valid emails, 233 accept-all). Contacts sheet v1 mailed to the sales director 16:40; she said the listed decision-makers were not always the right people | L2, L1, L5 (D25) |
| 06-12 | Workbook health check (0 failures, 0 warnings), non-Hunter sheets locked; 5 earlier outreach activities logged retroactively | L2, L1 |
| 06-15 | Pre-import check of workbook domains against existing Pipedrive orgs; Phase 1: 716 orgs created, 80 skipped as existing, org IDs 13505-14220 (716 IDs, so the range is exactly this run); Phase 2: 634 contacts across 212 domains, 3 skipped (email already present); Phase 3 started in batches. 22:25: the sales director reports an interested reply and a booked intro meeting | L1, L2, L5 (D25) |
| 06-17 | Phase 3 finished ("batch 210 at 01:18 AM, 26h gap after batch 110, stopped and restarted"): 309 leads, 98 with a person, 211 without. The PDF dates Phase 3 to 06-15; Daily Tasks dates the last batch to 06-17. Use 06-15 for Phase 2 (both files agree) | L2 vs L1 |
| 06-16 to 07-14 | The sales director's review notes: 326 notes, 197 tag the job seeker, about 140 orgs named. She deleted the 211 no-contact leads (the report's snapshot: 214 deleted, 95 live on 06-25, 131 live on 07-14) | L1, L2 |
| 06-25 | Second data set, British Columbia developers, imported in 3 phases for a second rep: 58 new orgs (41 existing updated), 222 contacts, 98 leads (73 with a contact, 24 with none, 1 with all contacts blocked); a role block list (CSO, IT/CTO, legal, HR, marketing, finance, admin) applied; handover mail sent to that rep. 06-29 post-import cleanup; 07-02 the 25 no-contact leads deleted by the job seeker, orgs and contacts kept | L2 |
| 06-23 | 95 leads prefixed for the ESA contractor list exist in Pipedrive (created that day); outreach to 100 of them sent 08-06 by a sales executive with the job seeker present (77 opened, 0 replied) | L6, L2 |
| 07-14 | Notes read and sorted into 10 action categories; the report rendered. The Daily Tasks entry lists 114 issues in categories whose sizes differ from the rendered PDF (109 entries); the PDF is the later, cleaner count | L2 vs L1 |
| 07-21 | "Option C": a Hunter re-query for the 211 deleted leads, dry run only (18 domains returned new contacts, 5 suspicious domains flagged); multi-source domain finder v2 for 993 developers (Serper + Tavily cross-check, HEAD ping, name-slug fallback; disagreement or aggregator = NOT FOUND); live batches of 50: 32, 27, 27 domains found (86 of 150); 4 suspicious results flagged; credits used that day Serper 202, Tavily 127 | L2 |
| 07-23 | Hermes Agent and Clay evaluated; Clay "selected for test"; API key tested; Clay's search had no company-name filter, so the plan was an industry-and-location sweep then fuzzy match. "Isolated, not integrated into main pipeline" | L2 |
| 07-29 to 08-01 | 50 leads for the sales director and 30 for the BC rep sourced manually and pushed | L2 |
| 08-05 | Import scripts v2: a confidence gate (HIGH only) and one lead per project. Status "Ready to run" (no run recorded) | L2 |
| 08-06 | BC leads restructured to one per project (168); a local Pipedrive mirror database and an overwrite gate (auto-approve empty or unchanged fields, ask on conflict, log every decision) | L2 |
| 08-09 | "Run the Clay API sweep and match test": status To Do | L2 |
| 08-11 | Hunter run on domain-review orgs: HIGH 29 orgs gave 37 contacts from 15 orgs (15 of 29 = 52%); MEDIUM 74 orgs gave 43 contacts from 14 orgs. The log's own "46 MEDIUM with none" does not equal 74 - 14 = 60, so the MEDIUM rate is unreconciled and not used | L2 |
| 08-12 to 08-13 | "Domain-fetch accuracy study" (filtering directory listings, newspapers). A spot-check found a placeholder website; a dry-run anomaly check on the backfill flagged 36 wrong-company, listing-site or non-developer mappings and excluded them; website validator built and iterated v3, v3b, v3c; four non-developer name patterns added to the pre-filter | L2 |
| 08-14 | Validator v4-fix on 450 domains: 437 results: 292 CONFIRMED, 108 WRONG_TYPE, 18 THIN, 10 MISMATCH, 9 DEAD after re-running 29 initial DEAD (20 recovered; runtime about 57 minutes); non-confirmed domains cleared from the sheet. Stage 2 search pipeline: 5 test batches of 100 developers gave 30 confirmed; 8+ false positives from 2 root causes (substring match too loose, e.g. "royal" matching "royalty"; type keyword too broad) fixed and checked on 29 known true and false cases, all pass; a type gate added for charities, congregations, councils; government prefixes skipped; 9 more false positives from 3 causes reset; rate-limit errors no longer written as "no results" (64 corrupted rows reset). Ends with production scoping: 1,144 in the pool, 575 pending, "about 9 batches, 2-3 hours" | L2 |
| 08-19 | Handover written: Phase I done (June), Phase II "work unfinished, needs to be continued" | L3 |

**Does it support "a couple of weeks"? (Judgement.)** For the first working pipeline, yes: 2026-06-09 to 2026-06-17 is 9 calendar days, with 5 logged working days (06-09, 06-11, 06-12, 06-15, 06-17). For "until fully automated", no: the dated work runs 2026-06-09 to 2026-08-14 (67 calendar days), the log shows 21 days of UrbanToronto entries, and the handover calls it unfinished. "Couple of weeks" is **the job seeker's word, unconfirmed by a file**; ask which period they mean (Question 1).

### 1.3 What the correction loop produced

**Error classes the sales director found (L1 register, counted by script from section 4.2, 109 entries).**

| Class | Entries | Entries inside the import's org-ID range (13505-14220) | What it means |
|---|---|---|---|
| A. Wrong business type (software, charity, law firm, broker, single-family builder, manufacturer, government) | 33 | 33 | The domain match picked a real site of the wrong kind of organization |
| B. Duplicate org (named) | 12 | 2 | 10 of 12 are IDs above 14220, so they were not created by this import; the report calls them "Surfe" duplicates |
| C. Duplicate org (unlabeled, July) | 15 | 15 | Created in this import, duplicating an org another route created |
| D. Redundant lead | 6 | 5 | |
| E. Merge duplicate org records | 3 | 2 | |
| F. Wrong territory (move to the BC rep) | 3 | 3 | |
| G. Duplicate contact persons | 5 | 5 | |
| H. Resolved by the rep herself | 13 | 13 | The rep found the correct URL |
| I. URL wrong; company may exist | 15 | 15 | |
| J. Special | 4 | 3 | |
| **Total** | **109** | **96** | |

Distinct orgs in the register: 107; inside the import's range: 94 (13.1% of the 716 orgs created); inside the range and needing action (not H, not J-only): 78 (10.9%). The report's headline "about 140 orgs flagged" (from the notes) is larger than the 107 in the register; the 33-org gap is unreconciled. **Source** (computed from L1, this session). All rows show status "Open" in the register at 2026-07-14 except the 13 the rep fixed herself, so **closure of the classes is not shown**: no file records a re-run or a count after the fixes (reduction over time is **not derivable**).

**Fixes that turned error classes into code (L3, L2; counts from the handover text).**

| Mechanism | Count or detail | Class it answers (Judgement: mapping is mine) | Date |
|---|---|---|---|
| Domain block list ("noise" domains: directories, news, brokers, listing portals, social, government) | about 133 domains (regex count of the pasted block) | A, I | block list in the 08-19 handover; "rew.ca, trustcondos.ca, condonow.com added" 07-21 |
| Known-wrong domains, and manual overrides confirmed by direct web search | 6 wrong domains; 22 manual entries (19 not found in cache, 3 wrong-domain corrections), counted by eye | I | in handover |
| TLD good/bad lists; business-word and consumer-word lists; name stop-words | lists | A | in handover |
| Name-pattern pre-filter: law firms (LLP), property management, civil engineering, general contractors | 4 patterns | A | 08-13 |
| Type gate (charities, congregations, councils, public storage) and narrowed developer keyword gate; government-prefix skip | 1 gate, 1 narrowing, 10 prefixes | A | 08-14 |
| Whole-word matching in place of substring ("royal" vs "royalty") | checked on 29 known cases, all pass | A | 08-14 |
| Website validator with 4 outcomes plus DEAD | 292 / 108 / 18 / 10 / 9 of 437 | A, I | 08-13 to 08-14 |
| Confidence gate (HIGH only) in the v2 import | Ready to run 08-05; no run recorded | A, I | 08-05 |
| Pre-import duplicate check against existing orgs and an email cache | 80 orgs and 3 contacts skipped on 06-15; BC run: 7 global duplicates | B, C, G | 06-15, 06-25 |
| Overwrite gate with a decision log, and a local mirror of Pipedrive | | G, field overwrites | 08-06 |

Is the 29-case check a **golden test set**? Yes in function (known good and bad cases re-run after a change, all pass); whether it is saved as a file is **Unverified** (no file held). The handover also states a readiness rule: "At least 10 dry runs with a batch sample set of 10, 20, 40, 70 ... The scope improvement should be less than 2%, that is when the model is ready to fetch domains." **Source** (L3, quote). Whether the job seeker ever met that rule is **Unverified**.

---

## 2. How experts do it (web; every item retrieved 2026-12-18; all **search-only** unless marked)

### 2.1 Chain design

| Practice | Expert source | Tag |
|---|---|---|
| **Order of the chain: the output of one step is the input of the next.** A Clay table is one column per step, one row per record; a company's domain is the required input to firmographic and person lookups. Hunter's Domain Search takes a domain (it "takes precedence" over a company name and gives "better results"); Apollo's people and company enrichment take a domain; Pipedrive leads link to a person or organization | Clay, "How to do GTM engineering" (2026-11-30) https://www.clay.com/guides/how-to-do-gtm-engineering ; Clay University lesson, "the only required input ... is Company Domain" https://university.clay.com/lessons/enrich-companies-waterfalls-clay-101 ; Hunter API https://hunter.io/api-documentation/v2 ; Apollo https://docs.apollo.io/reference/people-enrichment | Source (search-only) |
| **Waterfall: providers in a set order, stop at the first confident result.** "The second provider only sees the records the first one missed"; order "cheapest confident answer first, broadest source last" | Clay waterfall guide (2026-12-07) https://www.clay.com/guides/waterfall-enrichment ; Clay docs https://university.clay.com/docs/building-a-data-waterfall | Source (search-only) |
| **Test on a small batch first.** "Always test 10 rows first"; "Run the same 200 contacts through the providers you're considering, and manually check 20 results from each" | https://university.clay.com/lessons/enrich-companies-waterfalls-clay-101 ; Clay GTM engineering guide https://www.clay.com/gtm-engineering/guide | Source (search-only) |
| **Validate before CRM write.** "Run every email through a verifier"; do not overwrite a rep's manual value, flag the difference; "a source that is 70% accurate quietly corrupts one in three records it touches" | Clay GTM guide; Clay "What is data enrichment" (2026-05-12) https://www.clay.com/guides/what-is-data-enrichment | Source (search-only) |
| **Confidence and verification thresholds exist in the vendor APIs.** Hunter: filter by `seniority` (junior, senior, executive), `department`, `verification_status` (valid, accept_all, unknown) and, in its OpenAPI file, `min_confidence` (2-100); the verifier returns valid, invalid, accept_all, webmail, disposable, unknown and a score; `confidence` is "our estimation of the probability the email address returned is correct". Clay's Work Email waterfall lets you require validation success and stop on repeated invalid results ("Threshold for duplicate results") | https://hunter.io/api-documentation/v2 ; https://hunter.io/openapi.json ; https://hunter.io/api/docs ; https://university.clay.com/docs/work-email-waterfall | Source (search-only) |
| **Dedupe.** Pipedrive import treats a person as a duplicate when the name matches and organization, phone or email matches; an organization when the name and address match. A merge cannot be undone. The API offers `exact_match` search by email or name and a merge endpoint (`merge_with_id` keeps conflicting data). Perplexity's GTM posting names "lead-to-account matching, deduplication, field governance, data freshness and provider cost" | https://support.pipedrive.com/en/article/how-to-avoid-duplicates-during-an-import ; https://support.pipedrive.com/en/article/merge-duplicates ; https://developers.pipedrive.com/docs/api/v1/Persons ; https://jobs.ashbyhq.com/Perplexity/e916f0c8-5a31-4bb6-b4e3-7c4a64b95fda | Source (search-only) |
| **Cost control per record.** Clay charges only when a provider returns data, a free inference step runs first, and "the provider list you configure is the cap". Hunter Email Finder charges 1 credit "only if an email is found"; Domain Search 1 credit per 1-10 emails returned. Tavily: basic search 1 credit, advanced 2, extract 1 credit per 5 successful extractions, none on failure; `include_domains`/`exclude_domains` limit results. Apollo: people search 0 credits and returns no emails; enrichment 1-9 credits per person, charged only if data is found; company enrichment 1 credit | https://www.clay.com/faq/do-unsuccessful-searches-consume-data-credits-what-about-actions ; https://agent-docs.clay.com/faq/enrichment-waterfall-cap-providers-per-row-cost ; https://help.hunter.io/en/articles/1970956-hunter-api ; https://docs.tavily.com/documentation/api-credits ; https://docs.tavily.com/documentation/best-practices/best-practices-search ; https://docs.apollo.io/docs/api-pricing | Source (search-only) |
| **No-hit and failure handling.** Clay: no data returned means nothing charged, errors consume nothing. Clay's advice to watch for "catch-all domains that accept every address, and duplicate contacts that would get enriched twice" | same Clay pages | Source (search-only) |
| **Tavily returns a relevance `score`** per result; the docs suggest filtering ("score > 0.7" as an example; "the ideal threshold depends on your use case") | https://docs.tavily.com/documentation/best-practices/best-practices-search | Source (search-only) |

### 2.2 Training and correcting an agent over a build

| Practice | Expert source | Tag |
|---|---|---|
| **Give the agent a check it can run, so the loop closes without you.** "Claude stops when the work looks done. Without a check it can run, 'looks done' is the only signal"; the check can be "a script that diffs output against a fixture" | Claude Code best practices https://code.claude.com/docs/en/best-practices ; Anthropic, "Building agents with the Claude Agent SDK" (2025-09-29) https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk ("The best form of feedback is providing clearly defined rules for an output, then explaining which rules failed and why") | Source (search-only) |
| **Gates on intermediate steps.** Prompt chaining "decomposes a task into a sequence of steps, where each LLM call processes the output of the previous one. You can add programmatic checks (see 'gate') on any intermediate steps"; agents should gain "ground truth" from the environment at each step and "pause for human feedback at checkpoints" | Anthropic, "Building effective AI agents" (2024-12-19) https://www.anthropic.com/engineering/building-effective-agents | Source (search-only) |
| **Write down what you corrected twice.** "Anything you've had to correct twice already" belongs in the always-loaded CLAUDE.md, kept short | https://code.claude.com/docs/en/best-practices | Source (search-only) |
| **Test cases from real failures; regression evals near 100%.** "Regression evals ask, 'Does the agent still handle all the tasks it used to?' and should have a nearly 100% pass rate"; capability evals "should start at a low pass rate"; grade "what the agent produced, not the path it took"; use "spot-check sampling" by humans to calibrate | Anthropic, "Demystifying evals for AI agents" (2026-01-09) https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Source (search-only) |
| **Eval design.** "Design evals that mirror your real-world task distribution. Don't forget to factor in edge cases"; "Prioritize volume over quality"; code-based grading first ("exact match: output == golden_answer"), human grading "slow and expensive" | https://platform.claude.com/docs/en/test-and-evaluate/define-success | Source (search-only) |
| **Read transcripts before automating judgment; build the test set from observed failures.** The error analysis gives the "starting point" for test cases; you "include examples of past failures because you want to check whether you've fixed them", and update the set as new problems appear | DeepLearning.AI course, "Evaluating and Improving Agentic Applications" (2026-11-04) https://corporate.deeplearning.ai/courses/evaluating-and-improving-agentic-applications/lesson/bvl0kh83/the-evals-process-part-1 (third party, not first-party vendor; used for the loop shape only) | Source (search-only), Secondary |
| **Reps are the error detectors.** "Reps are usually first to notice bad data, so give them an easy way to report a wrong number or title. Review those reports each week to see which provider or rule needs fixing" | Clay GTM guide https://www.clay.com/gtm-engineering/guide | Source (search-only) |
| **A feedback loop as the point of the role.** "A feedback loop that turns every outcome into a better next action"; "validate it small, then scale" | https://www.clay.com/gtm-engineering ; https://www.clay.com/guides/gtm-engineering (2026-11-03) | Source (search-only) |

### 2.3 Metrics experts report (what a stranger would expect to see)

| Metric | First-party source | Tag |
|---|---|---|
| Fill rate / coverage and accuracy, with a baseline first ("pull the current fill and bounce rates"); "Higher fill rate on the fields you picked; lower email bounce rate; fewer bad-data flags from reps" | Clay GTM guide; Perplexity posting ("Ship an enrichment waterfall with measurable gains in fill rate and accuracy") | Source (search-only) |
| Match rates, enrichment accuracy, workflow uptime | FastForward GTM Engineer posting (2026-10-29) https://www.ff.tech/careers/gtm-engineer | Source (search-only) |
| Reply rates, data coverage, meetings booked | https://careers.dollarrevenuegroup.com/roles/gtm-engineer | Source (search-only) |
| Cost: "credit economics", "cost per workflow"; "human-in-the-loop design ... tracking approval and edit rates" | 9fin posting https://jobs.ashbyhq.com/9fin/11f9052e-3437-486d-93ef-52879dee871b | Source (search-only) |
| Data health as an accountable metric ("validation rules, deduplication, enrichment refresh cycles") | Fundraise Up posting https://fundraiseup.com/careers/4705061005 | Source (search-only) |
| Coverage doubled "from low 40% to high 80%" (customer claim, vendor page) | https://www.clay.com/gtm-engineering/guide | Source (search-only), vendor claim |
| One number the workflow was meant to move, read against a baseline | https://www.clay.com/guides/how-to-do-gtm-engineering | Source (search-only) |

**Judgement.** The expert shape is: chain in input-to-output order, validate each hop, test small, keep an error log by class, turn each class into a rule or a test, re-run the tests, sample by hand, and report coverage, accuracy on a sample, cost per record, and the rep's bad-data flags. Senior postings ask for it with years of experience; this internship shows a partial version. Which parts to claim is section 3's job.

---

## 3. Map to the job seeker's story

### 3.1 Expert practice, local evidence, still unproven

| Expert practice | What the local files show | Still unproven (and who or what could prove it) |
|---|---|---|
| Chain order, output to input | Tavily finds a domain per developer, Hunter's domain search takes that domain (L1 1.1, L3 "The domain URL will be used as the primary key to fetch the contacts"); the search query is built from developer name plus project name and address (L3), with an address-first query for numbered holding companies (L2 07-21) | Which other variable fed the next step; any Apollo or Clay hop in the June chain (Question 4) |
| Waterfall across providers | July domain finder: Serper, Tavily cross-check, HEAD ping, slug fallback, disagreement = NOT FOUND (L2 07-21); batches of 50 gave 32, 27, 27 domains. Fact 239 (confirmed): tools were tried "when I can't enrich with one tool or for confirmation" | A live Clay or Apollo step; the fall-through order for contacts (only the 08-11 Hunter re-run on previously empty orgs is shown). Clay's live test was "To Do" on 08-09 |
| Confidence tiers and validation thresholds | Tavily tiers HIGH/MED/LOW/NOT FOUND; contacts filtered executive and senior; Hunter verification statuses recorded (687 valid, 233 accept-all of 920); v2 import HIGH-only; role block list in the BC run (L2 06-25); validator CONFIRMED needs name match + type keyword + one contact signal (L2 08-13) | That the v2 gate ever ran live |
| Dedupe | Domain check against existing orgs (80 skipped), email cache (3 skipped), 7 global duplicates (BC), later 273 email-duplicate groups (547 persons) found in a CRM audit (L2 08-04) | Why 15 unlabeled duplicate orgs were still created in the June import (class C): Pipedrive's own org duplicate rule is name plus address (Section 2.1), so a domain-only check can miss a rep-created org with no matching domain. **Judgement** |
| Cost control per record | A credit limit stopped Tavily on 06-11 (468 rows errored); credits logged per batch (Serper 202, Tavily 127 on 07-21); API rate limits handled by batching (Phase 3 in batches) | Cost per contact: no file gives a price. Do not claim one |
| No-hit handling | NOT FOUND 122 tier; ESA 769 of 1,861 domains returned nothing; no-contact leads: 211 created then deleted by the rep (June), 25 deleted by the job seeker for BC (07-02) with orgs and contacts kept; rate-limit errors not written as "no results" (08-14) | When the no-lead-without-contact rule was adopted: BC (06-25) still created 24 contactless leads; deleted 07-02 |
| Error log by class | 326 rep notes, 197 tagging the job seeker, sorted to 10 classes (A-J) with org IDs and statuses | The count of agent mistakes per day; whether any log was kept before 07-14 |
| Rules updated per class | About 133 blocked domains, 22 manual entries, 6 wrong-domain entries, 4 name-pattern filters, a type gate, 10 government prefixes, whole-word matching (L3, L2) | A dated before/after for any single rule except the 08-14 matching fix (checked on 29 cases) |
| Golden set and regression check | 29 known true and false cases, all pass (08-14); the 10-runs-at-10/20/40/70 rule (L3) | The set saved as a file; whether the rule was met |
| Human review of samples | Spot-check on 08-13 found a placeholder website; anomaly dry run flagged 36 mappings; rep review 06-16 to 07-14 | Sample sizes and error rates |
| Metrics reported | Hit rate 32% (Hunter), contacts per domain, verified share, records processed (4,291; 7,670; 1,861), confirmed share 67% (website check) | Bounce rate, accuracy on a hand-checked sample, cost per contact, time per lead, error rate over time (none in files) |
| Agent training as such | The word "trained" appears in the handover: "Suspicious domain check (Trained Knowledge Base)"; "A knowledge base should be trained to avoid sites: newspapers, articles, blogs, directory listings". Fact 246 (confirmed): feedback from reps "varied from rep to rep"; the flow changed "in small tweaks, after analysing which changes made an impact" | Any prompt, CLAUDE.md or agent instruction file; what a training day looked like (Question 2). **Judgement:** the "training" in the files is rules and checks written into code, not prompt tuning; ask before using the word "agent" for it |

### 3.2 Metrics a stranger can recompute

All formulas are plain division. Inputs tagged **counted** (read from a file this session), **assumed**, **recalled** (job seeker's word).

| Metric | Formula and inputs | Conservative | Stronger | Proof a stranger could check |
|---|---|---|---|---|
| Developers to domains to contacts (chain) | 4,291 developers (counted) to 896 domains queried (counted) to 284 with contacts (counted) to 920 contacts (counted) | 4,291 in, 920 contacts out, 21% of developers reached | none better; do not print "896 of 4,291" as a hit rate because 468 rows errored on a credit limit | L1 section 1.1 and 7.0.1; L2 06-11 |
| Hunter hit rate | 284 / 896 = 31.7% (counted) | 32% of queried domains returned any executive or senior contact | 41% if the denominator is HIGH+MED domains 686 (549+137); but the 32% is the file's own figure, so use it | L2 06-11 ("896 queried, 284 with contacts (32%)") |
| Contacts per domain with contacts | 920 / 284 = 3.2 (counted); imported 634 / 212 domains = 3.0 (counted) | 3 contacts per covered domain | | L1 sections 2 and 3.2 |
| Import yield | 634 / 920 = 68.9% of fetched contacts were imported (counted); 634 / 7,670 = 8.3% of projects (counted) | 8.3% of projects ended as a CRM contact | none | L1 (skipping pre-existing orgs explains the gap, L1 3.2 "Key decisions") |
| Valid-email share | 687 / 920 = 74.7% (counted) | 75% valid, a further 25% accept-all | 100% usable if accept-all counted: 920/920. Do not use: accept-all is not verified | L2 06-11 |
| Leads with a named contact | 98 / 309 = 31.7% (counted) | 98 of 309 leads (32%) had a named contact | | L1 3.3 |
| Leads deleted | 211 / 309 = 68.3% deleted by the rep because they had no contact (counted) | Interview preparation only: it is a weak-looking number for the Resume | | L1 3.3, snapshot 2 |
| Orgs the director flagged for action | 78 / 716 = 10.9% (counted, in-range unique orgs not H or J-only) | 1 in 9 orgs created needed action | 94 / 716 = 13.1% if all flagged count (a worse number) | Register section 4.2, org IDs 13505-14220 |
| Wrong business type | 33 / 716 = 4.6% of orgs created (counted) | 5% | | Register class A |
| Duplicates created by the import | (B 2 + C 15 + E 2) / 716 = 19 / 716 = 2.7% (counted, in-range) | 3% | | Register; B's other 10 sit outside the import's ID range |
| Domains confirmed by website check | 292 / 437 = 66.8% (counted); cleared 145 / 437 = 33.2% (108 wrong type + 18 thin + 10 mismatch + 9 dead) | 292 of 437 confirmed; the check is itself imperfect (the log notes a real developer marked WRONG_TYPE because its site lacks developer wording), so 33% is "failed the check", not "wrong" | none | L2 08-14; matches the handover's "65% accuracy" within 2 points. **Judgement:** two independent records agree |
| Stage 2 yield | 30 confirmed from 100 random developers per batch run (counted, "30 CONFIRMED across all batches processed to date") | Do not use: a test, not a run | | L2 08-14 |
| ESA contractor run | 182 / 1,861 = 9.8% of domains with contacts; 491 / 182 = 2.7 contacts per covered domain; 377 / 491 = 76.8% verified; 440 / 491 = 89.6% at 91%+ confidence; 769 / 1,861 = 41.3% returned nothing; 45 / 1,861 = 2.4% flagged off-target (all counted; the sheet prints 9%, 76%, 89%, 41%, 2%) | 491 contacts, 77% with a verified email, from 1,861 domains | | L4 sheet "Summary" |
| Reuse | Three lists with a named recipient: Toronto developers (the sales director), BC developers (a second rep, handover mail 06-25), ESA contractors (outreach by a sales executive, 100 mails on 08-06). [UT] leads sit under 2 owners in the 2026-10/11 export (123 and 17) (counted, L6) | "Ran the pipeline for 3 salespeople's lists" | | L2 06-25, 06-29, 08-06; L6. The ESA leads' Pipedrive owner is the same account that owns other lead sets, so who "owned" the ESA leads is **Unverified**; the role that sent the outreach is shown |
| Time to first working pipeline | 06-09 to 06-17 = 9 calendar days (counted); 5 logged working days | 9 calendar days | | L2 |
| "3 hours" | Fact 247, **recalled**. Superseded by the job seeker's correction. The only "2-3 hours" in the files is the estimate for a pending production run on 08-14 (L2), which is not a build time | Do not print | | **Unverified**; possible origin only, ask (Question 9) |

Two things not computed because the inputs do not exist: a before-and-after error rate for any fix, and cost per contact.

---

## 4. Resume lines for Elocity bullet 2

Rules applied: verb first, no semicolons, no hedge words, no "3 hours", no "Toronto projects", keeps 634 contacts and 98 of 309, every number backed by 3.2. The 6,190 Toronto-city fact from your note is not on the page. Length: the built Resume (Carlito, about 11pt) fits about 114 characters on the first line of a bullet (counted from the current PDF with `pdftotext`, 2026-12-18); a 2-line bullet is about 225 characters at most, and the second line must not be a runt (`resume-bullet-line-wrapping.md`: two lines are fine, three are too long, a stranded word is the defect). That file predates the 11pt switch, so the 225 is my measurement, not its figure.

| # | Line | Chars | Lines | Gains | Loses |
|---|---|---|---|---|---|
| V1 | Built a contact-finding pipeline with Claude Code, chaining Tavily domain search into Hunter contact search, that turned 7,670 UrbanToronto projects into 634 CRM contacts and 98 of 309 leads with a named contact | 211 | 2 | Names the chain order (what feeds what), matches Fact 553 and the report, drops the time claim and "nobody was calling", keeps the three confirmed counts. "UrbanToronto" is the database's name; the line does not say "Toronto projects" | No worth beyond counts; a GTM reader may find 98 of 309 weak (32%) with no reason. The 634 and the 98 are not from one comparable base |
| V2a + V2b | (a) the V1 line. (b) Tightened the pipeline's domain matching with a rule for each error class the sales director flagged, then checked 437 high-confidence domains against their websites and cleared the 145 that failed | 211 + 197 | 2 + 2 | Shows the correction loop, a checked sample with a denominator, and an owner of the feedback; "cleared 145 of 437" is honest about error. This is what the "couple of weeks" was worth | Adds a second Elocity bullet (page space); the 145 are domains that failed a check, not proven wrong; the link "a rule for each class" is Judgement (no file ties each note to a rule) until the job seeker confirms; it admits 1 in 3 of the high-confidence domains failed the check |
| V3 | Built a Claude Code pipeline (Tavily domain search into Hunter contact search) that turned 7,670 UrbanToronto projects into 634 CRM contacts and 98 of 309 leads with a named contact, then ran it for 3 salespeople | 212 | 2 | Shows reuse, which the files support (Toronto, BC and ESA lists with named recipients) | "3 salespeople" rests on Daily Tasks and the sales executive's outreach; the ESA lead owner is unverified; needs the sales director or the BC rep to confirm. The "owned by more than one salesperson" claim is shown only for [UT] leads (two owner accounts in the export) |
| V4 (only if Question 3 is answered yes) | Built a contact-finding pipeline with Claude Code that kept improving with each wrong match the sales director flagged: 33 wrong-business-type orgs and 15 wrong URLs became rules, checks and block lists | 202 | 2 | The strongest story of the loop, in the job seeker's own framing ("trained it") | Not supported today: no file maps these 48 flags to specific rules or shows the counts as inputs to a rule; "became rules" is a causal claim. The 48 are also errors of the pipeline in print |

Which to choose (**Judgement**): V1 as the safe floor; V2 if there is room for a sixth bullet (or merge V2b into the Summary phrase "lead pipeline" with a number); V3 only after one named person confirms the three recipients; V4 only on the job seeker's answer to Question 3 with a rep's confirmation. None says the data ran "clean", "fully automated" or "garbage-free".

Keywords a GTM screener looks for (`gtm-engineer-requirements.md`): Clay, Hunter, Apollo, waterfall. The honest position: Hunter and Tavily appear in the June chain; Clay was evaluated; Apollo "can use today" (Fact 490). Printing "Clay" on the 634 line is not supported by a file, but the job seeker confirmed on 2026-12-18 that Clay and Apollo ran on real records, so their word carries it. One check stays open: whether both were in the same run that made the 634 contacts, since the June report names only Tavily and Hunter for it.

---

## 5. Questions for the job seeker (only what the files cannot settle)

Each has the file evidence next to it.

1. **Which "couple of weeks" do you mean?** The first working run (06-09 to 06-17, 9 days) or the later hardening (07-21 to 08-14, unfinished on 08-19)? Files: dated entries on 21 of 60 logged days; the handover says "work unfinished". Ask for any file after 08-14.
2. **What did a training day look like?** Did you give Claude Code a rules file or prompt, rerun a sample, read what it got wrong, then change the rules? Files: rule lists in the handover, a 29-case check on 08-14, the sales director's notes; no prompt or CLAUDE.md file is held.
3. **Did the sales director's flagged errors drive the rules?** Which of the 33 wrong-business-type and 15 wrong-URL flags did you turn into a block-list entry, a name filter or a gate, and roughly when? (Decides V4.)
4. **In what order did the tools run and what fed what?** The June files say project name, address and developer, then Tavily to a domain, then Hunter by domain with executive and senior filters, then Pipedrive. Where did Claude, web search, Clay and Apollo sit? Was there a second contact provider after Hunter in June?
5. **Did Clay run live on real records, and Apollo?** Files: Clay evaluated 07-23 with an API sweep planned, "To Do" 08-09; Apollo only listed as an option in the handover and as "can use today" in Fact 490. If yes, which date and how many records?
6. **When you say it ended with no garbage data, which run and how was it checked?** Files: 67% of high-confidence domains confirmed by the website check on 08-14; a 29-case check passed; production run only scoped.
7. **How many mistakes did the agent make per day early, and later?** Any count, even rough, with the date. No file has it.
8. **Why 309 leads from 716 orgs, and why only 98 with a person?** Files: Phase 3 "Leads with no contacts still created (211)", contacts skipped for pre-existing orgs, contacts imported at 212 of 284 domains. Was creating no-contact leads your choice or the sales director's request?
9. **Where does "3 hours" come from?** The only "2-3 hours" in the files is the 08-14 estimate for a pending production run. Was the 3 hours a run time, a first build, or the 06-11 run?
10. **Who can confirm reuse?** The sales director (Toronto), the BC rep and the sales executive who sent the 100 ESA mails: will each confirm the list was used and that you built it? Who owned the 17 [UT] leads that sit under a second owner?
11. **Was any hand-checked sample taken?** Any sample (even 20 contacts) checked for a right person or a bounce, with the count right. Files: only the spot-check of one placeholder site on 08-13 and the ESA open count (77 opened of 100, 0 replied).

---

## 6. Could not verify

- The original code, the agent's instructions, and any file dated after 2026-08-19 about enrichment: not held.
- That the job seeker trained an "agent" daily: no file shows it. The dated loop in the files is human review, rule-writing and re-checking.
- A fully automated run or an error-free run: contradicted by the handover.
- Clay or Apollo used on a real record: no file shows it. The job seeker confirmed on 2026-12-18 that both ran on real records (their word; no dates).
- The sales director's confirmation that the leads were worked; the ESA lead owner; "more than one salesperson owned the 309": shown only that [UT] leads sit under two owners in the Oct-Nov export.
- The register's "about 140 orgs flagged" against its 107 distinct orgs; the Daily Tasks category sizes against the PDF; the tier counts against 896 domains (549+137+491+122 = 1,299); the 08-11 MEDIUM count (46 versus 60).
- Web pages were read as search excerpts, not fetched whole. Vendor pages (Clay) are vendor claims.

## Sources (web, retrieved 2026-12-18, search-only)

- Clay: https://www.clay.com/guides/waterfall-enrichment (2026-12-07); https://www.clay.com/faq/do-unsuccessful-searches-consume-data-credits-what-about-actions ; https://agent-docs.clay.com/faq/enrichment-waterfall-cap-providers-per-row-cost ; https://university.clay.com/docs/building-a-data-waterfall ; https://university.clay.com/docs/work-email-waterfall ; https://university.clay.com/lessons/enrich-companies-waterfalls-clay-101 ; https://www.clay.com/gtm-engineering/guide ; https://www.clay.com/gtm-engineering ; https://www.clay.com/guides/how-to-do-gtm-engineering (2026-11-30); https://www.clay.com/guides/gtm-engineering (2026-11-03); https://www.clay.com/guides/what-is-data-enrichment (2026-05-12)
- Hunter: https://hunter.io/api-documentation/v2 ; https://hunter.io/api/docs ; https://hunter.io/openapi.json ; https://help.hunter.io/en/articles/1970956-hunter-api
- Tavily: https://docs.tavily.com/documentation/api-credits ; https://docs.tavily.com/documentation/best-practices/best-practices-search ; https://docs.tavily.com/api-reference/endpoint/extract
- Apollo: https://docs.apollo.io/reference/people-enrichment ; https://docs.apollo.io/reference/people-api-search ; https://docs.apollo.io/reference/organization-enrichment ; https://docs.apollo.io/docs/api-pricing
- Pipedrive: https://support.pipedrive.com/en/article/how-to-avoid-duplicates-during-an-import ; https://support.pipedrive.com/en/article/merge-duplicates ; https://support.pipedrive.com/en/article/how-does-the-merge-duplicates-feature-identify-duplicates-in-pipedrive ; https://developers.pipedrive.com/docs/api/v1/Persons ; https://developers.pipedrive.com/docs/api/v1/Leads
- Anthropic: https://www.anthropic.com/engineering/building-effective-agents (2024-12-19); https://www.anthropic.com/engineering/building-agents-with-the-claude-agent-sdk (2025-09-29); https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents (2026-01-09); https://code.claude.com/docs/en/best-practices ; https://platform.claude.com/docs/en/test-and-evaluate/define-success
- Postings: https://jobs.ashbyhq.com/Perplexity/e916f0c8-5a31-4bb6-b4e3-7c4a64b95fda ; https://fundraiseup.com/careers/4705061005 ; https://jobs.ashbyhq.com/9fin/11f9052e-3437-486d-93ef-52879dee871b ; https://www.ff.tech/careers/gtm-engineer ; https://careers.dollarrevenuegroup.com/roles/gtm-engineer ; https://www.marqeta.com/careers/54266b1f-83c0-45d5-9e7e-088a969586c1
- Third party (loop shape only): https://corporate.deeplearning.ai/courses/evaluating-and-improving-agentic-applications/lesson/bvl0kh83/the-evals-process-part-1
