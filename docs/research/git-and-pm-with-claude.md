# Research: git, PRs, worktrees and project management when Claude does the heavy lifting

Sources read 2026-10-20 by the deep-research workflow (run `wf_3fdd220b-37c`: 29 sources, 141 claims found, 25 checked by three verifiers each, 24 held, 1 refuted). The job seeker asked for "the best practises of using git branches, pr, worktrees, when to commit in relation to claude doing the heavy lifting. how to let claude handle entire project management". This file holds what was found, what the job seeker agreed, and what is still open. The lessons in `~/learn-vm` are built from the Agreed rows only.

**Status of this file: being agreed.** A row marked **Pending** is not yet a decision; nothing is set up from it.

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

## Findings and status

| # | Finding | Source | Navigator today | Status |
|---|---|---|---|---|
| 1 | Squash merge is GitHub's pick for a PR that is one logical change on a short-lived branch; never reuse a branch after a squash merge [Checked] | [GitHub: PR merges](https://docs.github.com/en/pull-requests/reference/pull-request-merges) | merge commits (`yaarjoy-git`) | **Pending** (Q1) |
| 2 | Auto-merge works with rules that require checks [Checked] | [GitHub: merging a PR](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/incorporating-changes-from-a-pull-request/merging-a-pull-request) | in use, `test` check required (#170) | Keep |
| 3 | Closing keywords link and close issues on merge [Checked] | [GitHub: keywords](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/using-keywords-in-issues-and-pull-requests) | in use (#433) | Keep |
| 4 | Projects' built-in workflows set Done on close or merge; auto-add is off by default and capped by plan [Checked] | [GitHub: built-in automations](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations) | Done workflow in use | Keep |
| 5 | Blocked-by links are native; the board shows a Blocked icon [Checked] | [GitHub: dependencies](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies) | in use (`AGENTS.md`, Finding an order) | Keep |
| 6 | Break big issues into sub-issues; Linear tracks roadmap-level work in projects, not deep trees [Checked] | [GitHub: best practices](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/best-practices-for-projects), [Linear](https://linear.app/docs/making-the-most-of-linear) | sub-issues (#460), Tracks, milestones | Keep |
| 7 | Keep a manageable backlog; important requests resurface [Checked] | [Linear method](https://linear.app/method/introduction) | 93 open issues, 23 older than a week (2026-10-20) | **Agreed**: weekly prune of issues idle 2+ weeks, in #426 |
| 8 | Cycles give lightweight tracking and capacity from past data; written for teams [Checked, fit untested] | [Linear](https://linear.app/docs/making-the-most-of-linear) | Iteration field unused; #426 open | Pending (gap research) |
| 9 | Context rot: reset between unrelated tasks; after two failed corrections start fresh with what was learned [Checked] | [Anthropic: context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents), [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | chats often span many topics | **Agreed**: one issue per chat; a new topic opens a new tab (#520) |
| 10 | Memory comes from files: each session reads the log and notes first, does one feature, commits with a descriptive message, writes notes [Checked] | [Anthropic: long-running agents](https://anthropic.com/engineering/effective-harnesses-for-long-running-agents) | issues and PR bodies are the notes | Keep |
| 11 | Keep CLAUDE.md short; must-always rules in hooks, occasional knowledge in skills [Checked] | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | procedures moved out (#293, #507) | Keep |
| 12 | Larger work: interview, spec, fresh session implements; skip the plan for a one-sentence change [Checked] | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | start check, then the issue's own chat; #425 open (start check sized to the issue) | Keep |
| 13 | One worktree per parallel session; review in a fresh context, flagging only correctness and requirement gaps [Checked] | [Claude Code best practices](https://code.claude.com/docs/en/best-practices) | worktree per issue; no standard review step | **Agreed**: fresh-eyes review of code PRs against Done-when; docs-only PRs skip it |

**Refuted (0-3):** "Linear says split work into pieces finishable within about a week."

## Not covered yet

No claim survived on: trunk-based development vs a branch per issue, stacked and draft PRs, branch naming, commit-message conventions and commit size, WIP limits, Shape Up, Definition of Done and issue templates, changelogs, retrospectives, flow metrics (cycle time, lead time, throughput, DORA), review fatigue. A narrower run is under way (`wf_fcf7ebc7-f74`); its results are added here when checked.

## Caveats

- Almost every source is a vendor documenting its own product (GitHub, Linear, Anthropic): right for how a feature works, not independent proof that a practice works better. Context rot also has independent support (Chroma, 2025).
- Linear's and GitHub's advice is written for teams; applying it to one person with parallel agents is Judgement.
- Pages change: Claude Code docs cite v2.1.283; GitHub plan limits can change.
