# GitHub for Claude

What Claude does on GitHub in navigator and claude-config (#842). Writing an issue and asking the job seeker: `issue-tracker.md`; git policy: `yaarjoy-git`.

## Running gh and git

On this machine, plain `gh` is signed out (403 since 2026-10-11; #162, #856), and so are plain `git push`/`fetch` on every repo but navigator (see the table). Every other call goes through `/home/joy/.local/bin/gh-app` by full path: it runs as `navi-keys`, the one account that reads the GitHub App's key (`docs/vm-setup.md`, "The keys account", #337).

| Want | Type |
|---|---|
| any `gh` call | `gh-app gh <args>`; repo defaults to `codeapplied/navigator`, another of the job seeker's: `-R codeapplied/<repo>` after the subcommand |
| refresh navigator | `git fetch origin`: `git-remote-navi` (`~/.local/bin`, `scripts/vm/git-remote-navi`, #391) runs `gh-app git fetch navigator origin` and serves the mirror. Checked 2026-11-13: it returned GitHub's `main` sha. It runs because `~/.gitconfig` rewrites navigator's https address to `navi::navigator`; the clone's own `origin` stays https, which `gh-app` reads |
| push navigator | `git push origin <branch>`, the same helper |
| push `claude-config`, `learn-vm`, `navigator-data` | `gh-app git push <clone> origin <branch>` (`ship` does it); no helper line for these yet |
| fetch those three | `gh-app git fetch <clone> origin`, then `git fetch /var/lib/navi-keys/mirrors/<clone>.git '+refs/heads/*:refs/remotes/origin/*'` |
| a wrong first word | `gh-app issue view 5` and `gh-app git fetch origin main` print the form that works (`gh-app gh issue view 5`, `gh-app git fetch navigator origin`) |
| any other repo | plain `git` and `gh`; a fork through `gh-public` |

- **Bodies**: one quoted `--body "..."`, line breaks included, or `--body-file scratch/x.md` (a relative path inside the checkout, no dot folders, up to 65536 bytes, #834); absolute, `~` and `..` paths, `-F` and other file flags are refused; `gh-app review` takes `--body` only.
- **`gh api`**: no leading `/`; a write is tagged `--write` (an ask rule boxes it); numbers and booleans with `-F` (`-f` sends text). A list of objects with their own settings (a ruleset's `rules`) goes through `gh api --write graphql -f query='mutation { ... }'`, every value in the query (#170).

## What GitHub refuses

Live settings, 2026-11-12 (`gh-app gh api repos/codeapplied/<repo>/rules/branches/main`); enforced, so no step repeats them (#833).

| Repo | GitHub refuses on `main` | Repo settings |
|---|---|---|
| navigator | a push that isn't a PR; any merge but a merge commit; a merge before the `test` check passes (`.github/workflows/test.yml`); a force push; deleting `main` | auto-merge on; the branch deleted on merge (#172) |
| claude-config | a force push; deleting `main` | auto-merge off, no checks: `ship land` merges at once, merge commit, `--delete-branch` |

Merge commit, never squash, in both (the job seeker's call, 2026-10-20): it keeps the branch's commit ids on `main`, which `git branch -d` and `stop-check.sh` rely on; a squash makes merged branches read as unsaved (`docs/research/git-and-pm-with-claude.md`, row 1).

`gh-app` and `ship` refuse more:

- a blocked-by, blocking, parent or sub-issue link that closes a loop (`gh issue edit`, one issue and one link per command; the `gh api --write` link endpoints and `gh issue create --blocked-by/--blocking` are refused outright; #827). `bun scripts/issue-loops.ts` lists loops already there. A command shape these checks cannot read (two issues, two links, a non-number, a bad repo) still refuses, as `gh-app: unrecognised shape, not a verdict: ...` with the by-hand `gh-app gh api` reads to run (#1156).
- closing an issue, or `ship land` on a PR closing one, while it has an open sub-issue, naming each child (#918). `scripts/orphan-subs.ts` lists open issues under a closed parent.
- `ship open` when another branch's open PR already claims the issue (#938).

## Issues

| Do | Command or rule |
|---|---|
| Create | `gh issue create --title "..." --body "..." --label "<move>,<area>"`, one change per issue (`docs/agents/issue-rules.md`, Filing an issue) |
| Read | `gh issue view <n> --comments`, or `bun scripts/vm/issue-brief.ts <n>` before a start |
| List | `gh issue list --state open --json number,title,labels` (`--label` to filter) |
| Comment, label | `gh issue comment <n> --body "..."`; `gh issue edit <n> --add-label/--remove-label "..."` |
| A `#n` | issues and PRs share numbers: `gh pr view n`, then `gh issue view n` |

- **Title**: at most 60 characters, a part name like `Parking band:` first, the task or problem only (#455); titles before 2026-10-19 stay.
- **Sub-issue**: an issue too big for one PR, or past about 6 Done-when boxes, becomes a parent with one sub-issue per piece (#460): `gh issue edit <child> --parent <parent>` (`--remove-parent` undoes it). A sub-issue is only a piece of its parent; a follow-up (a security finding, a later check, a leftover) is its own issue with `Follow-up of #A` in its body, blocked-by allowed (#918). A parent can't close over an open child: close the child, or `--remove-sub-issue` it and mark it `Follow-up of`.
- **Blocked by**: `gh issue edit <n> --add-blocked-by <m>` (`--remove-blocked-by` undoes it), with a one-line reason commented on the blocked issue. Before setting a blocker or parent, read the latest comments on both issues: the other chat may have posted a link or decision.
- **Order inside a family**: `bun scripts/vm/issue-order.ts <parent> <n>...`, reasons in the parent's Decisions (#914).
- **News for another chat** (#827): a chat that changes another chat's issue (a blocker, the scope, a merge it waits on) comments on that issue first, then sends a `SendMessage` holding only the comment's link. The receiver reads GitHub: a message dies with its chat, a comment doesn't.
- **Failure comment** (`AGENTS.md`, A step fails): once per chat on the matching issue: date and time IST, the issue the chat was on, what failed, what it blocked, the workaround. A repeat in that chat updates it.
- **Close**: `gh issue close <n> --comment "..."` with a reason (#669): other work settled it, `--reason completed` and `Settled by #B: <evidence>`; the job seeker dropped it, `--reason "not planned"`. When to close on evidence: `yaarjoy-navi-issue-start`, Still needed? The change map only comments "may be settled by #B".

## Labels and assignee

The labels: `triage-labels.md`. Claude chooses and applies every label (the job seeker's choice, 2026-10-13: confirming each was tiring), one move and one area at creation, each listed in the same message with a reason: `#112 → you-next, setup: needs your Azure login, which Claude can't do.` A label the job seeker names is swapped and listed the same way, and so is every later change, by any skill (`to-spec`, `triage`, `wayfinder`…).

**Assignee** (#168): `codeapplied` is assigned exactly when an issue is open and `you-next`, so "assigned to me" is the job seeker's to-do list. `.github/workflows/assignee-follows-you-next.yml` keeps it in step on every label change; Claude changes the label and never the assignee.

## Board

The **Navigator** board (Projects board 6 on `codeapplied`) is fed by GitHub alone; nothing on this machine writes to it, since the App can't see a personal account's board (#941).

| Field or view | Means |
|---|---|
| Status: Open (auto-add) · In progress (a linked PR) · Done (merge or close) | whether a chat is on it, not whose turn (#168); the claim is the draft PR (`scripts/vm/claims.ts`, #938) |
| Iteration | unused; a time box when needed |
| Parent issue, Sub-issues progress | from `--parent` links (#460) |
| Views My turn (`label:you-next`), Next up (`label:claude-next`) | the job seeker's lists; an issue with a parent goes by its parent's order (#914) |
| Insights: [Burn up](https://github.com/users/codeapplied/projects/6/insights), [Issues by label](https://github.com/users/codeapplied/projects/6/insights/2) | live numbers (#498) |

Track, Size and Priority are gone (#940).

## Worktrees and branches

One worktree and branch per chat, from `origin/main`. The main folder only refreshes and merges: the band mods load from it (`band-update.sh`, #411); `main-ff.sh` fast-forwards it at chat start and in `issue-window.sh open` (#480).

| Kind | Made by | Folder · branch | Merged | Removed |
|---|---|---|---|---|
| An issue's own pane | `issue-window.sh open <n> <slug> [opus]` (Sonnet unless the start check picked Opus, #551; Remote Control off, so it resumes after a usage limit, #887) | `.claude/worktrees/issue-<n>-<slug>` · same | from inside, by `ship` | on `/exit`, after leftovers are saved (WIP commit, push, draft PR); kept after a crash (`r` resumes), a failed push, a key-shaped or git-ignored file (#924) |
| Quick work | `EnterWorktree <slug>` | `.claude/worktrees/<slug>` · `worktree-<slug>` | from the main folder (below) | `git worktree remove` right after the push, from the main folder (#225) |
| A `~/.claude` change | `git -C ~/.claude worktree add ~/claude-wt/<branch> -b <branch>`, required for behaviour files (`yaarjoy-git`, #532) | `~/claude-wt/<branch>` | reviewed claude-config PR, then the live merge (#560) | by hand after the merge (#369) |

- **Claims**: a chat started inside a worktree holds it; `work-guard.ts` lists the others' at chat start. Another chat's is left alone: ask. A claim follows a chat to the background (#142) and survives `/clear` (#435); an issue's claim is its draft PR (#938).
- **Hand-off** goes through GitHub, never the folder (#579, #668): commit, push, keep the draft PR, post a **Stopped at** comment (`yaarjoy-navi-handoff`); `issue-window.sh open` builds the next worktree from the pushed branch. No work-guard release, no `EnterWorktree` of another chat's folder.
- **Refusals** in a chat moved in with EnterWorktree (#159, #334): `yaarjoy-navi-issue-watch`, Worktree refusals.
- **Seeing them**: `Ctrl+b W` (Work map), `bun scripts/vm/worktrees.ts list` (#521, #547).

## PRs and merges

| Step | What |
|---|---|
| Claim | `scripts/vm/ship open <n> --slug <slug>` from the main folder: an empty commit on `issue-<n>-<slug>` and a draft PR, `Closes #<n>` (#938) |
| Test | `bun test` when code changed; red blocks the merge |
| Open | `ship open <issue>…` pushes to that PR: `Closes #<n>` per finished issue, `Part of #<n>` for a part, `Part of navigator #<n>` from claude-config (its numbers are other issues). Boxes ticked or struck first (`AGENTS.md`, Ticking) |
| Land | `ship land <pr>`: ready, auto-merge, waits for checks (a second "no checks reported" means none) and `MERGED` (2–6 min after green, up to 10), refreshes, fast-forwards the main folder, deletes the local branch (a branch inside `origin/main` is first pointed at it, since its GitHub copy went on merge, so `branch -d` never reads it as unmerged; a branch a work folder still holds is kept with one plain line, #1177). A PR with a merge conflict stops it at once: `ship: FAILED at merge conflict: PR #<n> has a merge conflict` (resolve on the branch, run again; #1156). A red check stops it, PR open; fix it in a fresh worktree from the pushed branch if the old one is gone. A failure prints `ship: FAILED at <step>`; a re-run continues |

Type the `gh-app` steps `ship` runs (`gh pr create`, `gh pr checks --watch`, `gh pr merge --auto --merge`) only when `ship` is broken.

### Review (#528, #535, #1382, #1429)

The tier picks the shape (`docs/agents/issue-rules.md`, Review tiers): `light` is `/code-review high` plus our spec finder, `opus-light` our two finders on Opus, both with no checker (#1428 D4, #1425 D8); `opus` keeps the full review below. Up to three agents that didn't write the change, for navigator and claude-config PRs, between `ship open` and `ship land`, as the tier picks (`docs/agents/issue-rules.md`, Review tiers; #1391 D4 reverses #1382 D5 in part): two finders that report every find, sure or unsure, and a checker that drops a find only with a concrete reason (#1382 D4, D5). Finding apart from judging is how published reviewers raise recall (sources in #1382, Links). The main chat dispatches all three, so it holds every find for the record, the dropped ones too.

1. Push first, then note the **reviewed head**: `git rev-parse HEAD` in the worktree, which must equal `gh-app gh pr view <n> --json headRefOid --jq .headRefOid` (the finders read `HEAD`, so this is the commit they review; #1339). `bun scripts/review-model.ts` in the worktree (the main folder's copy can lag) prints the tier (`docs/agents/issue-rules.md`, Review tiers, #1392): `skip:` goes on with no review, wording and plain docs included since #1427; `light:`, `opus-light:` or `opus:` names the shape. Say `Reviewing: <shape> (<reason>)`, for example `Reviewing: /code-review and the spec finder (light: no protected place touched)`. `spec` and `sonnet` are never printed now, but stay tier words the gate reads on older reviews (#1427 D4, #1429).
2. Dispatch `yaarjoy-navi-pr-review` (code) and `yaarjoy-navi-pr-spec-review` (spec) side by side, in one message, each brief opening with the **review line**, exactly, as its first line: `review: PR #<n> head <reviewed head, 40 characters> full`, or on a fix review `review: PR #<n> head <reviewed head> base <the earlier reviewed head, 40 characters>` (`review-comment.ts build` finds the round's saved runs by this line alone, #1407, #1410). Then: `repo` (`here`, or `claude-wt/<branch>` for claude-config), `checkout` (the worktree path), the PR description, and the printed text of `bun scripts/vm/issue-brief.ts <n>` (the finders can't run it) for each issue the PR closes or is part of and each issue a Done-when box names. Their Bash runs only `scripts/review/read.sh` (a hook in each agent file, `scripts/review/guard.ts`). Save both reports, one after the other, to `scratch/review-<n>-finds.md`. **On `light`**, the code half is `/code-review` instead (the Skill tool, `code-review` with args `high <start>..<reviewed head>`), dispatched beside the spec finder: `<start>` is `git merge-base origin/main <reviewed head>` on a full review, the earlier reviewed head on a fix review, both 40 characters; never one commit id, which reviews only that commit (#1428's slip). `review-comment.ts build` finds that run by its brief's first line, ``Review target: `<start>..<head>` ``. Add its finds to the file as `find code-<k> <sure|unsure> <place> :: <claim> :: <how it fails>` lines: an important find is sure, a nit unsure.
3. **On `light` and `opus-light`** there is no checker (Q-1429-1 "A"): once both finders have ended, this chat writes `scratch/review-<n>.md` itself, one `verdict <id> kept :: joined, none dropped` line per find and one `### <n>.` finding per find, in the checker's report format; an unsure find is a 🟡. Then go to step 4. On `opus`, once the finders have ended, dispatch `yaarjoy-navi-pr-check` with the same inputs, the same review line first, and that file's text. From then on, never send a finder a follow-up: its run would end after the checker started, and build refuses the round; dispatch a new finder, then a new checker. Save its report to `scratch/review-<n>.md`. Its kept findings hold the merge like a red check.
4. Build the comment into a file: `bun scripts/review-comment.ts build <n> --head <reviewed head> --tier <tier> --what "<one line>" < scratch/review-<n>.md > scratch/review-<n>-comment.md`, `<tier>` being step 1's word (`light`, `opus-light` or `opus`), the review that ran (#1397); on a full `light` review build reads the merge base from git itself, in the PR's own checkout: add `--repo <its ~/claude-wt worktree>` for a claude-config PR. Before it writes `tier=`, build checks the word against this chat's saved reviewer runs whose review line matches its PR, `--head` and `--base` (none: `full`) (`~/.claude/projects/*/<session>/subagents/`): each agent the tier runs, finished, every reply on the tier's model or a heavier one, and the checker started after every finder run of the round had ended, the newest run of each finder and of the checker being good; the exact limits are in the header of `scripts/review/runs.ts` (in short: an unfinished run with no run file or no brief with a time yet is skipped and named once on stderr; one with a brief and a half-written last line is read without that line and named; a finished run with a cut-off last line counts as a slip, which matters only when it is in this round (a redo clears it), and one whose cut-off last line was its brief is skipped and named, unless the cut text may still be this PR's review line, when build stops; any other unreadable file stops build); a redo after a slip counts, and the slip is named (#1407 D2, #1410). No run found, an unreadable one, a lighter model or an older checker exits 2 with why: run the review (or the checker) again, never post. Only once build exits 0, post `gh-app review gh pr comment <n> --body "$(cat scratch/review-<n>-comment.md)"` (Bodies, above; `-R codeapplied/claude-config` for that repo); open it in the browser to check it renders. Only once it is posted, record the finds: `bun scripts/review/findings.ts record <n> --model <model> scratch/review-<n>-finds.md scratch/review-<n>.md` (`--repo claude-config` for that repo); it refuses reports that don't join. Each record is a new round, so a report re-run before posting is never recorded twice.
5. No findings: land. **Bugs**: fix each (a fresh worktree from the pushed branch if needed), re-test, push, post `review-comment.ts stamp <n> --head <the PR's new head> "<n> fixed <commit>"` the same way, then run a **fix review** and land: the light reviewer, steps 1 to 4 on only the commits since the reviewed head (#1425 D9): `light` on a `light` PR, `opus-light` on an `opus` or `opus-light` PR, never `/code-review` on Sonnet for a protected file; (give the finders `git log --format=%H <reviewed head>..HEAD`; they read each with `show`), built with `--base <reviewed head>`. A stamp never covers commits on its own; a fix review does, the way GitHub requires approval of the most recent push (the job seeker, 2026-12-28: "yes, C with the cap", #1339 D1). **The cap**: from a PR's third review round (full or fix; #1425 D9, changing #1339 D1's fourth), a 🟡 find goes into one follow-up issue (`Follow-up of #<n>`, by `yaarjoy-navi-issue-file`) and is stamped `"<n> chose follow-up #<m>"` instead of being fixed in the PR; only 🔴 finds and choices still hold the merge; a bug not worth fixing is a choice, never a quiet keep. A finding that proves wrong on a closer look is stamped `"<n> kept <why>"`. **A choice** (a 🟪 box): no auto-merge, `gh-app gh pr edit <n> --add-label you-next`, tell the job seeker in one or two lines with Claude's pick; they tick one box per question on GitHub (the Choices workflow reads a navigator tick too) or answer in chat. Read ticks with `CHOICES_GH="/home/joy/.local/bin/gh-app gh" bun scripts/choices.ts check <n>` (`GITHUB_REPOSITORY=codeapplied/claude-config` in front for that repo), act, stamp `"<n> chose <option>"`, add a `## Review` section to the PR body, swap to `claude-next`, land.
6. **Each stamp sets the fate** of the finds behind it, with the same lines: `bun scripts/review/findings.ts fate <n> "<n> fixed <commit>" ...` (fixed, kept → not real, chose → choice). `bun scripts/review/findings.ts stats` prints each finder's finds and how many were real; the weekly report carries it under Review precision.
7. **`ship land` checks that it happened** (#1326, D23 and D24): it refuses a PR with no comment by `codeapplied-reviewer` bound to its head, unless `review-model.ts` says `skip:` (the model is picked from the paginated files list, a renamed file's old path included). Bound (#1339): the newest review's last line, `<!-- review pr=<n> head=<sha> tier=<tier> hold=<n,n|none> -->`, names the commit it read, the tier it ran and the findings that hold the merge (every blocking bug and every choice); each held finding needs a later stamp on that same head, whose last line is `<!-- review-stamp pr=<n> head=<sha> settles=<n:verb,...> -->`, where only `kept` and `chose` settle (a `fixed` means a new commit, so a fix review); the review's head must be the PR's head. A fix review's line adds `base=<sha>`, the earlier reviewed head: it stands on that review, link by link back to a full one, an earlier link's held findings settled by any stamp (`fixed` included), and `ship land` checks on GitHub that each base is in its head's history. New commits after the review: a fix review. The full review in that chain must name the tier `review-model.ts` gives the PR now, or a heavier one (`spec` < `light` < `sonnet` < `opus-light` < `opus`), and each fix review that tier's light shape or heavier, `opus-light` for `opus` (#1429, #1425 D9): a lighter one, or a line with no `tier=` (written before #1397), is refused, and a fix commit that makes the PR heavier needs a full review at the new tier (#1397: it enforces the tiers, the job seeker's pick on Q-1392-1 among them; the chain and no-tier refusals are Claude's how-picks). `review-comment.ts gate` is the check; a PR whose changed files are all under `data/resumes/` passes on a comment holding `<!-- resume-review pr=<n> -->` instead (`resume/` is build code and gets the code review). After the check passes, `ship land` posts the `review` commit status on the PR's head commit through `gh-app review status` (#1328, #1325 D28); navigator's `main` requires it (ruleset 30549281, "main: review status required (#1328)", the `review` status from the reviewer app, integration 5406503; undo: delete that ruleset by its id), so a plain merge typed by hand is refused by GitHub (a failed post warns and goes on, since the ruleset is the lock). claude-config has no ruleset, since the live `~/.claude` pushes straight to `main` (#1325 D42): its reviews stay enforced by `ship land` alone. `ship land` passes the PR's number, not a commit: the helper runs the same gate again on what GitHub holds (`main`'s gate code, the reviewer app's own comments) and posts only when it passes, so a status typed by hand with no review is refused too (#1345). Until the root install, the helper before #1345 refuses that form with its old usage line, and `ship land` then sends the old commit-id form. `ship land` also refuses while a closing issue has an unticked box (struck through with a reason counts, D32), and, before the merge, writes the change map into the PR description between `<!-- change-map -->` marks and links it from the issue in one comment (D31, changing #446: the map is no longer a separate comment at the close). A small PR has no issue to read, so its builder writes a `## Change map` section in the description and `ship land` refuses without it. `ship open` runs the tests the change touches (`scripts/vm/ship-tests.ts`: a changed `x.test.ts`, or `x.test.ts` beside a changed `x`) and pushes nothing while they are red (D20).

### claude-config into the live `~/.claude` (#560)

Once a chat's claude-config PR merges, the live `~/.claude` takes it in the same chat, or the end-of-turn push (`settings-history.sh`) is refused. One Bash call each:

```
/home/joy/.local/bin/gh-app git fetch claude-config origin
git -C ~/.claude fetch /var/lib/navi-keys/mirrors/claude-config.git '+refs/heads/*:refs/remotes/origin/*'
git -C ~/.claude merge --no-edit origin/main
/home/joy/.local/bin/gh-app git push claude-config origin main
```

The issue's yes covers this merge. Local autocommits make it a merge commit; untracked files don't matter. Stop and ask instead when `~/.claude` has uncommitted changes to tracked files, or the merge conflicts (`git -C ~/.claude merge --abort` first). Then remove the `~/claude-wt/<branch>` worktree.

### From an EnterWorktree worktree

Commit there, `ExitWorktree` keep, `ship open` and `ship land` from the main folder, then `git worktree remove`. Only after `ship open`'s "upstream not recorded" warning: refresh, then `git branch --set-upstream-to=origin/<branch> <branch>`, or the end-of-turn check counts the commits as unpushed.

Inside a background session's worktree Claude Code refuses `gh-app git ...` and any `gh-app` call holding `$(...)` or the word git in its text. Fallback through the API, values pasted literally: make the branch (`gh api --write repos/codeapplied/navigator/git/refs -f ref=refs/heads/<branch> -f sha=<main's sha>`, from `gh api repos/codeapplied/navigator/branches/main --jq .commit.sha`), then `-X PUT .../contents/<path>` per file (`branch`, `message`, `content` from `base64 -w0 <path>`, and `sha` = its blob id on main unless new; `-X DELETE` for a delete), checking each reply's `.content.sha` against `git ls-tree HEAD <path>`. `ship` the PR; done when the merge commit's tree (`gh api .../commits/<merge sha> --jq .commit.tree.sha`) equals `git rev-parse 'HEAD^{tree}'` (or each file's blob, if `main` moved). Then ExitWorktree remove (`discard_changes: true`): GitHub's ids differ, so the Stop hook reads the branch as unpushed until it's gone.
