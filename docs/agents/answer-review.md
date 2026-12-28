# Answer review: the job scorecard and the blind reader

How a Form answer round gets scored (#982, parent #980 D3, D6, D10). The writing method that calls it is #983.

## Build the job scorecard (once per Application)

1. Collect the posting's full text and the company's own pages (about, careers, product, the founders' own posts or press when the company's pages are thin). Save each page's URL and the day fetched. A posting that cannot be found is said so in the result; the scorecard then rests on the company's pages alone.
2. Write the role's outcomes: what the job is hired to produce, each tied to a line on a page.
3. Pick 4-6 traits, weighted 1-3 for this job and company. The four core traits (`curious`, `ownership`, `handles ambiguity`, `learns fast`) are always in; add the traits the posting and pages stress.
4. For each trait write five anchors, level 1 (a claim with nothing behind it) to level 5 (an action with a measured result that lasted). Each anchor quotes the page words it follows and the page's URL, which must be in `sources`. Use the company's words for the theme; the behaviour at each level is yours.
5. Save it: `bun scripts/documents/scorecard.ts save <application id>` with the JSON on stdin. It refuses a card with the wrong trait count, a missing core trait, a missing anchor, or an anchor whose page is not in `sources`.

## Run the reader on a round

1. Write the round first: `bun scripts/documents/question-bank.ts record` (#981). Note its `versionId`.
2. Dispatch `yaarjoy-navi-cold-reader` (Sonnet), mode `answers`, with file paths for the posting, the pages, the scorecard (`scorecard.ts show <application id>`) and the answers. Never give it the Portfolio, Resume or Facts: it must read cold (D6).
3. Pipe its JSON to `bun scripts/documents/scorecard.ts review <versionId>`. That checks the result (traits named first, every score above 0 quoting words that are in the answer, every adjective quoted) and writes the traits, scores, weighted mean, adjective count and full output onto the `answer_version` row. A refusal means the reader broke a rule: send it back with the message.
4. A round ends when the reader names the traits the question was meant to show, no self-praising adjectives are left, and the job seeker approves (D3).

## Why anchors

The reader's sources are named in its own instructions (`.claude/agents/yaarjoy-navi-cold-reader.md`, mode `answers`): Smith & Kendall 1963 for the method, Taylor & Small 2002 for anchored answer scales in interview-style questions, and the limit that BARS beat plain scales in some studies and not others. A score is a structured opinion, not a measurement.
