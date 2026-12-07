# DIAGNOSIS (#1082, Phases 1 and 2, 2026-12-03 IST)

Evidence only. Nothing moved, nothing deleted. Every number below was measured this session; the scripts are in `tools/` and the raw tables beside this file.

## What was measured

| Item | Result | How |
|---|---|---|
| Files inventoried | 281: 151 navigator docs, 29 project config, 49 user config (`~/.claude`, 77 tracked files, md/json plus the binance skill), 31 `inbox/`, 21 `references/` | `tools/inventory.ts`, tracked `md/html/txt/yml` files plus `~/.claude` and the untracked `settings.local.json` |
| Saved chats mined | 384 transcript files in 126 folders of `~/.claude/projects/-home-joy-navigator*` (main plus issue worktrees) | `tools/mine.ts` |
| Write/Edit calls found | 1,418, each with file, session, time, trigger prompt (`scratch` copy: `edits.csv`, not committed: 310 KB of prompt text) | same |
| User prompts found | 1,948 | `tools/prompts.ts` |
| Exact duplicates (sha256) | 1 group: the project `settings.local.json` and its mirror `~/.claude/project-settings/navigator/settings.local.json` | `inventory.csv` |
| Near-duplicates | 32 pairs at containment 0.3 or Jaccard 0.2 on 5-word shingles; 5 matter (below) | `near-dups.csv` |

Limits, stated so nothing reads as more than it is:
- **Bash writes are invisible to the miner.** 233 of 281 files show no Write/Edit call in the chats (`cat >`, `sed -i`, `git mv` and scripts write files too). "First writer" in `provenance.csv` is therefore a lower bound; the `first_commit` columns are the firmer record.
- Shingle similarity finds copied wording, not two files that say the same thing in different words. Verbatim overlap between the big instruction files is low (below), so overlap in meaning is unmeasured.
- `first_commit` uses `git log --follow --diff-filter=A`; a file renamed before this audit shows the rename commit.
- "Inbound refs" counts other inventoried files that contain the path or file name. Zero is a candidate list, not proof a file is unused (research notes are cited by issues on GitHub, which this audit did not read).
- `~/.claude.json` was not opened. Live databases were read only to check one fact (below).

## 1. Duplicates

| Kind | Files | Finding |
|---|---|---|
| Exact | `.claude/settings.local.json` (untracked) and `~/.claude/project-settings/navigator/settings.local.json` | Same bytes. The second is the backup copy the config repo keeps; expected, but it means a permission edit exists twice and drifts on the next edit. |
| Near (0.98) | `inbox/easyflux/narrative.md` and `inbox/easyflux/Amazon Listings Sub-Project narrative-easyflux-amazon-drafted.md` | 5 differing lines: the headers (one says "Synced one-way from careers\linkedin-profile\...", the other "this file is the prose distillation") and the Elocity job title. Two ingestion routes produced two copies of one story. A source folder: reported, not reorganized (D2). |
| Near (0.85) | `data/documents/platform_profile-upwork_20260928T081544Z.md` and `...T091011Z.md` | Same profile written twice, 1 h 25 min apart; they differ in the Elocity job title and a few lines. **Corrected in Phase 3:** this is a recorded supersession, not an accident: `sent_document` row 10 (sent) has `supersedes_id` 9 (approved, never sent), and both rows hold these paths. Their logged hashes match the files read as CRLF, not LF (the laptop wrote CRLF; `sha256File` normalises it), so plain `sha256sum` shows a mismatch that is not tampering. |
| Near (1.00 Jaccard) | `docs/figures/life-of-a-chat/life-of-a-chat.html` and `...-light.html` | Same bytes except line 114's `data-theme` and its generated body: dark and light builds of one figure (`build.mjs` makes both). Intended; generated output sitting next to its source. |
| Near (spurious) | `scripts/annoys.html` and `~/.claude/lavish.md`, and 15 pairs among `scripts/laptop/screens/*.txt` | Containment of a short file inside a longer one; the screens are terminal message templates sharing boilerplate. Not documentation duplicates. |

Repeated long lines (90+ characters, same line in 2+ files): 273 lines; the repeats are mostly list boilerplate in the 49 binance-skill reference files and the laptop screen templates (`repeated-lines.txt` in scratch). Between the instruction files that matter the verbatim overlap is low: AGENTS.md "Issue order" shares 0.02 of its 6-word runs with the issue-start skill and 0.00 to 0.02 with `issue-anatomy.md`, `github.md`, `issue-tracker.md` and `decision-rights.md`; CLAUDE.md's folder tree shares 0.00 with `vm-anatomy.md`.

**So the mess is mostly drift (an old wording left standing after a later decision) rather than copies.**

## 2. Conflicts for the job seeker to decide

Nothing below was resolved. Each row says what I checked.

| # | Two places that disagree | Checked | Likely answer (yours to confirm) |
|---|---|---|---|
| C1 | **Elocity job title.** "Management **Trainee** (Sales and Marketing Engineer)" in `inbox/easyflux/Amazon Listings...drafted.md`, `data/documents/platform_profile-upwork_20260928T081544Z.md` and the example lines in `.claude/agents/whats-waiting.md` (lines 64 and 91), against "Management **Associate** - Sales & Marketing Engineer" in `inbox/easyflux/narrative.md`, `platform_profile-upwork_...T091011Z.md`, `Resume-G.json` and `Resume-I.json` ("Management Associate, Sales & Marketing") | `portfolio.db` experience row 1, read only: "Management Associate - Sales & Marketing Engineer", 2026-04 to 2026-08 | "Associate" is the record. Which copies get corrected, and whether the earlier Upwork profile (`...081544Z`) was ever sent, is your call. |
| C2 | **How an issue is claimed.** `AGENTS.md` line 12 ("the board claim"), the issue-start skill's `description:` line ("claim it on the Navigator board") and `docs/vm-anatomy.md` line 105 ("work-guard releases the board claim") against the skill body ("the draft PR is the claim (#938, reversing #168's board claim)") | grep and reading the skill body | #938 decided the draft PR. These three lines are stale wording, not a live disagreement; the question is only whether to fix them in Phase 4. |
| C3 | **`gh project` permissions.** User settings allow 8 `gh-app gh project ...` rules; project settings allow `/home/joy/.local/bin/gh-project` twice. #941 (closed) is "Remove gh-project and revoke the classic board key" and `~/.local/bin/gh-project` does not exist | `ls`, `gh-app gh issue view 941` | Whether `gh-app gh project ...` still works after #941 is **unverified**; the `gh-project` helper entries are certainly stale. |
| C4 | **`docs/vm-setup.md` line 375**: says `gh-app git clone` prints a target of `~/forks/navigator-data` and tells the reader to use `~/navigator-data` instead; the step above it (lines 372-373) already uses `~/navigator-data` | read | A correction written into the doc rather than into the command; one place to tidy. Low stakes. |

## 3. Claude config

### Size, by layer (bytes; tokens are bytes divided by 4, an approximation)

| Layer | Loaded | Bytes | About tokens |
|---|---|---|---|
| `CLAUDE.md` (+ `@AGENTS.md`) | every chat in this repo | 13,401 + 6,928 | 5,100 |
| `~/.claude/CLAUDE.md` | every chat | 4,913 | 1,200 |
| `~/.claude/rules/` six files (no `paths:` frontmatter) | every chat | 20,065 (safe-execution 11,403; plain-language 3,062; catch-tray 2,438; look-back 1,363; parking-band 1,194; tab-names 605) | 5,000 |
| Always-loaded total | | 45,307 | ~11,300 |
| Project rules `mail`, `resume-build`, `live-databases`, `file-hashes` | only with a matching path (`mail` and `resume-build` carry `paths:`; the other two were not checked) | 4,500 | n/a |
| Skills: issue-start 26,540; write 21,662; ingest 8,872; issue-file 5,436; handoff 4,945; browser 4,277; log-outcome 3,243; gig 2,806 | loaded when invoked | 77,781 | n/a |
| `CONTEXT.md` | read on demand (not imported) | 29,055 | n/a |
| `~/.claude/settings.json` | 13,489 bytes, 44 allow rules, 0 deny, 0 ask, `defaultMode: auto` | | |

CLAUDE.md sections by size: Folder structure 4,457 (a third of the file), Job application workflow 4,376, Working with the user 1,414, Environment gotchas 937, Tooling audit 823, One-off code 732. AGENTS.md: "Issue order" alone is 5,586 of 6,928 bytes.

### Findings

| # | Finding | Evidence |
|---|---|---|
| K1 | The folder tree is stale. It lacks `plugins/` and `docs/figures/` (its comment on `docs/` lists some, not all, subfolders) and is the second-largest block in an always-loaded file. `vm-anatomy.md` is already the generated map (rebuilt by `scripts/vm-anatomy.ts`) | CLAUDE.md vs `ls`; 0.00 shared wording with `vm-anatomy.md` |
| K2 | AGENTS.md "Issue order" (5,586 bytes) is a manual for starting, claiming, closing and ordering issues, read in every chat whether or not the chat touches an issue; the same procedures live in the issue-start skill, `issue-anatomy.md`, `github.md`, `issue-tracker.md` | section sizes; verbatim overlap near zero, so it is two writings of related rules, not a copy |
| K3 | CLAUDE.md "Tooling audit" (823 bytes) is a one-off command recipe, used when the job seeker says "show the audit" | read |
| K4 | `.claude/settings.local.json` holds a **prose sentence as a permission** ("Protected changes may go to the user's permission prompt: ...") in `allow`. It matches no tool, so it does nothing | line read |
| K5 | `settings.local.json` allows `Bash(bun /home/joy/navigator/.claude/worktrees/issue-869-answer-wake-up/scripts/review-model.ts)`: that worktree no longer exists (`ls` failed) | checked |
| K6 | `Read(//home/joy/**)` makes `Read(//home/joy/.claude/**)` redundant, and user settings allow bare `Read` as well | read |
| K7 | In user settings every `gh-app` rule appears twice, once with the full path `/home/joy/.local/bin/gh-app` and once as bare `gh-app` (14 pairs). The project file repeats `gh-app gh issue comment *` in both forms | read; whether the duplicates are needed (shell resolves one or the other) is unverified |
| K8 | `settings.local.json` is git-ignored in the repo but backed up as a copy in the config repo: two sources of truth for one permission list | exact-duplicate hash |
| K9 | Project agent `whats-waiting.md` example lines use the superseded job title (C1) | line 64, 91 |
| K10 | `~/.claude/CLAUDE.md` "Subagent choice" (1,125 bytes) is a table of model picks that sits beside `~/.claude/agents/Explore.md` (`model: haiku`) and `CLAUDE_CODE_SUBAGENT_MODEL` in settings; the three agree today. Unchanged risk: a change in one needs the other two | read |

Checked and found consistent: AGENTS.md "No cap on issues In progress" (#899) matches `docs/agents/github.md` ("Track, Size and Priority are gone (#940)"); `#736 step 5` and `#873` references in the issue-start skill agree with AGENTS.md on who opens the next pane.

## 4. Ingestion: wordings, and which caused which duplicates

### The ways in, as the repo words them now

| Wording | Where it is defined | Lands in | Files that mention it |
|---|---|---|---|
| `jot` | CLAUDE.md, `docs/agents/capture.md` | Capture page cards | 3 |
| bare URL / `post` | CLAUDE.md, `docs/agents/job-needs.md` | a Share (job-needs tally) | 5 mention "Share" |
| `ref <url>` | CLAUDE.md, `docs/agents/references.md` | a Reference folder (`references/<date>-<slug>/`) | 3 |
| `find jobs` | CLAUDE.md, `docs/agents/job-needs.md` | a table of Jobs | |
| `gig <url>` | CLAUDE.md, `yaarjoy-navi-gig` | a Gig row in `freelance.db` | |
| a file in `inbox/`, a career story, "recall" | `yaarjoy-navi-ingest` | Portfolio drafts, then a Read-back | "ingest" 9 files, "Read-back" 13, "recall" 7 |
| a Work export | `docs/agents/work-export.md` | drafts "handed to `/yaarjoy-navi-ingest`" | 4 |
| mail | CLAUDE.md, `.claude/rules/mail.md` | `scripts/mail/` | |

That is eight entrances with eight vocabularies. Three of them (`jot` story cards, a Work export, recall) end in the same skill, `yaarjoy-navi-ingest`; the rest end elsewhere.

### What the user actually typed (saved chats, 1,948 prompts)

The user's own words for it are few: "ingest the grade sheet, then issue 765" (1 chat, 2026-11-10), "find jobs" (2 chats), "post it" and "post handover" (2 chats), "file it" (13 chats; this means *file an issue*, not ingest), one "put this in" and one "add this to 945". No `jot` or `ref` prompt matched in the scanned prompt text (first 400 characters of each). `wordings.csv` holds the rest; its `import` row (160 hits) is code in pasted diffs, not intent. The pasted brief for this issue is the only prompt using "ingestion" as a noun.

### Which wording made which duplicate

| Duplicate | Cause that the evidence supports | Evidence strength |
|---|---|---|
| Two Easyflux narratives (0.98) | Two routes into `inbox/`: a one-way sync from the laptop's `careers\linkedin-profile\...` folder, and a "prose distillation" written by chat. Their headers say so. The two later diverged on the Elocity title | firm: the file headers state both routes |
| Two Upwork platform profiles (0.85), 1 h 25 min apart | A new timestamped file per run with nothing marking the older one superseded | partly firm (names, times, diff); the cause (a re-run) is inferred |
| Elocity "Trainee" vs "Associate" across 6 files (C1) | The same fact was written into several files by hand at different times; the Portfolio database holds one value, and nothing re-checks the copies against it | the database value is read; the copy history is inferred |
| Stale "board claim" wording (C2) | #938 changed the claim and updated the skill body but not three other places that restate it | firm: grep |

The old words ("ingest", "Read-back", "recall", "Capture", "Share", "Reference") are not the cause of any duplicate I can show. The common cause is a fact or procedure written in more than one place with no single source that the other places point to.

## 5. Where edits pile up (churn)

**Superseded by git (Phase 3):** the saved chats start 2026-10-31 (repo history starts 2026-09-20) and miss Bash writes, so this ranking is a lower bound. Commit counts are complete: `docs/vm-setup.md` 175, `docs/vm-anatomy.md` 96, `docs/issue-anatomy.md` 87, `CLAUDE.md` 77, `docs/agents/issue-tracker.md` 70, `CONTEXT.md` 68. The chat-based ranking, by distinct chats that wrote the file (Write/Edit calls only): `docs/vm-setup.md` 10 chats; `yaarjoy-navi-issue-start/SKILL.md` 9; `docs/agents/issue-tracker.md` 8; `yaarjoy-navi-write/quality-bar.md` 8; `portfolio/portfolio.md`, `docs/issue-anatomy.md`, `yaarjoy-navi-write/SKILL.md` and `resume.md` 7 each. The 70 files in `docs/research/` hold 1.9 MB; the 36 `resume-*` notes among them overlap in topic (e.g. summary, bullets, skills, density, keywords), though not in wording.

Docs with no other inventoried file pointing at them (candidates, not verdicts): 56, including 5 ADRs (0002, 0003, 0007, 0009, 0010), 22 `docs/research` notes, 4 `data/documents` files, 2 GitHub issue templates, and test fixtures under `scripts/`.

## 6. What Phase 3 must still design

- A single source for each repeated fact (job title, claim mechanism) that other files point to.
- A rule for a second route into the same story (sync vs distillation).
- Which of K1 to K10 move, merge, archive or shrink.
- Reconciling with `yaarjoy-navi-ingest`: it covers Portfolio material only; the eight entrances above are broader.
- Open: the job seeker's list of conflicts C1 to C4 and whether the stale permissions (K4 to K7) are theirs to prune or mine.

Not read: GitHub issue bodies (the "why" behind most rules), `~/.claude.json`, the full text of `CONTEXT.md` and the research notes. Phase 3 reads what it proposes to change.
