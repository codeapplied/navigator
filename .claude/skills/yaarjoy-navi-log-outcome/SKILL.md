---
name: yaarjoy-navi-log-outcome
description: Records an Application's outcome and feeds it into the fit playbook. Use when an Application reaches screening, interview, offer, rejected, no_response or withdrawn, or when the job seeker asks what the outcomes show.
---

# Log outcome

Outcomes feed `docs/fit-playbook.md`: Observations are logged raw, always.
Learned entries are written only on the job seeker's explicit confirmation,
and `/yaarjoy-navi-write` reads them before it chooses a Framing. Every comparison is
your judgement over named Applications. It is never a rate or a percentage,
because small-N outcomes can't carry one (`docs/research/resume-outcome-feedback-methodology.md`).
Timestamps are UTC ISO from the system clock at write time.

## 1. Record the status

Set the Application's `status` in `navigator.db` (the `updated_at`
trigger stamps the time). Put a stated reason, such as an email naming why,
in its `notes`.

For `withdrawn`, stop here: it isn't logged.

## 2. Log the Observation

Run `logObservation("docs/fit-playbook.md", {...})` (`scripts/fit-playbook/playbook.ts`) with:
- `kind`: `shortlisted` for `screening` or `interview`; `closing` for
  `rejected`, `offer` or `no_response`
- `documentIds`: the Sent Documents that went out with this Application:
  `documentsFor(openNavigator(), id)` rows with `sent_at` set
- `note`: your read of what happened:
  - the stage it resolved at (silence within days suggests an ATS or
    keyword filter; silence after weeks is ambiguous; a rejection after an
    interview means the Document did its job)
  - the confounds you can't see (referral, headcount freeze, timing,
    interview performance)

Log it right away. An early shortlist is logged without waiting for the
Application to close.

Done when the Observation line is in `docs/fit-playbook.md`.

## 3. Name a candidate pattern, if one appears

Read the Observations and the `sent_document` rows behind them. A candidate
pattern is one named claim with one axis, a `sent_document` field:
"Applications where <field = value> tend to <outcome>". For example: the
Framing discipline used, a Gap left open, a translation made, the kinds
sent. Name the axis before comparing any further. Then log it with
`logCandidatePatternNoticed()`, timestamped now, never backdated. Log a
pattern once; a later outcome is evidence for it, not a new pattern.

## 4. Check what can be promoted

For each logged candidate pattern, build its `CandidatePattern`:
- the name, axis and `loggedAt` from its Observation line
- `evidence`: each Application on the `for` or `against` side, with its
  `status` and `resolvedAt`

Then run `canPromote()`. It passes a side only when all three hold:
- at least 3 Applications are on that side
- not all of them are `no_response`
- at least one resolved after the pattern was logged

When it's eligible, show the job seeker the named Applications, their
`sent_document` rows and the confounds, and ask whether to promote it. Run
`promoteToLearned(..., { promotedAt: <now>, userConfirmed: true })` only on
their explicit yes.

Done when every logged candidate has been checked. Then commit
`docs/fit-playbook.md`; the `navigator.db` write needs no commit (CLAUDE.md,
"Live databases").
