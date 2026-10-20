---
paths:
  - "scripts/**"
---

# Live databases

Opening a live database, changing its schema, undoing a bad write (ADR 0009). The rule lives in `CLAUDE.md`, Live databases.

- **Opening one**: through `scripts/data-dir.ts` (`openDb` waits for another session's write instead of failing).
- **A schema change** may only add, and runs at merge time (`assertNothingRemoved`).
- **Undoing a bad write**: from `backups/` or `history/` (`bun scripts/data-snapshot.ts restore <name>`), on the user's yes.
