# Tender Tracking System — LinkedIn Project draft
# Public-safe version — no internal figures (tender counts, deal counts, portal
# names as sourced from internal docs), no company-confidential specifics.
# Process/methodology framing only, per README.md's standing rule.

Status: **Published to LinkedIn (2026-09-01, per Joy — posted manually, not verified live by Claude).** Description text and case-study PDF both reviewed and approved by Joy before posting. Public rebuild repo verified live (github.com/codeapplied/tender-tracking-system, public, updated 2026-08-31).

## Project name
Tender Tracking System — Automated B2B Opportunity Discovery

## Description (STAR format — plain "Situation:" etc. labels when pasted to LinkedIn, no markdown)

**Situation:** A Canadian EV-charging hardware company selling B2B across
North America had a real, distinct source of sales pipeline going largely
unused: tender opportunities scattered across dozens of disconnected
government and municipal procurement portals with no way to track them
centrally. The sales team was checking each portal manually and hand-logging
anything relevant.

**Task:** Take ownership of building a system to discover, filter, and route
EV-charger-relevant tenders directly into the sales team's CRM pipeline —
replacing the manual search-and-log process end to end.

**Action:** I designed and rebuilt the system through three real
architectural generations rather than shipping once and walking away:
starting from a lightweight prototype using general-purpose web-extraction
tooling, evolving into a dedicated per-portal scraper pipeline with a
keyword-based relevance engine and deduplication, and finally redesigning it
around a human-in-the-loop governance model — every handoff between the
scraper, the database, the spreadsheet, and the CRM surfaces as a reported
difference for a human to confirm, never a silent write. Along the way I ran
a disciplined build-vs-buy evaluation of AI-assisted scraping against
hand-written per-portal scrapers, benchmarked on real criteria (field
coverage, pagination reliability, cost at scale), and made a deliberate call
against the trendier option based on what actually held up in production.

**Result:** The system replaced a fully manual discovery-and-logging process
with a structured pipeline feeding straight into the sales team's CRM, and
matured from prototype to a governed, production system over real iteration
— not a one-shot build. I was deliberate about scope: the tool automates
discovery, extraction, and logging, not the deeper work of reading into a
tender's requirements or preparing bid documents, which stayed a human task
throughout. I later rebuilt a generalized, non-proprietary version of the
same system as an open-source project (github.com/codeapplied/tender-tracking-system)
— see linked repo for the full architecture.

## Skills to tag (grounded in the actual work, max ~5)
- Process Automation
- Data Pipeline Design
- Web Scraping & Data Extraction
- CRM Systems
- Systems Architecture

## Dates
**Resolved 2026-09-01, Joy's call:** full role range, same convention as the
Amazon Listings project (which used the full internship range rather than
narrowing to the specific month of work).

Start: 2026-04 | End: Present

## Media
Same constraint as Easy Flux projects: no screenshots of live Elocity
systems/data (company-owned).
- [x] Public rebuild repo — github.com/codeapplied/tender-tracking-system (verified live, public, 55-test suite, full docs per narrative.md's Phase 8 log)
- [x] Case-study PDF — `media\tender-tracking-system.pdf` (2026-09-01): same production pattern as the Easy Flux projects (FontAwesome icons per section, TikZ governance diagram, 3 matplotlib charts — evolution pipeline, build-vs-buy radar, before/after — signature, Note box, cited Sources page). Charts source: `media\charts\generate_charts.py`. Genericized per [[feedback-no-exclusive-naming-public-drafts]] — no employer name, no vendor/tool names (CRM kept generic, no "Pipedrive"; no specific portal names)

## Open items
None — content finalized. Only remaining step is posting to LinkedIn.
