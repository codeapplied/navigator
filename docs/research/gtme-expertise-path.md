# Research: what it takes to become an expert GTM engineer, and where the adjacent roles differ

STUDY MATERIAL ONLY: nothing here is the job seeker's own experience or opinion; every view belongs to the named source.

Asked 2026-12-22. Sources searched and fetched on 2026-12-22 (a page's own date is given where it showed one).

**Question:** What does it take to become an expert GTM engineer (GTME) and adjacent roles (RevOps, sales engineering, growth engineering, marketing ops, forward-deployed engineering)? Skills, tools, how practitioners build credibility, what hiring managers test, the main public channels and their shared views, a learning path with proof-of-work projects and done-tests, and where the roles differ.

Not repeated here, linked instead:

- Which role families the job seeker's Target-role map ranks, needs, knockouts, closable gaps: `docs/research/target-role-map.md`
- How screeners read a tool list, tool names vs categories, how practitioners adopt tools: `docs/research/tool-fluency-and-exploration.md`
- Role-name and credential vocabulary, how entrants describe themselves: `docs/research/gtm-outreach-vocabulary.md`
- Outreach to experts, asks, tone: `docs/research/expert-outreach-practice.md`

Evidence tags:

- **Verified**: fetched this session; the words or numbers are in the fetched page.
- **Search-only**: seen in a search-result excerpt of the source's own page; not fetched.
- **Vendor view**: written by a company about its own product or process (Clay on Clay, Databar, Cargo, a course seller).
- **Secondary**: a roundup, aggregator, blog or data page relaying other sources.
- **Inference**: my reasoning.
- **Unverified**: not checked, or could not be found.

## Answer

1. **The role has no fixed definition; the sources agree on a core and disagree on the edges.** Core: someone who builds the systems a revenue team runs on (data, enrichment, scoring, routing, outbound, AI workflows) and ties them to a revenue number. Clay's guide: "The unit of work is a system, not a task." [Clay, vendor view, Search-only, page dated 2026-12-04]. Disagreement: Tim Yakubson calls it "a modern-day sales professional" (a sales-first view) [Prospectology, 2026-12-13, Verified]; a skeptic, Luca Barberis, says "It isn't engineering" and expects the title to fade like growth hacker [2026-12-12, Search-only, flagged as his hypothesis]. See "Where practitioners disagree".
2. **Postings ask for a commercial half and a builder half.** Clay: "half commercial thinker, half builder." [Clay, vendor view, Verified, Apr 2026]. Bloomberry's count of about 1,000 postings: SQL 38%, Python 38%, HubSpot 52%, Outreach 49%, Salesforce 45%, Zapier 39%, Apollo 29%, n8n 28% [Bloomberry, Verified, page "Updated November 10, 2026", data from 2025]. Other counts differ by sample (below); the tool ranking changes with the sample, so do not treat any one % as fixed.
3. **What gets someone hired, by the sources' own words: something built and shipped, with a number.** Alex Lindahl: "The best way in is to build your way in." [newsletter.gtmengineering.ai, 2026-09-21, Verified]. Tim Yakubson: "it only exists when it's live and public." [LinkedIn post, 2026-10-02, Search-only].
4. **Take-homes are small, real GTM tasks.** Clay's four ideas: outbound reply-rate analysis, campaign build in 60 minutes, hypothesis and test, inbound lead analysis. [thegtme.com, 2025-07-17, Verified, vendor view]. The Revenue Puzzles figure and a thegtme.com "Nov 2026" post named in the brief were not found as stated (see "Could not verify").
5. **"GTM engineer" overlaps RevOps heavily, and the sources disagree whether that makes it a rebrand.** Bloomberry: "9 out of 10" top responsibilities in GTME postings also appear in RevOps engineer postings [Search-only excerpt via two secondary pages]. Exit Five (Dave Gerhardt's newsletter, 2025-09-11, Verified) frames GTME as "someone who builds, not just operates" and ends by asking whether it is a rebrand.

## 1. Skills and knowledge bodies

The rows pool what Clay, Databar, practitioners and posting counts name. Each row says what the body is, and which source asks for it.

| Body of knowledge | What it covers | Who asks for it | Tag |
|---|---|---|---|
| Go-to-market thinking | ICP, offer, channel choice, funnel stages, unit economics (CAC to lifetime value), what a good play is | Yakubson: "Go-to-market strategy ... Skip this and you are just clicking buttons." Nowoslawski via thegtmengineer podcast: recommends total addressable market over 100,000 and customer lifetime value over $10,000 for cold outbound | Search-only |
| Data fluency | CSV and CRM exports, joins, basic SQL, where enrichment fails, data cleaning | Databar's first area; Clay: "enough data fluency to keep records clean" | Vendor view, Verified |
| Enrichment and list building | Waterfall enrichment, verifying emails, signals (hiring, funding, tech stack, job changes) | Clay docs (waterfalls up to 50 providers tried in order) | Verified (docs) |
| Email infrastructure and deliverability | Domains, inboxes, warm-up, reply-rate tracking, rotating domains | Yakubson's list; Nowoslawski: tracks reply rate over 7 and 14 days, flags domains below 0.7% | Search-only; Verified for Nowoslawski via The Signal |
| Copywriting and offer | Short messages, offer over personalization | Yakubson (item 4); Patrick Spychalski: "the offer matters more than personalization" (his episode summary) | Search-only |
| CRM and data model | Objects, fields, routing, lifecycle stages, dedupe, sync rules, reporting | Closer Method: RevOps owns "the CRM data model, routing, forecasting and reporting"; GTME builds on top | Secondary |
| Workflow automation and APIs | Triggers, webhooks, HTTP calls, rate limits, error handling, idempotency | Cargo (APIs in 59% of postings, via a secondary page); n8n docs (Webhook node "can start an n8n workflow") | Vendor view / Verified (docs) |
| Code | SQL, Python, some TypeScript; reading and fixing agent-written code | Postings: 38% each for SQL and Python (Bloomberry); Incumbently 40% mention Python | Verified / Search-only |
| Prompt and context engineering, agents | Context files, evals of outputs, agents in production, MCP, SDK vs REST tradeoffs | Databar's second and third areas | Vendor view, Verified |
| Experimentation | Hypothesis, test, read result, retire the play | Lindahl: plays retired "every three to six months once their half-life runs out" (YouTube summary) | Search-only |
| Executive communication | Present a result to a business owner; write a brief | Databar: a brief "that reads like an analyst wrote" it. Revenue Puzzles' 57% figure not found | Vendor view |
| Compliance and risk | GDPR, email consent rules, data provenance, security review of agents | Yakubson: Claude Code not yet safe for company-wide GTM use, compliance and legal hurdles; Clay's red flag "Ignoring obvious risks" | Verified (Prospectology), Verified (Clay) |

Posting counts differ by sample (all Secondary or Search-only unless noted):

| Source (date) | Sample | Figures |
|---|---|---|
| Bloomberry (updated 2026-11-10; Verified) | about 1,000 GTME postings, 2025 | SQL 38%, Python 38%, HubSpot 52%, Outreach 49%, Salesforce 45%, Zapier 39%, Apollo 29%, n8n 28%, Gong 23%; median posted salary $127,500; average experience 4.11 years |
| Incumbently (2026-11-24) | n = 330 salary postings | n8n 32%, Zapier 34%, Python 40%; median midpoint $150,000 |
| newroles.ai (2026-12-01) | 49 employers | APIs and integrations 41 of 52 companies, AI agents 38, Clay 34 |
| The GTME Report (2026-12-06) | live dataset | GTME: Salesforce 51.3%, Clay 51.6%, Python 51.9%, SQL 52.2% |
| Closer Method (2026-11-06) | pooled | Clay in 56% (OneGTM) to 69% (GTME Pulse) of GTME postings |
| Revenue Puzzles, 30 postings, Oct 2026 (the brief) | 30 | Exec communication 57%, SQL 47%, APIs/webhooks 47%, AI agents 47%; Salesforce 14, Clay 13, HubSpot 12, n8n 6, LLM APIs 6, Claude Code 5 | **Unverified** (see below) |

Pattern across samples (**Inference**): Salesforce or HubSpot (a CRM) and an automation or enrichment tool show up in about half of postings or more; SQL and Python in about 40 to 50%; the exact order changes by sample. Learn CRM + SQL + an orchestration tool + an LLM step as the common denominator, since no sample agrees on one winning tool. Pay figures also differ widely by source ($127,500 to $190,000 medians in this section's sources); treat as unsettled.

## 2. Tools

"Docs" rows were fetched or seen as the tool maker's own pages.

| Category | Tool | What an expert knows about it | Primary source |
|---|---|---|---|
| Orchestration and enrichment | Clay | Tables, waterfalls (up to 50 providers in order until one finds a result), Claygent (an agent with a prompt, model and tools), conditional and Code (Python) steps, credits: "Actions" (platform use) vs "Data Credits" (bought data); own API keys remove the data-credit cost but an Action is still used | Clay docs: university.clay.com/docs/workflows, /actions-data-credits (Search-only, undated, vendor view) |
| Workflow automation | n8n | Webhook node as trigger, AI Agent node (a chat model plus tools it chooses between) | docs.n8n.io (Search-only, undated) |
| Workflow automation | Make, Zapier | Same job, easier to start, different pricing and limits | Not read this session; unverified |
| CRM | HubSpot | Workflows with custom code actions; Agent Hub workflows; free HubSpot Academy certifications | knowledge.hubspot.com, academy.hubspot.com (Search-only) |
| CRM | Salesforce | Platform Administrator and Platform App Builder exams, each USD 200, 60 questions, 105 minutes, no prerequisite; App Builder now stresses Flow and Agentforce | trailheadacademy.salesforce.com (Search-only, page banner dated Dec 2026); admin.salesforce.com blog 2026-08-27 (Search-only) |
| Sequencing | Smartlead, Outreach, Instantly and similar | Sending limits, inbox rotation, tracking; Nowoslawski ends his flow in Smartlead | The Signal 2026-03-05, Verified |
| Data and search | Apollo, ZoomInfo, Prospeo, Apify, Exa, Parallel | Contact and company data, scraping, AI search | The Signal (Nowoslawski's daily tools), Verified |
| Build-and-host | Claude Code, Cursor, Supabase, Railway, Trigger.dev | Nowoslawski: Claude Code does list building and email finding; "Between them, I can build almost anything I need without waiting on engineering" | The Signal, Verified |
| Agents and MCP | MCP servers, Claygent, n8n agent | Clay notes "Work reps trigger from an AI tool through MCP" counts as Actions | Clay docs, Search-only |

Clay vs Claude Code, the live argument (see section 8): Nowoslawski says Claude Code makes setup easier, while "Clay still wins on visual edge cases, native API rate-limit handling, Claygent, and pre-negotiated data provider contracts" (the page's summary), and "People underestimate how much effort it takes to maintain code" [The Signal, 2026-03-05, Verified]. Yakubson says for companies with 30 to 40+ staff "Clay right now is the safe bet." [Prospectology, 2026-12-13, Verified].

## 3. How practitioners build credibility

| Practice | Who says it | Tag |
|---|---|---|
| Build, then publish what you built | Lindahl: "The best way in is to build your way in." He avoided content on "cold email infrastructure and tool-stack infographics" as a place to start | Verified (page excerpt) |
| A GitHub account of systems, workflows, apps, agents, skills, experiments and teardowns; "It will become a requirement for job interviews" (Lindahl's claim) | Lindahl, 2026-10-06 | Search-only; claim is a forecast, unverified |
| Help early startups and founders, who want to show new users | Lindahl, same post | Search-only |
| Become known for something specific, e.g. GTM engineering for cybersecurity | Lindahl, 2026-09-21 | Search-only |
| Do the job inside your current company first, then ask to do it full time ("Build your business case") | Lindahl steps 8 and 9 | Search-only |
| Real mastery of the popular stack beats surface familiarity with all of it | Yakubson, 2026-10-02 | Search-only |
| 100+ hours in Clay as a litmus test; "50-100 hours minimum to get really good at Clay" | Brendan Short, The Signal, 2026-03-10 | Verified, one writer's estimate |
| Every build has a metric, ships simplest version first, has an expiration date | Yakubson | Search-only |
| Rank by an outcome number in the README, not the architecture ("Cut blended cost-per-verified-lead 38%") | landedjobs GitHub roadmap citing a "databar June 2026 portfolio guide" | Secondary; the 38% is its own example |
| Be a Clay-certified or listed expert; bootcamps with demo days | GTM Engineer School prepares for Clay's Inbound and Outbound certifications, includes a paid Clay plan, demo day with invited recruiters | Vendor view (course seller), Search-only |
| Attend in-person events, co-working days, Clay meetups | Yakubson (Prospectology); Lindahl | Verified / Search-only |
| Post on LinkedIn and Reddit (r/gtmengineering) | Lindahl reports 8,600+ newsletter subscribers, 16,000+ subreddit members, about 27,000 followers (his own figures) | Search-only, self-reported |

Cautions (**Inference**): several of these sellers also sell courses or services (Yakubson, GTM Engineer School, Crawford's paid tier, Clay). A certificate from the tool's maker shows tool use, not judgement; the sources that hire (Clay, Rippling's Adelstein) ask for walk-throughs of a built workflow instead.

## 4. What hiring managers test

Clay's own hiring guides are the main primary source; all are **vendor view**.

| Source | Date | What it tests | Tag |
|---|---|---|---|
| thegtme.com, "How to hire a GTM Engineer" | 2025-07-17 | Systems thinking, ambiguity, prioritization, creativity, curiosity; take-homes below | Verified |
| clay.com/blog/how-to-hire-a-gtm-engineer | 2026-04-14 | Technical fluency ("willingness to learn by tinkering"), commercial bias, curiosity, hacker mentality, comfort with ambiguity | Verified |
| databar.ai hiring guide (a vendor selling enrichment) | published 2026-05-04 per page; metadata shows 2026-12-17, dates conflict | Four areas: data fluency, context and prompt engineering, integration thinking, writing | Verified |

Take-home ideas (thegtme.com, Verified):

- Outbound reply-rate analysis: which variables (function, stage, industry, timing) change reply rate; suggest targeting or personalization changes.
- Outbound campaign creation from a given GTM dataset within 60 minutes.
- Hypothesis creation and testing: pick target companies and find them with enrichment, AI or scraping.
- Inbound lead analysis: conversion patterns; recommend prioritization, response and messaging changes.
- What good looks like (thegtme.com): problem breakdown, stated assumptions, fallback logic, external levers (new data) and internal levers (e.g. SDR-to-AE routing delay).

Databar's sample (Verified): 50 ICP companies; the candidate builds a context file, runs enrichment for decision-maker emails, scores by fit signals, writes a Markdown brief on who to contact first, and records prompts and tool choices. Paid take-home, "Two to three hundred dollars in compensation is reasonable"; the page gives both 4-6 and 2-4 hours in different places.

Interview questions quoted in the fetched pages:

- "Walk me through how you'd diagnose why our email reply rates dropped 30% last month."
- "What's something technical you taught yourself recently?"
- Also: the last process built from scratch; starting an experiment with no playbook; doubling pipeline in six months without adding headcount; the coolest automation built or seen.
- Rippling's Noah Adelstein (quoted in both Clay pages): the candidate "should be able to walk you through building a complicated workflow in detail", and he wants "clear spikes in analytical skills, customer empathy, or creativity".

Red flags named by Clay's guide (Verified): tunnel vision; shiny object syndrome; "Ignoring obvious risks" such as deliverability, targeting fatigue, data quality; over-engineering; lack of commercial awareness. Per Intercom's Alexander DeMoulin as quoted there, no traditional sales or marketing ops background is a poor fit. Adelstein: not knowing modern tools like Clay, only traditional marketing channels, or no GTM experience is "concerning", though "Someone without a GTM background can likely become a GTM engineer, but they'll need significant ramp time". Databar: "interviews well but doesn't ship" (page's pattern; **inferred** by the fetch summary, not a quote), and a take-home that is a generic enrichment script.

Candidate-side reports (**Secondary**, anonymous, unverified): some candidates describe very long Clay take-homes (a search summary said 40 or more hours) and a process starting with a take-home and no intro call; I did not read the Glassdoor or Taro pages.

## 5. Public channels and their shared views

Read from the channel itself where marked.

| Channel | Who | Read | What it carries |
|---|---|---|---|
| Newsletter gtmengineering.ai ("GTM Engineering Newsletter") and YouTube "GTM Engineering & AI" | Alex Lindahl, an early Clay GTME, now Creator in Residence (YouTube description, 2026-09-11). Site says "Trusted by 7,000+ operators"; the Substack page showed over 11,000; his own post said 8,600+ (2026-09-21): three different counts | Posts 2026-09-21 and 2026-10-06 fetched or seen; the homepage fetched; YouTube description (no transcript) | Clay builds, "GTM AI maturity" (data, AI, automation, agentic). Vendor-adjacent: he works at Clay |
| Eric Nowoslawski (Growth Engine X); interviewed by The Signal 2026-03-05 and the thegtmengineer podcast 2025-07-17 | Cold-email agency founder | The Signal article fetched; podcast summary seen | Claude Code plus Clay plus Smartlead; treat cold email "like Facebook ads"; reply-rate rotation; never mix LinkedIn and email in one sequence |
| Tim Yakubson, Unlock GTM community, YouTube, LinkedIn | Agency owner, teaches 1,200+ (per Prospectology) | Prospectology interview fetched; LinkedIn post excerpt seen | Sales-first; "99.9% of aspiring GTMEs ... don't have any business acumen or sales knowledge"; get a sales job for six months |
| "The GTM Engineer" podcast and Substack (thegtmengineer.substack.com), Noah Adelstein | Rippling's Noah Adelstein, with Clay-linked distribution | Episode summaries seen (Nowoslawski 2025-07-17, Spychalski 2025-06-23); no transcripts | Guest interviews; Spychalski: CRM data cleaning "the most underutilized, and lowest hanging fruit" Clay use case (his view as summarised) |
| On the Edge (Substack, edge.blueprintgtm.com) | Jordan Crawford, fractional GTME, advisor to Clay since 2021 (his own page) | About page and FAQ seen; posts not read | Does all work "in Claude Code", publishes builds including failures; paid tier $50/month; sells courses |
| GTM Engineer School and its Pulse newsletter and podcast | Jared Waxman, Matteo Tittarelli (per aggregator) | Site and llms.txt seen | 8-week cohort, 5-stage framework (Why, What, Who, How, When), capstone with a real stakeholder. Vendor view |
| The Signal (thesignal.club), Brendan J Short | Newsletter writer | Two posts fetched | "26 FAQs": not a fad; "100+ hours in Clay" |
| Exit Five (Dave Gerhardt) | Marketing community | One post fetched (2025-09-11) | RevOps to GTME framing |
| Kyle Poyar, Growth Unhinged ("Do you need a GTM engineer?") | Growth writer | Search hit only; fetch returned 403 | Not read; unverified |
| Others listed by an aggregator (thegtmexchange.com, 2026-12-15, Secondary): Garrett's Growth Substack, Enabled, Practical Prospecting, Outbound Kitchen, RevOps Impact, GTM AI, The Shortlist | Various | Names only | Not read |
| Communities | Clay Slack, r/gtmengineering, "The GTM Engineer Lab" Slack | Named in Clay's guide and Lindahl | Hiring channel as well as learning |

Views shared across at least three channels (**Inference**, with sources above):

- Build and show a working system; interview walk-throughs reward detail.
- Tie every build to one metric (Yakubson, Clay, GTM Engineer School's "define the success metric in advance").
- Start with the smallest working version (Nowoslawski: "Build itty bitty fraction steps"; Yakubson: "simplest version ships first"; Clay: "Over-engineering" is a red flag).
- Deliverability and data quality are the common failure points (Nowoslawski, Clay's red flags, Databar).
- Offer and targeting outrank clever personalization (Spychalski; Crawford's about page says messages fail when they are "about them, not about the situation the customer is in", his words).
- Tools change monthly, so learn the method, not one product (Crawford: "Tools change every month").

## 6. Where practitioners disagree

| Question | View A | View B |
|---|---|---|
| Background needed | Sales or ops experience first: Yakubson (six months in a sales job); DeMoulin via Clay | Without a GTM background "can likely become" a GTME with ramp (Adelstein); Clay's own GTME Spencer "started as a product designer and learned SQL on the job with Claude" |
| Is the role real or a rebrand | "Someone who builds, not just operates" (Exit Five); Clay: GTM engineering replaced RevOps at Clay with a revenue platform team (Lindahl, YouTube description) | "It isn't engineering"; title to fade (Barberis, 2026-12-12); Exit Five leaves it as a question |
| Will it persist | Short: "highly confident that role will exist in two years" | Barberis: hypothesis it fades; Short himself says AEs and SDRs "will absolutely do more 'technical' things over time" |
| Clay or Claude Code | Claude Code is more flexible, steeper curve (Short); Nowoslawski builds most in code | "Clay right now is the safe bet" at 30-40+ staff (Yakubson); maintaining code is costly (Nowoslawski) |
| Merge with RevOps | "Only 9.6% of GTM engineers predict a full merger" (State of GTM Engineering 2026, via Closer Method, Secondary) | Small companies: one person does both (Closer Method) |
| Take-home length | Databar: paid, 2 to 4 hours; thegtme.com: 60 minutes for a campaign | Anonymous reports of far longer (unverified) |

## 7. Learning path with proof-of-work projects

This is a proposal built from the sources above (**Inference**). It asks for no more than the sources do. Each project ends in something public with a number and a done-test someone else could check.

| Step | Learn | Proof-of-work project | Done-test |
|---|---|---|---|
| 0. Language | GTM terms, funnel, ICP, CAC, reply rate, deliverability | One page of definitions in your own words, checked against `docs/research/gtm-outreach-vocabulary.md` | You can explain each term to a non-technical reader without the term, and a practitioner corrects none |
| 1. Data | SQL, spreadsheets, CSV cleaning, joins | Clean a public lead list (public company data): dedupe, standardize titles, document rules | A second person re-runs your steps on a fresh list and gets the same output; row counts before and after are written in the README |
| 2. CRM | HubSpot (free Academy certifications) and Salesforce basics (Trailhead; the exam costs USD 200 each if wanted) | A sandbox CRM with objects, lifecycle stages, a lead-routing rule and a duplicate check | Test records of every type route to the right owner; a written list of the edge cases you tried |
| 3. Orchestration | Clay tables and waterfalls; n8n webhooks and the AI agent node; Make or Zapier for comparison | Take-home rehearsal: 50 ICP companies, enrichment, a fit score, a one-page brief on who to contact first (Databar's shape) | Done in a set time (60 minutes for the campaign version, thegtme.com); the scoring logic is written down and a reviewer can change one weight and predict the result |
| 4. Analysis | Reply-rate and conversion analysis | Reply-rate analysis on a public or synthetic dataset: find 2 variables that move reply rate and propose a change | The write-up states assumptions, a fallback, and one internal and one external lever (thegtme.com's criteria); a reviewer can reproduce the numbers |
| 5. Deliverability and compliance | DNS records (SPF, DKIM, DMARC), warm-up, opt-out rules, GDPR/CASL basics | A written pre-send checklist and a test on your own domain (no cold sends to strangers) | Mail-test tool shows passing authentication; the checklist names who must not be emailed |
| 6. AI and agents | Prompt and context files, an LLM step in a workflow, MCP, Claude Code or Cursor | A workflow where an LLM scores or summarizes accounts, with a written check set | A held-out set of 20 labelled accounts; you report the agreement rate and what the model got wrong |
| 7. Real use | One live, small problem for a real person | One shipped system for a real user (a friend's business, a founder, a community) | It is in use for 30 days; one metric moved or did not, and the write-up says which; the owner can say what to do when it breaks |
| 8. Publish | GitHub repo per project, README that leads with the number, a post (LinkedIn, r/gtmengineering) | 3 to 5 public projects (the landedjobs roadmap's count, Secondary) | A stranger can follow each README to a result; one project has an outside comment or reuse |
| 9. Interview rehearsal | Walk a workflow in detail; answer the quoted questions aloud | Mock the "diagnose a 30% reply-rate drop" and "double pipeline without headcount" questions with notes | A listener names the workflow's trigger, data, failure points and metric from your telling alone |

## 8. Where the adjacent roles differ

| Role | Builds for | Main output | Writes code | Tools most named | Posted pay (source, US) |
|---|---|---|---|---|---|
| GTM engineer | Own company's sales and marketing | Pipeline systems: data, signals, outbound, AI workflows | Often (SQL, Python 38% each) | Clay, HubSpot, Salesforce, n8n, Zapier | $127,500 Bloomberry; $150,000 Incumbently; $160,000 Paddock (n=7); $190,000 GTM Board (n=11): sources differ |
| RevOps (engineer) | Whole revenue team | CRM, routing, data quality, forecast, reporting; owns "the system of record and the process" (Closer Method) | Sometimes (SQL 11%, Python 6% in one sample, Paddock via RevOps Careers) | Salesforce 82.7% (GTME Report) | $95K IC, $124K senior IC (RevOps Careers via Paddock); $127,500 (Paddock, n=3) |
| Marketing ops | Marketing | Funnel capture, lifecycle automation, routing, attribution, compliance | Rarely | HubSpot, Marketo, Pardot | "~$100k to $130k typical" (GTME Report, no data cited, Secondary) |
| Sales engineer / solutions engineer | Prospects during the deal | The technical win: demos, proofs of concept, RFPs | Some | Demo environments, APIs | $151,225 (n=12), $165,000 solutions (n=10) Paddock |
| Growth engineer | The product's own users | In-product onboarding, paywalls, experiments; "Growth engineering is the writing of code to make a company money" (Pragmatic Engineer, quoted by Paddock) | Yes, in the product codebase (React 50%, TypeScript 43%) | Product stack, experiment tools | $175,000 (n=7) Paddock; $210,000 GTME Report |
| Forward-deployed engineer | An external customer | Working production software in the customer's environment | Yes, production | Python 66% (Bloomberry via a secondary page) | $200,000 (n=57) Paddock; 68% of FDE postings require some travel (Bloomberry via secondary) |
| Marketing engineer | Marketing | AI workflows that automate marketing work (CXL) | Some | Content and measurement tools | $210,250 (n=4) Paddock |

Dividing questions the sources give (The GTM Board, 2026-12-15, Search-only, Secondary):

1. What do they build, and for whom: own sales team (GTME) or customers (FDE).
2. Who sets the rules: stages, territories, forecast belong to RevOps; automating them is GTME.
3. Where does the code live: in the product (growth engineering) or in the CRM and tools around it (GTME).

First Round Review (2026-02-24, Search-only) on the FDE: "unlike a traditional solutions consultant or sales engineer, the FDE is still very much an engineer who writes and debugs production code." The Pragmatic Engineer (2025-08-12, Search-only): "Every company has their own flavor of FDE." Pay figures are medians of small samples and differ by source and sample size; none is a settled number (**Inference**).

## What an expert adds

- **Treat the title as a bundle, not a job.** The same words cover a Clay builder at a seed company, a RevOps-plus-automation role at a mid-size one, and a near-engineer building agents. Read a posting for what it builds, who sets the rules, and where the code lives (the three questions above) before deciding what to learn.
- **Ask each interviewer for the metric the role moves.** Every hiring source tests commercial awareness; an applicant who names the number first reads as the "commercial half".
- **A named failure case beats a success story.** Clay's red flags are all about risks ignored (deliverability, data quality, over-building), so a project README that records what broke and the fix answers them directly. (Inference.)
- **Weigh who sells what.** Clay, Databar, GTM Engineer School, Crawford and Yakubson each sell a product or course adjacent to the advice. Where two of them agree against their own interest (e.g. Nowoslawski saying code maintenance is costly while selling code-built outbound), the point is stronger. (Inference.)
- **Learn the method with two tools, not one.** The sources split on Clay vs Claude Code, so a path that builds the same project in both shows judgement about tradeoffs. (Inference.)

## Open questions

- Revenue Puzzles' 30-posting analysis was not found; its numbers need the original page or the job seeker's copy.
- What share of postings the job seeker could actually win by seniority, location (US and Canada) or visa is not answered here; see `docs/research/target-role-map.md`.
- Whether certificates (Clay's, HubSpot's, Salesforce's) change interview outcomes: no source tested this.
- Make and Zapier were not read from their own docs this session.
- Sales-engineer and marketing-ops hiring tests were not researched from primary sources (only the comparison pages).
- Whether the "GitHub will be required" claim (Lindahl) is true in postings: not checked.

## Could not verify

- The Revenue Puzzles analysis of 30 GTM engineer postings (Oct 2026): `revenuepuzzles.com` homepage fetched, no such analysis found; a search returned nothing. All its numbers (57%, 47%, Salesforce 14, etc.) are unverified.
- The brief's "thegtme.com hiring post (Nov 2026)" and a "solves with building" phrase: the thegtme.com post fetched is dated 2025-07-17, and the phrase is not in it or in the Clay April 2026 guide. A later Clay page, "How to hire a go-to-market engineer for the agentic GTM era", exists (Search-only, undated, vendor view); its text was not fetched in full.
- The `clay.com/blog/gtm-engineer-hiring-guide` URL returned 404 (the guide I used is `clay.com/blog/how-to-hire-a-gtm-engineer`).
- Kyle Poyar's Growth Unhinged post and GTM Engineer School's Substack page returned 403; not read.
- No transcripts of YouTube videos or podcasts were read; episode views come from page descriptions and summaries, not from the speakers' words.
- The 9 numbered steps of Lindahl's "how to break in" post: paywalled; only some excerpts read.
- Subscriber counts for gtmengineering.ai conflict across pages (7,000+, 8,600+, over 11,000).

## Sources

Dates are the page's own where shown; all read 2026-12-22.

- Bloomberry, "I analyzed 1000 GTM Engineering jobs" (updated 2026-11-10) https://bloomberry.com/blog/i-analyzed-1000-gtm-engineering-jobs/ , Verified
- Clay, "How to Hire a GTM Engineer" (2026-04-14) https://www.clay.com/blog/how-to-hire-a-gtm-engineer , Verified, vendor view
- thegtme.com, "How to hire a GTM Engineer" (2025-07-17) https://thegtme.com/p/how-to-hire-a-gtm-engineer , Verified, vendor view
- Clay, guides: https://www.clay.com/guides/gtm-engineering (2026-12-04), https://www.clay.com/guides/how-to-do-gtm-engineering (2026-12-13), https://www.clay.com/blog/how-to-hire-a-go-to-market-engineer-agentic-gtm , Search-only, vendor view
- Clay docs: https://university.clay.com/docs/workflows , https://university.clay.com/docs/actions-data-credits , https://www.clay.com/university/guide/building-a-data-waterfall , Search-only
- Databar, "How to Hire a GTM Engineer" https://databar.ai/blog/article/how-to-hire-a-gtm-engineer , Verified, vendor view
- n8n docs: https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook ; https://docs.n8n.io/integrations/builtin/cluster-nodes/root-nodes/n8n-nodes-langchain.agent , Search-only
- HubSpot: https://academy.hubspot.com/certification-overview ; http://knowledge.hubspot.com/workflows/create-workflows-in-agent-hub , Search-only
- Salesforce: https://trailheadacademy.salesforce.com/certificate/exam-platform-admin---Plat-Admn-201 ; https://trailheadacademy.salesforce.com/certificate/exam-app-builder---Plat-Admn-202 ; https://admin.salesforce.com/blog/2026/what-does-the-salesforce-platform-app-builder-certification-prove-today-podcast (2026-08-27), Search-only
- Prospectology, Clay vs Claude Code, Tim Yakubson (2026-12-13) https://prospectology.co.uk/blog/clay-vs-claude-code-2027-tim-yakubson , Verified (interviewer's firm sells outbound services)
- Tim Yakubson, LinkedIn post (2026-10-02) https://www.linkedin.com/posts/timyakubson_17-lessons-from-2-years-running-a-gtm-activity-7511762899267305475-ZphJ , Search-only
- The Signal, Eric Nowoslawski (2026-03-05) https://www.thesignal.club/p/inside-eric-nowoslawskis-ai-powered-cold-outbound-machine , Verified
- The Signal, "26 FAQs" (2026-03-10) https://www.thesignal.club/p/26-faqs-about-gtm-engineering-in , Verified
- thegtmengineer podcast: https://thegtmengineer.substack.com/p/the-winning-cold-outbound-formula (2025-07-17) ; https://thegtmengineer.substack.com/p/the-biggest-unlock-in-cold-outbound (2025-06-23) , Search-only
- Alex Lindahl: https://newsletter.gtmengineering.ai/p/how-to-break-into-gtm-engineering (2026-09-21, partly paywalled) ; https://newsletter.gtmengineering.ai/p/5-strategic-ways-to-build-your-gtme (2026-10-06) ; https://gtmengineering.ai/ ; YouTube https://www.youtube.com/watch?v=FMFhO8kuqHY (2026-09-11, description only)
- Jordan Crawford: https://edge.blueprintgtm.com/about ; https://blueprintgtm.com/gtm-engineers , Search-only, vendor view
- GTM Engineer School: https://gtm-engineer-school.com/ , Search-only, vendor view
- Exit Five Newsletter #179 (2025-09-11) https://exitfive.com/newsletter/rev-ops-walked-so-gtm-engineering-could-run-exit-five-newsletter/ , Verified
- Luca Barberis (2026-12-12) https://www.lucabarberis.com/resources/playbooks/gtm-engineer , Search-only
- Role comparisons, Secondary: https://www.paddockgtm.com/compare (2026-12-05) ; https://www.paddockgtm.com/hiring-tracker ; https://gtmereport.com/guides/gtm-engineer-vs-revops/ (2026-12-06) ; https://closermethod.com/gtm/gtm-engineer-vs (2026-11-06) ; https://thegtmboard.com/vs/ (2026-12-15) ; https://cxl.com/blog/gtm-engineer-vs-marketing-engineer/ (2026-12-21) ; https://shrutikaushik.com/writing/forward-deployed-engineer-vs-gtm-engineer ; https://www.incumbently.com/research/gtm-engineer-jobs ; https://newroles.ai/blog/is-gtm-engineer-a-real-job
- First Round Review, FDE (2026-02-24) https://review.firstround.com/so-you-want-to-hire-a-forward-deployed-engineer , Search-only ; Pragmatic Engineer, FDE (2025-08-12) https://newsletter.pragmaticengineer.com/p/forward-deployed-engineers , Search-only
- landedjobs roadmap https://github.com/landedjobs/become-a-gtm-engineer/blob/main/roadmap/07-portfolio-projects.md , Secondary
- Aggregator of newsletters https://www.thegtmexchange.com/articles/best-gtm-engineering-newsletters (2026-12-15), Secondary
