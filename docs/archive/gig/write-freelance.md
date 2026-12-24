# Freelance kinds

The Proposal letter and Platform profile branch of `/yaarjoy-navi-write`
(freelance spec, `docs/specs/2026-09-28-freelance-design.md`).
Read `docs/archive/gig/freelance.md` first. Both kinds are Sent: the Scenario method and
"What a Sent Document shows" in SKILL.md bind them. How platforms rank and show a profile is in
`docs/research/freelance-profile-structure.md`; check a platform rule
there before you rely on it.

## Positioning

The job seeker's flavour is GTM engineering, as their confirmed Viewpoints
describe it (`builder_viewpoint`): building the systems that help a
business find, understand and serve customers, then using them to test
how to grow. Cite those Viewpoints for the positioning; state them as the
job seeker's view.

- "GTM Engineer" may be the job seeker's own freelance title. It never
  sits beside an Elocity or Easy Flux entry as if that employer gave it:
  those entries carry the title on record (Claim limits on the GTM
  engineer title).
- The title is an umbrella, not a boundary. The services under it
  (enrichment, CRM cleanup and dedup, tender tracking, Python scripts)
  each stay findable through the overview, skills and portfolio, so a
  Client who needs one small part still finds the job seeker.

## Proposal letter

The text sent with one Proposal, written to one Client's problem. Step 2's
research is the Gig itself: the posting text in `gig.posting_text`, and
what the Client asks for, verbatim, as the Requirements. Open on the
Client's problem, show the one or two Facts that match it, and say what
the first step would be. Keep it short enough to read on the platform
without scrolling. Logged against the Proposal: `proposalId`.

## Platform profile

The job seeker's whole profile on one platform. Every part that makes a
claim is a part of the Document, with `field` naming it:

- written text: title, overview, each portfolio item's title, role and
  description, each employment description
- chosen fields: each employment title, company and dates, each
  education entry, languages and their levels, experience level,
  categories, skills in order

Rules:

- Start from the latest version's snapshot (`profile_version`) and account
  for every entry in it: kept, changed or dropped, with the reason.
- An entry no confirmed Fact backs is dropped. The job seeker chose not to
  ingest BHEL, Snap Inc., the Sri Chaitanya school and the IISER entry:
  drop them.
- Languages cite `applicant: ["languages"]` and come from the `profile`
  table's `languages` column in `navigator.db`. When it is empty, ask
  the job seeker for each language and level, and store their answer
  there first.
- The first ~250 characters of the overview are what search shows: who
  the job seeker helps, the problem, what they deliver, the main tools.
- A portfolio item built on a public rebuild says in its role that it is a
  rebuilt sample, not client work.
- No contact details anywhere: platforms forbid them before a contract.
- Categories and skills: what the platform's editor actually accepts is in
  `platform_profile.observed_limits`; record any limit you meet there.

Render with `renderText()`: markdown, one `## <field>` per part, kept in
`data/documents/platform_profile-<platform>_<UTC-ISO-basic>.md`. Logged
against the platform profile: `platformProfileId`.

## After logging

- **Platform profile**: once the job seeker has published it on the
  platform, capture the new version with `captureVersion(db, { source:
  "written", sentDocumentId, snapshot, reason, now })`
  (`scripts/freelance/freelance.ts`), the snapshot holding every section
  as published, then `markSent`.
- **Proposal letter**: the archived gig steps (`docs/archive/gig/gig-skill.md`) send it and moves the Proposal.
