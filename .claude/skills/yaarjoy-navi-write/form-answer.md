# Form answer: scorecard, rounds, moves

How a Form answer is written (#983, parent #980 D1, D3, D4, D5, D11). Steps 1-5 (`prepare.md`: log target, research, Portfolio survey) still run first; this file replaces step 6's "Write" in `write.md` for the kind `form_answer`, and step 8's wait becomes the round loop below. The bank is `scripts/documents/question-bank.ts` (#981); the reader and scorecard are in `docs/agents/answer-review.md` (#982).

## 1. Raw material

Done when every item below is in hand, or named missing in the reply:
- every question of the form word for word, with its character limit, the form page's text saved as `/home/joy/navigator-data/drafts/job-<application id>/form-page.txt`, each sorted into a type (`knockout`, `motivation`, `behaviour`, `skill`, `logistics`); the job seeker can correct a type
- the posting's full text and the company's own pages, saved with URL and day fetched
- own-words story chunks and Episodes from the Portfolio (`builder_*` views): each a candidate story, with the Facts it rests on
- the job scorecard for this Application: `bun scripts/documents/scorecard.ts show <application id>`; none yet means build it first (`answer-review.md`, "Build the job scorecard")

## 2. Start from the closest version

Per question, run `bun scripts/documents/question-bank.ts start <type> --family <Title family> --stage <stage> --industry <industry> --exclude-application <id>` (D11). It prints the closest approved version, preferring one that got a reply, then the highest score, or `none`.
- A version found is the starting text and its `movesNote` the starting moves. Rewrite the rest to this scorecard.
- The company hook is always written fresh from this company's pages, never carried over.

## 3. Plan the form before writing

**Dig before any pick** (the job seeker, 2026-12-24, Rwazi: "i cant answer these questions without starting with obvious questions as an expert a gtme will ask to himself and start digging for answers"). A question that asks about the company (its problems, its first 30 days, its fastest lever) gets a teardown first: list the day-zero questions an expert in the role would ask, research them from public sources, save the findings beside the dossier (`companies/<slug>/gtm-teardown.md` is the worked example), and only then offer the job seeker the options, each resting on a finding.

One table for the whole form, shown to nobody yet, with a row per question:

| question | type | what it tests | scorecard trait it must show | story chosen |
|---|---|---|---|---|

Done when:
- every question has a row, and "what it tests" is the skill or quality the asker is probing, in one line
- each scorecard trait is the main trait of at least one question, and each question has one main trait
- no story appears twice; a form with fewer stories than traits leaves a trait to a question that can carry two, and says so

## 4. Write each answer

**Behaviour, skill and knockout questions**: STAR plus the learning beat, in the order the reader needs it.
- **Situation and Task**: the one detail that sets the stakes, in the posting's setting.
- **Action**: what the job seeker did, as verbs and specifics only they would know.
- **Result**: the measured outcome from the Fact; no number the Facts lack.
- **What I learned and did next**: the change made afterwards. This is where `learns fast` and `curious` show; skip it and the answer shows `ownership` only.

**A part the record does not settle gets lettered variations** (the job seeker, 2026-12-24, Rwazi: "give me different variations… find out people online experts, experiences gtmes and someone who is early career like me"). First search the Portfolio for Facts on it (the CRM-training Facts were on record before any scenario was offered). Then research how experts and early-career people in the role describe that work, and what hiring managers find credible, with sources. Offer 4-6 lettered versions, each marked ✅ (from Facts) or 💭 (a scenario), with a recommendation. A picked 💭 is confirmed as written before it prints, and saved through a Read-back.

**Motivation questions** (D4): the job seeker is not at ease with words here, so Claude drafts and they decide.
1. Draft 2-3 candidate lines per question from the record: an Episode, a choice the job seeker made, the company's own work. Each line names its source.
2. Show them as a list; the job seeker marks each **"true for me"** or **"not me"**, in their own words.
3. Use only "true for me" lines, joined into the answer. A line not marked is not used. The marks are the confirmation the Sent Document rule asks for (`write.md`, step 6, `words`).
4. When all candidates come back "not me", ask what drew them, and draft again from that.

**No self-praising adjective.** Scan every draft for words that claim a trait instead of showing it (passionate, driven, motivated, dedicated, hard-working, quick learner, detail-oriented, strong, proven, results-oriented, enthusiastic, excellent, "love", "eager", and the like). Replace each with the action behind it: "passionate about data" becomes the thing built unasked. When no action stands behind it, delete the sentence.

**Pay questions** (#1272, Swiggy, Application 127): current pay is the latest confirmed terms, never the probation figure (the job seeker, 2026-12-24: "never use the salary mentioned in probation period"). Take it from the offer or confirmation letter in `inbox/` and say which letter. Today: Elocity's confirmed 12 LPA fixed, plus 3 LPA variable, CTC 15 LPA (offer letter, `inbox/elocity/`); the 8 LPA probation CTC is never used. An expected figure below current pay is flagged to the job seeker before it is filled. The `profile` pay note is a copy of this rule's figures: when pay terms change, change this rule first and the note after.
- **Market trend before any expected figure** (the job seeker, 2026-12-24, Rwazi: "figure out how to find trend in market on salary for a job role"; their minimum moved from $35k to $50k once the data showed $35k was the top of local pay). Research before asking, then show a table with a source and date per figure: (1) posted-pay aggregators for the role and level; (2) self-reported pay (Levels.fyi, Glassdoor), with sample sizes; (3) live postings that state pay, at the same company size; (4) the employer's pay policy (one global band or by location); (5) local-market pay at the day's exchange rate, the floor; (6) the US band for the level times the location factor, checked against the floor. Suggest a minimum and an "easy yes" from it; the figures stay the job seeker's.

**Limits**: the text fits the form's character limit; `question-bank.ts record` refuses an over-length answer, but only against the `charLimit` it is given, so a guessed limit passes. Before writing, quote each question's limit as the form page states it (the page text, with the number); a question whose page states none is named "limit unknown" in the reply and asked about, never guessed. When asking, recommend the fuller length (150-250 words a box) as the answer; the job seeker's reply sets the length, and `charLimit` stays null (the job seeker's pick on Rwazi's 10-box form, 2026-12-24: "full"). Proof: `grep -F "<the limit as quoted>" /home/joy/navigator-data/drafts/job-<application id>/form-page.txt` prints the line; no line or an error: stop and ask (once an answer was cut mid-sentence by a limit nobody had read, #1163).

## 5. The round

1. Write the round: `bun scripts/documents/question-bank.ts record` with the JSON (`Round` in `question-bank.ts`): `applicationId`, `question`, `charLimit`, `type`, `text`, `changed` (what moved since the last round), `why` (the reason), `movesNote`, and the Application's `titleFamily`, `companyStage`, `industry`. Note each `versionId`.
2. Dispatch the reader by `answer-review.md`, "Run the reader on a round" (Sonnet, no Portfolio) and pipe its JSON to `scorecard.ts review <versionId>`.
3. Compare its inferred traits with the traits you planned in step 3 and read its adjective list.
4. Rewrite the answers where a planned trait scored 0 or a quote is thin, then run step 1 again as the next round.
5. A round ends by D3: the reader names the traits the question was meant to show, no self-praising adjective is left, and the job seeker approves. Show the job seeker each answer with its scores and the reader's quotes, the moves note excluded, and wait. On their approval run `question-bank.ts approve <versionId>`.

Done when every question's latest round meets D3 and is approved. A round the job seeker rejects stays in the bank; the next round says why in `changed`.

## 6. The moves note

Each round's `movesNote` is a private line on why the answer is worded this way, written as a move the job seeker could reuse on another form: "opened on the number, since the posting's outcome is a number", "closed on the next step taken, to show learning". One to three moves per round, each tied to the trait it serves.

The notes never go into a Sent Document or the form. `bun scripts/documents/question-bank.ts moves` prints the moves list: each note by question type, newest first, with its question, round, score and whether the Application replied. Show the list when the job seeker asks what they have learned about wording, and before writing a new form.

## 7. Send

After the job seeker's go to send, `send.md` step 9 logs the Document; then `question-bank.ts sent <versionId> <sent_document id>` per answer. A reply or none is recorded later: `question-bank.ts reply <application id> replied|none`.
