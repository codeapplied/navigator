# Held data that isn't a record of the job seeker's own action is only a Memory prompt

Recall from memory started with #69: Fact 244 says the job seeker found Elocity's pipeline bottlenecks and fixed what was in their control, but no diagnosis is held and they don't remember which bottleneck. The data at hand is a CRM export taken on 2026-06-22, while they were still employed, and, from #88, Pipedrive change history. An agent can compute bottlenecks from it, and the result reads like an answer. We split held data three ways. A record of the job seeker's own action (a changelog row whose actor is them, a note they wrote) is documented, and may become a Fact through a Read-back. Company data that isn't about their action, and the agent's analysis of any held data, are only Memory prompts: shown to help them recall, never the source of a Fact or a Fact number. What they recall after seeing one becomes a Fact in their own words, and any number in it is `basis: recalled`.

## Considered options

- **All held data as sources, confirmed in a Read-back**: rejected. A confirmed analysis would put the agent's inference in the job seeker's mouth; they would be defending a finding in an interview that they never made.
- **Company data as sources, analysis as prompts only**: rejected. A count or stage total describes the company, not the job seeker's work, and a snapshot shows the state, not who changed it.

## Consequences

- A recall session asks before it shows: the job seeker's answer is recorded before any Memory prompt, so the data doesn't plant the memory.
- A recall can confirm less than the data suggests. A partial recall becomes a Fact narrowed to exactly what is remembered, plus an open question for the rest.
- Every analysis behind a Memory prompt is saved in a `memory-prompts/` folder, which ingest never reads as a source. One built from data kept out of the repo stays out of it too.
- Facts confirmed before this decision were not re-checked against it here; those drawn only from an assistant write-up are checked in a separate issue.
- A line the job seeker picks from a pick-list (recall.md, step 1b) is their reply, worded as the list put it, and may become a Fact through the Read-back. The list is built from the role's scorecard, not from held data, so it is no Memory prompt; it is saved beside the reply as an `assistant_writeup` chunk so the picked codes keep their meaning (the job seeker's pick, 2026-11-19, PR #1021 review: "A", over asking for a sentence in their own words after each pick).
