---
name: yaarjoy-navi-gig
description: Records a freelance Gig, drafts its Proposal letter and tracks the Proposal to its outcome. Use when the job seeker sends an upwork.com/jobs URL or `gig <url>`, or says a Proposal was viewed, answered, won or lost.
---

# Gig

Read `docs/archive/gig/freelance.md` first. Write `freelance.db` only
through `scripts/freelance/freelance.ts`, piping the code into `bun run -`.
Every `now` is `nowIso()`, read at write time.

A Gig is never a Job: it gets no `applications` row.

## 1. Read the Gig

Open the URL in the Playwright browser; the job seeker is logged in there.
For `gig <url>` with no platform, the job seeker describes the request:
ask for whatever the page would have shown.

Capture: title, the client's name as shown, budget type (fixed or hourly)
and amount or range, when it was posted, whether it came as an invite, the
Connects it costs, and the posting's full text.

Done when every field above is captured or marked as not shown.

## 2. Record it

`recordGig(db, {...})`, then `openProposal(db, { gigId, platformProfileId,
now })`: `platformProfileId` is the platform's `platform_profile` row, or
omitted for a direct Gig.

Do not judge whether the Gig is worth a Proposal. The goal for now is
rapport and first contracts; judging worth comes after finished work and
feedback show what goes right and wrong. The job seeker may still skip it:
`moveProposal(db, id, "skipped", { skipReason: <their words>, now })`, and
stop.

## 3. Write the Proposal letter

`/yaarjoy-navi-write proposal_letter`, logged against this Proposal
(`proposalId`). It shows the letter and waits for approval.

## 4. Send on the go-ahead

The job seeker's go-ahead in chat is the only trigger for Submit. Before
it, confirm the platform profile has a version: `latestVersion()` is
stamped on the Proposal as the one live when it went.

Fill the platform's form with the approved letter and bid, submit, then:
- `moveProposal(db, id, "sent", { bidAmount, bidType, connectsSpent, now })`
- `markSent(<navigator db>, <sent_document id>, now)`
- `updateAccountState(db, platformProfileId, { connectsBalance, now })`
  with the balance the platform now shows

The writes need no commit: the live databases' history records them at the end of the turn (CLAUDE.md, "Live databases").

## 5. Move it on

When the job seeker reports news (viewed, interview, won, lost, no reply),
or you see it on the platform, `moveProposal()` to that status with a note
of what happened. `won` is the first contract: tell the job seeker that
Clients and Engagements get designed now (spec decision 17), before the
work starts.

## Weekly stats

After the first Proposal is sent, once a week while in the account, read
the platform's stats page and `recordStats(db, {...})` with the whole read
in `raw`.
