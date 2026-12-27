---
name: yaarjoy-navi-write
description: Writes any Document from the Portfolio (Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study, Proposal letter, Platform profile, Story card, Gap report) and logs every Sent one. Use when asked for any of these, for a Job, a Gig or standalone, or when an application form or a freelance profile needs text written.
---

# Write

`/yaarjoy-navi-write <kind> [job]`. Read `portfolio/portfolio.md` first. Read the
Portfolio through `builder_*` views only: a base table can hand back
unconfirmed or dropped rows. Query fresh every run, since the Portfolio may
have changed since you last read it.

## Kinds

| kind | Sent or Private | format | kept in |
|---|---|---|---|
| `resume` | Sent | PDF, one or two pages | `data/resumes/current/`, via `finalize()` ([resume.md](resume.md)) |
| `cover_letter` | Sent | PDF for an upload; plain text for a text box | PDF: `data/documents/`, via `compileLetter()` + `keep()`; text: the log |
| `form_answer` | Sent | plain text | the log |
| `outreach_message` | Sent | plain text | the log |
| `linkedin_copy` | Sent | plain text | the log |
| `case_study` | Sent | markdown | `data/documents/` |
| `proposal_letter` | Sent | plain text | the log ([freelance.md](../../../docs/archive/gig/write-freelance.md)) |
| `platform_profile` | Sent | markdown, one heading per profile field | `data/documents/` ([freelance.md](../../../docs/archive/gig/write-freelance.md)) |
| `booking_page` | Sent | rich text typed into the booking page editor | the log, on the standing "Booking page" Application ([booking-page.md](booking-page.md)) |
| `story_card` | Private | markdown | `data/documents/` |
| `gap_report` | Private | markdown | `data/documents/` |

A file under `data/documents/` is named
`<kind>-<company-slug>_<UTC-ISO-basic>.<pdf|md>`. `<UTC-ISO-basic>` is
`YYYYMMDDTHHMMSSZ` from the system clock at write time. A kind not listed
here is Sent when anyone but the job seeker could read it (ADR 0004).
Text moved from a Private Document into a Sent one takes on the Sent rules.

A Story card tells one Experience in full for interview preparation,
including what went wrong and what was learned. A Gap report lists each Gap
for a Job: the Requirement, why no Fact supports it, and the nearest adjacent
Fact.

## 1. Settle what it's logged against

A Sent Document is logged against exactly one of these (ADR 0005). Find it,
or create it now:

- **Proposal letter**: its Proposal in `freelance.db`, opened by
  the archived gig skill (`docs/archive/gig/`).
- **Platform profile**: the platform's `platform_profile` row in
  `freelance.db`.
- Every other kind: an Application in `navigator.db`, as below.

- **For a Job**: that Job's Application. Not applied yet: status `prospect`.
- **Outreach or a letter with no Job**: status `prospect`, the company,
  `job_title` naming the approach ("Outreach: Head of Growth"), and `job_url`
  set to the careers page when known.
- **LinkedIn copy, the Base Resume or the booking page description**: `standingApplication(db,
  "linkedin" | "standalone_resume" | "booking_page", <now>)` (`scripts/documents/log.ts`;
  the booking page: `docs/agents/people-outreach.md`, The booking page).

A Private Document needs none.

An Outreach message to anyone (a company's hiring people about a Job, or a
practitioner for a career call) also follows `docs/agents/people-outreach.md`:
who to write to, connect first, address grade, follow-up, logging, and the job
seeker's rules for the text.

Done when you hold the Application, Proposal or platform profile id, or the
Document is Private.

## 2. Brief, then research the Job

**The brief** (#1106): before drafting any output (every kind above, and
speeches, videos, articles, client talks), fix three lines:
- **Who** is on the other side: a hirer, a client, an audience, a reader.
- **What** it is about: the subject, and what they should be able to do or
  believe after.
- **Where** it appears: the channel (a form, an inbox, a LinkedIn video, a
  stage, a page), which sets length, formality and spoken or written.

Draft the three lines yourself from what you already know (the Job, the
Application, the ask) and show them for correction. Ask only the line you can't
fill, alone in its own message. For a Job, the research below feeds them: who
is the hiring pipeline, what it is likely optimizing for, where the Document
lands (an ATS field, a recruiter's inbox). The hirer is one case of "who", not
the default.

The brief decides what the piece holds: which confirmed `viewpoints` and
Facts fit this reader and place, and the register (step 6, Voice). In any
kind but a Resume (a Resume never carries a `quoting` viewpoint,
[resume.md](resume.md), #1103), a `quoting` viewpoint is told by its endorsement: `agree` as "X says…, and I
agree"; `partly` as partial agreement, naming what you'd drop; `curious` or
`reject` never as the job seeker's view, and an empty endorsement (not yet
read back) is not used. Done when the three lines are written down for the
show-it message (step 8); they live there, with no new storage.

A Job never gets its own Resume: it gets the Base Resume after a Fit check
([resume.md](resume.md), ADR 0006), which needs only the Requirement list
below. For any other Document aimed at a Job or a company, first dispatch
parallel research on two questions:
- what the company does, and how a role like this one is likely screened
- what wins for this function and seniority: structure, tone, and what a
  screener scans for first

Cross-check each question against at least two independent sources. One
source's framing repeated back isn't research.

Then list the posting's Requirements verbatim: every stated requirement and
responsibility as its own short phrase. A paraphrase of the audience ("an
outbound sales role") can't be mapped against Facts.

Done when you can say in your own words what this hiring pipeline is likely
optimizing for, and every requirement line of the posting is its own item.
A Base Resume or LinkedIn copy has no posting. Its Requirement list is the
job-needs tally's "On the list" section (`bun scripts/job-needs/job-needs.ts
list`; what it counts: `docs/agents/job-needs.md`), shown to the job seeker
to confirm or edit. Under 10 Shares there is no list yet: the current base
stays. A Proposal letter or Platform
profile follows [freelance.md](../../../docs/archive/gig/write-freelance.md) instead.

## 3. Read what's been learned

Read `learnedEntries("docs/fit-playbook.md")` (`scripts/fit-playbook/playbook.ts`).
Each entry is a pattern the job seeker confirmed from real outcomes. Let the
entries that bear on this Job steer step 5's Framing choice. Observations
and candidate patterns steer nothing.

Done when every Learned entry has been read, and you've noted which ones
bear on this Job.

## 4. Survey the whole Portfolio

Run `citationChecklist(db)`, then `groupBySection()` on its result
(`resume/citation-checklist.ts`). They lay every confirmed Experience out under
the Section its `experience.kind` maps to:

| kind | Section |
|---|---|
| `job`, `internship` | Experience |
| `project` | Projects and Papers |
| `education` | Education |
| `position`, `achievement` | Leadership & Activities |

Summary, Skills and Certifications sit outside this table.
`builder_skill` lists each Skill (an ability: CRM data hygiene) and Tool (a
named product: Pipedrive) with the confirmed Fact that shows it;
`builder_skill_profile` gives each one's profile skill and tier (a guide
for the Skills line, not a gate, #1134). The profile drives the Skills line: `bun scripts/portfolio/profile.ts
candidates` lists each skill own work backs that no Skill names yet; propose
a Skill for each (in the target postings' words), linked to the confirmed
Fact that shows it; or show a whole-person one through Bullets. Before
declining any keyword a posting or a review tool lists, bring outside knowledge
of its job family (#1066's family step, now part of the Scenario method): map it
to the confirmed Facts of that family and offer scenarios of how the work went,
in one Read-back; a keyword is Gap or "stays off" only after that finds nothing. For a Gap report, also run `bun scripts/portfolio/profile.ts implied`:
a skill there is background only (tier c), so it is no Gap, and its line asks the job seeker
for an episode that would show it. Also read
`builder_attribute` in full, the learnings (`builder_context`,
`section='learned'`), `builder_viewpoint`, `builder_goal`,
`builder_linkable_artifact` and the read-only `benchmark` table (named in `portfolio.md`, What the builder may read; outside facts with their source and
date: the expert's half, [Two halves](#two-halves)).

Done when:
- all four Sections have been read (an empty one is a seen-and-decided
  omission)
- `builder_skill`, `builder_viewpoint` and `builder_goal` have been read
- every confirmed `experience_id` and `attribute_id` has been read in this
  run
- for a Resume, every Experience and Skill read here will get its verdict
  in step 9's Section survey, the record that this survey happened

## 5. Map the Requirements, choose the Framings

Judge each Requirement against the whole survey, not just the Experiences
you already lean toward. Read for what a Fact demonstrates, not shared
vocabulary. Each Requirement comes out as one of:

- **direct**: real substance backs it.
- **adjacent**: related, but not a strong match.
- **translated** (ADR 0001): the Requirement names a tool, credential or
  method the job seeker hasn't used. Name the concrete task, decision or
  output it screens for. If a Fact demonstrates that same task in specifics,
  it resolves the Requirement. A shared category label alone ("both are
  CRMs") does not. The structural-match test is the only bound on how far
  the wording can shift.
- **Gap**: no Fact supports it at its literal wording or a valid
  translation.

Once a Requirement resolves, sweep the survey bottom-up for every other
confirmed Fact in the same underlying category. A single strong match
(Pipedrive for "CRM") is often the entry to a cluster of related work
(enrichment via Hunter or Clay, outreach tooling) that survives the coherence
rule in [wording.md](wording.md) even though no Requirement named it. When two
Facts support the same Requirement, prefer the one that needs fewer caveats
to state safely.

**Role KPIs first** (#1015): read the scorecard of the target's title family
in `docs/role-scorecards/` (a Job: its `applications.title_family`; the Base
Resume or LinkedIn copy: every family its Requirement list's postings come
from). Each Bullet (each part, for a kind without Bullets) answers one K
row, and leads with the highest rung of the proof ladder its confirmed Facts
reach. A K row the work touches with no outcome Fact behind it is a missing
result: put it to the job seeker as a recall (`/yaarjoy-navi-ingest`,
recall.md, pick-lists). Until the recalled Fact is confirmed in its
Read-back, that K row counts as a Gap; once it is, read the survey again
(step 4) and write the Bullet from it.

Then choose the Framings, one Experience at a time
(`scripts/portfolio/framing.ts`). `framingsOf(db, experienceId)` lists that
Experience's saved Framings, each with its discipline, lead and Bullet order.
Saved discipline names differ from Experience to Experience ("Business
development" on one, "Business development and sales" on another), so pick
the closest one per Experience rather than one name for the whole Document.
Start from it, and adjust it by the mapping and by step 3's Learned entries.
Start a new discipline only when none of that Experience's fits, named as a
specific phrase ("Sales / revenue operations"), not an umbrella
("business"). `disciplines(db)` lists every name in use.

Done when:
- every Requirement is direct, adjacent (with its Fact), translated
  (Requirement → category → Fact → literal substitute) or a Gap, with its
  Facts, as the list step 9 logs as the Requirement map
- every Bullet names its K row and proof rung, and every K row the work
  touches without an outcome Fact has its recalled Fact confirmed, or stays
  a Gap
- every Experience you'll use has a Framing

## 6. Write

A Resume follows [resume.md](resume.md). A Form answer follows
[form-answer.md](form-answer.md): scorecard first, rounds with the blind reader,
motivation lines confirmed "true for me", a moves note per round. Every other kind is a
`DocumentContent` (`resume/document.ts`): a `heading`, a `signoff`, and
`parts`. Each part is one paragraph or sentence group, carrying what it
rests on:

- `facts`: the confirmed Facts its claims cite.
- `learned`: confirmed learnings, for Sent Documents other than a Resume
  when relevant, and for Private ones.
- `viewpoints`: confirmed views on their field, stated as their view ("what
  GTM engineering means to me"), any kind; the brief picks which fit, and a
  `quoting` one follows its endorsement (step 2).
- `goals`: confirmed goals, stated as intent only ("what I want to learn
  next"), never as done, any kind.
- `attributes`: Self-assessment items, Private only. A Resume's Profile
  statements are the exception (resume.md, `summary` and `skills`).
- `words`: motivation, as the job seeker's own words verbatim. When a Sent
  Document needs motivation you don't have in their words or a goal, ask
  them for it.
- `link`: a `builder_linkable_artifact` location.
- `applicant`: applicant details it restates, by `profile` column
  (`APPLICANT_FIELDS` in `resume/document.ts`: languages).
- `field`: a Platform profile's field this part fills.

**Voice** (#1105): before wording any output (every kind above, and speeches,
videos and articles), read `portfolio/voice.md`, the job seeker's approved voice
guide. Pick the register: `written` for typed text, `spoken` for anything
read aloud; the guide holds no spoken numbers until voice notes arrive, so say
so and use `written`. Word by its "What to do" rules, with its exemplar chunks
beside you. Done when the show-it message (step 8) names the register and the
exemplar chunk ids used.

**Inferred fills** (#1334, #1325 D6): any text you fill in between the job
seeker's words and the Facts (a gap's likely version, a detail, a number, a
scope, a motivation) is labelled `inferred`, with its reasoning, and stays out
of every Document, every kind, until the job seeker confirms it in a Read-back
(`yaarjoy-navi-ingest`). Once confirmed, cite the new Facts; it is then a Fact,
no longer inferred. An unconfirmed fill may appear only in a Suggestion, a
show-it note or a question, marked `inferred`, never in a part, a Form answer
round, a Resume line or a message to send. Resume Suggestions already work
this way ([resume.md](resume.md), `source`); this is the same rule for every
kind. The writing eval (`docs/agents/writing-eval.md`) flags a draft that prints a
fill you list as unconfirmed (`--unconfirmed <file>`): it cannot know a fill
itself, so list every `inferred` fill when you run it.

Every Sent Document follows [wording.md](wording.md). A Gap is written only
in a Gap report. Work out each claim by the [Scenario method](#scenario-method)
below, and check each part against "What a Sent Document shows".

Done when every claim rests on a scenario the job seeker picked, or on a Fact
already on record, and every part passes "What a Sent Document shows".

## 7. Render and verify

- **Resume**: [resume.md](resume.md) (compile, cut, verify, review against
  the [Quality bar](quality-bar.md)).
- **Cover letter PDF**: `compileLetter(doc, person, draftsFolder(target), name)` (`scripts/data-dir.ts`),
  with `person` built as in [resume.md](resume.md).
- **Where Drafts live** (#774): every Document kind's Draft, and a Resume's
  outcomes file, sits in the shared data folder, `/home/joy/navigator-data/drafts/issue-<n>/`
  for a chat on issue `n`, `job-<application id>/` for a Job's Documents. A chat
  ending or its worktree being removed cannot delete it, and that copy is the one
  that counts. Finalize and a send remove only that Draft's files (`markSent`'s `draft`
  option names it when its name differs from the sent file's); other unsent
  Drafts stay, and the data repo's history keeps what was removed.
- **Anything else**: `renderText(doc)`. Save `doc` as
  `<drafts folder>/<name>.json`; a markdown kind's text becomes its
  file at step 9.

Then run `bun resume/verify.ts <content.json> [the PDF]`. It reports and never
blocks. It checks only what gets a page rejected by sight or parser (page count,
layout, parse, links, line lengths, pattern Claim limits), never a claim's truth
(#1134). Read every finding, then fix the Document or accept the finding and
write down why. Read the prose Claim limits for the Experiences you cite from
`builder_claim_limit` yourself before any Draft is shown.

Done when every finding is fixed, or has a written resolution.
Proof: run `verify` with its full output, never through `head` or `tail`, and
read it to its last line (a cut-off once hid two number findings, #1163); an
empty output, an error or any other shape: stop and ask.

## 8. Show it and wait

Show the job seeker the Document, with:
- for a file (PDF or markdown), always do both: send it with `SendUserFile` and include its absolute repo path in chat
- for plain text output, paste the text in chat
- the Gaps left open
- the Requirement translations
- the scenarios offered and the one the job seeker picked for each open claim
- the findings you accepted
- the brief (step 2): who, what, where, beside the voice register line
- the voice register and the exemplar chunk ids used (step 6, Voice)
- **what the expert half added** ([Two halves](#two-halves)): each outside fact with its source and date, and each thing added that the job seeker did not ask for, one line each with why
- for a Resume: everything above goes on the review page, not in chat
  (once a chat table stood in for it, #1163). Proof: `ls -l` on the page file
  `review-page.ts` wrote shows it exists and is not empty, and the page is open
  in Lavish; a missing or empty file, or an error: stop and ask
  ([resume.md](resume.md), Review), with the missing results as questions
  for a recall session (`/yaarjoy-navi-ingest`, recall.md), any items W5 rejected ([resume.md](resume.md), Build rules), and the cold
  reviewer's read when it ran

Wait for their approval. A correction sends you back to step 6; a correction
to the brief sends you back to step 2. A Resume correction that touches a claim
runs the **Sweep** (below) before step 6.

### Sweep (Resume only, #1168)

A critique names a flaw on one printed line; the same flaw can sit in rows the
Resume doesn't show, and a stronger Fact can sit unused. The Sweep is the same
correction, read against the stored data, so one fix is not made while its
twins stay. Other kinds skip it.

**Enters** from a Resume correction, typed in chat or sent from the review page
(a Comment on a Changes card, an item in Your list), when it touches a claim: a
number, who did it, scope, a tool, verb strength. A typo or layout fix skips it;
say "Sweep: skipped, <why>" in the reply.

1. **Start from raw rows**: the line's Fact ids in `portfolio.db` as stored
   (base tables, the flaw may hide in an unconfirmed row), and the `inbox/`
   files they came from. Read them whole, not the printed line. Also read the
   line's **Line evidence** record: `loadLineEvidence(db).get(lineKey(<line>))`
   (exact wording only), with its `source`, `result`, `ownership`,
   `confirmed_at` and `lineStatus(db, record).recompute`
   (`lineStatus` is in `scripts/portfolio/line-drill.ts`; `loadLineEvidence` and
   `lineKey` are in `scripts/portfolio/line-evidence.ts`).
2. **Job A, the same flaw elsewhere**: `fact_dependents` for each Fact on the
   line, then a search of Facts, Experiences, Workstreams, Attributes,
   Viewpoints, `line_evidence` (every record's `wording`, `result`, `source`)
   and `inbox/` by the corrected number, noun, tool and wording. The wording
   search is how a number printed in a different line finds its record, since
   `lineKey` matches whole lines. Read rows not on the Resume first: they are
   the ones the job seeker cannot see.
   - **A number's Line evidence comes first.** Before a number is called "no
     Fact", search `line_evidence` for it. A hit is **keep**, with the record's
     id, when the record is confirmed (`confirmed_at` set), its `lineStatus`
     recompute `matches` (a blind recompute of its current working), and the
     printed claim is the record's own (same number, same measure). A hit that
     is unconfirmed, has no matching recompute, or words the claim differently
     is **ask**: new wording needs a new recompute (`docs/agents/line-drill.md`).
3. **Job B, a stronger or fuller Fact**: `citationChecklist(db)` for the
   Experience's confirmed Facts, `bun scripts/portfolio/profile.ts candidates`
   for a skill own work backs and no Skill names. Offer only a confirmed
   Fact, with its source (Fact id, inbox file). An unconfirmed row waits for a
   Read-back (`yaarjoy-navi-ingest`).
4. **A changed number** goes to `yaarjoy-navi-blind-recompute` (Sonnet, the
   file path and what the number measures, `docs/agents/line-drill.md`); the
   answer is compared with the line before the row is written.
5. **One sweep table**, in chat (it answers a correction, so it is not part of
   step 8's review-page list), beside the correction's reply: one row per Fact
   on the line and per hit found (a hit that covers several Facts of one kind
   may share a row, counted as one hit), columns *row* (Fact id, Line evidence
   id written `LE<id>`, or file), *on
   the Resume or hidden*, *found*, *verdict change*, *keep or ask*, *reason*.
   Nothing in the draft or in storage changes until the job seeker answers it.

Done when every Fact on the line, the line's Line evidence record and every hit
from steps 2 and 3 (Line evidence hits included) has a row, and the table is
answered. Proof: count the rows needed, N (Facts on the line, Line evidence
records and other hits), and save the table as `<drafts folder>/sweep.md`;
`grep -c '^| ' <that file>` must print N+1 for one table (the header counts).
Then write the job seeker's answer into each *ask* cell; `grep -c '| ask |'
<that file>` must print 0 before step 6. Any other count, an empty output or an
error: stop and ask. Then go to step 6 with the answers.

## 9. On approval: save, log, send

Use the approval reply, verbatim, as the words for every write.

1. **Framings**: for each Experience whose lead or Bullet order this
   Document improved, run `saveFraming(<reply>, { experienceId, discipline,
   lead, bullets })`, where `bullets` holds each Bullet's Fact ids in order.
   Use the exact discipline name you started from, so the saved Framing is
   improved in place rather than copied.
2. **File**:
   - Resume: `finalize()` ([resume.md](resume.md)).
   - Cover letter PDF: `keep(result, "data/documents/<name>.pdf")`.
   - Markdown kind: write the rendered text to `data/documents/<name>.md`.
3. **Log** (Sent only): `logDocument(openNavigator(), {...})`
   (`scripts/documents/log.ts`) with:
   - `createdAt` now, and step 1's `applicationId`, `proposalId` or
     `platformProfileId`
   - `body` (the text as sent: `renderText()`, or `readPdf(path).text`),
     `content`, and `path` for a file
   - `factsSnapshot(<portfolio db>, factIdsOf(content))`
   - the Framings used, with their ids
   - every remaining finding with its resolution
   - the Gaps left open, each translation, and each scenario picked
   - for a Resume, `sectionSurvey(<portfolio db>, verdicts)`: one verdict
     per Section (step 4's four, plus Skills and Tools by `builder_skill`
     id), each listing the ids used and each id left out with its reason
     (Gap, too thin, superseded by a stronger Fact, no trait or outlier
     path) and the Fact ids that drove the call. A Section with nothing in
     it gets an empty verdict.
   - for a Resume, `requirementMap`: step 5's whole mapping, one
     `{ requirement, verdict, facts }` per Requirement (`direct`,
     `adjacent`, `translated` or `gap`, a Gap with no Facts)
   - for a Resume, `reviewChoices`: one `{ workstreamId, label, status,
     reason, who, facts }` per Out Workstream and per In the job seeker
     chose, from the review page; `who` is `job seeker`, `rule` or `Claude`
   - `supersedesId` when this replaces an earlier version for the same
     Application, Proposal or platform profile

   A Private Document is not logged. A freelance kind then follows
   [freelance.md](../../../docs/archive/gig/write-freelance.md)'s "After logging".
4. Commit the file, if any. The database writes need no commit (CLAUDE.md,
   "Live databases").

**Applying**: fill the form from this chat in its
own tab (`yaarjoy-navi-browser`, Filling a page), from the approved
answers and the `profile` columns. Read every field back from the page;
the upload and Submit each wait for the job seeker's go in chat; after
Submit, read the site's confirmation, and its time is the `<now>` below.

When the job seeker gives the go-ahead to Submit or Send, and it's done,
record the send in the same step, with one `<now>` for every write:
- run `markSent(db, <id>, <now>)` for every Document logged on this
  Application that went out with it
- record the Base Resume, when it went too, with `sendBase()` after its Fit
  check ([resume.md](resume.md))
- if the Application was `prospect` and this was the application itself,
  set its status to `applied` and its `applied_at` to `<now>`
- **B7. Each Application records its title family** (moved unchanged from
  the Quality bar, #1045; research B7, the job seeker, 2026-10-08, #83): the
  row has `title_family` (GTM engineering / RevOps, or Founder's Office /
  BizOps) before it is `applied`, so `/yaarjoy-navi-log-outcome` can compare
  screening by family. The Cover letter, Form answers and Outreach message
  carry the posting's own title and top Requirements (ADR 0006).

An Application set to `applied` with no Document marked sent on it is a
send left unrecorded: find what went out and record it before moving on.

Done when a Sent Document has its `sent_document` row, or a Private
Document has its file.

## Two halves

Every Document, and every message, page or answer written for the job seeker (Resume, outreach, replies, LinkedIn, booking pages, forms, interviews, and any kind not named here), is two halves joined. The job seeker, 2026-12-25: "I gave my information and i keep adding to the knowledge base about me and my experience. The other half which an expert would do that i am not mentioning here should be done by you. filling between the stories. being me as but at an expert and advanced level".

| Half | What it holds | Where it comes from | Rule |
|---|---|---|---|
| The job seeker's | what they did, owned, learned, want: Facts, claims, viewpoints, goals, their words | the Portfolio (`builder_*` views), confirmed by Read-back | never printed past what a confirmed Fact or a picked scenario holds |
| The expert's | what an expert in their seat would bring: public facts (rankings, accreditations, company and market data), how the field works, the reader's context, structure and framing, and what the job seeker did not ask for | `benchmark` rows, research with sources, outside knowledge ([Scenario method](#scenario-method), step 1) | a public fact carries its source and date (a `benchmark` row when it will be reused); never written as the job seeker's own result; a claim about the job seeker still needs their pick |

- **Fill between the stories:** join the Facts with the context a reader needs (why it mattered, what is usual for that role, company stage and year), so the piece reads as one account, not a list.
- **Be the advanced version of them:** decide what an expert would add that was not asked for (a signal, a structure, a guardrail, a missing step), add it, and name it in the show-it message (step 8) with its reason. An addition is still bound by [What a Sent Document shows](#what-a-sent-document-shows) and the Scenario method: no self-assessment, link or claim about the job seeker past a confirmed Fact or a pick. The job seeker keeps the final word.
- **Outside facts are not Read-back material:** a fact anyone can check (a school's rank, an accreditation) is a `benchmark` row with its source and date, not a Fact for the job seeker to confirm (2026-12-25: NIRF moved to `benchmark`).

## Scenario method

Replaces the Honesty rules (#1134, ADR 0011). The job seeker, 2026-12-07:
"if i am prompting and instructing something and sharing information with you,
thats me being honest", and "you should not limit your knowledge to what i said
... its about you doing the heavy lifting". What the job seeker shares is true by
default; Claude is not capped at it. Binds every kind.

1. **Bring outside knowledge.** For each piece of work a line may claim, use what
   you know of how such work is done: the tools, the usual steps, the usual scale
   and results for that role, company stage and year. Read the Portfolio's Facts,
   raw files and the posting too, but they are inputs, not a ceiling.
2. **Simulate 3 or 4 scenarios** of how the work most likely went: each one a
   short, concrete version (what was set up, how, with what result), each
   different on the point a reader would probe. A figure inside a scenario is an
   estimate from the data and the knowledge above; show how it is reasoned.
3. **The job seeker picks the exact one,** or corrects it. One Read-back, all the
   open work in it, scenarios as lettered options.
4. **The pick is the record.** Save it as a confirmed Fact (`yaarjoy-navi-ingest`),
   in the job seeker's reply as the words. A line prints from the pick.
5. **A scenario the job seeker has not picked never prints as fact.** This is the
   confirmation step, not a limit on what Claude may know or propose. An
   unpicked scenario may sit in the Read-back, a Gap report or a Story card
   marked as a scenario.

Every bullet opens on its action verb (#1166, reversing #1134 D2's "no fixed
bullet pattern and no mechanical verb rule"; the choice of which verb stays
Claude's, `wording.md`, Which verb leads). A shared outcome may open
two bullets when the actions differ (D4). A time-saved figure for the tender tool
may print once a picked scenario holds it (D5): the 2026-09-01 ban, kept in
Claim limits 1 and 5 in the Portfolio, is lifted for that figure; those rows are
updated on a Read-back (`yaarjoy-navi-ingest`), and until then a picked scenario
overrides them. The two-page limit stays; a Bullet runs 1
to 3 lines by weight (D6, Quality bar H4).

## What a Sent Document shows

Rules on what leaves the building, not on what Claude may claim. They bind every
Sent kind unless the line says otherwise.

- **Claim limits that name a pattern** (`builder_claim_limit` with a `pattern`,
  for example the "GTM Engineer" title, limits 39 to 46): `verify` tests them.
  A prose limit is the job seeker's standing instruction on disclosure (competitor
  names, company-owned content, a private case study, the CGPA): read the list
  for the Experiences you cite, and write within it. `verify` does not count them.
- **Self-assessment**: in a Sent Document, an Attribute's real `kind`
  (capability, working style, trait, weakness) and `limit_offer` are the only
  source for what it says about the job seeker; a Sent Document shows none,
  except a Resume's Profile statements the job seeker kept. A Private Document
  may carry it.
- **Motivation**: in a Sent Document other than a Resume, it appears only in the
  job seeker's own words, given or confirmed by them. A Resume carries none.
- **Learnings**: allowed in a Sent Document other than a Resume when relevant,
  and in a Private one. Never in a Resume.
- **Links (Sent)**: only `builder_linkable_artifact`: confirmed, public, and the
  job seeker's own work. That rules out a company file, a fork and a research
  source. A public rebuild (tender-tracking-system, data-enrichment-system,
  crm-dedup-hygiene-toolkit) is never linked from an Elocity Bullet. On a Resume
  it goes in a Projects entry titled "open-source version(s)", whose line says it
  is independent, with no Elocity code, names or credentials (Claim limits 6, 36;
  "rebuild" need not be the word). Any other Document still says it is a rebuild
  or an independent version, never Elocity's own work. Source:
  `docs/research/resume-master-disclosures.md`, conflict 2, approved with v4o on
  2026-10-06. A PDF shows the link's short address (`github.com/codeapplied`),
  clickable (2026-11-13). Plain text and markdown write the full URL.
- **Requirement translation**: a claim answering a Requirement under different
  wording names the category it is framed under; the literal tool used
  (Pipedrive, Hunter, Clay) prints in Skills, where ATS keyword filters still
  find it (Quality bar suggestion T1, #1010).
- **Skills and Tools**: print what the picked scenarios and the job seeker's
  "can use today" word support; no check gates them. `verify` does not read them.
