# Research: git, PRs, worktrees and project management when Claude does the heavy lifting

Sources read 2026-10-20 by the deep-research workflow: run `wf_3fdd220b-37c` (29 sources, 141 claims found, 25 checked by three verifiers each, 24 held, 1 refuted) and the gap run `wf_fcf7ebc7-f74` (26 sources, 125 claims, 25 checked, 25 held). The job seeker asked for "the best practises of using git branches, pr, worktrees, when to commit in relation to claude doing the heavy lifting. how to let claude handle entire project management". This file holds what was found, what the job seeker agreed, and what is still open. The lessons in `~/learn-vm` are built from the Agreed rows only.

**Status of this file: agreed 2026-10-21.** Every row is Keep, Agreed or Not now; the Agreed rows are what gets set up.

**Lessons built from this file** (navigator #529, 2026-10-25; `~/learn-vm/lessons/`): 5 · One issue's road (row 1), 6 · How a PR closes itself (rows 2, 3), 7 · One issue per chat, at most 5 at once (row 9, G8, G-WIP).

**Tags**

- **[Checked]**: three verifiers in the run opened the page on 2026-10-20 and the claim held 3-0.
- **[Unchecked]**: the run found the claim but had no budget left to verify it. Not taught.
- **Judgement**: reasoning about this setup. Not a sourced claim.

---

## Terms, in plain words

| Term | Plain meaning |
|---|---|
| worktree | a separate copy of the project folder, sharing one git history, so parallel chats never edit the same files |
| branch | a named line of changes, kept apart from `main` until merged |
| pull request (PR) | a branch's changes handed in for merging, with its checks and discussion |
| required check | an automated test that must pass before a PR may merge |
| auto-merge | GitHub merges a PR by itself once its requirements are met |
| closing keyword | `Closes #n` in a PR: links it to the issue and closes the issue on merge |
| merge commit / squash merge | merge commit keeps every commit of the branch and adds one joining commit; squash folds the branch into one new commit |
| issue dependency | a blocked-by / blocking link between issues |
| sub-issue / epic | a child issue under a parent; a parent holding many children |
| backlog | the list of work not yet started |
| cycle / iteration | a fixed time box (like a week) that work is planned into |
| context window | an agent's working memory for one chat |
| context rot | the agent gets less accurate as its context window fills |
| compaction | summarising a near-full chat into a fresh one |
| spec | a self-contained description of a change: files, interfaces, out of scope, an end-to-end check |
| trunk-based development | everyone merges small changes into `main` at least daily, using only very short-lived branches |
| stacked PRs | a chain of small PRs, each built on the one below; merging the top lands the chain |
| acceptance criteria / Definition of Done | what one item must deliver / the shared bar every item must meet |
| WIP limit | a cap on how many items may be In progress at once |
| cycle time | how long one item took, start to finish, waiting included |
| work item age | how long an unfinished item has been In progress |
| throughput | items finished per week |
| burn-up chart | a line of done items rising over time |

## Findings and status

| # | Finding | Source | Navigator today | Status |
|---|---|---|---|---|
| 1 | Squash merge is GitHub's pick for a PR that is one logical change on a short-lived branch; never reuse a branch after a squash merge [Checked] | [GitHub: PR merges](https://docs.github.com/en/pull-requests/reference/pull-request-merges) | merge commits (`yaarjoy-git`) | **Agreed: keep merge commits.** A merge keeps the branch's commit ids on `main`, which "is it merged?" (`git merge-base --is-ancestor`), `git branch -d` and stop-check rely on; a squash gives new ids, so every merged branch would read as unsaved. Written into `yaarjoy-git` |
| 2 | Auto-merge works with rules that require checks [Checked] | [GitHub: merging a PR](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request) | in use, `test` check required (#170) | Keep |
| 3 | Closing keywords link and close issues on merge [Checked] | [GitHub: keywords](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/using-keywords-in-issues-and-pull-requests) | in use (#433) | Keep |
| 4 | Projects' built-in workflows set Done on close or merge; auto-add is off by default and capped by plan [Checked] | [GitHub: built-in automations](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations) | Done workflow in use | Keep |
| 5 | Blocked-by links are native; the board shows a Blocked icon [Checked] | [GitHub: dependencies](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies) | in use (`AGENTS.md`, Finding an order) | Keep |
| 6 | Break big issues into sub-issues; Linear tracks roadmap-level work in projects, not deep trees [Checked] | [GitHub: best practices](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/best-practices-for-projects), [Linear](https://linear.app/docs/making-the-most-of-linear) | sub-issues (#460), Tracks, milestones | Keep |
| 7 | Keep a manageable backlog; important requests resurface [Checked] | [Linear method](https://linear.app/method/introduction) | 93 open issues, 23 older than a week (2026-10-20) | **Agreed**: weekly prune of issues idle 2+ weeks, in #426 |
| 8 | Cycles give lightweight tracking and capacity from past data; written for teams [Checked, fit untested] | [Linear](https://linear.app/docs/making-the-most-of-linear) | Iteration field unused; #426 open | Not now: the weekly bet (#426) plays this role |
| 9 | Context rot: reset between unrelated tasks; after two failed corrections start fresh with what was learned [Checked] | [Anthropic: context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | chats often span many topics | **Agreed**: one issue per chat; a new topic opens a new tab (#520) |
| 10 | Memory comes from files: each session reads the log and notes first, does one feature, commits with a descriptive message, writes notes [Checked] | [Anthropic: long-running agents](https://anthropic.com/engineering/effective-harnesses-for-long-running-agents) | issues and PR bodies are the notes | Keep |
| 11 | Keep CLAUDE.md short; must-always rules in hooks, occasional knowledge in skills [Checked] | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | procedures moved out (#293, #507) | Keep |
| 12 | Larger work: interview, spec, fresh session implements; skip the plan for a one-sentence change [Checked] | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | start check, then the issue's own chat; #425 open (start check sized to the issue) | Keep |
| 13 | One worktree per parallel session; review in a fresh context, flagging only correctness and requirement gaps [Checked] | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | worktree per issue; no standard review step | **Agreed**: fresh-eyes review of PRs against Done-when; ~~docs-only PRs skip it~~ reversed in #528 (2026-10-21): skills, rules, `CLAUDE.md` and `AGENTS.md` are reviewed too ("Treat CLAUDE.md like code"), and only notes-only PRs skip it (`docs/research/`, `docs/slips/`, `references/`); built in #528 |

**Refuted (0-3):** "Linear says split work into pieces finishable within about a week."

## Gap run findings and status

| # | Finding | Source | Navigator today (2026-10-20) | Status |
|---|---|---|---|---|
| G1 | Trunk-based and a branch per issue both work if each branch lives at most about two days, with one worker; never more than a day's work unintegrated [Checked] | [trunkbaseddevelopment.com](https://trunkbaseddevelopment.com/short-lived-feature-branches/), [Fowler: branching patterns](https://martinfowler.com/articles/branching-patterns.html) | one Claude per branch; last 30 PRs merged a median 1 min after opening (max 10); branch age before the PR not measured | Keep |
| G2 | DORA: branches under a day, three or fewer active at once [Checked]; research on human teams | [dora.dev: trunk-based development](https://dora.dev/capabilities/trunk-based-development/) | 0 branches left on GitHub (deleted on merge) | Keep; basis for G-WIP below |
| G3 | One worktree and branch per parallel session [Checked, 2-1 on "default"] | [Claude Code worktrees](https://code.claude.com/docs/en/worktrees.md) | yes | Keep |
| G4 | Stacked PRs are built into GitHub (preview 2026-07-30; general release 2026-10-06, seen only as a link title) [Checked] | [GitHub changelog](https://github.blog/changelog/2026-07-30-stacked-pull-requests-are-now-in-public-preview/) | not used | **Not now**: issues are small and merge in minutes; revisit when one issue must build on another unmerged one |
| G5 | A good agent issue: clear problem, acceptance criteria, files to change, out of scope, an end-to-end check [Checked] | [GitHub Copilot best practices](https://docs.github.com/copilot/tutorials/coding-agent/best-practices), [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | Why · Done when · Links | Keep, plus G6 |
| G6 | Acceptance criteria include a pass/fail check the agent can run; without one the human is the only safety net [Checked] | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | not always named | **Agreed**: every code issue's Done when ends with `Check: <command> passes`; a notes or writing issue names its check in words |
| G7 | Copilot study: short, scoped issues naming files merged more; outside dependencies merged less [Checked; one non-peer-reviewed preprint] | [arXiv 2512.21426](https://arxiv.org/abs/2512.21426v1) | — | Supports G5 |
| G8 | Kanban flow metrics for one person: WIP, cycle time, work item age, throughput [Checked] | [Kanban Guide](https://kanbanguides.org/english/), [ProKanban](https://prokanban.org/blog/the-kanban-pocket-guide-chapter-6-the-basic-metrics-of-flow) | not tracked | **Agreed**: weekly line (WIP, median cycle time, oldest open, done) as a Monday comment on #426 and a line in the daily what's-waiting check; start time from the In progress move, recorded by `gh-project start` if GitHub keeps no date |
| G9 | DORA has five metrics, measuring delivery to production [Checked] | [dora.dev: metrics](https://dora.dev/guides/dora-metrics-four-keys) | — | Not tracked: navigator has no production deploys |
| G10 | GitHub Projects Insights: current and historical (burn-up) charts; no cycle-time, age or throughput chart [Checked, medium] | [GitHub Docs: insights](https://docs.github.com/en/issues/planning-and-tracking-with-projects/viewing-insights-from-your-project/about-insights-for-projects), [creating charts](https://docs.github.com/en/issues/planning-and-tracking-with-projects/viewing-insights-from-your-project/creating-charts) | not used | Reason for G8's script |
| G11 | AI pre-review in a fresh context, correctness and requirement gaps only [Checked, medium] | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | — | Agreed (row 13) |
| G-WIP | No research number for one person (Judgement: three, after DORA's three active branches) | — | — | **Agreed (2026-10-24, #526): at most 5 issues In progress** (the job seeker set 5 in place of 3); `gh-project start` refuses a 6th, `--over-limit` passes it after their ok in chat. A finished issue ends its chat (`/exit`) and a new topic opens in a new tab (#520); a sub-issue built in its parent's chat (#429) is the one exception and counts toward the 5 |

**Still unanswered** (no claim survived): WIP numbers from practitioners, draft PRs, PR size limits, review checklists, branch naming, commit-message conventions, Shape Up, changelogs, retrospectives.

## Caveats

- Almost every source is a vendor documenting its own product (GitHub, Linear, Anthropic): right for how a feature works, not independent proof that a practice works better. Context rot also has independent support (Chroma, 2025).
- Linear's and GitHub's advice is written for teams; applying it to one person with parallel agents is Judgement.
- Pages change: Claude Code docs cite v2.1.283; GitHub plan limits can change.
