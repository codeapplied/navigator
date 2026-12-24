---
name: yaarjoy-navi-ingest
description: Turns new career material into Portfolio drafts and confirms them in one batch Read-back, then re-reads the skill profile. Use when a file lands in inbox/, when the job seeker tells a career story or correction in chat, when past work must be recalled from memory, or when drafts are waiting on a Read-back.
---

# Ingest

Read `portfolio/portfolio.md` first. Every write goes through `withWrite` with
the job seeker's words, verbatim, as the reply.

## W3: profile upkeep, one way in

Every way career material arrives is one entry (#1258, from #1257 M9): the
job seeker tells it in chat (a story, a correction, "show resume") or drops a
file in `inbox/`. Each ends in one batch Read-back (step 4), so Facts are
saved once and every Document draws on them. Material from a `jot` card, a
Work export, a voice note or a `ref ... me` Reference comes in through the
same steps (`docs/agents/ingestion.md`, Entrances 1, 3, 6 and 7). The Base
Resume is not rebuilt on a look: only when one of its written triggers fires
(`.claude/skills/yaarjoy-navi-write/resume.md`, Rebuild prompts), and then the
job seeker decides. "Show resume" shows the current file.

This skill is the Portfolio stage of the ingestion contract
(`docs/agents/ingestion.md`): before step 1, a new `inbox/` note has its
`source:` / `origin:` header and has passed `bun scripts/ingest/check.ts`.

## 0. Header the note

You add the header, never the job seeker; a note without one is not a reason
to stop or ask. Put these two lines at the top of the note, then a blank line:

```
source: own_words | assistant-distillation | sync | document
origin: <path or URL>
```

- `source: own_words` when the text is the job seeker's own words;
  `assistant-distillation` when Claude wrote or condensed it.
- `origin: unconfirmed: <why>` when the route is not known (the grade sheet
  whose Experience nobody has said, say). Add it and go on: step 2 settles the
  Experience and provenance, and a Read-back asks what the file doesn't show.

Then run `bun scripts/ingest/check.ts <file>` as one command, nothing after
it: read the result from what it prints (`clear:` or `STOP`), never add
`echo $?` (a `$?` in the command is refused where commands are allow-listed,
#1099). Add the header with Write or Edit, not `printf` or `cp`. Done when the
note has both header lines and the check has run.

## 1. Find the sources

Run `bun scripts/portfolio/inbox-status.ts`. Every `new` or `changed` file is
a source. A story or correction the job seeker tells in chat is a source too:
its words become a chunk verbatim, provenance `own_words`.

A `parked` file waits on the issue at its line's end. Once that issue is
closed, take every line naming it out of `inbox/.parked`: the file becomes a
source, and any open question parked on it returns to the Read-back.

When the job seeker must recall work no source holds (an outcome, a
diagnosis, what they changed), follow [recall.md](recall.md): it decides
what held data may become.

Done when every source for this run is named.

## 2. Read each source whole

Settle the source's context before its content: what it is, who made it,
how, why, and whose experience it describes. Ask the job seeker whatever
the file itself doesn't show.

- Markdown or text: read the file.
- PDF: extract it first, following [pdf-sources.md](pdf-sources.md).
- Word, slides, images: use the matching document skill, or read the image.

For each source, settle two things: the Experience it belongs to (add an
`experience` row if it's new), and its provenance (the job seeker's own
words, an assistant write-up, or a document). Ask the job seeker when the
source doesn't say.

A source that retells someone else's experience as a template for the job
seeker's is a Stand-in source: follow [stand-in-sources.md](stand-in-sources.md).

A source on any topic (a URL, video, podcast, transcript, article or file the
job seeker brings because someone said something they agree with, #1104) is
read the same way, with these additions:

- **Raw first** (#1098 D5): the original transcript or full text, never a
  summary. A source the tools can't fetch (a video with no transcript, a
  login page): say so in one line and ask the job seeker to paste the
  transcript. Never summarise it from memory or from a description, and install
  nothing to fetch it without their yes (`~/.claude/CLAUDE.md`, Install
  hygiene).
- The full text lands as an `artifact` (kind `video` for a video or podcast,
  `article` or `web_page` for text) and `chunk` rows through the ingestion
  contract (`docs/agents/ingestion.md`); the speaker is a `party`.
- A topic outside one job is read back under the latest job's Experience (the
  `portfolio.md` rule for notes about the whole person, #1104 D6).

Done when every source has been read end to end, not skimmed, and each has
an Experience and a provenance.

## 3. Draft everything it holds

In one `withWrite` per source, reply = the job seeker's message that
brought it:

- the source's `artifact` row (`location`, `sha256` from `sha256File` in
  `scripts/portfolio/inbox-status.ts`, `public` only for a
  URL that opens without login), and its text as `chunk` rows with
  `artifact_id` set; split a long source by section. A `changed` file
  keeps its existing row: UPDATE its `sha256`, and draft only what the new
  version adds or changes
- a `fact` per atomic claim, with `fact_source` quote, `kind`, `ownership`
  and date. Where the source doesn't state one (a tool, date, duration, who did it), fill it from how that work is normally done, as a plain Fact (#1116): no mark on the card or Resume, what you filled kept in the Fact's private `inferred_note`. A `fact_number` per number: `~` is `approx`, `+` is `at_least`; a number from the job seeker's own data is an estimate (`approx`, assumptions in `basis_note`). An outside figure (industry standard, publication, news) goes in `benchmark` with its source link and date, never in `fact_number`
- `context` rows (situation, process, tools, result, learned) and their
  `context_fact` links; `learned` is a lesson from that Experience's own work
- `viewpoint` rows for views on the field, with `viewpoint_source` and
  `viewpoint_fact`. Someone else's claim is `stance` `quoting`, unconfirmed,
  with `speaker_party_id`, `source_artifact_id`, its verbatim `quote` and a
  `locator` (a timestamp or paragraph) on its `viewpoint_source`; leave
  `endorsement` empty: only the Read-back sets it (#1104). `goal` rows for what the job seeker wants to learn,
  build or become, with `goal_source`
- `skill` rows, `kind` skill or tool, each linked by `skill_fact` to the
  Facts that show it
- an `artifact` for every URL or file the source names
- `party` and `experience_party` for the people and organisations in it
- `tag` and `experience_tag` for its domains
- `attribute` (`inferred`) with `attribute_evidence`
- `claim_limit` drafts for any limit the job seeker states
- an `open_question` only for a claim that is itself unclear, or that
  contradicts a confirmed row; never about a tool, date, duration or who did it (#1116)

Compare every draft with the Experience's confirmed rows first. A duplicate
isn't drafted. A contradiction is an open question, never an edit.

Done when every passage of the source is accounted for: drafted, a
duplicate of a confirmed row, or not career content.

## 4. Read it back in one batch

One Read-back per Experience: it covers every source drafted into that
Experience, so each source's drafts are read back together.

Build the page: `bun scripts/portfolio/readback-page.ts <experience_id>`
writes `.lavish/readback-<id>.html`, one card per pending item of every kind
in tabs, open questions last (`~/.claude/lavish.md` for the prefix, port and
opening). A card with a `blocker` shows its question instead of Confirm. The
`parked` list stays out: each item waits on its `issue`. Open the page, tell
the job seeker, and run `lavish-axi poll` as a background job. (`pending.ts
<experience_id>` still prints the raw list.)

Wait for the Send. Nothing is confirmed before it; a card left alone carries
forward.

## 5. Apply the reply

The Send arrives as a `tracked-batch` prompt: `data.items` (card `n`, `table`,
`id`, `action` confirm / fix / drop / answer, `text`, and on a viewpoint card
`endorsement` agree / partly / curious / reject and `why`) and `data.thought`. Save
as the reply only what the job seeker picked or typed, keyed by card number
(`replyOf` in `readback-page.ts`: `3 fix: …`, `5 drop`, the thought);
never your restatements. Turn each Fix into `set` fields, and run each Drop
as code, dependents first.

Pipe the plan into `bun scripts/portfolio/apply-readback.ts`, with the
reply verbatim. It saves the reply as an `own_words` chunk, records the
Read-back, and then:

1. `set`: edit each corrected row to match their words.
2. `answers`: the open questions they answered.
3. `confirm`: every confirmed or corrected item.
4. `endorse`: each viewpoint card's `endorsement` and `why` (their words),
   after the confirm. `agree` and `partly` need that viewpoint confirmed in
   this same plan, or the write rolls back; the why is saved as a
   `viewpoint_source` on the reply chunk. A card where they picked an
   endorsement but not Confirm or Fix never reaches you: the page refuses it.

`bun scripts/portfolio/influences.ts` lists the speakers whose quoted claims
were agreed or partly agreed, by source: the "who shaped me" layer, read-only,
no table.

When the reply also adds or drops rows (a correction's `fact_source` or
`context_source` quoting the reply chunk, a dropped row with its dependents
first), write that as code: one `withWrite` that calls
`applyReadback(db, plan)` and uses its returned `chunk`.

An answer of "I don't know" leaves that item unconfirmed: leave it out of
`confirm`. When a confirm throws, the whole write rolled back: the error
names the blocked row. Rerun with that row left out, and carry it
as a question into the next Read-back. Carry every unsettled item forward
the same way, including every item the reply doesn't mention. A blanket
reply ("rest are confirmed") confirms only items with no open question
attached; ask those questions again.

Done when `pending.ts` shows only the items the reply left unsettled, and
you have listed those back to the job seeker.

## 6. Re-read the profile

The profile (`portfolio/portfolio.md`, The profile) is read again whenever
new evidence lands: an `evidence` row this run added (a course's outcomes, a
role, a work file read for what got done).

1. Read each new row for the skills it shows: one `skill_reading` per skill,
   its level on the O*NET scale of that skill's `onet_id`, set against the
   example tasks in `onet_anchor`, and a one-line reason. Anchor first: name
   the highest example task the work the row shows matches, and the next one it
   falls short of; the level sits between them, and the reason names both. Read
   generously within that span: the highest level the row honestly supports.
   A template, a plan or a one-line claim is read for the work it shows done
   (#991: two blind readers scored 128 rows about 0.6 lower than one unanchored
   pass). A skill with no `profile_skill`
   row yet: pick its ESCO entry with `bun scripts/portfolio/esco.ts search
   "<words>"`, then save it with its parents (`readTree`, then `saveTree`)
   and add the `profile_skill`, in the same `withWrite`.
2. Run `bun scripts/portfolio/profile.ts reread "<the job seeker's words>"`.
   It prints every level that moved, with its reason.
3. Run `bun scripts/portfolio/profile.ts gaps`, and put each new gap to the
   job seeker in one list: strike or keep the higher reading
   (`skill_reading.verdict`), then reread.

Traits (#778): an Episode that shows persuasion, leading or learning from experience gets its rating on `attribute_evidence` (`ability`, `level`, `level_reason`) against O*NET's example tasks; a learning description is drafted for the job seeker's approval (`approved = 1`) before it counts. `profile.ts traits` shows the counts.

Done when `profile.ts check` passes and every new gap is in front of the
job seeker.

## 7. Flag stale standing Documents

A standing Document stays public after it is sent: the LinkedIn copy, the
standalone Resume, each platform profile. A Portfolio change can leave it
stale. When this run confirmed a Skill or Tool no standing Document shows
yet, or changed a job title, a date or a Claim limit, run
`bun scripts/documents/log.ts standing`. For each LinkedIn copy and
standalone Resume it lists, read its text and tell the job seeker what it
now misses or contradicts, and offer its rewrite through
`/yaarjoy-navi-write`. Platform profiles wait for a freelance session, where
the job seeker updates them internally first (job seeker, 2026-09-29): pass
over the `platform_profile` rows here.

Done when every LinkedIn copy and standalone Resume has been checked
against this run's changes, and each stale one is named to the job seeker
with what changed.
