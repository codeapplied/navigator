# One Sent Document log across job hunting and freelance

Freelance records (Gigs, Proposals, Clients, Engagements) live in their own `freelance/freelance.db`, apart from job-hunting Applications in `data/navigator.db`. Sent Documents are the exception: a Proposal letter is logged in the same `sent_document` table as a Resume or Cover letter, pointing at its Proposal instead of an Application. The records are kept apart because they are different work; what the job seeker has claimed in public is one audit trail whoever read it, and a Claim limit added later has to be checked against everything already sent in one place.

## Considered options

- **A separate Sent Document log in `freelance.db`**: rejected, because it splits the claims history in two, and every audit of a Claim limit would have to query both.
- **Freelance work as a Standing Application**, the way LinkedIn copy is logged: rejected, because it puts freelance records back into job hunting, the mixing the separate database exists to avoid.

## Consequences

- A `sent_document` row points at either an Application or a Proposal, never both and never neither. The Proposal lives in another database, so SQLite can't enforce that link; the code that logs it must check it.
