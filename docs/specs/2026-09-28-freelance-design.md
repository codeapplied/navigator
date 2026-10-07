# Freelance: design

Decided in a grilling session on 2026-09-28. Terms (Gig, Proposal, Client, Engagement, Proposal letter, Platform profile) are defined in `CONTEXT.md`. The one-log decision is argued in `docs/adr/0005-one-sent-document-log-across-job-hunting-and-freelance.md`. Profile research: `docs/research/freelance-profile-structure.md`.

## Why

The job seeker has a live Upwork profile and no freelance work yet. Navigator only knows job hunting: `applications` models a Job at a company, and nothing records a Gig, a Proposal or a platform profile. Freelance work should live apart from job hunting but not be cut off from it: a finished Engagement is career material for the Portfolio, and everything claimed on a platform is a public claim that obeys the same honesty rules as a Resume.

A read-only pass through the account on 2026-09-28 showed the cost of having no such check. The live profile has an Elocity employment title that breaks a Claim limit ("Sales Ops / GTM Engineer", "April 2026 – Present"), figures no confirmed Fact backs, an IISER entry that reads as an earned BS, a stale "currently completing an MBA" line, and 10 categories that don't cover CRM, sales ops or data work. The account holds 0 Connects and is not ID-verified.

## Decisions

### Place and scope
1. Freelance records live in a new `freelance/` folder beside `portfolio/`, holding exactly `freelance.db` and `freelance.md` (what is in the db, so an agent can find its way around it, as `portfolio/portfolio.md` does). Scripts live in `scripts/freelance/`. `freelance.db` is committed, like `data/navigator.db`.
2. The db grows with real work. Step 1 builds Gigs, Proposals and the platform profile record. Clients and Engagements are designed and added at the first contract; the freelance Experience in the Portfolio is added after that (decisions 17–19).
3. The job seeker starts from zero: no Proposals sent, no Clients, no earnings.

### Gigs and Proposals
4. A **Gig** row: platform (`upwork`, or `direct` for a request with no platform), URL (unique), title, the client's name as shown, budget type (`fixed` / `hourly`) with amount or range and currency, when it was posted, whether it came as an invite, and the posting's text as captured (a Gig can be taken down).
5. A **Proposal** row, one per Gig: the platform profile it went from, the profile version live when it was sent, the bid (amount and type), Connects spent, status, a skip reason, `sent_at`, `outcome_at`, notes, `created_at`, `updated_at`. Status: `prospect` → `sent` or `skipped` → `viewed` → `interview` → `won`, `lost` or `no_response`. Every outcome is recorded from the first Proposal.
6. No judgment of whether a Gig is worth a Proposal. The first goal is rapport and first contracts; judging worth comes after enough finished work and feedback show what is going right and wrong. The job seeker may still skip a Gig, with a reason.
7. A proposal playbook (what wins, at what rate, with which letter) is built later, once about 10 Proposals have outcomes.

### The platform profile record
8. **The profile**, one row per platform account, updated in place with the time it was last read from the account: platform, URL, account creation date (unknown for now; the "Welcome to Upwork" email would give it), date of the first Proposal (starts Upwork's 90-day rule: a new freelancer with no Proposal in the first 90 days, or no earnings within 90 days of the first, is made private), visibility, approval status, ID verification, badges, completeness, Connects balance, and the limits the editor actually accepted (title, overview, skills, categories), each with the date checked, since Upwork's own articles disagree on them.
9. **Versions**, append-only: each published change is a full snapshot of every section (title, overview, rate, skills in order, categories, portfolio items, employment, education, languages, experience level, hours, Project Catalog listings) as one JSON document, with the time, the reason, and the `sent_document` id of the Platform profile that produced it. One snapshot per version, not a table per section, so other platforms (Fiverr, Contra) fit without new tables.
10. **Version 0** is the profile as captured on 2026-09-28, marked as captured, not written through `/yaarjoy-navi-write` (no `sent_document`). It is the baseline and the record of what is public now.
11. **Stats snapshots**, weekly: views, invites, Proposals sent / viewed / interviews / hires, Connects balance and spent, 12-month earnings, JSS. The table is built in step 1 and filled from the first Proposal. Upwork keeps Connects history for 90 days only, so it has to be copied to be kept.

### Documents
12. Two new Sent Document kinds, `proposal_letter` and `platform_profile` (ADR 0004 applies: someone else reads them).
    - **Proposal letter**: the text sent with one Proposal; short, written to one Client's problem.
    - **Platform profile**: every part of the profile that makes a claim, the written text (title, overview, portfolio item and employment descriptions) and the chosen fields alike (employment titles and dates, education, languages, experience level, categories). Every part is checked against confirmed Facts and Claim limits.
13. One Sent Document log (ADR 0005): a `sent_document` row points at exactly one of an Application, a Proposal or a platform profile. The Proposal and the platform profile are in `freelance.db`, so `logDocument` checks those links in code; SQLite can't enforce them across databases.
14. **Flavour**: the profile is positioned as GTM engineering, built from the job seeker's confirmed Viewpoints ("building the systems that help a business find, understand and serve customers, then using them to test how to grow"; "automate the manual, not the important"; the "full-stack figure-outer"). "GTM Engineer" may be the job seeker's own freelance title. The existing Claim limits that forbid it as an Elocity or Easy Flux title stay; a narrow "Freelance title" Claim limit is added on each of those two Experiences: the freelance title may be used as the job seeker's own, and never appears beside that employer's entry in a way that suggests the employer gave it. Both are confirmed through a Read-back, in the job seeker's words: "Freelance work is my choice and i can coin GTM Engineer."
15. The title is an umbrella, not a boundary: the profile also presents the separate services (enrichment, CRM cleanup and dedup, tender tracking, Python scripts) through its overview, skills and portfolio, so a Client who needs one small part still finds the job seeker.
16. Languages are applicant details, not career context: they are stored in the `profile` table in `data/navigator.db`, given once by the job seeker, and read from there by the Platform profile. BHEL and Snap Inc. are not ingested; the rebuild drops those two employment entries, since no Fact backs them.

### Later, when real work needs it
17. **Clients and Engagements** at the first contract. An Engagement has one Client and at most one Proposal; a Proposal leads to at most one Engagement. A repeat Client gets a new Engagement with no new Proposal; a referred Client gets an Engagement with no Gig or Proposal. When an Engagement starts it records whether the Client may be named and whether the work may be shown; each "no" becomes a Claim limit when the story is ingested.
18. **The freelance Experience** (a new Experience kind, `freelance`, one umbrella Experience that each Engagement adds Facts to; a large Client can be promoted to its own Experience) is created when the profile's flavour is set and the first Engagement closes, with a title confirmed at that Read-back.
19. **Engagement stories** go through `/yaarjoy-navi-ingest` at close, the Client's public review kept as recognition; an Engagement longer than a month also takes updates along the way, read back at close.

### Routing
20. A message that is an `upwork.com/jobs/...` URL (other platforms added as the job seeker joins them), or `gig <url>` for a direct request, is a Gig, never a Job. It goes to the `yaarjoy-navi-gig` skill.

## Step 1: what gets built

1. `scripts/freelance/`: the `freelance.db` schema (Gig, Proposal, platform profile, profile version, stats snapshot), an idempotent init/migrate that backs up to `data/backups/` first, and helpers to record a Gig, move a Proposal's status, capture a profile version, update the profile's account state and record a stats snapshot. Timestamps are UTC ISO read from the clock at write time. Tests with `bun test`.
2. `freelance/freelance.md`, and `freelance.db` created with the Upwork profile row and version 0 (decision 10), captured from the account.
3. `data/navigator.db`: `sent_document` rebuilt so `application_id` is optional, with `proposal_id` and `platform_profile_id` and a check that exactly one of the three is set, and the kind list extended with `proposal_letter` and `platform_profile`; `profile` gains a languages column. `logDocument` and `resume/document.ts` learn the two kinds and check the freelance links.
4. `/yaarjoy-navi-write`: step 1 settles what the Document is logged against (Application, Proposal or platform profile); a freelance branch holds the Proposal letter and Platform profile rules (decisions 12, 14–16), including saving a new profile version when a Platform profile is published.
5. The `yaarjoy-navi-gig` skill: open the Gig in the Playwright browser, record the Gig and a `prospect` Proposal, draft the Proposal letter through `/yaarjoy-navi-write`, submit only on the job seeker's go-ahead, then stamp `sent`, the Connects spent and the live profile version; later status moves on the job seeker's word.
6. The two Claim limit changes in decision 14, through a Read-back.
7. `CLAUDE.md`: `freelance/` in the folder structure, and the Gig routing (decision 20) beside the Job and Reference routing.

## Not in step 1

- **Step 2, the profile rebuild** through `/yaarjoy-navi-write` as a Platform profile: fixes the Elocity entry, the IIT Madras degree entries, the stale MBA line and the categories; drops the BHEL and Snap Inc. employment entries and the Sri Chaitanya Techno School and IISER education entries.
- **Step 3, first Proposals**: needs Connects (0 today).
