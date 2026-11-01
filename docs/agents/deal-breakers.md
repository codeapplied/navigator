# Deal-breaker rules (#689)

The job seeker's own rules, run on a Job posting right after the still-open check (`docs/agents/job-needs.md`) and before the Fit check (`.claude/skills/yaarjoy-navi-write/resume.md`, Fit check, step 0b). Idea adapted from career-ops `modes/oferta.md`, Dealbreaker gate (MIT, santifer/career-ops).

Run: `bun scripts/job-needs/deal-breakers.ts <india|international>` with the posting text on stdin. Rules in code: `scripts/job-needs/deal-breakers.ts`.

## Rules

| Rule | Reads | Strictness |
|---|---|---|
| Years asked | years tied to "experience" | lowest figure asked 2 or more: **skip**; a range starting at 1: **flag**; 0-1: pass. "3-5" and "2-4+" start at 3 and 2, so skip |
| Visa abroad | `international` market only | **flag** always, never skip, even when the posting says it does not sponsor; flag text: "ask about sponsorship at screening". The job seeker takes the chance: some companies raise visa only after the interview (2026-11-01) |
| Pay | a stated top, in LPA | under 12 LPA (India) or 10 LPA-equivalent (abroad): **flag**. The script reads LPA/lakh only; for other currencies, convert and judge it yourself |

No "never" rules for now. The job seeker adds one by telling Claude; add it to this table and to the script.

## What happens

- **skip**: show the job seeker the quoted line. Skip the Job with a `skip_reason` only on their ok. The Share stays saved and counts (#234).
- **flag**: one line in the Fit check page's summary, with the quoted line and note. The Fit check goes ahead.
- **pass**: nothing shown.
