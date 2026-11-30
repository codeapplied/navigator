# Recall from memory

A recall session helps the job seeker remember work no source holds: an
outcome no file records, or a diagnosis that stayed with the company. Each
reply is a chat source: an `own_words` chunk, drafted and read back like any
other. The rule behind this file is ADR 0008
(`docs/adr/0008-held-data-not-of-own-action-is-only-a-memory-prompt.md`).

## What held data may become

- **A record of the job seeker's own action** (a changelog row whose actor
  is them, a message or note they wrote) is documented: draft Facts from it
  as from any document source.
- **Company data that isn't about their action, and your analysis of any
  held data,** are Memory prompts (`CONTEXT.md`). Show them to help recall;
  cite only the job seeker's reply. A Memory prompt is never a
  `fact_source` and never gives a `fact_number`.

## Claude digs, the job seeker remembers

Every number starts as the job seeker's own or as a count from held data.
Before asking for a number, count what the data can count (a count of the
job seeker's own records goes through Line evidence and a blind recompute,
`docs/agents/line-drill.md`); ask only for what is left, as a blank or a
range list (step 1b), with what the data showed beside it. A single
guessed figure to confirm anchors the answer, so it is never shown (the
job seeker, 2026-11-29, #1035, agreeing with: "I'd rather not hand you
made-up figures to confirm. Shown a number like "10% to 30%", most people
anchor on it, and "looks about right" turns a guess into a claim." and
"you do heavy lifting").

## 1. Ask first

Before showing any Memory prompt, ask about each activity:

1. What did you change?
2. How did you know it was a problem?
3. What happened after?
4. Whose idea was it?
5. Was it still used after you left?

Add questions specific to the activity. Save each reply as its chunk before
showing anything.

Done when every activity has a saved answer, "I don't remember" included.

## 1b. Offer pick-lists

When an answer from step 1 names no result, or the job seeker asks what the
possibilities are, show a pick-list of likely results before any Memory
prompt (#1015).

- Build it from the role's scorecard (`docs/role-scorecards/`): for each K
  row the activity could have moved, the things that usually follow (a
  decision changed, a step dropped, time saved, a tool adopted). Group the
  lines by what the work produced, code each one (A1, A2…), and end with
  "none of these".
- A pick is the job seeker's answer: draft it as given, with no question
  about how they know (the job seeker, 2026-11-19: "when i already choose e4
  earlier that means i agree to that. how i knw is not your problem").
- Save the reply as an `own_words` chunk and the list as an
  `assistant_writeup` chunk, so the codes keep their meaning. Each Fact
  restates its picked line, citing the pick in the first chunk and the line
  in the second.
- When a reviewer then asks for counts, offer a rough-number list: ranges per
  question (1–3 · 4–6 · 7+ · ?). Each pick is a `recalled` `fact_number`,
  `approx` at both ends of a range and `at_least` for "7+", on a Fact that
  counts exactly what its question asked: "about 5–10 reviews used the
  dashboards" carries no claim that each review changed something (the PR
  #1020 review).

Done when every activity that got a pick-list has a picked line, a "none of
these" or a "?" saved.

## 2. Show a Memory prompt

Build the analysis, save it (below), then show it in chat. Real names may
stay in chat; the Work export placeholder rule applies from the Read-back on.
Ask what it brings back, and save the reply as its chunk.

Done when every activity still open after step 1 has been shown the
Memory prompts the held data supports, and each reply is saved.

## 3. Draft from their words

- Draft Facts from the job seeker's replies only; a line they picked from a
  pick-list (step 1b) is their reply, worded as the list put it. Every
  number in them is `basis: recalled`.
- A partial recall becomes a Fact narrowed to exactly what they remember,
  plus an `open_question` for the rest.
- A recalled Fact carries no extra marker. When the recall is vague, offer
  a Claim limit in the Read-back.
- In the Read-back, each item drafted after a Memory prompt names the
  prompt shown: "recalled after seeing the stage-conversion table
  (`memory-prompts/stage-conversion.md`)".

Then go on to step 4 of the main skill.

## Saving a Memory prompt

Every analysis is saved as a file in a `memory-prompts/` folder, its first
line `Memory prompt: not a source (ADR 0008).` The folder follows the data:

- Built from data kept out of the repo (a git-ignored Work export folder):
  that folder's own `memory-prompts/`, which stays out of the repo with it.
- Otherwise: the Experience's inbox folder, `inbox/<experience>/memory-prompts/`.

`inbox-status.ts` never lists a file in a `memory-prompts/` folder.
