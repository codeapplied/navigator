---
name: yaarjoy-navi-issue-start
description: Steps for starting work on a navigator GitHub issue - read its blockers and choices, claim it on the Navigator board, open its issue-<n> worktree, run the start check (grilling and domain-modeling with the job seeker before the first change), post the rewrite comment, and check its milestone. Use when the job seeker writes "issue <n>", asks to work on, pick up or continue an issue, or Claude picks the next claude-next issue.
---

# Starting an issue

The rule lives in `AGENTS.md`, Issue order: every issue started gets a start check before its first change. These are the steps.

## Claim it

Already inside a worktree named `issue-<n>-*` (the issue's own window, below): skip to **Building**.

Read its blockers (`gh issue view <n> --json blockedBy`). An open blocker: name it and stop. Read its choices too, and work from their answers (`docs/agents/issue-tracker.md`, Asking the job seeker to choose). Otherwise mark it **In progress** on the board first (`gh-project start <n>`), so other sessions skip it. Assignees are not a session's to set: `codeapplied` assigned means the job seeker's turn (`triage-labels.md`, Assignee).

- **Already In progress**: `start` refuses, since another chat holds the claim. Stop and tell the job seeker which chat holds it (the one in an `issue-<n>-*` worktree, if any; a chat still in its start check has none yet) and the choices: wait, take another issue, or take it over (`gh-project release <n>`, then `start`) on their ok (#213).

## Start check

Every issue started (`issue <n>`, any label, `claude-next` included) gets one before its first change. Open with two lines: what you read the issue as asking, and the skill or method you'll use, with one line why (the job seeker may swap it). Then call the Skill tool twice, for `grilling` and `domain-modeling` (grill-with-docs, the job seeker's choice), and work the rounds: facts you look up, decisions go to the job seeker. Among the facts: the history behind each file the plan changes (`~/.claude/rules/look-back.md`); a change that reverses an earlier decision is one of the decisions. Put to them only decisions that change what they get, pay or risk, each option with what goes wrong if it's the wrong pick and how to undo it; wording, order and method are yours, stated in one line. Done when no question is left: ask "ready to start?" and wait for their "go". On "go", rename the issue when its title doesn't yet say what it is (GitHub keeps the old title in its history; #267), and post one comment that a later chat reads as the issue's current meaning: first line `Rewrite of the issue above, agreed <date>`, then What you asked · Problem · Done when · Not included · Decisions, laid out by the Formatting code (`docs/agents/issue-tracker.md`). The job seeker's own text stays as written (#242).

- **Work in progress** (2026-10-13): when the start check gets in the way or misses something, tell the job seeker, propose the change, and update this skill on their ok.

## The issue's own window

After the rewrite comment, the build moves to a chat started inside the issue's worktree: Claude Code's worktree refusals hit only chats that moved in with EnterWorktree (#334, #340).

1. Refresh `origin/main` (`yaarjoy-git`, Repo access), then run `/home/joy/navigator/scripts/vm/issue-window.sh open <n> <slug>` from the main folder with the sandbox off (it masks `.git/worktrees` and blocks tmux: one Yes/No box until #339). It makes `.claude/worktrees/issue-<n>-<slug>` with plain git, opens window `issue-<n>` with Claude inside it, told `issue <n>`, and brings it on screen.
2. Tell the job seeker the window is open and the build carries on there. This chat writes nothing into that worktree: the chat started inside it holds it (work guard).

## Building

The chat in the issue's window reads the rewrite comment as the issue's meaning, then builds by `yaarjoy-git`: commit, push, PR, merge from inside the worktree. Its last reply ends with the one action left in this window, a code box holding `/exit`: a reply meant for another chat would be typed here. When the job seeker ends the chat, the window removes the worktree if nothing is left unsaved and closes; otherwise it keeps both and lists what is unsaved. The work guard sets the issue back to Open on the board (`gh-project release <n>`) when this chat ends, reading `<n>` from the worktree's name.

## Its milestone

An issue in a milestone: check the milestone when starting it and when closing it (`docs/agents/issue-tracker.md`, Milestones, Watching).
