# Write: steps 1 to 5, prepare

Part of `yaarjoy-navi-write` (core: [SKILL.md](SKILL.md)). Steps 1 to 5: what it is logged against, the brief and research, what was learned, the Portfolio survey, the Requirement map.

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
date: the expert's half, [Two halves](SKILL.md#two-halves)).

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

