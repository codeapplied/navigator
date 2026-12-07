# DESIGN (#1082, Phase 3, 2026-12-03 IST): shown for approval, nothing executed

No file was moved, edited (outside this folder) or deleted. `~/.claude` files are proposals only (D4). Evidence: `DIAGNOSIS.md`, `inventory.csv`, `proposals.csv` (every file, one proposed action and reason).

## 1. The cause to design against

The diagnosis found drift, not copies: a fact or procedure written in several places, and no check that the places still agree. History shows the same pattern recurring:

- #293 (2026-10-15) moved procedures out of the always-loaded files. #507 (2026-10-20) found "about 15 have come back since (`AGENTS.md` 683 to about 950 words)" and moved 10 more. Today `AGENTS.md` is 6.9 KB, back above that. Nothing stops the next regrowth.
- #938 changed how an issue is claimed and updated the skill body; three other lines still say "board claim".
- One Elocity job title lives in 6 files; the database holds one value.

So the design is three guards, not a bigger clean-up: one source per fact, a check before a note is written, a size budget on the always-loaded files.

## 2. Open decisions for the job seeker

Each has options, what each gains and gives up, my pick, and how to undo. Nothing is resolved.

| ID | Decision | Options | My pick |
|---|---|---|---|
| **C1** | Elocity title "Trainee" vs "Associate" (6 files) | **a.** Leave the record files alone: `data/documents/platform_profile-upwork_...T081544Z.md` is `sent_document` row 9, superseded by row 10 (sent), and the log holds its hash. Leave the source drafts in `inbox/` (D2). Replace the title in `whats-waiting.md`'s example lines with a placeholder so no real fact is copied. **b.** Also rewrite the inbox draft and the old profile to "Associate" (breaks the Sent Document record; the logged hash stops matching). **c.** Do nothing | **a.** Gains: nothing in the record is rewritten; the agent file stops carrying a fact. Gives up: the inbox "drafted" copy keeps "Trainee" until you correct it. Undo: `git revert` |
| **C2** | Stale "board claim" wording (3 lines) | **a.** Fix the 3 lines to say the draft PR is the claim. **b.** Leave | **a.** One-line edits in `AGENTS.md` l.12, the skill `description:`, `vm-anatomy.md` l.105. Look-back: `AGENTS.md` l.12 was last edited by #855, the skill `description:` by #457, `vm-anatomy.md` l.105 by #366; #938 later changed the claim itself. No earlier decision is undone. Undo: `git revert` |
| **C3** | `gh-project` permission rules | **a.** Remove the 2 `gh-project` helper rules now (the helper is gone, #941 closed); leave the 8 `gh-app gh project` rules until tested. **b.** Remove all 10. **c.** Leave | **a.** `gh-app gh project list --owner codeapplied` ran and printed nothing, which does not show whether the command works (unverified). Undo: re-add the lines |
| **C4** | `vm-setup.md` l.375 self-correcting note | **a.** Delete the note (the lines above already use `~/navigator-data`). **b.** Leave | **a.** Low stakes. Look-back: written by #353 as a warning about `gh-app git clone` output; confirm that output before deleting. Undo: `git revert` |
| **D-A** | Taxonomy | **a.** Label each doc with a Diataxis-style kind in a generated index, move nothing. **b.** Move files into `docs/how-to/`, `reference/`, `explanation/` | **a.** Option b means rewriting about 500 path citations (216 to `docs/agents/`, 286 to `docs/research/`, in scripts, skills and docs). Undo for a: delete the index |
| **D-B** | Naming rule | **a.** One rule per kind, applied to new files only (section 4). **b.** Rename existing files to match | **a.** Renames break the same citations. Existing names stay |
| **D-F** | CLAUDE.md folder tree (4.4 KB) | **a.** Replace it with a 10-line top-level list and a pointer to `docs/vm-anatomy.md`. **b.** Keep it, and add the two missing folders | **a**, but this **reverses #507**, which listed "Folder structure" under "Kept always loaded". So it is yours to approve. Saves about 950 tokens a chat. Undo: `git revert` |
| **D-G** | `AGENTS.md` "Issue order" (5.6 KB) | **a.** Keep the gate lines; move the procedure bullets (Closing, Ticking, Finding an order, Choosing what's next) behind one-line pointers into `docs/agents/issue-tracker.md`. **b.** Leave it | **b** for now. #507 already judged these lines gates; moving them again is the #293-to-#507 cycle with no guard. Revisit after the budget test (D-I) shows the real baseline |
| **D-H** | Ingestion contract | **a.** One landing contract plus a check script (section 5). **b.** Document it only | **a** in two steps: contract and check first, the index second. Costs one script and one test |
| **D-I** | Size guard | **a.** A `bun test` that fails when `CLAUDE.md` + `AGENTS.md` or the always-loaded rules pass a byte budget, and when a permission names a path that does not exist. **b.** Run the built-in `/doctor` now and then (it found the #506 problems) | **a**, plus **b** by hand. `/doctor` is on demand and read by you; the test runs on every change. Look before building: no scripted budget exists |
| **D-J** | `binance-agentic-wallet` skill (17 files in `~/.claude`) | **a.** Remove (it is set `"off"` in `skillOverrides`). **b.** Keep | **a** if you no longer use it. Your install, so Install hygiene applies: ask, record in `installs.md`. Undo: reinstall |
| **D-K** | Easyflux narrative pair in `inbox/` | **a.** You pick which copy stays (source folder, D2). **b.** Leave both | **b** until you decide; the design adds a `source:` marker (section 5) so a second route is visible next time |

## 3. Taxonomy and single source per topic

**Does Diataxis fit?** Partly. Its four kinds are tutorial, how-to, reference, explanation. Here:

| Kind | What it is in this repo | Where it lives today |
|---|---|---|
| how-to | procedures an agent follows | `docs/agents/*`, `.claude/skills/*`, `.claude/rules/*` |
| reference | facts looked up | `CONTEXT.md`, `docs/vm-anatomy.md`, `docs/issue-anatomy.md`, `docs/resume-pipeline.md`, `portfolio/portfolio.md`, `freelance/freelance.md`, `docs/specs/*` |
| explanation | why | `docs/research/*`, `docs/adr/*` (as decisions) |
| tutorial | none: one user, agents read the how-tos | n/a |

Two kinds Diataxis does not have, and this repo needs: **record** (ADRs, `docs/slips/`, `docs/audits/`, `data/documents/` Sent Documents: written once, kept as history) and **source** (`inbox/`, `references/`: raw input, never edited). So: Diataxis labels for the first three, plus `record` and `source`. The proposal is a label in a generated `docs/README.md`, not a folder move (D-A).

**One source per fact** (every other place points, none restates):

| Topic | Single source | Others become |
|---|---|---|
| Job titles, dates, numbers about the job seeker | `portfolio.db` | a pointer, or a placeholder in examples |
| How an issue is claimed | the issue-start skill body | pointer lines |
| What folders exist | `docs/vm-anatomy.md` (built by `scripts/vm-anatomy.ts`) | a short top-level list in CLAUDE.md |
| Permission rules | project `settings.local.json` (project) and `~/.claude/settings.json` (user); the `~/.claude/project-settings/` copy is a backup, not a second list | a documented "backup, do not edit" header |
| What a Sent Document claimed | `sent_document` | files in `data/documents/` are never edited |
| Issue process | `docs/issue-anatomy.md` (what), skills (how), `AGENTS.md` (gates only) | |

## 4. Naming rule

New files only (D-B); existing names stay. Observed today, then proposed:

| Kind | Observed | Rule |
|---|---|---|
| Reference | `references/2026-10-19-linear-write-issues/` | keep: `YYYY-MM-DD-slug/` (text.md, briefing.md, decisions.md) |
| Sent Document | `data/documents/platform_profile-upwork_20260928T081544Z.md` | keep: `<kind>-<slug>_<UTC stamp>.md` |
| ADR | `docs/adr/0009-live-databases-outside-git.md` | keep: `NNNN-slug.md` |
| Research note | `docs/research/resume-summary-structure.md`, plus 6 subfolders | `<topic>-<slug>.md`; a topic with 3+ notes gets a subfolder from then on |
| Audit | `docs/audits/tooling/` | keep: `docs/audits/<topic>/` |
| Inbox source | free-form (`narrative.md`, `iiserpune.md`) | `<topic>.md` with a header (section 5) |

## 5. Ingestion spec

**Reconciled with `yaarjoy-navi-ingest`.** That skill is already the strongest path: `inbox-status.ts` finds `new` or `changed` files by artifact location and hash, `verify-provenance.ts` re-hashes PDFs against sidecars, a Read-back confirms drafts before anything becomes a Fact. It stays as the **Portfolio stage** (entrances 6 and 7). The gap is everything before and beside it: nothing checks a note against what already exists, and nothing marks which route a note came by.

**The pipeline, one contract for every entrance** (steps 1 to 3 are new for repo notes; 4 and 5 are the existing skill where it applies):

1. **Land**: write to the entrance's canonical location (table below).
2. **Identify**: a header on every `inbox/` note and Reference: `source: sync | own_words | assistant-distillation | document` and `origin: <path or URL>`. This is what the Easyflux pair lacked, and it makes a second route visible.
3. **Dedup before write**: hash with `sha256File` (reads CRLF as LF; the two Upwork profiles were logged with CRLF hashes and now hash differently under plain `sha256sum`), then 5-word-shingle containment against the same kind. At 0.5 or more, stop and show the diff to the job seeker. For a Document, check each job title and employer against `portfolio.db`.
4. **Draft and Read-back**: `yaarjoy-navi-ingest` steps 3 to 5, unchanged.
5. **Index**: regenerate `docs/README.md` (a generated file, never hand-edited, like `vm-anatomy.md`).

| # | Entrance (the user's word) | Canonical location | Filename | Template | Dedup key |
|---|---|---|---|---|---|
| 1 | `jot` | Capture page, then by card kind | none for chat answers; story to Portfolio | `docs/agents/capture.md` cards | chunk text hash |
| 2 | bare URL, `post` | a Share row (job-needs tally) | n/a | `docs/agents/job-needs.md` | URL |
| 3 | `ref <url>` | `references/` | `YYYY-MM-DD-slug/` | text.md, briefing.md, decisions.md | URL, then containment |
| 4 | `find jobs` | table in chat, then entrance 2 | n/a | n/a | URL |
| 5 | `gig <url>` | `freelance.db` | n/a | `yaarjoy-navi-gig` | URL |
| 6 | file in `inbox/`, career story, recall | Portfolio via `yaarjoy-navi-ingest` | free-form, with the header | `own_words` chunk | `inbox-status.ts` hash and location |
| 7 | Work export | drafts to `yaarjoy-navi-ingest` | n/a | `docs/agents/work-export.md` | as 6 |
| 8 | mail | `scripts/mail/` | n/a | `.claude/rules/mail.md` | message id |

The user's own words for these are few (diagnosis, section 4). The design does not add a ninth word or rename the eight; it adds the contract under them.

## 6. Per-file decisions

`proposals.csv` holds one row per inventoried file (281). Counts: **254 keep, 8 change, 2 merge-candidate, 17 delete-candidate, 0 archive.** Nothing earns a whole-file delete on the evidence: the 17 are the `binance-agentic-wallet` skill (D-J), a `~/.claude` install set to off. No file qualifies for archive without reading its issue first (an unreferenced file may be cited from GitHub).

| Action | Files |
|---|---|
| change | `CLAUDE.md`, `AGENTS.md`, `.claude/skills/yaarjoy-navi-issue-start/SKILL.md` (description line), `docs/vm-anatomy.md` (line 105), `docs/vm-setup.md` (line 375), `.claude/agents/whats-waiting.md` (lines 64, 91), `.claude/settings.local.json`, `~/.claude/settings.json` (proposal) |
| merge-candidate | `~/.claude/project-settings/navigator/settings.local.json` (copy of the project file), the Easyflux "drafted" narrative (job seeker's choice, source folder) |
| keep, with a note | `data/documents/platform_profile-upwork_*` (Sent Document record), `life-of-a-chat-light.html` (generated twin) |

## 7. Config changes by layer

| Layer | Change | Saves |
|---|---|---|
| Project `CLAUDE.md` | folder tree to a short list plus pointer (D-F); Tooling audit paragraph to `docs/agents/tooling-audit.md` with a one-line pointer | about 4.2 KB, about 1,050 tokens |
| Project `AGENTS.md` | fix "board claim" (C2); the rest per D-G | 0 |
| Project `settings.local.json` | remove the prose sentence (K4), the gone issue-869 worktree rule (K5), 2 `gh-project` rules (C3), `Read(//home/joy/.claude/**)` (K6) | 4 lines |
| `~/.claude/settings.json` (proposal) | dedupe 14 `gh-app` full-path/bare pairs after testing which form the shell matches; the 8 `gh project` rules per C3 | up to 22 lines |
| `~/.claude/CLAUDE.md`, `~/.claude/rules/*` | none | 0 |
| New | a `bun test` for byte budgets and permission paths (D-I) | prevents regrowth |

Total saving about 1,050 tokens of about 11,300 always loaded (9%). Stated plainly: the audit finds little to cut; its main value is the three guards in section 1.

## 8. Look-back trace (each file the design would change)

| File, lines | Read back to | Reverses an earlier decision? |
|---|---|---|
| `CLAUDE.md` 17-46 (tree) | 21 commits; #379, #497, #366 added entries; **#507 kept "Folder structure" always loaded** | **Yes, #507 (D-F)** |
| `CLAUDE.md` 100-112 (Tooling audit and nearby) | #507, #293, #229 moved procedures out of always-loaded files | No: same direction |
| `AGENTS.md` 12 | #855, #822, #425, #457, #340, #335, #293 | No: wording only (C2) |
| issue-start `SKILL.md` line 3 | #457, #446, #293 | No (C2) |
| `docs/vm-anatomy.md` 105 | #366 | No (C2) |
| `docs/vm-setup.md` 372-376 | #353, ADR 0009 | No (C4) |
| `.claude/agents/whats-waiting.md` 60-92 | #941, #940, #535 (removed Priority and gh-project from this file) | No: continues #940 and #941 |
| `data/documents/platform_profile-*` | `sent_document` rows 9 and 10 | Design leaves them untouched |

## 9. Does the Bash-write blind spot weaken any finding?

The chat miner sees Write and Edit calls only, and the saved chats start 2026-10-31 against repo history from 2026-09-20 (about 5 of 10.5 weeks).

| Finding | Depends on the chats? | Effect |
|---|---|---|
| Duplicates, near-duplicates, sizes, stale permissions, C1-C4, K1-K10 | No: file bytes, git and the database | none |
| First writer, trigger prompt (`provenance.csv`) | Yes | weakened: a lower bound, and blank for the first 5 weeks |
| Churn ranking (DIAGNOSIS, section 5) | Yes | weakened; the git commit count is complete and gives a different order: `vm-setup.md` 175, `vm-anatomy.md` 96, `issue-anatomy.md` 87, `CLAUDE.md` 77, `issue-tracker.md` 70, `CONTEXT.md` 68 |
| "Which wording caused which duplicate" | Partly | the Easyflux cause rests on the file headers, the Upwork pair on `sent_document`, C2 on grep; none rests on the chats |
| User wordings (1,948 prompts) | Prompts, not edits | covers 2026-10-31 on only; the earlier wordings are unseen |

No duplicate or conflict finding is weakened. Two corrections to the diagnosis follow from Phase 3 and are made in `DIAGNOSIS.md`: the Upwork pair is an intended supersession, not an accident, and the churn ranking should use commit counts.

## 10. What happens after approval

Phase 4 (execute: the `change` rows, the index, the contract) and Phase 5 (verify: links, budget test, a dry run of the contract on the Easyflux pair) are filed as sub-issues of #1082 on your approval (D3), each with its own Done-when. `~/.claude` changes go through a `~/claude-wt` worktree and a claude-config PR (D4). Any install (a link checker, for example) asks first.
