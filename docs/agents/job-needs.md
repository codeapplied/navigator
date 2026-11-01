# Job-needs tally

The Base Resume's Requirement list comes only from Shares: postings the job seeker passes on, as a `post` message or a bare Job URL (`CONTEXT.md`, Share; #234). Every Share counts, skipped Jobs included. Facts are matched to the list afterwards; a need never joins it because the job seeker has done the work.

## Saving a Share

1. **Read the posting.** URL: the page in the browser (a bare Job URL is already open). Screenshot: its text, read out into `postingText`. Mention: the job seeker's own words are both `source` and the one wording.
2. **List its needs verbatim**: every stated requirement and responsibility as its own short phrase, in the posting's words (`/yaarjoy-navi-write` SKILL.md step 2). Each gets a `need`, the group it counts under: reuse a group name from `bun scripts/job-needs/job-needs.ts list` when the wording asks for the same thing, else a new short name.
3. **Save it**: pipe the Share into `bun scripts/job-needs/job-needs.ts add` (input shape in its header). A bare Job URL with an `applications` row passes its `applicationId`.
4. **Report in one line**: how many needs were saved and the Share count. At 10 Shares (`READY_AT`), show the whole list (`list`) as a chat table for the job seeker to confirm or edit, once; after that, show it whenever a Base Resume rebuild starts.

Done when the `add` command prints the Share's id.

## Still-open check (#688)

After the Share is saved and before the Fit check (`.claude/skills/yaarjoy-navi-write/resume.md`, Fit check, step 0), check the posting still takes applications:

1. `bun scripts/job-needs/liveness.ts <url>` asks the site's feed (Greenhouse, Lever, Ashby, Workday). It prints `open`, `closed` or `unknown` with an evidence line.
2. `unknown`, whether `via: none` (no feed; Breezy, Keka, custom pages) or a failed feed: read the page in the laptop Chrome (`yaarjoy-navi-browser`) and pipe its text into `bun scripts/job-needs/liveness.ts <url> --page`.
3. `closed`: show the evidence to the job seeker; skip the Job with a `skip_reason` only on their ok. The Share stays saved and counts (#234).
4. Still `unknown`: the Fit check goes ahead with a "couldn't confirm open" line.

An open posting then goes through the deal-breaker rules (`docs/agents/deal-breakers.md`, #689) before the Fit check.

The closed-phrase list is adapted from career-ops `check-liveness.mjs` (MIT, santifer/career-ops).

## Fixing the grouping

When the job seeker says two needs are one, merge them with `regroup <from> <to>`. When one group holds two needs, move each stray wording with `move <wording> <to>`. Only the group changes: a saved wording is never edited.
