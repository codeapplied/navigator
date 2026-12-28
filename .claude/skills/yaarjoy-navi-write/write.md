# Write: steps 6 to 8, write, verify, show

Part of `yaarjoy-navi-write` (core: [SKILL.md](SKILL.md)). Steps 6 to 8. The claims rules (Inferred fills, Two halves, Scenario method, What a Sent Document shows) stay in SKILL.md and bind every step here.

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

**Inferred fills** (#1334, #1325 D6): moved to [SKILL.md](SKILL.md#inferred-fills), a claims rule; it binds this step.

Every Sent Document follows [wording.md](wording.md). A Gap is written only
in a Gap report. Work out each claim by the [Scenario method](SKILL.md#scenario-method)
below ([SKILL.md](SKILL.md#what-a-sent-document-shows) holds both), and check each part against "What a Sent Document shows".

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
- **what the expert half added** ([Two halves](SKILL.md#two-halves)): each outside fact with its source and date, and each thing added that the job seeker did not ask for, one line each with why
- for a Resume: everything above goes on the review page, not in chat
  (once a chat table stood in for it, #1163). Proof: `ls -l` on the page file
  `review-page.ts` wrote shows it exists and is not empty, and the page is open
  in Lavish; a missing or empty file, or an error: stop and ask
  ([resume.md](resume.md), Review), with the missing results as questions
  for a recall session (`/yaarjoy-navi-ingest`, recall.md), any items W5 rejected ([resume.md](resume.md), Build rules), and the cold
  reviewer's read when it ran

Wait for their approval. A correction sends you back to step 6; a correction
to the brief sends you back to step 2. A Resume correction that touches a claim
runs the **Sweep** ([sweep.md](sweep.md)) before step 6.

