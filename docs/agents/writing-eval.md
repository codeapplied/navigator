# Writing eval (#1334, #1325 D22)

One check for the costliest slips: writing the job seeker rejects. It replays 9 drafts they rejected, each with their reason, through the writing rules and reports which rule flags each one.

- **Cases**: `docs/writing-eval/cases.json`: `id`, `date` (IST), the `draft`, their `reason` in their words, the `rule` id the reason points to, and optional `ctx` (`unconfirmed` fills, `chatWords`). The set is the job seeker's picks, confirmed in one Question before it was built on (#1334).
- **Run**: `bun scripts/writing-eval.ts`. Free: text rules only, no model call, nothing sent, no Claude usage. Each line names the rule it rests on and where that rule is written. It exits 1 under 7 of 9 flagged (the Check line, Q-1334-2 A; the first target was 8 of 10) or when a case is flagged for a different rule than its reason names.
- **When it runs**: `ship open` runs it for any change to `yaarjoy-navi-write/*.md`, `portfolio/voice.md` or the cases (`scripts/vm/ship-tests.ts`, #1326 D20), so a writing-rule change that stops flagging a rejected draft is red before it is pushed.
- **A new draft**: `bun scripts/writing-eval.ts --text <file>` lists the flags for one draft.
- **A new rejection**: add the case with the job seeker's words and the rule it breaks; a rejection no rule can flag is a missing rule, so add the rule to `PATTERNS` and to its written home (`wording.md` or `portfolio/voice.md`) in the same PR.
- **Known misses**: `elocity-tasks` (register: "corporate language, dont describe the tasks") and `anirudh-prewritten` (drafted before the reply was known) stay in the set and show as MISSED on every run: no wording rule sees them. The tone rule that does exist is narrow on purpose (`casual-framing`, a role turned a role).
- **Limit**: the rules see wording, not research. A draft rejected for skipped research or a wrong fact has no text rule; it stays out of the set, and its fix stays in the skill's steps. The two Known misses above are the exception: they entered before the limit was clear, and stay so the gap shows.
