---
name: yaarjoy-navi-issue-start
description: Steps for starting work on a navigator GitHub issue - read its blockers and choices, claim it on the Navigator board, open its issue-<n> worktree, run the start check (grilling and domain-modeling with the job seeker before the first change), post the rewrite comment, and check its milestone. Use when the job seeker writes "issue <n>", asks to work on, pick up or continue an issue, or Claude picks the next claude-next issue.
---

# Starting an issue

The rule lives in `AGENTS.md`, Issue order: every issue started gets a start check before its first change. These are the steps.

## Claim it

Read its blockers (`gh issue view <n> --json blockedBy`). An open blocker: name it and stop. Read its choices too, and work from their answers (`docs/agents/issue-tracker.md`, Asking the job seeker to choose). Otherwise mark it **In progress** on the board first (`gh-project start <n>`), so other sessions skip it, and work in a worktree named `issue-<n>-<slug>`: when the chat ends, work-guard reads `<n>` from that name and sets the issue back to Open (`gh-project release <n>`). Assignees are not a session's to set: `codeapplied` assigned means the job seeker's turn (`triage-labels.md`, Assignee).

- **Already In progress**: `start` refuses, since another chat holds the claim. Stop and tell the job seeker which chat holds it (the one in an `issue-<n>-*` worktree, if any; a chat still in its start check has none yet) and the choices: wait, take another issue, or take it over (`gh-project release <n>`, then `start`) on their ok (#213).

## Start check

Every issue started (`issue <n>`, any label, `claude-next` included) gets one before its first change. Open with two lines: what you read the issue as asking, and the skill or method you'll use, with one line why (the job seeker may swap it). Then call the Skill tool twice, for `grilling` and `domain-modeling` (grill-with-docs, the job seeker's choice), and work the rounds: facts you look up, decisions go to the job seeker. Among the facts: the history behind each file the plan changes (`~/.claude/rules/look-back.md`); a change that reverses an earlier decision is one of the decisions. Put to them only decisions that change what they get, pay or risk, each option with what goes wrong if it's the wrong pick and how to undo it; wording, order and method are yours, stated in one line. Done when no question is left: ask "ready to start?" and wait for their "go". On "go", rename the issue when its title doesn't yet say what it is (GitHub keeps the old title in its history; #267), and post one comment that a later chat reads as the issue's current meaning: first line `Rewrite of the issue above, agreed <date>`, then What you asked · Problem · Done when · Not included · Decisions, laid out by the Formatting code (`docs/agents/issue-tracker.md`). The job seeker's own text stays as written (#242).

- **Work in progress** (2026-10-13): when the start check gets in the way or misses something, tell the job seeker, propose the change, and update this skill on their ok.

## Its milestone

An issue in a milestone: check the milestone when starting it and when closing it (`docs/agents/issue-tracker.md`, Milestones, Watching).
