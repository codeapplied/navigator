# Voice guide: how the job seeker writes and speaks

**Status: approved by the job seeker as a first version, 2026-12-03 (Q-1105-7, #1105).** The spoken register and more rejected phrases wait for voice notes; the guide is revised as batches arrive.

Numbers come from `bun scripts/portfolio/voice-measure.ts` (read-only; counted chunks listed in `portfolio/voice-sources.json`; measured 2026-12-03 over the Portfolio's `own_words` chunks plus those the job seeker confirmed as their own, Q-1105-1 to Q-1105-6 on #1105). A claim about style rests on a number or a quoted chunk, never on a reading (#1105 D2). Chunk ids refer to `chunk.id` in `portfolio.db`.

## The numbers

| Measure | Short typed replies (138 chunks, 4,018 words) | Long notes (28 chunks, 22,333 words) |
|---|---|---|
| Sentence length, mean / median (words) | 6.25 / 5 | 10.57 / 8 |
| Paragraph length, mean (words) | 24.8 | 54.9 |
| Hedges per 100 words | 0.10 | 0.06 |
| Commas per 100 words | 7.17 | 6.65 |
| Dashes per 100 words | 1.59 | 3.22 |
| Questions per 100 words | 0.85 | 0.15 |
| Most common sentence openers | yes 8%, confirm 7%, I 6%, agree 4% | I 5%, the 3%, this 2% |

- **Spoken register: no data yet.** No dictated voice notes have arrived (#1105 D4, D7). Every number above is written.
- **Read the long-notes column with care.** 18 of those 28 chunks read in third person ("Joy built…", chunk 23); the job seeker ticked "My own wording, count it" for them (Q-1105-5), so they are counted, and shown apart so they cannot hide the short replies. The other long chunks include the first-person `capabilities.pdf` notes (341, Q-1105-1). The short replies are the safer voice sample.

## What to do

| Rule | Evidence |
|---|---|
| Lead with the verdict, then the reason. One to six words is a full answer. | "Yes", "confirm", "agree" open 19% of short-reply sentences; chunk 34: "1. Confirm 2. Run the test" |
| State ownership plainly, in the first person and in the active voice. | chunk 171: "I was the first POC. Then pampered the prospect, led the lead to right sales rep." |
| Say what was done with the tools named, with no hedge. Hedging words are rare (about 0.1 per 100 words). | chunk 97: "using claude code, azure, pipedrive, outlook to send from their mails" |
| Credit the workflow you built as your own work, even when an agent ran it. | chunk 165: "the workflow set using Agent becomes mine" |
| Ask for a plainer explanation in so many words. | chunk 171: "Unclear, explain more" |
| Keep sentences short: median 5 words in replies, 8 in notes. Commas carry the rhythm (about 7 per 100 words). | measured, table above |
| Speak as if you mean it, with confidence, when writing on the job seeker's behalf. | their voice-note form, issue #1129, 2026-12-04: "I speak like i mean it. And i want you to do the same when you speak on behalf of me. As if you mean it. Shows confidence." (a style instruction, kept out of the spoken measure) |

## What never to do

| Never | Evidence |
|---|---|
| Write that the work was done "solo", anywhere, now or later. | chunk 145: "its solo but dont be explicit about it. i dont want my resume or anywhere in futre writing globe about myself saying i did it solo" |
| Frame the job seeker as "self-taught" or "taught himself". | chunk 29: "dont portrait as selftaught"; chunk 30: "No taught himself etc" |
| Copy the job seeker's own chat wording or sentence shape into a Document ("as one of two interns"). Take the fact from what they said and write it fresh, in the register the brief sets; their casual words are a source, never the text. Their words go in verbatim only where a rule asks for them (motivation lines they marked, a quote they asked for). | the job seeker, 2026-12-24, on the Swiggy form: "\"As one of two interns \" this needs to go from everywhere. I told you in very casual language, i didnt ask you to copy the same vocabulary, sentence formation." |
| Use idioms or figures of speech ("saved me a wrong turn", "while I have you"). Say the plain meaning instead. | the job seeker, 2026-12-24, on a draft to Shreeja Biswas: "I don't want these kind of things to be in my mail... this is not me, and I don't even know if anybody writes these kind of mails" |
| Frame the career change as "<role> turned <role>" ("Engineer turned MBA"). It reads as casual about the work; a reader should see a serious person. A "turned" before a result ("turned 7,670 records into 634 contacts") is fine. | the job seeker, 2026-12-22, on the Resume bridge line: "this needs to go. It shows i am casual about I done... make the person who reads it that i am a serious person". One phrase is the example; the principle is no casual framing of their own work (#1334) |

Five rejections are on record so far. More come from the voice notes and the review of this draft.

## Exemplar bank

| Register | Chunk ids | Use for |
|---|---|---|
| Written, short reply | 34, 145, 165, 171, 172 | short verdicts, plain ownership claims, resume and answer wording |
| Written, long note | 341, 23 | longer explanations: 341 is first-person; 23 is a third-person note, read for facts, not wording |
| Spoken | none yet | speeches, LinkedIn video scripts, client conversations |

## Voice notes still to ask for

Stop asking when two batches in a row move every number above by under 10% (#1105 D5; `maxRelativeShift` in `voice-measure.ts`). Batch 1 has not been asked.
