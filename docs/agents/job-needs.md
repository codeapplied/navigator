# Job-needs tally

The Base Resume's Requirement list comes only from Shares: postings the job seeker passes on, as a `post` message or a bare Job URL (`CONTEXT.md`, Share; #234). Every Share counts, skipped Jobs included. Facts are matched to the list afterwards; a need never joins it because the job seeker has done the work.

## Saving a Share

1. **Read the posting.** URL: the page in the browser (a bare Job URL is already open). Screenshot: its text, read out into `postingText`. Mention: the job seeker's own words are both `source` and the one wording.
2. **List its needs verbatim**: every stated requirement and responsibility as its own short phrase, in the posting's words (`/yaarjoy-navi-write` SKILL.md step 2). Each gets a `need`, the group it counts under: reuse a group name from `bun scripts/job-needs/job-needs.ts list` when the wording asks for the same thing, else a new short name.
3. **Save it**: pipe the Share into `bun scripts/job-needs/job-needs.ts add` (input shape in its header). A bare Job URL with an `applications` row passes its `applicationId`.
4. **Report in one line**: how many needs were saved and the Share count. At 10 Shares (`READY_AT`), show the whole list (`list`) as a chat table for the job seeker to confirm or edit, once; after that, show it whenever a Base Resume rebuild starts.

Done when the `add` command prints the Share's id.

## Fixing the grouping

When the job seeker says two needs are one, merge them with `regroup <from> <to>`. When one group holds two needs, move each stray wording with `move <wording> <to>`. Only the group changes: a saved wording is never edited.
