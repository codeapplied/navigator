# Resume field glossary: plain wording to the field's terms, line by line

Built 2026-12-18 for the Base Resume (Resume I, `data/resumes/current/Navaneeth-Joypal-Resume-I.json`). Method and honest line: `resume-vocabulary-translation.md` (RELABEL = a confirmed Fact describes the same action, the term adds no scope, seniority, tool, metric or object, and the job seeker could explain it for two minutes; else NEEDS-A-FACT). Repeat rule: `resume-repeated-words.md`. Proposed lines are a **draft for the job seeker's Read-back**, nothing in `data/` or `resume/` was changed.

## 0. Sources and how counts were made

**Live postings (15, all fetched 2026-12-18 through Greenhouse's public job API, `boards-api.greenhouse.io/v1/boards/<board>/jobs/<id>`, which returns the posting's own text; status: primary, read in full).** "Updated" is the API's `updated_at`.

| ID | Company, title | URL | Updated |
|---|---|---|---|
| P1 | Enumerate, GTM Engineer | https://job-boards.greenhouse.io/enumerate/jobs/4546478009 | 2026-12-10 |
| P2 | Toast, GTM Engineer, Payments | https://careers.toasttab.com/jobs?gh_jid=8429993 | 2026-12-16 |
| P3 | Justworks, Associate GTM Engineer | https://boards.greenhouse.io/justworks/jobs/8383270 | 2026-11-23 |
| P4 | Databricks, Revenue Operations Manager | https://databricks.com/company/careers/open-positions/job?gh_jid=8922724002 | 2026-12-15 |
| P5 | Twilio, RevOps Business Automation Manager | https://job-boards.greenhouse.io/twilio/jobs/8460569 | 2026-12-09 |
| P6 | Samsara, Sr. Sales Operations Analyst | https://www.samsara.com/company/careers/roles/8435201?gh_jid=8435201 | 2026-12-16 |
| P7 | Figma, Sales Operations Manager | https://boards.greenhouse.io/figma/jobs/6235320004 | 2026-11-12 |
| P8 | Braze, Sales Operations Lead | https://job-boards.greenhouse.io/braze/jobs/8356534 | 2026-11-20 |
| P9 | Brex, Revenue Operations Senior Analyst | https://www.brex.com/careers/8963004002 | 2026-12-04 |
| P10 | Cloudflare, Senior GTM Technologist, RevOps | https://boards.greenhouse.io/cloudflare/jobs/8306604 | 2026-12-04 |
| P11 | Vercel, Marketing Operations Manager | https://job-boards.greenhouse.io/vercel/jobs/6280828004 | 2026-12-09 |
| P12 | Toast, Senior Associate, Marketing Operations | https://careers.toasttab.com/jobs?gh_jid=8347922 | 2026-12-15 |
| P13 | Elastic, Associate, Marketing Operations | https://jobs.elastic.co/jobs?gh_jid=8435432 | 2026-12-08 |
| P14 | MongoDB, Manager, GTM Operations | https://www.mongodb.com/careers/job/?gh_jid=8411524 | 2026-12-08 |
| P15 | Fivetran, Senior Marketing Operations Manager | https://www.fivetran.com/careers/job?gh_jid=8238232003 | 2026-12-17 |

Titles covered: GTM Engineer (3), Revenue Operations (3), Sales Operations (3), Marketing Operations (4), GTM Operations (1), GTM Technologist (1). All are mid-level or senior except P3 (Associate) and P13 (Associate); the seniority gap is real (`gtm-engineer-requirements.md`, bottom line 1).

**Repo corpus** (`docs/research/gtm-engineer-corpus/postings.jsonl`, 56 postings pulled 2026-12-01, GTM-engineer, systems, ops and RevOps titles). Counts below are "live n/15" and "corpus n/56", kept apart. Justworks (P3) may also be in the corpus. Counts are by keyword pattern, so rough: a pattern run by script over the posting text, boilerplate rows (AI, "scale", compensation, "GTM") dropped, and two bugs found and fixed in my first pass (SQL the language had matched "MQL/SQL"; "qualif*" had matched "Qualifications" headings; MongoDB's "enriching culture" had matched enrichment). The first pass is not reported.

**Vendor definitions.** Read through the fetch tool in excerpt mode (page excerpts, not whole pages) on 2026-12-18 unless marked:
- Clay, waterfall enrichment guide (page date 2026-12-07): https://www.clay.com/guides/waterfall-enrichment
- HubSpot blog, lead routing (2026-12-15): https://blog.hubspot.com/sales/lead-routing
- HubSpot KB, build lead scores (2024-11-06): https://knowledge.hubspot.com/scoring/build-lead-scores
- Salesforce Trailhead, scoring and grading, routing: https://trailhead.salesforce.com/content/learn/modules/lead-generation-for-marketers/manage-leads
- HubSpot KB, lifecycle stages (page 2021-10-25, **search excerpt only**): https://knowledge.hubspot.com/object-settings/create-and-customize-lifecycle-stages
- Pipedrive KB, merge duplicates and how duplicates are found (**search excerpt only**): https://support.pipedrive.com/en/article/merge-duplicates ; https://support.pipedrive.com/en/article/how-to-avoid-duplicates-during-an-import (states: "there is no duplicate identifier for deals in Pipedrive")
- Salesforce Help, Data Quality (2026-11-06, **search excerpt only**): https://help.salesforce.com/s/articleView?id=sales.data_quality.htm&language=en_US&type=5
- Salesforce assignment rules: only the earlier note's excerpt (https://help.salesforce.com/s/articleView?id=experience.networks_lead_assignment_rules_partners.htm&language=en_US&type=5), not re-read.

Definitions used: waterfall = "a fallback chain ... you stop at the first confident result. ... The second provider only sees the records the first one missed" (Clay). Routing = "automatically assigning incoming leads to sales reps based on predefined rules, such as value, territory, use case, or lead score ... scoring prioritizes leads, and routing determines who owns them" (HubSpot). Scoring vs grading: score from "a prospect's activities", grade from "location, industry, or company size" (Trailhead); HubSpot names these "engagement score" and "fit score". HubSpot lists routing "by customer type" (the existing customer's contact goes to the known owner).

**Line length.** Quality-bar H4 allows a Summary at 2 printed lines and a Bullet at 3 (build-enforced). The brief's 1-line Summary (about 110 characters) and 2-line Bullet (about 114 per line) are stricter targets, not a conflict; the tables use the stricter ones. Line counts are characters / 114, rounded up (a Skills line may fit slightly more; unverified, render to confirm one page).

**Updates to the vocabulary note, named:** Fact 577 turns "route accounts" into "routing by account owner" (the thing routed is still a lead or contact); Fact 578 makes "waterfall" valid for the UrbanToronto run; Fact 579 backs "lifecycle stage definitions" (one transition), not "lifecycle management"; Fact 580 widens "data hygiene" to deal records but not to "pipeline hygiene" (stale deals); "Territory planning" is declined by the job seeker (2026-12-18) and is not proposed.

## 1. Glossary

Counts: live (of 15) / corpus (of 56). Probes are what an interviewer would ask first; "(F)" = a cited Fact answers it, "(no Fact)" = prepare an answer from memory or leave the term out.

| Plain wording | Field term | Postings live / corpus; example URLs | Vendor source | Tag | Facts | First 3 probes |
|---|---|---|---|---|---|---|
| Sent new leads to the reps by pipeline and region | **lead routing** | 5 / 15; P1, P3, P15 ("Own enrichment, scoring, routing, and segmentation", P1) | HubSpot blog; Trailhead | RELABEL | 257 | Who set the rules? (no Fact) What happened to a lead matching no region? (no Fact) Which criteria? pipeline and region (F) |
| A new contact at an existing customer went to that customer's rep | **routing by account owner** (customer-type routing) | 1 / 5 ("account ownership", P8 "account-assignment") | HubSpot blog, "by customer type" | RELABEL | 577 | Whose rule? (F, solo) How did you know the customer? (no Fact, see Q1) Why this rule? (no Fact) |
| Scored inbound leads on company type, size, region, title | **lead scoring** (fit score) | 5 / 13; P1, P3, P15, P13 | HubSpot KB "fit score"; Trailhead "grade" | RELABEL (fit only) | 242, 357, 250 | What went into the score? (F 242) Who used it? (F 357) What did you change after? (F 250) |
| Hot, warm, cold tiers; qualify or disqualify | **lead qualification / prioritization** | 1 / n.c. (P1 "lead qualification"); "prioritize" in P3 | Trailhead (qualify) | RELABEL | 242, 358 (BANT), 519, 520, 550 | What counted as qualified? (F 242, 358) What changed for the reps? (F 519, 520) How did reps see the tier? (F 550) |
| Defined what a lead had to meet to move from Inbound to Sales | **lifecycle definitions** (stage entry criteria) | 6 / 8; P3 "Lead lifecycle", P12 "lifecycle definitions", P15 | HubSpot KB lifecycle stages (excerpt) | RELABEL | 579 | What were the criteria? (F 579 says it defined them; the criteria themselves are not in the Fact, see Q2) Who agreed them? (no Fact) Did it run automatically? (no Fact, Q2) |
| Kept leads moving through stages, recycled or closed them | **lifecycle management** | same 6 / 8; adds "reporting" and exit rules in postings | HubSpot KB | NEEDS-A-FACT | 579 covers one transition only | See Q2 |
| When one data service returned nothing, the next tried the same field | **waterfall enrichment** | 0 / 2 as a word; "enrichment" 5 / 22 (P1, P3, P11, P12, P15); Clay in 6 / 24 | Clay guide | RELABEL (UrbanToronto run and the Claude Code tool) | 578, 248, 353, 567 | What order and why? (no Fact) How many records fell through? (no Fact) What did it cost per record? (no Fact) |
| Four data services chained, each feeding the next | **enrichment across four providers** ("providers" is Clay's word) | as above | Clay guide | RELABEL | 567, 233 | Which provider did what? (F 567, 553) What came out? (F 233: 7,670 to 634 contacts) How did you check it? (F 569-571) |
| Cleaned Pipedrive duplicates, rules on every record type | **data hygiene** (data quality) | hygiene 2 / 9; "data quality, integrity or governance" 6 / 22 (P11, P3, P12, P7, P13, P8) | Salesforce Data Quality (excerpt); Pipedrive merge (excerpt) | RELABEL | 7, 234, 258, 580, 569-571 | How many duplicates? (F 234) How found? (F 234 "custom dedup pipeline") What rules? (F 570) |
| Removed 1,500 duplicate organizations and 500+ contacts | **deduplication** | 5 / 9 (P1, P3, P11, P12, P15) | Pipedrive: orgs matched on name and address; people on name plus phone, email or organization (excerpt) | RELABEL | 7, 234, 570 | Matching rule? (F 570 duplicate check) Merged or deleted? (no Fact) Anything lost? (no Fact) |
| Turned each flagged error class into a rule, then checked 437 domains | **validation rules** | "validation" 4 / 13 (P3, P11, P15, P4) | none needed | RELABEL | 569, 570, 571 | Who flagged? (F 570, sales director) How many classes? (F 570 lists them) Did a fix break something? (F 569 re-ran the batch) |
| Pipedrive admin settings, fields, permissions | **CRM administration** | "admin" 5 / 19 (P3, P1, P6, P15, P13) | none | RELABEL | 262, 236, 347, 6 | What did you configure? (F 262) How many fields? (F 347: 222 audited) Who had access? (F 262 permissions, detail no Fact) |
| Looked at stage-to-stage conversion, time in stage, stuck deals | **pipeline analysis / funnel analytics** | pipeline analysis 4 / 22; funnel 3 / 19 (P1, P12, P9, P7) | none | RELABEL | 244, 352 | What did you find? (F 244 bottlenecks) Which metrics? (F 352) Forecast? No (F 352 says it was not a forecast) |
| Connected an AI agent to Pipedrive and Teams | **API integration; AI agent** | API or integration 9 / 45; agents or LLM 8 / 42 (P1, P3, P5, P10, P11, P12) | none | RELABEL | 535, 536, 537, 534 | What could the agent do in the CRM? (no Fact beyond "work with") Who used it? (F 537) What did it save? (F 534, 9+ hours a week, recalled) |
| Human confirms what the system extracts | **human-in-the-loop** | 1 / n.c. as a phrase (P5 "human-in-the-loop"); idea in 3 / 8 | none | RELABEL | 13, 35 | Why? (F 35) Where did the human step in? (F 13 every system boundary) What was caught? (no Fact) |
| Pipedrive automation after each call | **workflow automation** | "automat*" 14 / 46 (broad); Zapier or n8n 3 / 14 | none | RELABEL | 243, 262 | What triggered it? (F 243) Who used it? (no Fact) Failure? (no Fact) |
| Checked pricing against competitor prices | **competitive benchmarking** | not a target-posting term (0 / n.c.) | none | RELABEL, low value | 564, 44, 45 | Which competitors? (no Fact) How many? (no Fact) What changed? (F 49 set live prices) |
| Handed an inbound municipality lead to the right rep | **lead handoff** | 5 / 9 with SLA (P15, P5, P4, P8) | HubSpot blog | RELABEL (contributed), not placed | 346 | Who decided the rep? (no Fact) How fast? (no Fact) Result? (F 346 purchase order) |
| Wrote a 32-page operations reference, handover document, new-user guide | **process documentation** | 6 / 17 (P9, P4, P13, P15, P12, P2) | none | RELABEL, not placed | 320, 322, 326, 327 | Who read it? (no Fact) What did it cover? (F 320) How long to write? (no Fact) |
| Worked with the sales director's review notes, built for 3 reps | **cross-functional partnering** | "cross-functional" 9 / 29 (many) | none | RELABEL, not placed (generic; adds no evidence) | 568, 569 | Whose requirements? (F 568) What conflicts? (no Fact) Outcome? (F 357) |
| Set up an A/B test on pricing; it did not finish | **A/B testing** (current Skills item) | 0 / 4 | none | RISK, kept | 195, 369 | What was the result? None (F 369 no result) Sample? (no Fact) What would you test? (no Fact) |
| Pipelines by opportunity source | **CRM data model / architecture** | 4 / 19 (P5, P11, P12, P9) | none | NEEDS-A-FACT | 9 (pipelines), 347, 262 | See Q12 |
| Scores on behavior | **engagement scoring** | 5 / 13 as "scoring"; behavior side in HubSpot KB | HubSpot KB, Trailhead | NEEDS-A-FACT | 242 is attribute-based | See Q3 |
| Matched a contact to an existing account | **lead-to-account matching** | 0 / 2 | none | NEEDS-A-FACT | 577 says assignment only | See Q1 |
| Stale or stuck deals, close dates | **pipeline hygiene** | 0 / n.c. as a phrase (hygiene 2 / 9) | none | NEEDS-A-FACT | 580 (deal records cleaned), 244 (stuck deals analyzed) | See Q4 |
| Territory planning | territory planning | 4 / 6 (P8, P5, P12, P9) | none | **DECLINED by the job seeker, 2026-12-18**; not proposed | none | none |

n.c. = not counted separately.

## 2. Line by line

Each line shows current wording, proposed wording (RELABEL terms only), Facts, length and line count, and the repeat check. Repeat check = stem-merged token script over the whole proposed page (see section 5); names on the leftover list are `lead`, `contact`, `Pipedrive`, and different-sense words. A "flag" is a repeat the script or my read found that I kept, with the reason.

| Line | Current | Proposed | Facts for each field term | Chars / lines (proposed) | Repeat check |
|---|---|---|---|---|---|
| S | RevOps and GTM engineering analyst (IIT Madras, IIM Udaipur) who made tools to find, score and route accounts (109) | RevOps and GTM engineering analyst (IIT Madras, IIM Udaipur) who made tools to find, score and route leads | "route", "score": 257, 577, 242; "leads" replaces "accounts": the object routed is a lead or contact (257, 577), the account is only one routing criterion. Facts already cited incl. 257, 577 | 106 / 1 | `find` repeats E6 "hard-to-find", different sense (kept). `score`, `route` now live here only (home moved from Skills) |
| ECO (about) | Canadian electric-vehicle charging company | Canadian B2B electric-vehicle charging company | "B2B": Fact 3; hardware and software: 483, 488. Org, title and dates unchanged (the title is the real one) | 42 / 1 (whole line 133 / 2) | no repeat |
| E1 | Built a tender-discovery system in 3 generations, adding a human check on extracted fields, that logged 19 tenders across portals and opened deals for 9 of them, 1 reaching shortlist (182) | Built a system in 3 generations that discovered and logged 19 tenders across portals, with human-in-the-loop verification of extracted fields, and opened deals for 9 of them, 1 reaching shortlist | "human-in-the-loop": 13, 35; counts: 12, 24, 25, 572; "discovered" (the Fact calls the system "tender-discovery": 363) | 195 / 2 | removed second "tender(s)" and "check/review" repeats; `across` once in E1 |
| E2 | Chained four data services into a pipeline that turned 7,670 UrbanToronto projects into 634 contacts and 98 of 309 leads with a named contact, run for 3 salespeople (164) | Developed a 3-stage waterfall enrichment using four providers that turned 7,670 UrbanToronto projects into 634 contacts and 98 of 309 leads with a named contact, for 3 salespeople | "waterfall enrichment": 578, 248, 353; "3-stage": 233; "four providers": 567; "3 salespeople": 568; 543 (98 of 309). The verb was `Built` or `Engineered`; changed because it repeated E1 and the Summary's "engineering" | 179 / 2 | `contact` twice, leftover. `pipeline` removed (Skills keeps it once). `stage` repeats L "multi-stage", different sense |
| E3 | Audited the output against the flags and converted each error class (wrong business type, URLs, duplicate orgs, extra leads per organization) into a rule, then validated 437 domains on their websites (199) | Audited the output against the flags and converted each error class (wrong business type, URLs, duplicate organizations, extra leads) into a validation rule, then checked 437 domains on their websites | "validation rule": 569, 570; 437: 571 | 200 / 2 | `validated` and `validation` no longer both present; `organization` once |
| E4 | Qualified and scored inbound leads on fit and BANT into tiers so sellers got to hot ones first and stopped working cold ones (124) | Qualified inbound leads on fit and BANT into tiers so sellers prioritized hot ones and stopped working cold ones | "qualified", "fit": 242; BANT: **358** (not cited on the line today: add); "prioritized": 357, 519, 520; tiers in CRM: 550 | 112 / 1 | `scored` removed (home is Summary); `first` removed (E6, F3 repeat) |
| E5 | Connected an AI agent to Pipedrive and Microsoft Teams so reps update it (72) | Integrated an AI agent with Pipedrive and Microsoft Teams so reps update it from chat | "integrated" (through its API): 535, 536; "from chat": 537 | 85 / 1 | `Pipedrive` leftover; `Teams` vs L "teams", different sense |
| E6 | Got quotes for 30 units of a hard-to-find circuit breaker within a day, emailing 90 people at 23 distributors, with 4 giving price and lead time and the first within 2 hours (173) | Got quotes for 30 units of a hard-to-find circuit breaker within a day, writing to 90 contacts at 23 distributors, 4 giving price and lead time and the first in 2 hours | no new field term. "Sourcing" was rejected: Fact 312 says quotes came in about a day, "sourced within a day" would say the part was found in a day. "contacts": 311. "emailing" changed to "writing to" only to clear a repeat with Skills "Email sequencing" | 168 / 2 | **flag: `price` (E6) and `pricing` (F3), same word, kept: both Fact-true** (script stem missed it; found by eye). `day` vs L, different sense |
| F1 | Generated 2 orders from a live biodegradability demo taken to 150 local businesses as one of two interns, with 15% booking a meeting (132) | same, "local businesses" to "local companies" | no field term: "outbound prospecting" is possible (103, 109) but "prospecting" would repeat Skills | 131 / 2 | `business` repeat with E3 cleared |
| F2 | Modelled the Amazon full-cost floor at INR 140.56 to 390.11 across 4 pack sizes and compared it with rivals (107) | Modeled the Amazon full-cost floor at INR 140.56 to 390.11 for 4 pack sizes and benchmarked it versus rivals | US spelling (wording.md); "benchmarked": 564 (checked pricing against competitor prices); numbers 59, 47 | 108 / 1 | `across` repeat with E1 cleared; `against` kept out |
| F3 | Ran a conjoint survey that put certification first among 6 features and shaped the listings with it (99) | Ran a conjoint willingness-to-pay survey that found certification the top attribute of 6 (31%) and guided the pricing | "conjoint", "willingness-to-pay": 51; "attribute", 31%: 52, 60; "guided the pricing": **48 says the live price was set from the cost floor and the survey**. The current tail "shaped the listings" is not stated in cited Facts 48, 51, 52, 60 (checked this session) | 117 / 2 | `first` removed; `listing` repeat with F4 cleared; `price`/`pricing` flag see E6 |
| F4 | Correlated listing keywords from competitor titles with Best Seller Rank, rating and reviews in code, then published 10+ SKUs with search position judged to have improved (170) | no change | 87, 95, 101, 196 | 170 / 2 | `Seller` is the proper name "Best Seller Rank" vs E4 "sellers": kept; `code` vs Skills "Claude Code", proper name |
| F5 | Designed the 5-page brand store with 12 panels, 8 A+ images and About, Mission and Vision copy (94) | no change | 66, 77, 83 | 94 / 1 | clean |
| T | Synthesized 10+ research papers on FDM 3D printing into optimal PLA lattice settings (45 mm/s speed, 175°C nozzle, 180°C bed) for the dual-degree thesis (152) | no change | 150, 151 | 152 / 2 | clean |
| L | Led the Cultural Core for the closing day, running infrastructure, marketing and sponsorship teams, negotiating Red Bull in as an in-kind sponsor and delivering a multi-stage show for 800 attendees (197) | same, "in-kind sponsor" to "in-kind partner" | 179 (negotiated Red Bull in as in-kind sponsor), 177 (3 sub-teams), 576 (about 800). "Partner" clears the `sponsor` repeat inside the line; it is the milder choice, **reverting to "sponsor" is the honest default if the job seeker dislikes the shift** | 197 / 2 | `sponsor` repeat cleared; `stage`, `day`, `teams` different senses |
| K: Revenue operations | Pipeline and funnel analytics; Lead scoring, routing and lifecycle management; A/B testing; Strategy (120) | Revenue operations: Pipeline and funnel analytics, Lead lifecycle definitions, A/B testing, Strategy | "lifecycle definitions": 579. "Lead scoring, routing" removed (home is Summary; see 5, trade-off) | 100 / 1 | clean; `lead` leftover |
| K: Reporting | Dashboarding, Excel, Tableau, Power BI, Looker (57) | no change | 351; 554; 558; 559; 560 | 57 / 1 | clean |
| K: CRM | Administration, deduplication and data hygiene; Waterfall enrichment; Pipedrive (with API); HubSpot; Salesforce; Clay; Apollo; LinkedIn Sales Navigator (156) | CRM: Administration, deduplication and data hygiene, Pipedrive (with API), HubSpot, Salesforce, Clay, Apollo, LinkedIn Sales Navigator | "data hygiene" now includes deal records: 580; 7, 234, 258, 262, 236. "Waterfall enrichment" moved to E2 (home) | 134 / 2 | `Pipedrive` leftover; `API` once (E5 has no "API" word) |
| K: Outreach | Signal-based prospecting, Email sequencing, Outbound personalization (78) | no change | 252; 255, 290; 253, 256 | 78 / 1 | clean |
| K: Technical | Claude Code, Python, SQL, Playwright, Workflow automation, Zapier, n8n, Make (87) | no change | 235, 247, 302; 82, 95, 196, 339; 261; 74, 322; 243, 262; 493, 555; 283, 492, 556; 557 | 87 / 1 | clean |

**Skills items, one by one:** all items listed above keep their linked Skill-table Facts (`skill_fact`, read this session: Pipeline analysis 244; Funnel analytics 244, 352; A/B testing 195, 369; Strategy 548 via "Revenue operations strategy"; Dashboarding 351; Excel 554 and others; Tableau 558; Power BI 559; Looker 560; Pipedrive 11 Facts; HubSpot 239, 494; Salesforce 544; Clay 239, 248; Apollo 490; Sales Navigator 297; Signal-based prospecting 252; Email sequencing 255; Outbound personalization 253, 256; Claude Code 6 Facts; Python 4; SQL 261; Playwright 74, 322; Workflow automation 243, 262; Zapier 493, 555; n8n 283, 492, 556; Make 557). Two to watch: Fact 283 says n8n was tried and judged not solid, and that Zapier and Make were not used at Elocity, while 492, 555-557 are "can use today" in the job seeker's word: fine as skills, but the probe "where did you use n8n?" has the answer "tried it" only. "Strategy" has only a role-level Fact (548, job seeker's word).

**Result:** 20 units checked (15 text lines, 5 Skills groups); 14 changed, 6 unchanged (F4, F5, T, K Reporting, K Outreach, K Technical). Of the 14, 10 gain a field term backed by a Fact (S, ECO, E1, E2, E3, E4, E5, F2, F3, K Revenue operations) and 4 change only to clear a repeat or a spelling (E6, F1, L, K CRM).

## 3. NEEDS-A-FACT list (13 questions, each one yes or no)

| # | Missing field word | The question | Fact it would become |
|---|---|---|---|
| Q1 | lead-to-account matching | When a new contact came in at an existing customer, did your rule find the customer by itself, for example from the email domain? | "The routing rule matched new contacts to existing accounts by <field>" (solo) |
| Q2 | lifecycle management | Did your stage rule move leads between stages by itself, rather than only define when they may move? | "Lead stage moves were automated by the rule" (solo) |
| Q3 | engagement scoring | Did the lead score use what a person did, such as opens, clicks or page visits? | "Score included behavior signals: <which>" |
| Q4 | pipeline hygiene | Did you flag or fix deals stuck in a stage or missing an owner or close date? | "Cleaned deal stages, owners and dates" (580 gives records only) |
| Q5 | forecasting | Did you ever estimate future deals or revenue from the pipeline? (Fact 352 says no; stays missing if no.) | "Built a pipeline forecast: <method>" |
| Q6 | field governance | Did you decide who may create or change CRM fields, or set naming rules for them? | "Set field rules for the CRM" (solo) |
| Q7 | speed-to-lead / SLA | Did you set or measure how fast reps must respond to a new lead? | "Set a response-time target for new leads" |
| Q8 | webhooks | Did you send data from one tool to another with a webhook (a web address one tool calls to push data to another)? | "Used webhooks to connect <tools>" |
| Q9 | data warehouse | Did you run SQL against a data warehouse such as Snowflake or BigQuery? (Fact 261 says only "Used SQL".) | "Queried a warehouse: <which>" |
| Q10 | marketing automation platform | Have you used Marketo or another marketing automation tool beyond HubSpot workflows? | "Used <tool> for campaigns" |
| Q11 | attribution | Did you report which source or campaign led to closed deals? (Fact 546 covers source pipelines, not campaign attribution.) | "Reported deals by source or campaign" |
| Q12 | CRM data model | Did you design how organizations, people, deals and custom fields relate, beyond adjusting settings? | "Designed the CRM structure: <objects>" |
| Q13 | MQL and sales-qualified handoff | Was the stage rule in Fact 579 the point where marketing-sourced leads are handed to sales? | "Defined the lead handoff from marketing to sales" |

Each answer is saved as a Fact by the Read-back (`yaarjoy-navi-ingest`) before the word prints. "Territory planning" gets no question (declined).

## 4. Words you may be missing

Field terms common in the postings that the Resume lacks and no Fact supports (NEEDS-A-FACT), ranked by live count (of 15), corpus in brackets.

| Rank | Term | Live / corpus | Question |
|---|---|---|---|
| 1 | forecasting | 5 / 9 | Q5 |
| 2 | marketing automation platform (Marketo) | 5 / 4 | Q10 |
| 3 | data warehouse or ETL | 5 / 20 | Q9 |
| 4 | SLA, response time | 5 / 9 with handoff (SLA alone 2 / 3) | Q7 |
| 5 | CRM data model | 4 / 19 | Q12 |
| 6 | attribution | 3 / 9 | Q11 |
| 7 | webhooks | 3 / 13 | Q8 |
| 8 | MQL | 2 / 4 | Q13 |
| 9 | engagement scoring | within scoring 5 / 13 | Q3 |
| 10 | pipeline hygiene, field governance, lifecycle management, lead-to-account matching | 0 to 8 / small | Q4, Q6, Q2, Q1 |

Also missing but **already backed by a Fact**, not placed for lack of line space: process documentation 6 / 17 (Facts 320, 322, 326, 327, optional Skills item "Process documentation" in Revenue operations, 100 to about 123 characters), cross-functional partnering 9 / 29, lead handoff 5 / 9 (346, contributed). Tools in postings the Resume lacks and no Fact supports: Outreach or Salesloft (corpus 16, live 0), Zapier-like iPaaS beyond the three named. Pipedrive appears in 0 of 15 live postings and 0 of 56 corpus postings; Salesforce in 14 of 15 and 42 of 56, so the Salesforce line (Fact 544, the job seeker's word) matters more than any Pipedrive wording.

## 5. How the repeat check was run, and what it cannot see

The proposed page was typed into a temporary script, tokenized (three letters and up, stop words dropped, plural, -ed, -ing and -ion stems merged), and every stem seen on two or more lines printed. Its output after the final edit: `find` (S, E6), `lead` (S, E2, E3, E4, E6, K Revenue operations), `stage` (E2, L), `contact` (E2 twice, E6), `seller` (E4, F4 "Best Seller Rank"), `pipedrive` (E5, K CRM), `team` (E5, L), `day` (E6, L), `code` (F4, K Technical). All are leftovers or different-sense or proper-name repeats under the repeated-words note, except one the stemmer cannot see: **`price` (E6) and `pricing` (F3)**, kept (see E6). The script does not scan the Education lines, dates, org or title lines.

**Trade-off to put to the job seeker:** this draft puts `score` and `route` only in the Summary and drops "Lead scoring, routing" from Skills, because the strict page-wide rule allows one home per word. The other way (Skills keeps the phrase whole, Summary says "who made tools to prioritize and assign leads") keeps the searchable phrase in Skills at the cost of a plainer headline. Not decided here.

Working files (posting text and scripts, in a temporary folder) were deleted after this note was written.
