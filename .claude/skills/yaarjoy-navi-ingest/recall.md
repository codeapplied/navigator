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

## 2. Show a Memory prompt

Build the analysis, save it (below), then show it in chat. Real names may
stay in chat; the Work export placeholder rule applies from the Read-back on.
Ask what it brings back, and save the reply as its chunk.

Done when every activity still open after step 1 has been shown the
Memory prompts the held data supports, and each reply is saved.

## 3. Draft from their words

- Draft Facts from the job seeker's replies only. Every number in them is
  `basis: recalled`.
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
