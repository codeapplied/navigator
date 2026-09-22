# Tender Tracking System — Elocity Technologies
# Drill capture — full detail, private
# NOTE ON DIRECTION: unlike other projects in this workspace, this file was NOT
# drilled first and then synced into job-search\experience\. The drill-down
# happened directly in careers\job-search\experience\elocity\narrative.md
# (2026-08-31, pulled from an isolated architecture review during the public
# rebuild session), and is backfilled here as the source-of-truth copy for
# this workspace's mechanism. One-time reversal, noted for check_sync.py's
# SYNC_MAP and any future maintainer.

Role: Management Trainee (Sales and Marketing), Elocity Technologies (Apr 2026–Present)
This project covers: the Tender Tracking System, one of 3 sub-projects on Elocity's hardware-side sales support work (the others — Data Enrichment, Pipedrive CRM Management — not yet drilled)
Ownership: solo, real ownership (Joy's own words — not just support)

## What / why

Elocity's B2B EV-charger sales focus is Canada/US. Tenders are a real, distinct
opportunity source — government/municipal/private organizations publish
requirements, companies bid — but opportunities were spread across many
different portals with no centralized way to find them. The system replaces
the sales team manually checking each portal and hand-logging results with
one structured discovery process, feeding straight into Pipedrive's dedicated
tender pipeline.

## How it evolved — 3 generations, not built once and left alone

1. **Prototype** — general-purpose web-search/content-extraction API for
   discovery (not hand-built per-page scraping), output to CSV, a small
   SQLite-backed review app, manual CRM promotion.
2. **Fuller pipeline** — dedicated scraper per portal (mix of direct
   open-data feed downloads where available, full headless-browser
   automation where a portal was JS-rendered or WAF-protected), a
   keyword-based relevance engine (must-match list + score-boosting list +
   exclusion list + regex category tagging), SQLite with deterministic-hash
   dedup and change detection, a separate scheduler process triggering the
   worker over HTTP, a small web UI for review.
3. **Final/current generation** — deliberately pulled back from full
   automation into a human-in-the-loop governance layer: every system
   boundary (scrape→DB, DB→spreadsheet, spreadsheet→CRM) surfaces as a
   reported difference for a human to confirm, not a live write. Each shared
   field between systems has its own documented "winning side" (field-level
   authority, not one system being globally authoritative). Reconciliation
   checks run across the spreadsheet, the database, and the CRM
   independently.

## Tools

Python, SQLite, headless browser automation (JS-heavy/WAF-protected
portals), a cron-triggered worker service, formatted/validated Excel
generation, Microsoft Graph API (cloud document store — spreadsheet +
calendar sync), Pipedrive API (organization/deal creation via find-or-create
+ structured notes).

## Portals worked with

Public: BC Bid, CanadaBuys, Alberta Purchasing Connection, SaskTenders.
Private/paid aggregators: MERX, bids&tenders, Biddingo, Bonfire, SAP
Business Network/Ariba.

## Problems encountered & solved

- Portal HTML structure changes over time — scrapers check for expected page
  elements before proceeding, log a warning, and bail cleanly rather than
  crash. "Site layout changed" treated as an expected failure mode, not an
  exception.
- A WAF blocked direct deep links into one portal's search page — worked
  around by always landing on the homepage first, then navigating in.
- Automated field extraction wasn't always trustworthy — a region field was
  found wrong at least once (a national-scope tender mis-tagged as
  single-province) — led to a policy of never blindly trusting that field
  again.
- A CRM deal's close-date field was found to have drifted to reflect the
  wrong milestone on at least one record — led to a strict
  single-source-of-truth policy for that field, no exceptions.
- Ran a disciplined build-vs-buy evaluation of "AI-assisted universal
  scraping" (cheap-LLM extraction; paid browser-render-plus-LLM) against
  hand-written per-portal scrapers — benchmarked on field coverage, latency,
  pagination handling, and cost at scale — rejected both AI approaches for
  production, mainly on pagination reliability and cost.

## Outcomes / impact (Joy's own recollection, 2026-09-01)

- **Operating cadence**: not fire-and-forget — running the discovery routine
  was Joy's own daily manual task. Tender volume per run varied, no fixed
  number.
- **Build time**: about a month.
- **Before/after** (qualitative, deliberately no time-saved %): manual
  process was checking each portal separately, hand-noting each tender's
  details, then manually entering into Pipedrive. The system replaced
  discovery + extraction + Pipedrive entry with one run.
- **Scope boundary — keep any claim honest**: Joy's role was sales support.
  The fuller manual workflow around a tender — reading into it deeply enough
  to understand requirements and prepare bid documents — stayed manual
  either way, untouched by the tool. The tracker only ever automated
  discovery/extraction/logging. **Decision: no quantified time-saved
  figure** — isolating just the discovery/logging portion risks implying
  the tool saved more than it did. "Automated tender discovery and CRM
  logging" is accurate; a time/percentage-saved claim would not be.
- **Pipeline outcome**: roughly 3-4 tenders progressed all the way through
  to an actual bid submission. Approximate, not precise.
- **Portal count**: 5 Canadian procurement portals monitored by the current
  system, per that system's own documentation (dated 2026-07-19). Earlier
  generations were smaller — 3 portals with working scrapers, then 1 —
  reflecting real growth over time.
- **Tender-sourced Pipedrive deal count**: 9 of 22 tracked tenders in the
  live tracker had a populated Pipedrive deal link (read directly from the
  tracker's own column). A snapshot, not a live query — "approximately 9."
  Coheres with the 3-4-to-bid-submission figure as a plausible funnel.
- **Not recoverable**: relevance-filter pass rate (computed at runtime,
  never persisted — genuinely gone). Win rate / dollar value of tracked or
  won opportunities (never captured anywhere).
- **Adoption nuance**: uncertain whether the sales team ever ran the
  tender-discovery process themselves — in practice, tender handling stayed
  with the founder even though a sales team existed. Phrase precisely (e.g.
  "fed tender-sourced opportunities to the sales pipeline," not "the sales
  team used the tool").

## Cross-reference — public rebuild (separate artifact, not this project's media)

A generalized public rebuild (no copied code/IP) lives at
github.com/codeapplied/tender-tracking-system — itself a demonstrable
proof-of-work artifact of the same underlying skill. Link it alongside this
case study, but keep the framing distinct: this project is about what Joy
actually did at Elocity; the repo is an independent portfolio piece
*informed by*, not copied from, that work. Architecture review of the real
Elocity system informed several concrete rebuild decisions (dry-run
defaults, field authority, the relevance-filtering gap, the
local-snapshot-diff pattern, the AI-scraper build-vs-buy call) without any
code, names, or credentials crossing over.

## Open items — pending

- No win rate / dollar value figures available — not a gap to chase, genuinely never captured.
- Public rebuild repo not yet finished as of this file's writing — case study should link it once further along, and cross-check framing against the repo's own README once available.
- Media/proof-of-work plan not yet decided — same no-company-data constraint as other Elocity/Easy Flux projects applies (no screenshots of live Elocity systems/data); likely candidates are a self-made architecture/workflow diagram and/or the public rebuild repo link, not confirmed yet.
