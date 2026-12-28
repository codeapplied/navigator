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

## The steps, and where each lives

Work the steps in order. Read a step's file when you reach it; each step ends
with its own "Done when". The claims rules below bind every step and are
always loaded.

| Step | What | File |
|---|---|---|
| 1 | Settle what it's logged against (Application, Proposal, platform profile, or Private) | [prepare.md](prepare.md) |
| 2 | Brief (who, what, where), then research the Job and list its Requirements | [prepare.md](prepare.md) |
| 3 | Read what's been learned (the fit playbook) | [prepare.md](prepare.md) |
| 4 | Survey the whole Portfolio | [prepare.md](prepare.md) |
| 5 | Map the Requirements, choose the Framings | [prepare.md](prepare.md) |
| 6 | Write: parts, Voice | [write.md](write.md), plus the kind's file: [resume.md](resume.md), [form-answer.md](form-answer.md), [booking-page.md](booking-page.md), [freelance.md](../../../docs/archive/gig/write-freelance.md) |
| 7 | Render and verify | [write.md](write.md) |
| 8 | Show it and wait | [write.md](write.md); a Resume correction that touches a claim runs [sweep.md](sweep.md) first |
| 9 | On approval: save, log, send, and Applying | [send.md](send.md) |

Every Sent kind follows [wording.md](wording.md). A Resume is also judged by
the [Quality bar](quality-bar.md).

## Inferred fills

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
