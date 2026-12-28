# Line drill

A Resume line resting on Line evidence (`line_evidence`, #813) ships only when
its number survives a blind recompute (#812, #814). A number counted from the
work data needs no mock interview: the recompute is its check (the job seeker,
2026-11-29, #1035 D5: "skip the drill for data-counted numbers"). The
exemption covers counted numbers only: a figure built from assumptions (a
decomposed estimate, a picked scenario's product such as hours saved) is not
counted from data and is not exempt (#1166, rule 7). A line with
no number still takes steps 3-5, and a drill the job seeker decided soften or
cut still stands. Claude does the prep, the interview, the grading and the
recompute; the job seeker reads one prep card, answers, and makes each call.

Code: `scripts/portfolio/line-drill.ts`. Every write runs inside
`withWrite("<the job seeker's words>", (db) => ...)` (`scripts/portfolio/write.ts`).

## Steps, per line

1. **Find the record.** `loadLineEvidence(db).get(lineKey(<the line>))`. No
   record: the line needs one first (#813), or a confirmed Fact instead. Its
   `ownership` (solo, collaborated, contributed) is set before step 2, from
   the job seeker's answer: an edit later changes the working and needs a new
   recompute. `verify` reads it for the verb ceiling.
2. **Blind recompute**, when the record has a `result`. Write what the number
   measures: the quantity, the population, the time window and any split,
   leaving out the record's `method` and `result`. Dispatch the Agent
   `yaarjoy-navi-blind-recompute` on Sonnet with the file path and the table
   or folder from the record's `source` (any query left out: it carries the
   method) and that measure. Compare its `value` with `result` at the precision the line
   prints, then `saveRecompute(db, record, { measures, value, working, matches })`.
   A mismatch: show the job seeker both workings side by side; they choose to
   fix the record's working (then recompute again) or keep the line as scope
   (`rewordLine(db, id, <scope wording>, { scopeOnly: true })`, then step 1 for
   the new record). Done when a recompute of the record's current working
   is saved.
3. **Prep card.** In chat, draft the four answers from the record: the
   decision (`my_part`), how the number was worked out (`method`, `source`),
   the baseline (`result`, `before_n`/`after_n`), and what the team did vs the
   job seeker (`my_part`). Use the record's numbers exactly, in plain words.
   The job seeker reads it once. Done when they say they're ready.
4. **Interview.** Ask the four questions one at a time, word for word, and
   take each answer as given:
   1. What did you decide?
   2. How was the number worked out?
   3. What was it before?
   4. What did the team do, and what did you do?

   Then dispatch the Agent `yaarjoy-navi-cold-reader` on Sonnet, mode `line`,
   with the line, the company, the role and the four answers in the dispatch
   text, and nothing from the Portfolio. Tell it to open no file (#814, #1363
   D14). Ask its follow-up, send the answer back to the same agent
   (SendMessage), and take its grade. Done when the grade JSON is back.
5. **The call.** Show the grade, its reason and any softer wording. Save the
   drill (`saveDrill`), then the job seeker's call (`decideDrill`): hold, soften
   or cut. Soften: `rewordLine(db, id, <the wording they accept>)`, then step 1
   for the new record, since new wording needs its own drill.

For a line with a number, steps 3-5 are skipped: done after step 2.

Done when `lineStatus(db, record).ships` is true or the line is cut. The review
page shows each line's drill and recompute beside its working.
