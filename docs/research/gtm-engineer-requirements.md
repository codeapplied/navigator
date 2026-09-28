# Research: what early-career GTM Engineer and GTM ops postings require, and how they are screened

Sources were read on 2026-09-28. Two questions, for a Base Resume for an early-career GTM Engineer (MBA, IIM Udaipur, 2026; engineering, IIT Madras; about 5 months as a sales and marketing management trainee building CRM hygiene, enrichment, lead scoring, outbound and pipeline analytics; a 3-month B2B BD internship; applying in India and abroad):

1. **Requirements.** What do entry- to early-career GTM Engineer, GTM Operations and RevOps associate postings actually ask for? A deduplicated list, in the postings' own wording, with counts.
2. **Screening.** How are these roles screened, and what does a screener look for first on a Resume for this function and seniority?

Settled elsewhere and not repeated: generic first-scan behaviour (Ladders eye-tracking, white space, `docs/research/resume-density-and-white-space.md` §1), ATS parsing of the PDF (`docs/research/latex-engine-ats.md`), and the fit frameworks (`docs/research/resume-fit-frameworks.md`).

Confidence tags, reused from `docs/research/resume-fit-frameworks.md`:

- **Verified**: I fetched the page (or the ATS's public job API) and the claim is on it.
- **Search-only**: seen only in a search-result excerpt; I could not fetch or confirm the wording.
- **Secondary**: a coach, blog, media, vendor or aggregator page, or a page relaying another source.
- **Folk**: widely repeated, no primary source found.
- **Judgement**: my synthesis from the sources plus this project's context. Not a sourced claim.

## Bottom line

1. **True entry-level GTM Engineer postings are rare. Most "early-career" ones ask for 2–4 years.** Of 12 sampled postings, one asks for 0–2 years (an Indian Clay agency's trainee role), five ask for 2–4 years or "2+", and six ask for 3+ (Verified, §1.1). Two independent market analyses agree: junior (0–2 years) is about 20% of GTM Engineer postings `[GTMEP]`, and the median required experience is 4.11 years `[REVNU]` (both Secondary). So the job seeker will mostly apply to roles one band above them, and the Resume has to show *built systems* in place of years (Judgement).
2. **Two families share the title space, and they screen for different things.** "GTM Engineer" postings ask for Clay, automation platforms (n8n/Make/Zapier), APIs/webhooks, AI/LLM workflows and outbound tooling. "GTM Ops / RevOps Associate" postings ask for Salesforce reports and dashboards, Excel/Sheets, data quality and process ownership (Verified, §1.2). Revnu's analysis of about 211 employers found the same split, plus a third "RevOps Analyst rebranded" archetype (~10%) `[REVNU]` (Secondary).
3. **Commonly required (named in at least 5 of 12 sampled postings):** hands-on CRM (Salesforce and/or HubSpot), AI/LLM tools in GTM workflows, outbound sequencing tools, understanding of how Sales/CS work plus partnering with them, Clay or an equivalent enrichment platform, workflow automation (n8n/Make/Zapier), API/webhook integrations, clear written communication and documentation, and enrichment/data providers (Apollo, ZoomInfo, Cognism). Data hygiene/deduplication and reports/dashboards appear in most postings, but more often as duties than as stated requirements (Verified counts, §1.2).
4. **Sometimes / nice to have at this level:** Python or JavaScript scripting, SQL, lead scoring and routing logic, data warehouse or reverse ETL, proven outbound results (meetings booked), email deliverability, Excel/Sheets, GitHub, CRM admin certification. SQL and Python become common in the more senior builder postings: in a wider scan of 37 GTM Engineer / GTM Systems / RevOps postings across all levels, SQL appears in 18 and Python in 15 (Verified, rough keyword count, §1.3).
5. **The CRM word that screeners scan for is Salesforce or HubSpot.** Salesforce is in 25 of 37 postings in the wider scan and HubSpot in 10. Pipedrive is in none of the 37 (Verified, §1.3). A Pipedrive-only CRM line reads as "CRM", but not as the named tool (Judgement).
6. **Screening is proof-of-build first, then a work sample.** Postings and hiring guides agree that the funnel is: a recruiter screen, a hiring-manager call, then a **case study, "challenge" or take-home build**, then a panel (Attio, Ashby; Verified). Clay's own hiring guide recommends a business-problem interview, a systems sketch and a mini build challenge `[CLAY-GTME]` (Verified). Some applications ask for the proof up front: "one outbound sequence you wrote and what it achieved" (David & Goliath), or "a screenshot of your first workflow" (n8n) (both Verified).
7. **What a screener looks for first on the Resume (Judgement, from several sources agreeing):** (a) the named tools from the posting, in the Resume's own words (Clay, Salesforce/HubSpot, n8n/Make/Zapier, APIs, Outreach/Smartlead); (b) at least one **system the candidate built, stated as problem → system → measured outcome**; (c) commercial language tying the build to pipeline, meetings, conversion or hours saved; and (d) something they can check (a Loom, a write-up, a GitHub). Postings: "a track record of owning end-to-end AI and automation workflows, not just contributing to or consuming them" (Baseten); "depth on one or two real, shipped examples… walk through what you built, how it was evaluated, and what it changed" (Rogo); Make measures success "not by what was launched, but by what was adopted and what moved the business" (all Verified). Guides: evidence of working systems over credentials `[DATABAR][HEROHUNT]` (Secondary).
8. **Red flags that screeners name:** tool-listing without outcomes ("tool-operator" rather than "systems-builder"), over-engineering, one-channel tunnel vision, "no commercial awareness" `[CLAY-HIRE]` (Verified). HeroHunt adds "do not mistake three months of Clay experience for seniority" `[HEROHUNT]` (Secondary). That line bears on this job seeker directly: short tenure has to be offset by shipped, measured systems, not by claimed seniority (Judgement).
9. **AI resume screening is disclosed by some employers.** WorkOS: AI tools help with "reviewing applications, analyzing resumes"; Ashby: "may use artificial intelligence-driven tools… in screening"; ZoomInfo: "may use a software-based assessment" (all Verified). This raises the value of the posting's exact tool words (Judgement).

---

## 1. Requirements

### 1.1 The sample

Twelve current postings, chosen for early-career fit (0–5 years) and for spanning both families and India plus abroad. ATS postings were read through the ATS's public job API (Ashby `api.ashbyhq.com/posting-api`, Greenhouse `boards-api.greenhouse.io`), which returns the same text as the posting page. All are **Verified**.

| # | Company, title | Where | Posted | Years asked | Family | Source |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | TheClaygency, Junior GTM Engineers (Trainees) | Remote, India | 2025-11-26 | 0–2 | GTM Eng (agency) | `[P1]` |
| P2 | Signalmash, GTM Engineer, India | Remote, India | 2026-08-22 | 2+ | GTM Eng | `[P2]` |
| P3 | David & Goliath, GTM Engineer | Remote, India (contractor) | 2026-09-17 | not stated | GTM Eng (agency) | `[P3]` |
| P4 | Flowace, Outbound GTM Engineer (freelance) | Remote, India | about 2026-09-14 ("2 weeks ago") | 3+ | GTM Eng | `[P4]` |
| P5 | Attio, Forward Deployed GTM Engineer | San Francisco / New York | 2026-09-17 | 2+ | GTM Eng (customer-facing) | `[P5]` |
| P6 | Ashby, GTM Systems Analyst | Remote, US | 2026-08-27 | 2–4 | GTM Ops/Systems | `[P6]` |
| P7 | Decagon, Revenue Operations Associate | San Francisco | 2026-08-07 | 2–4 | RevOps | `[P7]` |
| P8 | Datadog, GTM Operations Associate | New York | 2026-09-18 | 2–4 | GTM Ops | `[P8]` |
| P9 | Datadog, GTM Strategy and Operations Associate (sales tools) | New York | 2026-09-18 | 2–4+ | GTM Ops (tooling) | `[P9]` |
| P10 | Sierra, GTM Engineer | San Francisco | 2026-01-29 | 3+ | GTM Eng | `[P10]` |
| P11 | Make (Celonis), GTM Engineer – Revenue Programs | Raleigh / Madrid | 2026-09-09 | 3+ | GTM Eng | `[P11]` |
| P12 | Fireworks AI, GTM Engineer, Marketing & SDR | San Mateo | 2026-08-07 | 3–5 | GTM Eng (marketing ops) | `[P12]` |

Notes on the sample:

- P1 is ten months old and may be filled; it is kept because it is the only 0–2-year posting found and it shows what a trainee GTM Engineer role asks for.
- Clay's own board has no junior GTM role open today. Its "GTM Engineer – Systems and Infrastructure" asks for 6–10 years `[CLAY-SYS]` (Verified), so it is in the wider scan only.
- A Backblaze "GTM Engineer Associate" (remote, including India) appeared in search results, but the posting is gone from Backblaze's Greenhouse board (Verified absent 2026-09-28; seen Search-only).
- No Indian SaaS company's in-house GTM Engineer posting was found on the public ATS boards I scanned (about 60 Indian companies on Lever and Ashby). Indian postings found were agencies or US companies hiring remotely in India (Verified for the boards scanned; not a census).

### 1.2 Requirement list with counts

"Required" = in the posting's requirements/"what you bring" list. "Nice" = in a nice-to-have/bonus list. "Duty only" = only in the responsibilities. The count is out of 12.

**Commonly required**

| # | Requirement (postings' wording) | Req | Nice | Duty only | Total named | Example postings |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | **Hands-on CRM: Salesforce and/or HubSpot** ("Proficiency with Salesforce is required"; "Strong, hands-on HubSpot experience — admin or architect level") | 8 (P2 P4 P6 P7 P8 P10 P11 P12) | 0 | 3 (P1 P5 P9) | 11 | P7 Decagon; P12 Fireworks |
| 2 | **AI/LLM tools in GTM workflows** ("Demonstrated AI tool usage for prompts, agents, enrichment, or scoring"; "AI tools and prompt engineering") | 7 (P2 P4 P5 P9 P10 P11 P12; P5 as AI coding tools) | 1 (P8) | 1 (P1) | 9 | P2 Signalmash; P11 Make |
| 3 | **Outbound sequencing / sales engagement tools** (Outreach, Salesloft, Smartlead, Instantly, HeyReach; "Experience designing SDR operational workflows: sequencing, routing, handoff logic") | 6 (P2 P4 P9 P10 P11 P12) | 1 (P1) | 1 (P3) | 8 | P9 Datadog; P12 Fireworks |
| 4 | **Understand how Sales/CS operate; partner with them** ("You understand how Sales, CS, and Marketing teams operate"; "partnering with Sales and CS teams to identify pain points") | 7 (P5 P6 P7 P8 P9 P10 P11) | 0 (P11 also lists "exposure to B2B sales" as a plus) | 1 (P12) | 8 | P5 Attio; P9 Datadog |
| 5 | **Build enrichment workflows in Clay (or equivalent)** ("Decent understanding of Clay"; "Hands-on experience with Clay or equivalent enrichment platforms"; "Deep technical knowledge in Clay") | 6 (P1 P2 P4 P9 P10 P11) | 1 (P7) | 0 | 7 | P2 Signalmash; P11 Make |
| 6 | **Workflow automation: n8n / Make / Zapier** ("Strong command of the no-code/low-code integration stack, including n8n, Zapier, Make") | 5 (P2 P3 P4 P5 P11) | 2 (P1 P8) | 0 | 7 | P5 Attio; P3 David & Goliath |
| 7 | **API / webhook integrations** ("Comfortable working with APIs, webhooks, and light scripting"; "Connected sales tools through APIs, webhooks, n8n, Make or Zapier") | 4 (P2 P3 P5 P12) | 2 (P1 "Basic API, webhook, or JSON knowledge"; P10) | 0 | 6 | P3 David & Goliath; P12 Fireworks |
| 8 | **Clear written communication and documentation** ("Clear written communicator; … documentation is how work gets shared") | 6 (P1 P2 P6 P7 P8 P11) | 0 | 0 | 6 | P6 Ashby; P2 Signalmash (written English for US buyers) |
| 9 | **Enrichment / contact-data providers** (Apollo, ZoomInfo, Cognism, Clearbit, FullEnrich) | 4 (P2 P4 P9 P11) | 0 | 1 (P10) | 5 | P9 Datadog; P4 Flowace |
| 10 | **Data hygiene and deduplication / data integrity** ("Strong data hygiene and deduplication practices"; "Enforce standards for data quality, deduplication, and field taxonomy") | 3 (P2 P6 P10) | 0 | 4 (P7 P8 P9 P11) | 7 | P2 Signalmash; P6 Ashby |
| 11 | **Reports and dashboards / pipeline visibility** ("Experience building and maintaining Salesforce reports and dashboards") | 2 (P8 P9, adoption/ROI measurement) | 0 | 4 (P2 P3 P4 P7) | 6 | P8 Datadog; P7 Decagon |

**Sometimes / nice to have**

| # | Requirement (postings' wording) | Req | Nice | Duty only | Total named | Example postings |
| --- | --- | --- | --- | --- | --- | --- |
| 12 | **Python or JavaScript/TypeScript scripting** ("light scripting using JavaScript or Python"; "Python and TypeScript skills") | 4 (P2 P5 P10 P12) | 0 | 0 | 4 | P2 Signalmash; P10 Sierra |
| 13 | **Lead scoring and routing** ("MQL routing logic"; "fit scoring pipeline that evaluates every account against our ICP") | 1 (P12) | 0 | 3 (P2 P4 P10) | 4 | P10 Sierra; P4 Flowace |
| 14 | **Own process improvement: translate business needs into systems** ("You've identified broken processes before being asked and fixed them") | 4 (P6 P7 P8 P9) | 0 | 0 | 4 | P7 Decagon; P8 Datadog |
| 15 | **SQL** ("Familiarity with SQL or data warehouse querying … for ad hoc analysis") | 1 (P10) | 2 (P6 P12) | 0 | 3 | P6 Ashby; P12 Fireworks |
| 16 | **Data warehouse / ETL / reverse ETL** (Snowflake; "ETL, reverse ETL, CDPs") | 2 (P5 P11) | 1 (P6) | 1 (P10) | 4 | P5 Attio; P11 Make |
| 17 | **Proven outbound results: meetings booked, pipeline** ("Experience booking B2B meetings from cold outreach"; "Measured outbound ownership") | 2 (P3 P4 "built one complete outbound system from zero") | 1 (P2) | 0 | 3 | P3 David & Goliath; P4 Flowace |
| 18 | **Email deliverability** ("domains, mailboxes, warmup, SPF, DKIM, DMARC, and inbox placement") | 2 (P2 P4) | 0 | 0 | 2 | P2 Signalmash; P4 Flowace |
| 19 | **Excel / Google Sheets** ("Proficiency with Microsoft Excel/Google Sheets") | 2 (P7 P8) | 0 | 0 | 2 | P7 Decagon; P8 Datadog |
| 20 | **GitHub / version control; CRM admin certification; vendor evaluation** (each in 1–2 postings: "Experience managing a github repo"; "Salesforce Administrator or HubSpot Administrator certification strongly preferred"; "Lead structured vendor evaluation processes") | 1–2 each (P12; P6; P9) | 0 | P11 (version control), P6 (tool evaluation) | 1–2 each | P12 Fireworks; P6 Ashby; P9 Datadog |

How the two families differ (Verified from the table): P7–P9 (RevOps / GTM Ops associate) never ask for Clay as required, and never ask for APIs or scripting. They ask for Salesforce reports, Excel/Sheets and process ownership. P1–P5 and P10–P12 (GTM Engineer) all ask for at least two of Clay, automation platforms, APIs and AI workflows. P6 (GTM Systems Analyst) sits between the two, around CRM administration.

### 1.3 Cross-checks

**Wider scan, all seniorities (Verified, rough).** I scanned about 250 public Ashby, Greenhouse and Lever boards and kept 37 postings titled GTM Engineer, GTM Systems, GTM Integration Engineer, GTM Ops/Strategy Associate or RevOps Associate/Analyst (list in the Sources). I then counted keyword hits anywhere in the posting text. This over-counts where company boilerplate uses a word: "AI" is in all 37, and Sierra's "Clay" hit is its co-founder Clay Bavor. So treat these as rough counts.

| Term | Postings (of 37) |
| --- | --- |
| Salesforce | 25 |
| Clay | 22 (includes at least one false hit) |
| API(s) | 22 |
| enrich* | 19 |
| SQL | 18 |
| Python | 15 |
| JavaScript/TypeScript | 12 |
| n8n / Make / Zapier | 12 |
| HubSpot | 10 |
| routing | 10 |
| dashboard | 10 |
| scoring | 7 |
| sequenc* | 7 |
| webhook | 6 |
| dedup* | 4 |
| Pipedrive | 0 |

**Two independent market analyses (Secondary).**

| Skill | GTME Pulse, 3,342 postings plus a 228-person survey `[GTMEP]` | Revnu, 131 LinkedIn postings, pulled 2026-05-29 `[REVNU]` | This sample (12) |
| --- | --- | --- | --- |
| Clay | 69% | 49% | 7/12 (58%) |
| CRM (HubSpot/Salesforce) | 55% | Salesforce 55%, HubSpot 34% | 11/12 |
| Outbound sequencing tools | 45% | Outreach + Salesloft 15% | 8/12 |
| Python or SQL | 30% | Python 45%, SQL 35% | 5/12 (P2 P5 P6 P10 P12) |
| API integration | 25% | n/a | 6/12 |
| Workflow automation (Make, n8n, Zapier) | 20% | Zapier 20%, n8n 18% | 7/12 |
| Apollo | ~40% | 18% | 2/12 by name |
| Junior (0–2 yrs) share | ~20% | median 4.11 yrs (Bloomberry) | 1/12 |

The three sources agree on the core (CRM, Clay, automation, APIs). They disagree on code: Revnu's LinkedIn set (median $159.5K pay, ~65% "Internal Builder") shows more Python/SQL than GTME Pulse or this early-career sample. The gradient matches the wider scan: SQL and Python appear mostly in senior builder postings (Mercor, Basis, Perplexity, Cognition, Clay, Rogo, ClickHouse) (Judgement from Verified postings).

---

## 2. How these roles are screened

### 2.1 The stages

| Source | Stages named | Tag |
| --- | --- | --- |
| Attio, Forward Deployed GTM Engineer `[P5]` | 30-min talent call → 30-min hiring manager → **case study interview** → panel → 30-min exec closing → offer | Verified |
| Ashby, GTM Systems Analyst `[P6]` | Recruiter screen → hiring manager → **challenge interview** → final round with stakeholders | Verified |
| David & Goliath `[P3]` | Apply by email with "your LinkedIn or CV, plus **one outbound sequence you wrote and what it achieved**" | Verified |
| n8n, Growth Engineer `[N8N]` | "try n8n out… and **share a screenshot of your first workflow** with us" | Verified |
| Clay, "How to hire a GTM engineer" (2026-04-14) `[CLAY-HIRE]` | Behavioural ("Tell me about the last process you built from scratch"; "how you'd diagnose why our email reply rates dropped 30%") plus take-homes (reply-rate analysis, campaign creation, inbound lead analysis, enrichment hypothesis test) | Verified |
| Clay, "GTM Engineering: what it is and how to hire" (2026-04-21) `[CLAY-GTME]` | Business-problem investigation → systems sketch in Clay → mini build challenge (take-home) | Verified |
| Clay, GTM Engineer – Systems `[CLAY-SYS]` | Clay experience "not required but highly preferred (successful candidates with no experience in Clay will show increasing proficiency throughout the interview process)" | Verified |
| HeroHunt (2026-09-09) `[HEROHUNT]` | 30-min screen "verify portfolio" → 60–90-min work sample (e.g. route 200 messy inbound leads) → deep-dive on past work → reference check "is the system this candidate built still running today" | Secondary |
| AI screening disclosures | WorkOS: AI tools help with "reviewing applications, analyzing resumes, or assessing responses… Final hiring decisions are ultimately made by humans" `[WORKOS]`; Ashby `[P6]`; ZoomInfo "software-based assessment" `[ZI]` | Verified |

The pattern (Judgement): the Resume's job is to pass a recruiter and hiring-manager screen into a **work sample**. The work sample is where skills get tested, so the Resume needs to (a) match the tool words and (b) give the hiring manager one or two builds worth asking about.

### 2.2 What the screener looks for first on the page

| Signal | Evidence | Tag |
| --- | --- | --- |
| **Named tools from the posting** (Clay, Salesforce/HubSpot, n8n/Make/Zapier, APIs/webhooks, Outreach/Salesloft/Smartlead, Apollo/ZoomInfo) | They are the most-named requirements (§1.2). AI screening is disclosed by several employers (§2.1). Revnu: role titles are inconsistent, so screeners match on tools and archetype `[REVNU]` | Verified (postings); Secondary (Revnu) |
| **A built system, end to end, with owner language** | "A track record of owning end-to-end AI and automation workflows, not just contributing to or consuming them" `[BASETEN]`; "real ownership of automation (not just tool usage)" `[P12]`; "This role may not be a fit if: You have used CRM systems extensively, but have not owned CRM administration work directly" `[P6]`; "Must have built one complete outbound system from zero" `[P4]` | Verified |
| **Problem → system → measured outcome** | "depth on one or two real, shipped examples… walk through what you built, how it was evaluated, and what it changed" `[ROGO]`; "measures success not by what was launched, but by what was adopted and what moved the business" `[P11]`; Samsara: "walk through one specific agent: the persona, the problem, the build, and the outcome" `[SAMSARA]`; Databar's "problem / system / outcome" format `[DATABAR]` | Verified (postings); Secondary (Databar) |
| **Commercial bias: tie the build to pipeline** | Clay: "Does this workflow actually help someone close a deal?"; red flag "focusing purely on technical implementation without connecting to business outcomes" `[CLAY-HIRE]`; P3 pays per held meeting; P2 prefers "measured outbound ownership (meetings and pipeline generation)" | Verified |
| **Checkable proof outside the Resume** | Loom walkthroughs, GitHub, Clay community posts, "build in public" threads `[HEROHUNT][DATABAR]`; P3 asks for a sequence and its result; n8n asks for a workflow screenshot | Secondary (guides); Verified (P3, n8n) |
| **Background: sales exposure plus technical fluency** | WorkOS: "Ideally you've had a BDR or AE background that gives you intuition for what the sales team actually needs" `[WORKOS]`; P11 nice-to-have "exposure to B2B sales"; Clay: GTMEs come from design, RevOps, sales and data backgrounds, and "may not be classically trained" `[CLAY-GTME]` | Verified |
| **Years, and how strict they are** | Rogo: "We are optimizing for real GTM systems experience over years-on-paper" `[ROGO]`; Datadog: "not everyone will meet all the above qualifications on day one" `[P8]`; Sierra: "apply even if your experience doesn't precisely match" `[P10]`. Against: HeroHunt "do not mistake three months of Clay experience for seniority" `[HEROHUNT]` | Verified; Secondary |

**Tone (Judgement).** The postings' own verbs are *build, own, design, ship, automate, connect, measure*: "Own the GTM stack end-to-end", "Build and run outbound infrastructure" (Basis), "architect and maintain end-to-end pipelines" (Make). A Resume in the same register (built/owned + system + metric) reads as a builder. "Assisted", "supported" and "exposure to" read as a tool operator, and Clay and HeroHunt both name tool operation without outcomes as the red flag.

**Structure (Judgement, weak evidence).** No primary source prescribes a section order for GTM Engineer Resumes. Two things follow from the evidence above: the builds must sit high on the page (inside Experience bullets, or a Projects block if they were not done in a job), and a Skills line that repeats the posting's tool nouns serves both the keyword matcher and the six-second human scan. The Ladders studies say the first pass reads titles, employers, dates and education (`resume-density-and-white-space.md` §1). That supports a title line that names the target function, but no source tests this for GTM roles.

### 2.3 Red flags named by hiring sources

- Tunnel vision (one channel), "shiny object syndrome", over-engineering, no commercial awareness `[CLAY-HIRE]` (Verified).
- Suggesting "buying another tool" rather than understanding the data; "exporting CSVs and manually re-uploading them"; no concern for "domain reputation and CRM data health"; can't explain failure handling `[HEROHUNT]` (Secondary).
- Portfolio projects presented as production systems, or short tool tenure presented as seniority `[HEROHUNT]` (Secondary).

---

## What this means for the Base Resume

Candidate rules, each checkable, each tagged with its evidence strength. They are for the user to decide on; no skill has been changed. Each Fact still has to come from the Portfolio; nothing here asserts what the job seeker did.

| # | Candidate rule | Check | Evidence |
| --- | --- | --- | --- |
| G1 | **Lead each role with one or two builds, written as problem → system → measured outcome, in owner verbs.** The job seeker's enrichment waterfall, lead scoring, CRM dedup, tender-discovery and pipeline analytics are the candidates. | Each top bullet names a system, the tools, and a number (records, hours, meetings, pipeline, %). No top bullet starts with "Assisted" or "Supported". | Strong: Baseten, Rogo, Make, Samsara, Fireworks, Ashby postings (Verified); Clay hiring guide (Verified); Databar/HeroHunt (Secondary). |
| G2 | **Use the postings' tool nouns exactly, where the Fact supports them:** Clay, "enrichment waterfall", "lead scoring", "routing", "deduplication", "outbound sequencing", "API/webhook", n8n/Make/Zapier, and "CRM". | The Skills line and bullets contain the requirement phrases from §1.2 that the Portfolio backs. None that it doesn't. | Moderate: requirement counts (Verified); AI screening disclosed (Verified); keyword weighting by any specific ATS (unverified). |
| G3 | **Name Pipedrive, and also say what kind of CRM work it was** ("CRM administration and data hygiene (Pipedrive)"), so "CRM" matches even where the posting names Salesforce/HubSpot. Do not claim Salesforce/HubSpot without a Fact. | Pipedrive appears with the words "CRM" plus "administration", "hygiene" or "deduplication". | Moderate: Salesforce in 25/37 and HubSpot in 10/37 postings, Pipedrive in 0/37 (Verified). |
| G4 | **Two variants, not one**, if the Base Resume is to serve both families: a *GTM Engineer* emphasis (Clay, automation, APIs, AI workflows, outbound build) and a *RevOps / GTM Ops* emphasis (CRM hygiene, dashboards and pipeline analytics, process ownership, Excel/Sheets). | The variant is chosen per posting family (§1.2 "How the two families differ"). | Moderate: the family split in the sample (Verified); Revnu's archetypes (Secondary). |
| G5 | **Show the sales side as an asset.** The BD internship and the outbound work are "B2B sales exposure", which GTM Engineer postings name as a plus. | One line shows outbound or BD results (meetings, accounts, pipeline) with the number the Fact holds. | Moderate: WorkOS, Make (Verified). |
| G6 | **Link one checkable proof** (a Loom walkthrough or short write-up of the enrichment waterfall or tender-discovery system), in the header or next to the build, once it exists. | A URL in the header or Projects line that opens to the build; no private client data. | Moderate: David & Goliath and n8n ask for proof up front (Verified); guides (Secondary). |
| G7 | **Don't inflate tenure or seniority.** State the trainee title and dates as they were; let the builds carry the weight. Apply to 2–4-year postings on the strength of the builds, as Rogo, Datadog and Sierra invite. | Title and dates match the Portfolio Facts exactly. | Moderate: the Rogo/Datadog/Sierra wording (Verified); HeroHunt caution (Secondary). |
| G8 | **List SQL or Python only if a Fact backs them.** They are "sometimes" at this level but common one band up. If the job seeker has them, they widen the set of postings; if not, that is a Gap report item, not a Resume line. | No language on the page without a Portfolio Fact. | Moderate: §1.3 gradient (Verified keyword counts; Judgement on the gradient). |

## Open uncertainties

- The 12-posting sample is small and hand-picked for early-career fit. Its counts show the pattern, not market shares. The market shares come from `[GTMEP]` and `[REVNU]`, whose methods I could read only as summaries (Secondary).
- Only one 0–2-year GTM Engineer posting was found, and it is ten months old. LinkedIn and Naukri were not searched directly (LinkedIn needs a login; Naukri was not tried), so Indian in-house postings may be under-represented.
- The wider-scan counts are keyword hits over whole posting text, including company blurbs, so they are rough.
- No source was found that tests Resume section order, or a Projects section versus bullets, for GTM roles. The structure advice in §2.2 is Judgement.
- How any named ATS or AI screener weights keywords is unverified. Only the fact that some employers use AI screening is Verified.
- Whether the job seeker's Portfolio holds Facts for SQL, Python, Salesforce, HubSpot, n8n/Make/Zapier or APIs was not checked. `portfolio/portfolio.db` was not queried.

---

## Sources

Postings in the sample (read 2026-09-28; ATS postings via each ATS's public job API):

- `[P1]` TheClaygency, Hiring 2 Junior GTM Engineers for Remote Roles in India (Clay Community, 2025-11-26): https://community.clay.com/x/share-jobs/msg_M06A76t5dFwV/hiring-2-junior-gtm-engineers-for-remote-roles-in
- `[P2]` Signalmash, GTM Engineer, India (via Jobgether, 2026-08-22): https://jobgether.com/offer/6a88fbae1de6f4542a4e52f0-gtm-engineer-india
- `[P3]` David & Goliath, GTM Engineer, India remote (Clay Community, 2026-09-17): https://community.clay.com/x/share-jobs/msg_OhMdG2P6HbcH/hiring-gtm-engineer-for-remote-role-in-india-at-da
- `[P4]` Flowace, Outbound GTM Engineer – Freelance (Wellfound): https://wellfound.com/jobs/4688408-outbound-gtm-engineer-freelance
- `[P5]` Attio, Forward Deployed GTM Engineer (2026-09-17): https://jobs.ashbyhq.com/attio/26c31052-b667-46ae-b459-049018e55e96
- `[P6]` Ashby, GTM Systems Analyst (2026-08-27): https://jobs.ashbyhq.com/ashby/c62ec47a-8de9-4781-b1f7-563a229c4e90
- `[P7]` Decagon, Revenue Operations Associate (2026-08-07): https://jobs.ashbyhq.com/decagon/a37149ba-06c8-4b3a-8965-4c4eff89bee7
- `[P8]` Datadog, GTM Operations Associate – Channels & Alliances (2026-09-18): https://careers.datadoghq.com/detail/8049521/?gh_jid=8049521
- `[P9]` Datadog, GTM Strategy and Operations Associate (sales productivity tools) (2026-09-18): https://careers.datadoghq.com/detail/7843331/?gh_jid=7843331
- `[P10]` Sierra, GTM Engineer (2026-01-29): https://jobs.ashbyhq.com/sierra/1c991675-099f-49dd-9b9b-bd3c9111e65c
- `[P11]` Make, GTM Engineer – Revenue Programs (2026-09-09): https://www.make.com/en/careers-detail?gh_jid=7778836003
- `[P12]` Fireworks AI, GTM Engineer, Marketing & SDR (2026-08-07): https://jobs.ashbyhq.com/fireworks/04e5e023-d9cc-4785-b410-7364d4f4fe15

Other postings quoted (Verified):

- `[BASETEN]` Baseten, GTM Engineer (3+ yrs): https://jobs.ashbyhq.com/baseten/5cd2f489-b9ee-428b-b252-94e83d55f107
- `[ROGO]` Rogo, GTM Systems Engineer (5+ yrs): https://jobs.ashbyhq.com/rogo/f841b833-2bb0-444c-a41d-5bf16ace0612
- `[WORKOS]` WorkOS, GTM Engineer (3+ yrs): https://jobs.ashbyhq.com/workos/990c41b1-e3c3-4a75-83c2-ca916899c110
- `[CLAY-SYS]` Clay, GTM Engineer – Systems and Infrastructure (6–10 yrs): https://jobs.ashbyhq.com/claylabs/f90028b7-6c35-4392-824c-105967ccd406
- `[SAMSARA]` Samsara, AI Architect – GTM Systems: https://www.samsara.com/company/careers/roles/7578952?gh_jid=7578952
- `[ZI]` ZoomInfo, GTM Integration Engineer II (Chennai, 3–5 yrs): https://www.zoominfo.com/careers?gh_jid=8786484002
- `[N8N]` n8n, Sr Growth Engineer: https://jobs.ashbyhq.com/n8n/6a370ff8-e069-48ed-bffa-5716a3dbd9d5
- Basis, GTM Engineer (4–8 yrs): https://jobs.ashbyhq.com/basis-ai/9a6ccd36-3fe4-4e49-b81e-a9f934d9ec01
- Mercor, GTM Engineer (6+ yrs): https://jobs.ashbyhq.com/mercor/746c6df1-cc93-46ed-8f68-b8b8515398f4
- Perplexity, Revenue Operations Analyst (3+ yrs): https://jobs.ashbyhq.com/perplexity/03f8f956-1cb3-4945-81d1-73b7ff048d4e

Wider scan (§1.3), the 37 postings: Mercor GTM Engineer; Vanta Sr. AI GTM Engineer; Basis GTM Engineer and Revenue Operations Analyst; Attio Forward Deployed GTM Engineer; Decagon Revenue Operations Associate; Sierra GTM Engineer; ZoomInfo GTM Integration Engineer II and III; Samsara AI Architect – GTM Systems; Figma GTM Systems Architect; Make GTM Engineer – Revenue Programs; Datadog GTM Operations Associate and three GTM Strategy/Operations Associate postings; Brex Engineering Manager, GTM Engineering; Ashby GTM Systems Analyst; Perplexity Revenue Operations Analyst; Sanity Senior GTM Engineer; Cognition GTM Systems Engineer; Harvey GTM Systems Administrator; Merge Senior Manager, GTM Systems; WorkOS GTM Engineer; Baseten GTM Systems Manager and GTM Engineer; Rogo GTM Systems Engineer; Nango GTM Engineer (Founding); Clay GTM Engineer Manager – Seller Efficiency and GTM Engineer – Systems and Infrastructure; Fireworks Head of GTM Engineering & Systems, GTM Engineer, and GTM Engineer, Marketing & SDR; ClickHouse GTM Engineer, AI & Automation; LangChain GTM Engineer, Business Systems Analyst (GTM Systems) and Agent Reliability Engineer (GTM Engineering). All from `api.ashbyhq.com/posting-api/job-board/<company>` and `boards-api.greenhouse.io/v1/boards/<company>/jobs?content=true`, read 2026-09-28.

Hiring guides (fetched):

- `[CLAY-HIRE]` Clay, How to hire a GTM engineer (Julia Govberg, 2026-04-14): https://www.clay.com/blog/how-to-hire-a-gtm-engineer (Verified; Clay is a vendor with an interest in the role, so read its views as the role's originator, not neutral)
- `[CLAY-GTME]` Clay, GTM Engineering: What It Is and How to Hire in 2026 (Mishti Sharma and Varun Anand, 2026-04-21): https://www.clay.com/blog/gtm-engineering (Verified; same caveat)
- `[HEROHUNT]` HeroHunt, How to Hire a GTM Engineer in 2026 (Yuma Heymans, 2026-09-09): https://www.herohunt.ai/blog/how-to-hire-gtm-engineer-2026/ (Secondary; recruiting-tool vendor)
- `[DATABAR]` Databar, How to Build a GTM Engineering Portfolio That Gets You Hired (2025-07-08): https://databar.ai/blog/article/how-to-build-a-gtm-engineering-portfolio-that-gets-you-hired (Secondary; data-tool vendor)

Market analyses (fetched, Secondary):

- `[GTMEP]` GTME Pulse, GTM Engineer Job Market: 2026 Analysis (3,342 postings plus a 228-respondent survey): https://gtmepulse.com/insights/job-market-2026/
- `[REVNU]` Revnu, GTM Engineer hiring 2026: 211 jobs, $159K median, role bifurcated (2026-06-02; data pulled 2026-05-29): https://revnu.partners/blog/gtm-engineer-hiring

Search-only:

- Backblaze, GTM Engineer Associate (remote incl. India), seen in search; posting no longer on Backblaze's Greenhouse board: https://job-boards.greenhouse.io/backblaze/jobs/5142776008

Not reachable:

- Huzzle, GTM Engineer – Clay Specialist (Workable page returned no job text): https://apply.workable.com/huzzle/j/50C510A72E
- LinkedIn job search (login required; not attempted).
