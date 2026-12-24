---
paths:
  - "scripts/**"
---

# Live databases

Opening a live database, changing its schema, undoing a bad write (ADR 0009). The rule lives in `CLAUDE.md`, Live databases.

- **What the data folder holds** (`/home/joy/navigator-data/`, its own private repo; moved here from `CLAUDE.md`'s tree by #1082):
  - `navigator.db`: `profile` (applicant details), `applications` (every job reviewed, `kind = 'job'`, and every person reached by outreach, `kind = 'person'`; a count of Jobs reads `kind = 'job'`), `contacts` (one row per person, linked to their `applications` row), `accounts` (site logins), `sent_document` (every Sent Document), `build_log` (frozen, pre-2026-09-23 Resumes).
  - `backups/`: copies made before each write, the newest 20 per database; not in git.
  - `history/`: a readable text copy of each database, committed and pushed at the end of each turn that changed one.
- **Opening one**: through `scripts/data-dir.ts` (`openDb` waits for another session's write instead of failing).
- **A schema change** may only add, and runs at merge time (`assertNothingRemoved`).
- **Undoing a bad write**: from `backups/` or `history/` (`bun scripts/data-snapshot.ts restore <name>`), on the user's yes.
