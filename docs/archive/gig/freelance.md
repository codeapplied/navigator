# freelance.db

The job seeker's freelance work, kept apart from job hunting (see
`CONTEXT.md` for Gig, Proposal, Client, Engagement). Schema in
`scripts/freelance/schema.ts`; read and write it through
`scripts/freelance/freelance.ts`, which checks every move. Design:
`docs/specs/2026-09-28-freelance-design.md`.

The live `freelance.db` sits in `/home/joy/navigator-data/`, shared by every session (ADR 0009); open it through `openFreelance()`.

## Tables

**`platform_profile`**: one row per platform account (Upwork: #1). Its
account-state columns (visibility, ID verification, badges, completeness,
Connects balance, `observed_limits`) are updated in place with
`updateAccountState()`; `state_read_at` says when they were last read from
the account. `first_proposal_at` is stamped by the first sent Proposal and
starts Upwork's 90-day rule: a new freelancer with no Proposal in 90 days,
or no earnings within 90 days of the first, is made private.
`account_created_on` is NULL until known.

**`profile_version`**: append-only; one row per published change, `snapshot`
holding every section as JSON. `source` `captured` = read from the live
account (version 0, captured 2026-09-28, is the baseline); `written` = a
Platform profile logged in `navigator.db`'s `sent_document`, whose id
it records. `latestVersion()` is the version live now.

**`stats_snapshot`**: weekly numbers from the platform's stats page, `raw`
keeping the whole read. Upwork shows Connects history for 90 days only, so
a snapshot is the only lasting record of it.

**`gig`**: a posted piece of freelance work; `platform` `direct` for a
request with no platform (its `url` is then `direct:<client-slug>-<date>`).
`posting_text` keeps the posting, since a Gig can be taken down.

**`proposal`**: one per Gig. Moves only through `moveProposal()`:
`prospect` → `sent` or `skipped` (with its reason) → `viewed` →
`interview` → `won`, `lost` or `no_response`. Sending stamps the profile
version live at that moment (`profile_version_id`), so outcomes can be
tied to a version.

## Not here yet

Clients and Engagements are added at the first contract (spec decision
17). The Sent Documents written for freelance work (Proposal letter,
Platform profile) are logged in `navigator.db`'s `sent_document`,
never here (ADR 0005).
