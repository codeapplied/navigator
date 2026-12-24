# Deal-breaker rules (#689)

The job seeker's own rules, run on a Job posting right after the still-open check (`docs/agents/job-needs.md`, Qualify (W1 S1)) and before the Fit check (`.claude/skills/yaarjoy-navi-write/resume.md`, Fit check, step 1b). Idea adapted from career-ops `modes/oferta.md`, Dealbreaker gate (MIT, santifer/career-ops).

Run by the model, not a script (#1154): read the saved posting against the table below, quote each hit line, and for a years `pass` quote every years figure seen. Prove each quote with `grep -F -q -- "<quote>" <posting file>`; a quote that is not found stops the step (`.claude/skills/yaarjoy-navi-write/resume.md`, step 1b). Labelled replay set: `docs/agents/deal-breakers-replay.md`.

## Rules

| Rule | Reads | Strictness |
|---|---|---|
| Years asked | years tied to "experience" | lowest figure asked 2 or more: **skip**; a range starting at 1: **flag**; 0-1: pass. "3-5" and "2-4+" start at 3 and 2, so skip |
| Visa abroad | `international` market only | **flag** always, never skip, even when the posting says it does not sponsor; flag text: "ask about sponsorship at screening". The job seeker takes the chance: some companies raise visa only after the interview (2026-11-01) |
| Pay | a stated top, in LPA | under 12 LPA (India) or 10 LPA-equivalent (abroad): **flag**. Other currencies: convert and judge it yourself |

No "never" rules for now. The job seeker adds one by telling Claude; add it to this table.

## What happens

- **skip**: show the job seeker the quoted line. Skip the Job with a `skip_reason` only on their ok. The Share stays saved and counts (#234).
- **flag**: one line in the Fit check page's summary, with the quoted line and note. The Fit check goes ahead.
- **pass**: nothing shown.
