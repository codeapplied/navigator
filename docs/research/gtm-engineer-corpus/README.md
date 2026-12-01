# GTM engineer postings corpus (#1061, 2026-12-01)

56 full-text postings for GTM-engineer-type roles, read to learn who a GTM engineer is and to test the job seeker's speed thesis ("does this person, product or decision help us go faster?") before it reaches the Base Resume Summary. Pulled 2026-12-01 (IST).

| File | Holds |
|---|---|
| `postings.jsonl` | the 56 postings: `src` (`saved`, from `market_posting`; `web`, pulled here), company, title, url, location, text, `tier` |
| `speed-sentences.jsonl` | every sentence using a speed word (81), each labelled `P` role purpose, `T` work-style trait, `B` company boilerplate, `X` other sense (page speed) |
| `corpus-fetch.ts`, `corpus-analyze.ts` | the pull and the counts, run from `scratch/` (paths inside point there) |

## Source

- 14 saved postings in family `GTM engineering / RevOps` (`navigator.db` `market_posting`).
- 42 pulled from the free public job-board APIs of Greenhouse, Lever and Ashby, for about 170 company slugs (career-ops's `portals.yml` plus B2B SaaS companies known to hire the role); 110 boards answered, 6,947 jobs read, titles filtered, staff / principal / manager / sales-engineer titles left out, bodies under 800 characters left out.
- Not written to `market_posting` and not run through `find jobs`: the job-needs tally and career-ops's seen list are the job seeker's own search, and this corpus is research.
- Dropped as off-target: people-tech analyst, compensation lead, pricing lead, data scientist, website and SEO growth engineers.

## Who a GTM engineer is

| Tier | Postings | Titles |
|---|---|---|
| GTM engineer | 26 | GTM Engineer, Associate GTM Engineer, GTM Systems Engineer, GTM Technology Engineer, GTM Systems Architect, Forward Deployed GTM Architect / Engineer, Growth GTM Engineer, GTM Partner Systems Engineer, GTM AI Operations, GTM Engineer (AI-Native Revenue Systems) |
| Business / revenue systems | 11 | Business Systems Engineer / Analyst / Architect, Revenue Systems Specialist, Marketing Systems Engineer, GTM Systems Administrator |
| GTM ops / strategy | 10 | GTM Operations, GTM Strategy & Operations |
| RevOps | 6 | Revenue Operations Analyst / Associate / Specialist, Deal Desk |
| Growth engineer | 3 | Growth Engineer, Marketing Growth Engineer |

- **Who**: an engineer for the revenue team. Asks run from 1-3 years (Associate, Didero, Quanterian, Justworks 2-3) to 4+ (Apollo, Plaid, Cognition, Perplexity, Fin) and 8+ for architects; backgrounds named are RevOps, growth, Salesforce admin, consulting, software.
- **The work** (verbs, postings using each, GTM engineer tier): build 26, own 24, design 22, maintain 21, ship 19, support 19, scale 18, enrich 17, deploy 17, partner 17, automate 15.
- **Tools** (GTM engineer tier): Salesforce 22, Clay 17, SQL 15, Python 14, LLMs 11, Zapier 10, Outreach 10, Claude 9, n8n 8, HubSpot 8.
- **The job to be done**: turn the GTM plan into running systems: signal-based outbound and enrichment, inbound routing and speed-to-lead, CRM architecture and data quality, AI agents for research and personalisation, measured on pipeline and revenue.
- **Where it sits**: inside GTM Operations or Revenue Operations, or beside Growth. Named lines: GTM Business Systems team (Apollo), GTM Technology within GTM Operations (Plaid), Head of Pipeline Operations (Perplexity), VP Growth (lemlist), Director of Revenue Strategy & Operations (Justworks), sales leadership with RevOps, IT and legal (Artisan).

## Verbs and outcomes per tier

| Tier | n | Top verbs (postings) | Top outcomes (postings) |
|---|---|---|---|
| GTM engineer | 26 | build 26, own 24, design 22, maintain 21, ship 19, support 19 | revenue/ARR 20, pipeline 18, data quality 11, adoption 11, speed as role purpose 10 |
| RevOps | 6 | build 6, maintain 6, report 6, support 6, automate 4, own 4 | revenue/ARR 6, efficiency 6, pipeline 4, data quality 4, conversion 3 |
| Business / revenue systems | 11 | build 11, design 10, manage 10, own 9, document 9, partner 8 | revenue/ARR 8, efficiency 6, pipeline 4, data quality 4, conversion 2 |
| GTM ops / strategy | 10 | build 10, partner 10, support 9, scale 8, manage 8, design 7 | revenue/ARR 9, pipeline 6, efficiency 6, cost 6, data quality 4 |
| Growth engineer | 3 | build 3, own 3, ship 3, experiment 3, test 3 | revenue/ARR 3 |

## The speed thesis, tested

Every speed sentence was labelled (`speed-sentences.jsonl`), not only the first in each posting.

| Measure | All 56 | GTM engineer 26 |
|---|---|---|
| Speed as the role's purpose (make the revenue team, a lead or a deal faster) | 16 | 10 |
| Speed as a work-style trait ("ship quickly", "bias to ship") | 15 | 10 |
| Either | 26 | 15 |
| Speed words only as company boilerplate | 12 | 3 |
| No speed word | 18 | 8 |
| `automat*` | 46 | 23 |
| manual / repetitive work, narrow | 18 | 12 |
| "hours / time saved" | 3 | 1 |
| revenue (word) | 45 | 19 |
| pipeline (word) | 32 | 18 |
| scale (word) | 40 | 18 |
| data quality, narrow | 24 | 11 |

- **For**: more than half the GTM engineer postings ask for speed, as the job (speed-to-lead SLAs, deal velocity, cycle time, "help revenue teams move faster") or as how the person works. Automation, asked by nearly all, is time taken out of the revenue team's work.
- **Against**: speed is not the one value the postings state. Revenue, pipeline and automation are named more often, and the role is defined by what gets built. "Hours saved" almost never appears; when postings mean speed they mean the team's or the lead's speed (speed-to-lead, deal velocity, cycle time), not the builder's hours.
- **What holds for the Summary**: speed reads as credible when it is a measured time on a revenue-team event (a lead reaching a rep, a request reaching a quote), tied to what was built. It does not hold as the single organising value.

## Match rate (defined before any candidate)

For each candidate Summary: take its content words (lowercased, stopwords out). For each posting, coverage is the share of those words found in the posting's text. Report the mean coverage and the share of postings with coverage at or above 50%, over all 56 and over the GTM engineer tier.
