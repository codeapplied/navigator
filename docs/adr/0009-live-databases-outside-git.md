# The live databases sit outside git, one shared copy, with a readable history

Several Claude sessions now work at once, each in its own worktree, and each worktree held its own copy of `navigator.db`, `portfolio.db` and `freelance.db`. Git can't merge two edited copies of a database: whichever copy is kept, the other's rows are silently dropped, and a session reads whatever its own copy last saw. It already happened once (#97, two diverged `portfolio.db` and `navigator.db` reconciled by hand). On 2026-10-12 the job seeker chose to move the three databases to one folder outside the repo, `/home/joy/navigator-data`, read and written by every session. That folder is its own private repo, `codeapplied/navigator-data`, holding a text copy of each database (`sqlite3 .dump`), committed and pushed at the end of each turn that changed one.

## Considered options

- **Keep the databases in git, one writer branch at a time** (the old `yaarjoy-git` step): rejected. It relied on every session remembering a check, left each worktree reading a stale copy, and still loses rows when two branches both write.
- **Litestream, streaming every change to cloud storage**: not chosen. It restores to any moment and closes the gap between turns, but needs an install and an Azure storage account, and its copies aren't readable as diffs. Simon Willison reports running it in production for years without incident ("Litestream v0.5.0", 2025-10-03), so it stays the upgrade if losing up to a turn of changes ever matters.
- **Keep the binary `.db` in git with a readable diff** (`git config diff.sqlite3.textconv`): rejected. It fixes reading the history, not the two copies.

## Consequences

- SQLite lets one session write at a time and makes the others wait (sqlite.org, "Appropriate Uses For SQLite"). Bun's default wait is 0, which fails at once with "database is locked", so every script opens a database through `openDb` in `scripts/data-dir.ts`, which waits up to 5 seconds. A test runs two writers at once.
- A bad write reaches every session at once, with no branch to catch it. The newest-20 backups before each write, now made with `VACUUM INTO` because a file copy taken mid-write can be corrupt (sqlite.org, "How To Corrupt An SQLite Database File", 1.2), and the text history undo it: `bun scripts/data-snapshot.ts restore <name>` rebuilds a database beside the live one, and swapping it in is the job seeker's call.
- A schema change reaches the live databases before its code merges, so a migration may only add: `assertNothingRemoved` checks every table, column and row inside the migration's transaction and rolls back otherwise.
- The history holds the saved site passwords as readable text in a private repo, the same exposure `navigator.db` had in the private navigator repo.
- Changes between the end of one turn and a VM disk loss are lost; the backups on the VM don't survive the disk.
- A fresh clone of navigator no longer holds the databases. On a new machine, clone `codeapplied/navigator-data` and rebuild each database from `history/` (`docs/vm-setup.md`).
- `portfolio/` and `freelance/` now hold only their `.md`; the two-file rule is gone.
