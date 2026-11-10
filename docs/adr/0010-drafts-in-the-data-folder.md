# Drafts live in the shared data folder, one folder per issue or Job

`resume/drafts/` was git-ignored inside each worktree. On `/exit` the issue pane saves leftovers with `git status`, which skips ignored files, and then runs `git worktree remove --force`, so a chat's Drafts were deleted with its worktree (#765 lost its first Drafts on 2026-11-05). Chats in the main folder shared one set of names and overwrote each other (#768). On 2026-11-06 the job seeker chose the shared data folder for Drafts (#774).

Drafts of every Document kind, with a Resume's outcomes file, sit in `navigator-data/drafts/issue-<n>/` for a chat on an issue, or `job-<application id>/` for a Job's Documents. This adds to ADR 0009 (the data folder already holds what no worktree may lose); it reverses nothing.

## Considered options

- **Commit Drafts on the branch**: rejected. Drafts then merge into `main`, and a Draft that is thrown away still lands in the repo's history.
- **The pane saves ignored files on `/exit`**: rejected. It fixes only the one exit path; a crash or a `/clear` still leaves the Drafts in a worktree that something else removes.

## Consequences

- `scripts/data-snapshot.ts` commits and pushes `drafts/` with `history/`, so a folder emptied after finalize or a send stays in the private repo's history.
- `finalize` and `markSent` remove only that Draft's own files in code; other unsent Drafts beside it stay. The Resume outcomes file and the folder go once nothing else is left. `markSent` names the Draft by its `draft` option, else by the sent Document's file name. A Base Resume send (`sendBase`) has no Draft and removes nothing.
- The job seeker chose this over wiping the whole folder, which would lose unsent Drafts of other kinds (2026-11-06, PR #801 review).
- A Selection builds the same PDF every time (#798), so the Selection is the only thing a Draft needs saved; the Approve press's hash still matches after a rebuild.
- `bun test` points the Drafts root at a temp folder (`test-setup.ts`), so no test touches the live Drafts.
- The saved Approve press itself is #799.
