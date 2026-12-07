# Fit playbook

How outcomes from Sent Documents feed back into how future ones are written (wayfinder map issue #19; spec issue #26; retrofit spec decision 18). Written by `scripts/fit-playbook/playbook.ts` through `/yaarjoy-navi-log-outcome`; its Learned section is read by `/yaarjoy-navi-write` before it chooses a Framing.

Every comparison here is the agent's own judgement, reading `sent_document` rows (claims, Framings, Gaps, translations) and, for Resumes before 2026-09-23, the frozen `build_log`, against `applications.status`. Never a computed rate or percentage, even in a Learned entry — see [Grilling: how application outcomes feed back into the fit playbook](https://github.com/codeapplied/navigator/issues/19) for why (backed by the `research/resume-outcome-feedback-methodology` branch).

## Observations

Every trigger, logged raw, always, as soon as it happens. Never edited or removed once written.

- An Application reaching `screening` or `interview` logs a positive observation immediately, without waiting for the Application to close.
- An Application closing (`rejected`, `offer`, or `no_response`) logs a closing observation. `withdrawn` is excluded — nothing is logged for it.
- When the agent notices a possible pattern while reading these, it logs a "Candidate pattern noticed" entry here too, naming the claim and its axis, timestamped now — never backdated to when the evidence happened.
- **2026-10-07T06:35:17Z** — Application #1 (EcoCeres — Sales Analyst) reached `no_response` (closing). No reply 17 days after applying (2026-09-20); the job seeker called it no response on 2026-10-07. Silence after two weeks is ambiguous: it doesn't separate an ATS or keyword filter from a slow or closed process. No Sent Document is logged: the Resume (data/resumes/sales-analyst-ecoceres_..._20260920.pdf, made with pandoc before the write skill existed) predates the log, so no Framing, Gap or translation can be compared. Confounds unseen: referral, headcount, timing; a Sales Analyst role sits outside the GTM engineering story later Resumes tell.
- **2026-10-07T06:35:17Z** — Application #8 (Swish Club — GTM - Onboarding & Operations Intern) reached `no_response` (closing) · sent_document #8, #19. No reply 10 days after applying through a Google Form (2026-09-27); the job seeker called it no response on 2026-10-07. Sent: the general GTM / Sales / BD Resume (#19, a copy of #7, logged on the standing Application) and one form answer (#8). Ten days of silence is ambiguous for an early-stage startup's intern role; a form, not an ATS, received it, so a keyword filter is unlikely. Confounds unseen: hiring timing, how many applied, whether the role was filled.
- **2026-10-24T08:41:25.310Z** — Application #9 (Airports Authority of India (AAI) — Junior Executive (Operations)) reached `screening` (positive). Reached the online exam (26 Oct 2026, Udaipur) via a public-sector recruitment test; no Document of ours was sent, so this says nothing about Resume framing. Applied date unconfirmed.
- **2026-11-02T17:46:05.100Z** — Application #13 (JumpCloud — GTM AI Operations - India) reached `rejected` (closing). Applied 2026-09-26 through Lever, before the market batch (#714) marked it APPLY; rejected 2026-11-02 after 37 days, with a stock 'reviewed your resume' mail naming no reason (#742 mail count). The Mexico role, applied the same minute, was rejected in 3 days. No Sent Document is logged, so the Resume used is unknown and no Framing, Gap or translation can be compared. A slow rejection after 5 weeks reads as a human or late-batch review, not a keyword filter; confounds unseen: the India role's headcount, other candidates, timing.
- **2026-12-07T09:50:18Z** — Application #29 (3R Sustainability — Marketing & Revenue Operations Associate) reached `no_response` (closing) · sent_document #36, #37, #38, #39, #40, #41, #42, #43. Silent for 21 days after applying on 2026-11-16: ambiguous, weeks of silence is not a clear sign of an ATS filter. Confounds: the role is US-only with US work authorization required and no visa sponsorship, so the Resume may never have been the deciding factor; no follow-up was sent; job seeker marked it no_response on 2026-12-07.

## Learned

A candidate pattern graduates here only once at least 3 Applications have landed on the same side of it, with at least one resolving *after* the pattern was first logged (never all post-hoc — see the issue linked above on why a claim can't be confirmed only by outcomes it was noticed from), and the user has explicitly confirmed the promotion. `no_response` alone, however many, never carries a side past this gate — it's a weaker negative than `rejected` and needs at least one stronger data point alongside it.

(none yet)
