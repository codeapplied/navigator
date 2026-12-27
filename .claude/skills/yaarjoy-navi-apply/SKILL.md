---
name: yaarjoy-navi-apply
description: The records, Documents, storage and outcome rules for job work in navigator. Use at the start of a job chat or a lead or worker chat (a Job link, "apply to X", the daily check, a Document), and before any read or write of navigator.db, portfolio.db or freelance.db.
---

# Job work: records and storage

Moved here from `CLAUDE.md`, Job application workflow (#1362 D8). `CLAUDE.md` keeps the routing table, the Browser rule (Submit and Send wait for the user's go-ahead) and the Accounts line. A lead or worker chat (#1287) loads this skill at its start, like any job chat.

- **Records**: each job reviewed gets an `applications` row. Status is `prospect` while preparing (also a company approached with no Job, and the standing LinkedIn / standalone-Resume rows), `applied` on submit (recorded with the Documents sent, by `/yaarjoy-navi-write`'s last step), or `skipped` with a `skip_reason` when the user drops it. Timestamps are UTC ISO read from the system clock at write time, never a remembered date.
- **Documents**: any Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study, Proposal letter, Platform profile, Story card or Gap report, for a Job, a Gig or standalone, goes through `/yaarjoy-navi-write`. It holds the research, curation and wording rules, and logs every Sent Document in `sent_document`, the only record of what was claimed.
- **File delivery across Remote Control**: Claude Code does not expose which client (phone vs laptop/VS Code) sent the current message. When you share a file, always do both: send it with `SendUserFile` and include its absolute repo path in chat.
- **Outcomes**: when an Application reaches `screening`, `interview`, `offer`, `rejected`, `no_response` or `withdrawn`, run `/yaarjoy-navi-log-outcome` right away. It feeds `docs/fit-playbook.md`, and only writes to Learned on the user's explicit confirmation.
- **Storage**: `navigator.db` (SQLite, in the data folder named in `CLAUDE.md`, Folder structure, history in a private repo) holds everything captured, passwords included, until the user says otherwise. Freelance records (Gigs, Proposals, platform profiles) live in `freelance.db`: read `docs/archive/gig/freelance.md` first. The schema grows on demand: ask the user what to record and when before adding a table. The exception is the career context (raw stories, Facts, narrative context, capabilities, working style, traits): it lives in `portfolio.db`, never in `navigator.db`. Read `portfolio/portfolio.md` first, before any query or write; it holds the `sent_document` exception.
- **Live databases**: every session reads and writes the same copy, so a write is seen everywhere at once and needs no branch or merge. Opening one, a schema change, and undoing a bad write (on the user's yes): `.claude/rules/live-databases.md`.
