# Elocity Technologies — Overview
# Full-time role, started 15 April 2026. Real brief given directly by JoypalNavaneeth 2026-08-30, saved verbatim as the source narrative before drilling into sub-projects.
# SYNC-STATUS tender-tracking-elocity: sha256:c75684b32c174efcbd165c721daeba548af81cf5b94ea09fa1b6d6746ce666a3 (synced 2026-09-01)

Title on record ("Chief of Staff" / "Founder's Office") is for external credibility (B2B outreach email signature, LinkedIn) — not literally descriptive of the day-to-day work. The real work spans 3 interconnected sub-projects, all in service of a 4-person sales team, on the HARDWARE side of Elocity's B2B EV-charger business (Elocity also sells both hardware and software as services).

## The 3 sub-projects (JoypalNavaneeth's own structure)

1. **Data Enrichment**
2. **Pipedrive CRM Management**
3. **Tender Tracking System**

How they connect: Data Enrichment produces actionable prospect data → feeds into Pipedrive (the CRM, which JoypalNavaneeth also cleaned/organized) → Tender Tracking finds a separate, additional source of B2B opportunities → also feeds into Pipedrive (its own dedicated pipeline) → the 4-person sales team works everything from there.

## 1. Data Enrichment

- Real dataset: ~10,000-20,000 prospects/projects in Canada (real estate/construction developments) - contains project-level info (company name, project name, number of parking spaces, number of floors, other construction details) but NOT the right contact person.
- Real problem: knowing a company/project name isn't enough for outreach - the sales team needs to know WHO to contact.
- Real process: existing project/company data → research → identify the relevant decision-maker/contact → enrich the dataset → give actionable data to sales.
- Purpose: let the sales team ask real questions - project status, whether EV chargers are needed, how many, who decides, can Elocity support it.
- Real market context: Canada's EV-charging-infrastructure transition, increasing requirement for EV charging in buildings/parking facilities.
- Enriched data pushed into Pipedrive once ready.
- 4 sales team members receiving/using this data.

## 2. Pipedrive CRM Management

- Took responsibility for managing/doing the housekeeping of Pipedrive (leads, deals, contacts, organizations, pipelines).
- Real problem: heavy duplication - duplicate companies/contacts/records made the CRM messy and hard to manage.
- Real responsibilities: identify duplicates, clean up unnecessary records, remove/consolidate duplication, improve overall data quality, keep the CRM usable for sales.
- Went beyond UI-level work: learned how the Pipedrive API works (how API calls work, how to extract data programmatically) - not just manual maintenance, understanding the underlying data/technical layer to work more systematically.
- Organized/created 3 separate pipelines by opportunity source:
  - **Sales Pipeline** - regular active sales-team outreach
  - **Inbound Pipeline** - website/chatbot inquiries and other inbound requests
  - **Tender Pipeline** - opportunities specifically from the tender-tracking process (see below)
- Deeper detail on pipeline fields/structure not yet drilled - to be captured later per JoypalNavaneeth's own note.

## 3. Tender Tracking System

- Took OWNERSHIP of building a tender tracking system for the Canadian market (JoypalNavaneeth's own words - real ownership, not just support).
- Real context: Elocity's B2B sales focus is Canada/US, not India - tenders are a real, distinct B2B opportunity source (government/municipal/private organizations publish requirements, companies bid).
- Real challenge: tender opportunities are spread across many different portals/websites, no centralized way to find them.
- Real work: scraped/tracked the relevant Canadian tender portals, filtered specifically for EV-charger relevance, centralized into an Excel-based tracking system.
- System spans SharePoint + a local tender tracker/scraper + the Excel-based tracker.
- Real workflow: multiple Canadian tender portals -> scraping/tracking -> filter for EV-charger relevance -> Excel tender tracker -> Pipedrive's tender pipeline -> sales team.
- Purpose: replace the sales team manually searching multiple tender sites with a structured, systematic discovery process.

### Drill-down (2026-08-31) — pulled from the public rebuild session's architecture review

Source: an isolated, guardrailed code review of the actual system (see the
rebuild session's private design notes — not this file, not committed
anywhere) plus this narrative's own existing context above. No code, exact
figures, or client-identifying detail crossed into this summary — see
"Problems" below for what that means concretely.

**How it evolved (3 generations, not built once and left alone):**
1. *Prototype* — used a general-purpose web-search/content-extraction API for
   discovery (rather than hand-built per-page scraping), output to CSV, a
   small SQLite-backed review app, manual CRM promotion.
2. *Fuller pipeline* — dedicated scraper per portal (a mix of direct
   open-data feed downloads where available, and full headless-browser
   automation where a portal was JS-rendered or WAF-protected), a
   keyword-based relevance engine (must-match list + score-boosting list +
   exclusion list + regex category tagging), SQLite with deterministic-hash
   dedup and change detection, a separate scheduler process triggering the
   worker over HTTP, a small web UI for review.
3. *Final/current generation* — deliberately pulled back from full
   automation into a human-in-the-loop governance layer: every system
   boundary (scrape→DB, DB→spreadsheet, spreadsheet→CRM) surfaces as a
   *reported difference* for a human to confirm, not a live write. Each
   shared field between systems has its own documented "winning side"
   (field-level authority, not one system being globally authoritative).
   Reconciliation checks run across the spreadsheet, the database, and the
   CRM independently.

**Tools**: Python, SQLite, headless browser automation (for JS-heavy/
WAF-protected portals), a cron-triggered worker service, formatted/
validated Excel generation, Microsoft Graph API (cloud document store —
spreadsheet + calendar sync), Pipedrive API (organization/deal creation via
find-or-create + structured notes).

**Real portals worked with** (public): BC Bid, CanadaBuys, Alberta
Purchasing Connection, SaskTenders. **Private/paid aggregators**: MERX,
bids&tenders, Biddingo, Bonfire, SAP Business Network/Ariba.

**Problems encountered & solved:**
- Portal HTML structure changes over time — scrapers check for expected
  page elements before proceeding, log a warning, and bail cleanly rather
  than crash. "Site layout changed" treated as an expected failure mode.
- A WAF blocked direct deep links into one portal's search page — worked
  around by always landing on the homepage first, then navigating in.
- Automated field extraction wasn't always trustworthy — a region field was
  found wrong at least once (a national-scope tender mis-tagged as
  single-province), leading to a policy of never blindly trusting that
  field again.
- A CRM deal's close-date field was found to have drifted to reflect the
  wrong milestone on at least one record — led to a strict single-source-
  of-truth policy for that field, no exceptions, going forward.
- Ran a disciplined build-vs-buy evaluation of "AI-assisted universal
  scraping" (cheap-LLM extraction; paid browser-render-plus-LLM) against
  hand-written per-portal scrapers — benchmarked on field coverage, latency,
  pagination handling, and cost at scale — and rejected both AI approaches
  for production, mainly on pagination reliability and cost.

**Outcomes/impact (2026-09-01, JoypalNavaneeth's own recollection):**

- **Operating cadence**: not a fire-and-forget automation — running the
  discovery routine was JoypalNavaneeth's own daily manual task. Tender volume per run
  varied ("depends on various parameters"), no fixed number.
- **Build time**: took about a month to build.
- **Before/after process comparison** (qualitative, real — deliberately no
  time estimate, see below): manual process was checking each portal
  separately, noting down each tender's relevant details by hand, then
  manually entering that into Pipedrive for the sales team to see. The
  system replaced all of that — discovery, extraction, and Pipedrive entry —
  with one run.
- **Scope boundary, important for an honest claim**: JoypalNavaneeth's role was sales
  support — the fuller manual workflow around a tender was reading into it
  deeply enough to understand requirements and prepare bid documents, not
  just finding and logging it. The tracker only ever automated
  discovery/extraction/logging; getting educated on a tender and preparing
  application documents stayed manual either way, untouched by the tool.
  Decided 2026-09-01: no quantified time-saved figure, precisely because
  splitting out just the discovery/logging portion in isolation risks
  implying the tool saved more than it did. Keep this comparison qualitative
  in any resume/case-study framing — "automated tender discovery and CRM
  logging" is accurate; "reduced tender prep time by X%" would not be.
- **Pipeline outcome**: roughly **3-4 tenders** progressed all the way
  through the pipeline to an actual bid submission. Approximate, not a
  precise count.
- **Portal count**: **5 Canadian procurement portals** monitored by the
  current system, per that system's own documentation (dated 2026-07-19) —
  BC Bid, bidsandtenders.ca, CanadaBuys, Alberta Purchasing Connection,
  SaskTenders. Caveat: this is what the system's docs claim, not something
  independently verified against that scanner's own code (which lives
  outside the reviewed codebase). Earlier generations were smaller — 3
  portals with working scrapers, then 1 — reflecting the project's own
  growth over time, not a discrepancy to worry about.
- **Tender-sourced Pipedrive deal count**: **9 of 22** tracked tenders in
  the current live tracker had a populated Pipedrive deal link, per that
  tracker's own "PipeDrive Deal URL" column, read directly from the file.
  Caveat: a snapshot as of whenever that file was last saved, not a live
  Pipedrive query — treat as "approximately 9," not an exact current count.
  Coheres with the "3-4 reached bid submission" figure above as a plausible
  funnel: 9 promoted to Pipedrive → 3-4 of those reached actual bid submission.
- **Relevance-filter pass rate**: not recoverable. Computed at runtime in
  two of three generations but only ever printed to console, never
  persisted to a file or database — genuinely gone, not just unfound.
- **Win rate / dollar value of tracked or won opportunities**: still not
  available — nothing in the old system's files captures either.
- **Adoption nuance worth keeping accurate**: uncertain whether the sales
  team ever ran the tender-discovery process themselves — in practice, tender
  handling stayed with the founder even though a sales team existed. Worth
  phrasing this precisely in any resume bullet (e.g. "fed tender-sourced
  opportunities to the sales pipeline" rather than implying the sales team
  used the tool's backend directly) — an accurate specific claim holds up
  better than an inflated general one.
- **Scale-vs-manual-effort estimate**: deliberately not produced — see the
  scope-boundary note above. Not a gap to fill in later, a decision.

**Cross-reference**: the public rebuild (generalized, no copied code) lives
at github.com/codeapplied/tender-tracking-system and is itself a
demonstrable case-study artifact of the same underlying skill — link it
alongside this narrative, but don't conflate
the two: this section is about what you actually did at Elocity, the repo
is an independent portfolio piece informed by (not copied from) that work.


