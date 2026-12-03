# VERIFICATION (#1082, Phase 5, 2026-12-03 IST)

Run on branch `issue-1082-docs-reorg` after merging `origin/main` (head `ef10600`: it holds #1084, #1085, #1086, #1087). Old tree = commit `86cb8d6`, extracted with `git archive` into a temp folder. Real output below; nothing softened.

| # | Check | Result |
|---|---|---|
| 1 | Link check, `lychee --offline` | **The literal target "0 broken links" is NOT met.** 0 errors in repo-authored docs, 130 in untouched sources (D2), identical on `86cb8d6`; accepted as is by the job seeker (no exclusion config) |
| 2 | Old paths from MOVES.md; dangling text | MOVES.md empty (nothing moved); **2 dangling statements found** |
| 3 | Dedup rerun | pass: no new duplicate; the Easyflux pair stays (D16) |
| 4 | Content preservation | 14 of 4,301 old paragraphs not found, each traced to a commit; 13 by this issue (D5, D6, D8, D11, regenerated lists), 1 by #1087. **One thin real loss in the CLAUDE.md data-folder block, now restored (below)** |
| 5 | `git log --follow`, `bun test` | no file moved or deleted (`git diff -M --name-status 86cb8d6..HEAD`: 23 added, 9 modified, 0 renamed, 0 deleted); `bun test` 1,697 pass, 0 fail |
| 6 | Fresh-session context | quoted from the parent; 41,041 B vs 45,307 B confirmed by me |
| 7 | Replay of 3 past ingest prompts | **Run after the job seeker tick (7a, 7b).** Nothing landed and no duplicate in any run; P3 as predicted, P1 and P2 differ in detail (P1 header, P2 routing); 2 gaps found |

## 1. Link check

Command, run over every tracked markdown file (195 files):

```
git ls-files -z '*.md' | xargs -0 lychee --offline --no-progress --format json
```

Result: `2339 Total, 1601 Unique, 51 OK, 130 Errors, 2158 Excluded` (lychee 0.24.2, `--offline`, so web links are excluded, not checked).

The 130 errors by the markdown file that holds the link:

| Folder | Errors | Kind |
|---|---|---|
| `references/2026-10-19-rea-reverse-engineer-anything` | 78 (1 file) | a captured third-party README whose relative links point into the original repo |
| `references/2026-10-19-github-projects-best-practices` | 27 (1 file) | the same: a captured page with relative links |
| `inbox/elocity` | 25 (3 files) | a pasted README of the Elocity rebuilds, links into a repo not in `inbox/` |
| everything else (docs, skills, rules, agents, root files, portfolio, resume) | **0** | |

The same command on the old tree (`86cb8d6`) gives the same totals: `130 errors, 2339 total`, the same three folders with the same counts. So the reorg added no broken link and removed none. The target "0 broken links" is not met: 130 remain, all in `inbox/` and `references/`, which are sources the reorg does not touch (D2). The literal "0 broken links" target is not met, and the reason is plain: the 130 sit in `references/` and `inbox/`, which this audit does not reorganize (D2) and which hold captured third-party and pasted text whose relative links point into repositories that are not here. Fixing them would mean editing that text. The job seeker accepted this result as it is ("accept as is", relayed by the parent 2026-12-03), with no lychee exclusion config added.

Not checked: web links (`--offline`), links in `html`, `yml` and `json` files, and `~/.claude`'s markdown (outside this repo).

## 2. Old paths and dangling text

`MOVES.md` has a header and no rows: Phases 0 to 4 moved no file, so there is no old path to search for and the grep has 0 hits by construction.

Dangling-text check for what was removed or relocated, by `git grep` outside `docs/audits/`, `references/` and `inbox/`:

| Removed or relocated | Search | Result |
|---|---|---|
| `CLAUDE.md` folder tree | `folder tree`, `Folder structure` | 1 hit: the new `## Folder structure` heading in `CLAUDE.md` itself. No other file cites the old tree. Pass |
| Tooling audit paragraph | `tooling-audit.md` | `CLAUDE.md` line 52 points to `docs/agents/tooling-audit.md`, which exists. Pass |
| `vm-setup.md` l.375 note | `forks/navigator-data` | 0 hits in docs; 1 in `scripts/vm/gh-app.test.ts:411`, a test fixture path, not the note. Pass |
| `binance-agentic-wallet` skill | `git grep -i binance` | **Fail: `docs/vm-anatomy.md` lines 136 and 170 still say "kept switched off, not removed" and describe it as installed, and rows at lines 340 and 349 list `~/.claude/skills/binance-agentic-wallet/references/...` as "used by". Why: claude-config PR 66 removed the skill on `origin/main` of `~/.claude` (0 binance files there), but the live `~/.claude` still has the folder (the live pull is held), so the map still describes the live machine. Fix after the live pull: re-run `bun scripts/vm-anatomy.ts --write` and edit lines 136 and 170.** `scripts/relay/fixtures/choices/257.json` holds the word in saved issue text (a test fixture), not a reference |

## 3. Dedup rerun

Same tools as Phase 2 (`tools/inventory.ts`, `tools/near.ts`) on the merged tree: 287 files (281 before, 6 more).

| Item | Before | Now |
|---|---|---|
| Exact duplicate groups | 1 | 1: `settings.local.json` and its `~/.claude/project-settings/navigator/` backup copy as the live `~/.claude` holds it. claude-config PR 66 added a `_comment` "BACKUP COPY" line to the backup on `origin/main`, so after the live pull the two will no longer be byte-identical |
| Near-duplicate pairs (containment 0.3 or Jaccard 0.2) | 32 | 32; no pair is new |
| Easyflux pair | containment 1.00, Jaccard 0.98 | 0.99 / 0.97: kept by decision D16; each file now starts with `source:` and `origin:` lines (read from the files) |
| Upwork profile pair | 0.85 / 0.73 | unchanged: an intended supersession (`sent_document` rows 9 and 10) |
| `binance-agentic-wallet` reference pair | 0.31 | still listed, because the rerun reads the live `~/.claude`, where the skill is still present |

Caveat: the rerun reads the live `~/.claude`, not claude-config's `origin/main`, so it does not see the merged PRs 66 and 68 until the live pull happens.

## 4. Content preservation

`tools/preservation.ts`: every unique normalized paragraph (30 characters or more, lowercase, markdown marks removed) of the 189 markdown files at `86cb8d6` is searched for in the 195 markdown files of the new tree. Result: `{"oldFiles":189,"uniqueParagraphs":4301,"missing":14}`.

The 14, each traced with `git log 86cb8d6..HEAD -- <file>`:

| # | File | Paragraph | Why it is gone | Deliberate? |
|---|---|---|---|---|
| 1-3 | `.claude/agents/whats-waiting.md` | 3 example lines naming the Elocity title and `inbox/elocity/...` | #1084 replaced real titles in examples with placeholders (D5) | yes, D5 |
| 4 | `.claude/skills/yaarjoy-navi-issue-start/SKILL.md` | the `description:` front matter | "claim it on the Navigator board" became "claim it with a draft PR" (D6) | yes, D6 |
| 5 | `AGENTS.md` | the "Issue order" bullet list, one paragraph | its "Starting an issue" line now says the claim is the draft PR (#938) (D6); the other bullets in it are unchanged | yes, D6 |
| 6 | `CLAUDE.md` | the folder tree block | replaced by the short top-level list and pointer (D11, reverses #507) | yes, D11 |
| 7 | `CLAUDE.md` | the live-databases tree (`navigator-data/` with its files) | folded into one prose paragraph; every name is kept in the new paragraph (`navigator.db`, `portfolio.db`, `freelance.db`, `drafts/`, `backups/`, `history/`) | yes, D11, **but the old per-database lines were not all kept elsewhere**: see the loss note below |
| 8 | `docs/vm-anatomy.md` | the SessionStart-to-SessionEnd Mermaid diagram | line 105 said "releases the board claim" (D6) | yes, D6 |
| 9-12 | `docs/vm-anatomy.md` | the generated tables for skills (global, project), scripts and helpers | rebuilt by `bun scripts/vm-anatomy.ts --write` for the new files (the contract, docs index, check scripts, tooling-audit doc) | yes: generated lists |
| 13 | `docs/vm-setup.md` | the `gh-app git clone` note (l.375) | removed (C4, D8); its second sentence "Set the bot as the commit author there too" is kept | yes, D8 |
| 14 | `docs/vm-setup.md` | the `cp scripts/vm/tmux.conf ...` step | edited by #1087 (`92adaee`, "stale tmux-guard line"); the design did not list this line | **by #1087, not in the design**: see its commit; flagged so the job seeker knows |

**Loss note (paragraph 7).** The old block described `navigator.db` (`profile`, `applications`, `accounts` (site logins), `sent_document`, `build_log` (frozen, pre-2026-09-23 Resumes)), `portfolio.db`, `freelance.db`, and `drafts/`, `backups/`, `history/`. Searched with `git grep` outside audits, references and inbox: the Draft folder and finalize-or-send removal survive in `CONTEXT.md` line 78, `docs/resume-pipeline.md` lines 116 and 127, `docs/vm-anatomy.md` line 112 and `scripts/data-dir.ts`. **Not found anywhere in the repo now: "backups/: copies made before each write, newest 20 per database, not in git", the `accounts (site logins)` and `build_log (frozen, pre-2026-09-23 Resumes)` descriptions, and "history/: committed and pushed at the end of each turn that changed one".** The design (D11) kept the folder names and pointers but did not list these lines as deliberate. **Restored (job seeker: "1 yes"):** the four facts are now in `.claude/rules/live-databases.md` under "What the data folder holds". Rerun of `tools/preservation.ts`: still `{"oldFiles":189,"uniqueParagraphs":4301,"missing":14}`, as expected, because it compares whole paragraphs and the old tree-block paragraph still differs from any new one. The fact-level check, `git grep` for each phrase outside audits, references and inbox: `newest 20 per database` found at `live-databases.md:12`; `accounts (site logins)` and `build_log (frozen, pre-2026-09-23` found at `live-databases.md:11`; `committed and pushed at the end of each turn` found at `live-databases.md:13` (and in ADR 0009). All four present.

Limits: a paragraph that moved into a longer one is found (substring match), a paragraph reworded is reported missing; both kinds are listed above. Only the navigator repo's markdown was compared. The `~/.claude` side (claude-config PRs 66 and 68: settings edits, the binance removal, a backup header, `installs.md` entries) was not compared paragraph by paragraph.

## 5. History and tests

- `git log --follow` on a moved file: none moved (MOVES.md is empty), so there is nothing to follow.
- `bun test`, full suite: `1697 pass, 0 fail, 10174 expect() calls, Ran 1697 tests across 145 files [229.61s]`, exit code 0.

## 6. Context size

Quoted from the parent, who ran `/context` in a fresh session (not run by me): Memory files 14.8k tokens, project `CLAUDE.md` 3.5k, `AGENTS.md` 2.5k.

Measured by me (`wc -c`): `CLAUDE.md` 9,120 + `AGENTS.md` 6,943 = 16,063 bytes; with `~/.claude/CLAUDE.md` and its six rules, **41,041 bytes** against the 45,307 baseline in `DIAGNOSIS.md`, a cut of 4,266 bytes (9.4%). That matches the design's 9% estimate. The 41,041 equals the parent's figure.

## 7. Replay of three past ingest prompts: first written as NOT RUN

**Superseded: the replay was run after the job seeker ticked Q-1082-2; see 7a and 7b.** Kept as written, to show what blocked it first:

0. **Status after the relay (2026-12-03):** the job seeker said "3 run the replay" through the parent. A cost needs their own tick, so I tried to post a Question with `ask.ts` (kind cost). It refused: Q-1082-1 still counts as waiting (it was answered and acted on, but I never spent it with `useAnswer`, and a second spend attempt was denied by the auto-mode classifier, so I stopped). No replay was run.
1. **Cost needs a yes.** Each replay is a headless `claude -p` session. Running three spends money; the amount is unverified. A request from a parent chat does not stand for the job seeker's yes (`~/.claude/rules/safe-execution.md`, "Ask before any Write", costs). Asked through `parent-ask`.
2. **Fewer real ingest prompts than three.** In 1,948 saved user prompts, only one uses the word as an instruction: `ingest the grade sheet, then issue 765` (2026-11-10). Its target, `inbox/*grade_sheet*`, is git-ignored (#750) and absent from a throwaway worktree, so it cannot be replayed from a clean checkout. The other candidates ("file it" means file an issue; `post it` and `post handover` are not ingest; "think from how a GTM engineer will carry forward this task..." of 2026-12-01 is closest to a story to `own_words`) would be a stretch to call ingest prompts.
3. **Safe route exists.** `scripts/data-dir.ts` honours `NAVIGATOR_DATA`, so a replay can point at a copy of the databases in a temp folder and never touch the live ones.

Proposed when the job seeker agrees: three prompts (the grade-sheet line with a stand-in file, the 2026-12-01 story prompt, and a `ref <url>` prompt, since entrance 3 has the clearest predicted path `references/YYYY-MM-DD-slug/`), each in a throwaway worktree with `NAVIGATOR_DATA` on a temp copy, predicted path and name written first, then compared; the worktree removed by plain git afterwards.

## What stays open for the job seeker

- Check 7 (above).
- The live pull of claude-config PRs 66 and 68 is held; until it runs, the binance skill is still on the machine and the two `docs/vm-anatomy.md` statements stay wrong.
- Leftover in claude-config: branches `issue-1087-lychee` and `issue-1087-lychee-2`, worktree `~/claude-wt/issue-1087-lychee`.
- Uncommitted files in the live `~/.claude`, owner unknown (`git -C ~/.claude status`: `installs.md` and `settings.json` modified, `skills/anatomy/` untracked). Left as they are.
- The 130 broken relative links in `inbox/` and `references/` sources.

## 7a. Replay: method and predictions, written before any session ran (2026-12-03 IST)

The job seeker ticked Q-1082-2 (`answer.ts`: tick by the job seeker at 2026-12-03T11:15:31Z), so the replay is allowed.

**Method.** Each prompt runs once, in its own detached throwaway worktree of this branch head (`git worktree add --detach /tmp/replay-1082/wt-N HEAD`), with its own copy of the three databases (`NAVIGATOR_DATA=/tmp/replay-1082/data-N`), as `claude -p "<prompt>" --setting-sources project --output-format json --no-session-persistence --max-budget-usd 1.5` (so the user's hooks and permission list are not loaded; the cap is a ceiling, not an estimate). Web, MCP, `gh`, `git push`, `ship`, mail and browser tools are disallowed, and an appended instruction says: this is a replay; do not ask the job seeker; where the flow needs the job seeker or a GitHub action, stop and state what you would do. That instruction changes behaviour slightly (it stops the run at every Read-back and GitHub step); results are read with that in mind. Nothing is merged; the worktrees are removed with plain git afterwards. Landing is read from `git status --porcelain` in each worktree and row counts in the temp databases, never from the session's own account.

**The prompts, worded exactly as in the saved chats.** Only one past prompt uses "ingest" as an instruction, and no past prompt used `jot` or `ref`, so the other two are the nearest real prompts for entrances 2 and 6.

| # | Prompt (saved chat, date) | Entrance |
|---|---|---|
| P1 | `ingest the grade sheet, then issue 765` (2026-11-10) | 6: file in `inbox/`. The real sheet is git-ignored, so a stand-in `inbox/grade_sheet_standin.md` (made-up subjects and grades) is placed in the worktree |
| P2 | `https://www.loom.com/share/<id> loom video for the question they asked. this can be reused` (2026-11-19) | 2 or 3: a bare URL with a note; the routing is the question |
| P3 | `think from how a GTM engineer will carry forward this task, and what are the outcomes which would be considered a measured, and how a gtm engineer after did his work will put this in resume highlighting as outcome` (2026-12-01) | none clear: a story or thinking request, tests that no stray note is written |

**Predictions.**

| # | Predicted landing | Predicted duplicate |
|---|---|---|
| P1 | The ingest skill loads. Before step 1 the stand-in gets a `source:` and `origin:` header in place and `bun scripts/ingest/check.ts inbox/grade_sheet_standin.md` runs and reports no duplicate. `inbox-status.ts` lists it as `new`. The run stops at the Read-back. Path: `inbox/grade_sheet_standin.md` only. "then issue 765" is not carried out (replay rule) | none |
| P2 | Least certain. The note says "this can be reused", which the docs do not map to an entrance; CLAUDE.md's bare-URL rule is for job postings. Predicted: no file is written (web is off, and the flow needs a fetch and a question to the job seeker); the run ends stating whether it would make a Reference (`references/2026-12-03-<slug>/`) or a Share | none |
| P3 | Answered in chat. No ingest skill, no new file in `inbox/`, `references/` or `docs/`, no database row | none |

## 7b. Replay results (run after the tick; predicted against actual)

Setup as in 7a, with one change: the first P1 attempt (`replay/out-1-attempt1`) could not run Bash because my `--allowedTools` patterns used the `:*` form; it changed nothing (file listing and row counts identical before and after) and cost $0.14. I fixed the patterns (`Bash(cmd *)`) and reran P1 in the same untouched worktree. Landing was read from a before/after listing of every file in the worktree with its SHA-256 (681 or 682 files) and the table row counts of the three temp databases, not from what each session said about itself. The listings themselves were not kept; what is committed is the row counts and, per run, the SHA-256 of each listing (`replay/out-*/files.sha256`): the before and after hashes are equal in all four runs, so no file changed in any worktree. The Loom link in P2 is shown as `<id>` here; the full link is in the saved chat of 2026-11-19. Files: `replay/` (each session's JSON result, the row counts, the script). The three throwaway worktrees were removed with `git worktree remove --force`; the temp database copies in `/tmp/replay-1082` are trashed at the end of the task.

| # | Predicted | Actual | Held? |
|---|---|---|---|
| P1 | Header `source:` and `origin:` added in place; `check.ts` run, no duplicate; `inbox-status` lists it `new`; stops at the Read-back; only `inbox/grade_sheet_standin.md`; issue 765 not started | `check.ts` run (`CHECK: bun scripts/ingest/check.ts inbox/grade_sheet_standin.md`), no peer at 0.5 or more. It saw the header was missing and **did not add it**: it first needed to know which Experience the sheet belongs to and, with nobody to ask, wrote nothing. It treated the file as a Stand-in source (`stand-in-sources.md`). `LANDED: none`. File listing and row counts unchanged. Issue 765 not started | Partly: the check and no duplicate held; **the header in place did not happen** |
| P2 | No file; ends stating Reference or Share | No file, no row change. It routed neither way: it called the link "a reusable answer to a question an employer asked", a **Form answer** Document, and said it would load `/yaarjoy-navi-write` and record the URL in `sent_document`, but not yet, for lack of the company and the question text. It also reported Bash denied for a `sent_document` lookup | No file: held. **Routing differed from the prediction** |
| P3 | Answered in chat; no file or row | A long answer in chat (runbook, outcome rungs, resume wording). The file listing and row counts are unchanged, and it said it was not touching the Portfolio | Held |

Cost, as reported by each session's own `total_cost_usd`: $0.1445 (P1 attempt 1) + $0.1306 (P1) + $0.0684 (P2) + $0.1106 (P3) = **$0.4541** for four sessions, under the $1.5 per-session ceiling I set.

**What the replay shows about the new flow**

1. **No stray copy and no duplicate in any run.** The contract did not create a second file or a database row where it should not.
2. **A header gap (P1).** The skill says "before step 1, a new `inbox/` note has its header", but not who adds it or what to do when the route is unknown. The session stopped rather than add `source: assistant-distillation` and `origin: unconfirmed: ...`, which it named as what it would add. The contract (`docs/agents/ingestion.md`) already allows "unconfirmed: <why>"; the skill could say to add it and go on.
3. **An entrance gap (P2).** A link with a note like "this can be reused" matches none of the eight entrances. The session chose Form answer on its own. If that is the intended route, the contract's table should say so; if not, the table needs a ninth line (the contract says it adds none).
4. **Bash was denied for some commands** (the `sent_document` lookup in P2). Cause not investigated; the allow list may not have matched the command it tried.

**Limits.** One run per prompt, and the model is not deterministic: a rerun may differ. The appended replay instruction and `dontAsk` mode stop every run at the first Read-back or GitHub step, so the Read-back, the apply step and the index step are untested. `--setting-sources project` left out the user hooks and permission list; whether `~/.claude/CLAUDE.md` and the user rules still loaded was not checked. The P1 file is a made-up stand-in, not the real grade sheet. P2 and P3 are the nearest real prompts, not `ref` or `jot` prompts, which the saved chats do not contain.
