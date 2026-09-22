# Fit playbook

How outcomes from sent Resumes feed back into how future ones are built (wayfinder map issue #19; spec issue #26). Written and read by `scripts/fit-playbook/playbook.ts`.

Every comparison here is the agent's own judgement, reading `build_log` rows (selection, Gaps, pruned sections, requirements text) against `applications.status`. Never a computed rate or percentage, even in a Learned entry — see [Grilling: how application outcomes feed back into the fit playbook](https://github.com/codeapplied/navigator/issues/19) for why (backed by the `research/resume-outcome-feedback-methodology` branch).

## Observations

Every trigger, logged raw, always, as soon as it happens. Never edited or removed once written.

- An Application reaching `screening` or `interview` logs a positive observation immediately, without waiting for the Application to close.
- An Application closing (`rejected`, `offer`, or `no_response`) logs a closing observation. `withdrawn` is excluded — nothing is logged for it.
- When the agent notices a possible pattern while reading these, it logs a "Candidate pattern noticed" entry here too, naming the claim and its axis, timestamped now — never backdated to when the evidence happened.

(none yet)

## Learned

A candidate pattern graduates here only once at least 3 Applications have landed on the same side of it, with at least one resolving *after* the pattern was first logged (never all post-hoc — see the issue linked above on why a claim can't be confirmed only by outcomes it was noticed from), and the user has explicitly confirmed the promotion. `no_response` alone, however many, never carries a side past this gate — it's a weaker negative than `rejected` and needs at least one stronger data point alongside it.

(none yet)
