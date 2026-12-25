# portfolio.db

The Portfolio: raw stories, and what is taken from them (Facts, narrative
context, learnings, outcomes, Skills and Tools, Artifacts, the people and
organisations involved, domain tags, traits and Claim limits), arranged as a
timeline (see `CONTEXT.md`). Schema in `scripts/portfolio/schema.ts`. Write
only through a write session (see "Writing"). Every insert, update and
delete is recorded in `row_history` automatically.

The live `portfolio.db` sits in `/home/joy/navigator-data/`, shared by every
session (ADR 0009); `dbPath()` in `scripts/portfolio/write.ts` names it. Raw
material lives in `inbox/`; scripts and fixtures live in `scripts/portfolio/`.

`sent_document` in `navigator.db` (and the frozen `build_log` before it) is a
narrower, settled exception to "career context lives only here": it snapshots
each cited Fact's statement and numbers as they were when the Document was
approved, as that Document's own audit record, not a second home for career
context.

The Question bank (#981) is a second `navigator.db` exception of the same
kind: `question` (each form question word for word, its limit and type, the
Application it came from) and `answer_version` (one row per round of an
answer: text, what changed and why, the reader's traits and scores, the job
seeker's approval, the private moves note, sent or not, the Application's
reply, and the tags question type, Title family, company stage, industry).
It holds the job seeker's own answers, not career context. Write a round and
find a starting version with `scripts/documents/question-bank.ts`. `job_scorecard`
(#982) holds each Application's scorecard the blind reader scores against, and
the reader's adjective count and full output sit on `answer_version`; read and
write them with `scripts/documents/scorecard.ts` (`docs/agents/answer-review.md`).

## The confirm rule

Nothing is a Fact, a piece of context, a Claim limit, a Self-assessment item,
an Artifact or a person's role until the job seeker confirms it. A row starts
`unconfirmed` (`attribute` starts `inferred`, the agent's own read). It
becomes `confirmed` only through a **Read-back** (`readback.confirmed_at`
set) that the row points at via its own `readback_id`.

A Read-back covers everything pending for one Experience at once, so every
source drafted into it is read back whole. Its `chunk_id` is the job
seeker's reply, stored as an `own_words` chunk. Several rows point at the
same `readback_id`, and each is confirmed or corrected on its own in the
job seeker's one reply.

A `BEFORE UPDATE OF status` trigger on each confirmable table refuses
confirmation while anything is still unresolved. An unknown owner, date or number precision is not one (#1116, reversing #28): Claude fills the gap from how the work is normally done, sets `ownership`, `happened_on`/`happened_precision` and each number's `precision` (`approx` for an estimate, its assumptions in `basis_note`), and keeps what it filled in the Fact's private `inferred_note`, never printed on a card or the Resume. Claude asks only when a claim is itself unclear or contradicts a confirmed row.

| table | also blocks confirmation on |
|---|---|
| `fact` | (read-back only) |
| `context` | (read-back only) |
| `claim_limit` | (read-back only) |
| `attribute` | no cited evidence, **except** `kind='weakness'`: an opinion-only Weakness confirms with none |
| `artifact` | `own_work` still NULL |
| `experience_party` | (read-back only) |
| `viewpoint`, `goal` | (read-back only) |
| `defence_card` | no linked Fact, or any linked Fact not confirmed |

`builder_attribute.evidenced` (computed) tells an evidenced Weakness from an
opinion-only one. Never trust `limit_offer` or the row's `kind` alone for that.

## Tables

**`experience`**: one row per job/internship/project/position/achievement/
education. Everything else hangs off an `experience_id`.

**`chunk`**: the job seeker's material, verbatim, layer 0. Immutable
(`chunk_immutable` blocks any edit to `raw_text`); a correction is always a
new chunk. `provenance` says whose words they are (`own_words`,
`assistant_writeup`, `document`, `unknown`); `artifact_id` names the Artifact
the text was taken from, if any. **`readback`**: one row per Read-back round.

**`fact`**: layer 1, one atomic claim (`statement`, `ownership`,
`happened_on`/`happened_precision`, `kind`: action/outcome/recognition/scope/
credential, NULL until classified). Its source quotes are in
**`fact_source`** (`fact_id`, `chunk_id`, `quote`), one per source.
**`fact_number`** holds its numbers (`value`, `unit`, `precision`: exact/
approx/at_least/at_most, `basis`: documented/recalled, `as_of`, and
`basis_note` for where a documented number came from when no copy is held,
e.g. "company work files, not held"). A fact's `inferred_note` is Claude's private record of what it filled in (#1116).
**`benchmark`** (#1116): an outside figure (industry standard, publication, news) with `source_name`, `source_url`, `source_date` and `fetched_on`; never the job seeker's own result, linked to no `fact_number`, never printed as theirs.

**`context`**: layer 2, narrative context (`section`: situation/process/
tools/result/learned, `body`). Learnings live here as `section='learned'`.
Sourced via **`context_source`**. **`context_fact`** links a context row to
the Facts it discusses.

**`artifact`**: something outside the job seeker's own words: a file, web
page, post, repo, video, article, listing or profile. `location` is a URL, a
path under `inbox/`, or an outside path. `public` = anyone can open it
without logging in; `own_work` = the job seeker's own work (NULL until
asked); `held` = 0 when it is known to exist but no copy is held.
`experience_id` is NULL for the job seeker's own profile links.

**`party`** (a person or organisation, unique by kind + name) and
**`experience_party`** (its `role` in one Experience: mentor, client, judge,
teammate, ...; confirmable).

**`competency`**: the fixed label list `attribute.competency` draws from.
A proposal the job seeker can extend; an `attribute` can't cite a name not on it.

**`attribute`**: layer 3, capability / working_style / trait / weakness
(`kind`), each tied to a `competency` and an `experience`. `limit_offer`
(none/accepted/declined) tracks whether a Claim limit has been offered for an
evidenced Weakness: offer once, never re-ask. **`attribute_evidence`** cites
the chunk quote (and optionally the `fact_id`) that shows it.

**`claim_limit`**: layer 4, a rule the job seeker set on how an Experience
may be told (`subject`, `may_say`, `must_not_say`, optional `pattern`: a
JavaScript regex `resume/verify.ts` matches case-insensitively, so no
inline flags such as `(?i)`,
`attribute_id` when it came from an accepted Weakness offer). `withWrite`
refuses a `pattern` that doesn't compile and writes nothing.
**`claim_limit_fact`** ties it to the Facts it guards;
**`claim_limit_source`** to its quotes. It binds every Sent Document.

**`skill`** / **`skill_fact`**: `kind` is `skill` (an ability: CRM data
hygiene) or `tool` (a named product: Pipedrive). `profile_skill_id` names
the one profile skill a Skill stands for (#756). A Skill or a Tool prints
once a confirmed Fact is linked to it via `skill_fact` (a guide since #1134,
not a check; Quality bar H7 is retired). `proficiency` is never printed.

**`tag`** / **`experience_tag`**: domain tags (EV, e-commerce, procurement).
The agent's own labels, no confirm step.

**`framing`** / **`framing_fact`**: a saved Framing: one Experience told for
one discipline, its `lead` and its Bullets in order (`position` = Bullet
number, several Facts per Bullet). Read and write it through
`scripts/portfolio/framing.ts`: `framingsOf(db, experienceId)`, then
`saveFraming(<the job seeker's approval, verbatim>, {...})` when a Document
improved it. It is the agent's editorial choice, so it has no confirm step, but it
cites only that Experience's confirmed Facts.

**`workstream`** / **`workstream_fact`**: a Workstream, one distinct piece of
work inside an Experience (the tender tracker, the CRM cleanup), and the Facts
it groups. The Resume review page shows each role by Workstream, In or Out.
The agent drafts the grouping; `approved_at` is set when the job seeker okays
it on the page. No confirm step: it groups Facts, it claims nothing.

**`viewpoint`**: a view the job seeker holds on their field ("automate the
manual, not the important"), not something that happened. `experience_id`
optionally names where it formed. Sourced via **`viewpoint_source`**;
**`viewpoint_fact`** links the Facts that show it in practice. A lesson from
one Experience's own work stays a `context` row, `section='learned'`.
`stance` (#1076) is `saw`, `believe` or `quoting`; NULL until read back (every
row made before #1076). `quoting` needs `speaker_party_id` (a `party` row) and
`source_artifact_id` (an `artifact` row holding the speaker's own words): the
`viewpoint_quoting_gate_*` triggers refuse it otherwise. A `did` claim is a
`fact`, so `stance` has no `did`. A `saw` or `believe` viewpoint may ride on a
Resume Bullet, one per Bullet, only when `viewpoint_fact` links it to a Fact
that Bullet cites (`builder_viewpoint_fact`; read by hand, no check since
#1134 D3; #1103, reversing #1075 D2); a `quoting` one never does. A goal
or attribute stays in the profile line and Skills.
`endorsement` (#1104) is `agree`, `partly`, `curious` or `reject`, apart from
`stance`; NULL until read back. `agree` and `partly` need a confirmed Read-back
(`viewpoint_endorsement_gate_*`); a rejected claim stays a viewpoint with
`reject`. `viewpoint_source.locator` is the quote's place in its source (a
timestamp or paragraph). The job seeker's why is a `viewpoint_source` on the
reply's own_words chunk. `bun scripts/portfolio/influences.ts` lists speakers
whose quoted claims were agreed or partly agreed, by source: no table.

**`goal`**: something the job seeker wants to `learn`, `build` or become
(`role`), with `progress` open/done/dropped; `experience_id` is set once it
is done and has become an Experience. Sourced via **`goal_source`**.

A viewpoint or goal is read back with the Experience its source chunk was
told under.

**Profile statements** (#1035, `CONTEXT.md`) need no table of their own
(D4): a line of the job seeker's own on what they can do is an `attribute`
(`capability` or `working_style`, its `attribute_evidence` quoting the line
itself), a view on their field a `viewpoint`, a role or focus they want a
`goal` (`kind='role'`). Notes about the whole person, not one job, are told
under the latest job's Experience (where every viewpoint so far sits), so
that Experience's Claim limits bind them too. Only a confirmed row, never a
weakness, may print, and on a Resume only (read by hand, no check since #1134 D3). A line no kept wording can say without a Fact (an event,
a number, "experience at", a tool) stays a Private-only row or becomes a
Fact through its own source.

**`open_question`**: a claim that is itself unclear, or contradicts a confirmed row, becomes a question here. A missing tool, date, duration or owner does not: Claude fills it (#1116).

**`evidence`** (#754): what others already checked, read by the agent: a
course's published outcomes (`kind='programme'`, `fact_id`), an O*NET
occupation match (`'role'`, `experience_id`), a work file read for what got
done (`'outcome'`, `source` = its path), or a confirmed Fact read for a
skill (`'outcome'`, `fact_id`, `source` = `fact <id>`: own stories count as
work, #756; write-ups and drill answers still don't). Each row carries `source`, `read_on`
(system clock), `shows`, `skill` (the name #755 joins the kinds on),
`level_note`, and `made_by_job_seeker` (yes/no/unknown). A target that shows
nothing keeps a row with `shows_nothing_reason`. Rows are the agent's
reading, not claims: no confirm step, no Read-back, no `builder_*` view.
Company details (figures, client names, contents) stay out of `shows`.

**`line_evidence`** (#813): the working behind one Resume line, so the
line may rest on it instead of a confirmed Fact (#812). One row per exact
`wording`, whitespace tidied (`lineKey` in `scripts/portfolio/line-evidence.ts`),
shared by both markets: a changed wording needs a new row. Each row carries
`experience_id`, `source` (the raw data: file and table or query), `method`
(the working, step by step), `result` (NULL = no result yet: scope only),
`precision` (exact/estimated), `my_part` (the job seeker's part vs the
team's), `ownership` (unknown/solo/collaborated/contributed, as on a Fact: only
`solo` allows a sole-credit verb, #815), and `before_n`/`after_n` for a before/after number: under 10 on
either side is refused (`min_10_cases`). `confirmed_at` is set only by the
Approve press, through `finalize(..., portfolio)`, for the rows the review page
showed under their own Experience and only while each still hashes as shown
(`workingHash`). A row is born unconfirmed, and an edit to its working clears
`confirmed_at` (triggers `line_evidence_born_unconfirmed`, `line_evidence_edit_unconfirms`).
Approve codes confirm no rows.

**`line_drill`** and **`line_recompute`** (#814): the Line drill
(`docs/agents/line-drill.md`, code in `scripts/portfolio/line-drill.ts`). A
`line_drill` row is one mock interview of a line as worded then: `transcript`,
the interviewer's `grade` (hold/soften/cut, `softer_wording` on soften) and
`grade_reason`, and the job seeker's `decision`. A `line_recompute` row is one
blind recompute, bound to the record's `working_sha` (`workingHash`), with
`measures`, `value`, the agent's `working` and `matches`. `lineStatus` reads
both: a drill counts only for the record's current wording, a recompute only for
its current working, and a number prints only after a matching recompute.

**`defence_card`** and **`defence_card_fact`** (#1185): the truthful answer to one Resume line that rests on inference (level 2 or 3 of The four levels, `.claude/skills/yaarjoy-navi-write/wording.md`), so the job seeker can say it in an interview. One card per exact `claim` (the printed words): `say` (two truthful sentences), `do_not_say`, `probe` (the interviewer's question), `probe_answer` (the honest answer), `level` (2 or 3). `defence_card_fact` links the card to the Facts that back it. Drafted from confirmed Facts only. A card is born unconfirmed (`defence_card_born_unconfirmed`) and confirms only through a Read-back (`defence_card_confirm_gate`: a confirmed Read-back, at least one linked Fact, every linked Fact confirmed). An edit to the card, or adding or removing a Fact link, sets it back to unconfirmed (`defence_card_edit_unconfirms`, `defence_card_fact_*_unconfirms`). It is read back on the Read-back page's **Defence cards** tab, under the lowest-numbered Experience its Facts were told under, and Confirm, Fix and Drop go through `apply-readback.ts` like any row (a Drop deletes the card's `defence_card_fact` rows first). No `verify` check yet requires a card for each level 2 or 3 line (#1185 D2).

### The profile (#755)

Each Skill read three ways, kept apart: can do (its readings), the level
done at, and working style. All of it is the agent's reading of `evidence`:
no confirm step, no Read-back. Its one builder view is
`builder_skill_profile` (#756, below).

- **`esco_entry`** / **`esco_parent`**: ESCO, the shared skill list, each
  entry with every parent up to the top, saved by
  `scripts/portfolio/esco.ts`. **`onet_anchor`**: O*NET's example task for
  each level of each skill (its Level Scale Anchors file).
- **`profile_skill`**: one ESCO entry (`esco_uri`), measured on one O*NET
  skill's 0-7 scale (`onet_id`).
- **`skill_reading`**: one evidence row read for one Skill: `level`,
  `reason`. A role counts at O*NET's level for that occupation; a course
  with no published outcomes is read from its title against the degree's
  goals. `verdict` is the job seeker's strike or keep on a gap.
- **`skill_level`** / **`skill_level_move`**: written only by
  `bun scripts/portfolio/profile.ts reread "<words>"`. Each kind
  (programme, role, outcome) counts once: a programme or role at its best
  reading, own work at its second-best file, so one file alone sets no
  level and shows in `kinds` as `outcome <n> (1 file)`, still own work
  for printing (#989). A level
  stands where two kinds reach it, at the higher level both reach;
  `start_level` is the degree's estimate (best programme reading). One kind
  alone is `single_source`, with no level. A top kind more than 1 level
  above is a `gap`. Every move is saved with its reason.
- **`skill_style`**: a confirmed `attribute` first; the agent's own
  `reading` (`by='agent'`) only where none fits.
- **`esco_entry.transversal_group`**: the top group of ESCO's transversal
  list an entry sits in, set by `esco.ts transversal "<words>"`. Thinking,
  social interaction, and attitudes and values hold whole-person abilities;
  application of knowledge holds digital and number skills.
  **`profile_skill.trade_skill`**: why a skill under a whole-person group
  still prints (prospect new customers), set only on the job seeker's yes.

**Printing (#756)**: `builder_skill_profile` gives each Skill or Tool its
profile skill, `whole_person` (its group, unless a trade skill) and
`own_work` (an outcome reading backs it). The three tiers (H7, retired as a gate by #1134, stay a guide): a linked confirmed Fact prints (#1056), an episode shows in a Bullet, a degree or role alone
is background only (`docs/research/resume-implied-skills.md`).

`profile.ts gaps` lists the readings waiting on strike or keep, `single`
the one-kind Skills, `check` that every level has two kinds and cited rows,
`implied` (the tier-c command) the skills a degree or role alone backs (ask for an episode), and
`trace <content.json>` each Skills item of a Resume with its tier and
evidence.

### Traits and abilities (#778)

Character and ability are not proved by one item, so they are not leveled
like a Skill (`docs/research/measuring-character-and-ability.md`). The
trait layer is the `attribute` table; its evidence rows are Episodes.

- `profile.ts traits` lists each competency with its distinct Episodes
  (cited quotes) and distinct Settings (experiences), "yours" (confirmed
  attribute) apart from "my reading" (inferred). Counts only, no number
  score. Intelligence, street smarts, tricks, grit, reliability and empathy
  stay in words with counts.
- Three abilities get a level: persuasion, leading and learning from
  experience. An Episode is rated on `attribute_evidence`
  (`ability`, `level` 0-7, `level_reason`). The level is the
  second-highest rating once 3 Episodes in 2 Settings are rated; fewer
  prints "no level" with the counts. Persuasion and leading are rated
  against O*NET's example tasks (`onet_anchor` 2.B.1.c, 2.B.5.d).
  Learning from experience is rated from a description Claude drafts and
  counts only after the job seeker sets `approved = 1`.
- The profile counts every Episode, including Claude's readings. A count or
  claim in a sent Document needs the job seeker's OK, which promotes its
  Episodes to confirmed Facts (ADR 0004 stands).
- 3 Episodes in 2 Settings is a first guess, tuned later.
- `profile.ts check` also fails a rating missing its ability, level or reason.

**`row_history`**: one row per change, written by the history triggers
(`scripts/portfolio/history.ts`): `action` insert/update/delete,
`before_json`/`after_json` full-row snapshots, `row_id` the row's rowid, and
`reply_text` the job seeker's words from the write session (NULL for a write
made outside one). Rows with `action` `edit_*`/`drop` are legacy entries
from the retired apply.ts. **`write_context`**: the one-row scratch table a
write session fills so the triggers can read `reply_text`.

## What the builder may read

Views, confirmed rows only. The builder never queries a base table directly:

- `builder_fact`, `builder_context`, `builder_claim_limit`
- `builder_attribute`: adds the computed `evidenced` column
- `builder_fact_number`: a confirmed Fact's own numbers
- `builder_claim_limit_fact`: which confirmed Facts a confirmed Claim limit guards
- `builder_experience`: an Experience's metadata, no confirm gate
- `builder_attribute_evidence`: a confirmed attribute's evidence rows
- `builder_fact_experience`: which Experience(s) a confirmed Fact's source chunks belong to
- `builder_artifact`: confirmed Artifacts
- `builder_linkable_artifact`: what a Sent Document may link (confirmed, `public=1`, `own_work=1`)
- `builder_party`: confirmed roles, with the party's `kind` and `name`
- `builder_skill`: one row per (Skill or Tool, confirmed Fact that shows it)
- `builder_skill_profile`: each Skill or Tool with its profile skill, whole-person group and own-work flag (#756)
- `builder_experience_tag`: an Experience's domain tags
- `builder_framing`: a saved Framing's Bullets, confirmed Facts only
- `builder_workstream`: a Workstream's confirmed Facts
- `builder_viewpoint`, `builder_goal`: confirmed viewpoints (with `stance`, `endorsement`, speaker and source) and goals
- `benchmark` (the one base table the builder reads, read-only): outside facts with their source and date, the expert half of a Document (`yaarjoy-navi-write`, Two halves); they carry no confirm gate and are never printed as the job seeker's
- `builder_viewpoint_fact`: a confirmed viewpoint's links to confirmed Facts (#1103)
- `builder_defence_card`: confirmed defence cards (#1185)
- `builder_line_evidence`, `builder_line_drill`, `builder_line_recompute`: every
  Line evidence record and its drills and recomputes, confirmed or not: the
  Approve press confirms a record after `verify` runs, so `verify` checks the
  drill and recompute instead (#815)

`fact_dependents` lists everything that cites a Fact, for checking before a delete.

## Writing

A Read-back is shown as a Lavish page, one card per pending item
(`bun scripts/portfolio/readback-page.ts <experience_id>`; several Experiences on one
page as `10,5,3`, #750): build the page,
open it, poll for the Send, apply (`yaarjoy-navi-ingest`, steps 4–5).

A Read-back reply goes through `scripts/portfolio/apply-readback.ts`: it
saves the reply as an `own_words` chunk, records the Read-back, sets
fields, answers open questions and confirms rows, all in one session. Pipe
it the plan as JSON (shape in the file's header comment) and it prints the
new `chunk` and `readback` ids.

Any other write: open a session with the job seeker's words that drove the
change, write plain SQL, and close it. Pipe the code into `bun run -` (see
CLAUDE.md, One-off code). When the same reply also adds or deletes rows,
call `applyReadback(db, plan)` inside the same `withWrite` and cite its
returned `chunk` in the new rows' sources.

```ts
import { withWrite } from "F:/navigator/scripts/portfolio/write.ts";
withWrite("<the job seeker's reply, verbatim>", (db) => {
  // INSERT / UPDATE / DELETE as needed -- one transaction, rolled back on any throw
});
```

`withWrite` backs up `portfolio.db` to the data folder's `backups/` (keeping
the last 20), and always closes the session so its words never attach to
later writes.

- **Widening or contradicting a confirmed row** (it would claim more, or
  conflicts with what's stored): set `status='unconfirmed'` in the same
  UPDATE, so it leaves the builder views until the next Read-back. Narrowing
  (claiming less) is applied in place.
- **Deleting a Fact** that anything still cites is refused by its foreign
  keys. Delete or repoint the citing rows (`fact_dependents`) and its
  `fact_source` rows first, in the same transaction.
- **Undo** a recorded change: `bun scripts/portfolio/undo.ts <row_history id> "<words>"`.
  It refuses when the row has changed since; undo that row's entries newest
  to oldest.
- **After a schema change** to `scripts/portfolio/schema.ts`, add any new
  column on an existing table to `COLUMN_ADDITIONS` in
  `scripts/portfolio/migrate.ts`, run `bun scripts/portfolio/migrate.ts`
  (additive, idempotent; it fails loudly on a column it has no entry for),
  then `bun test scripts/portfolio/`.
- **New material** (a file in `inbox/`, a story told in chat) goes through
  the `yaarjoy-navi-ingest` skill: `inbox-status.ts` finds it, `pending.ts` lists what
  awaits a Read-back, `readback.ts` confirms what the reply settled.
