---
name: yaarjoy-navi-issue-file
description: Steps for filing a new navigator GitHub issue - split the request into one change per issue, search all issues first and link close-by ones, then label each (move, area) with its blocked-by links. Use before any gh issue create in navigator, before proposing where new work goes (a new issue, a sub-issue, a comment, or reopening a closed issue), when work won't be finished in this chat or waits on the job seeker's decision, or when the job seeker asks to file a catch.
---

# Filing an issue

The rule lives in `AGENTS.md`, Issue order: an issue is filed only when the work won't be finished in this chat or waits on the job seeker's decision, and never from a design talk before shared understanding (#1325 D11, D15). These are the steps.

One change per issue, small enough for one PR: a change with more than about 6 Done-when boxes, or more than one PR, files as a parent with a sub-issue per piece (`docs/agents/github.md`, Sub-issue, #460). First list the changes the request holds. The test: if the other parts were dropped, would the job seeker still want this one? Yes: it is its own change, with its own issue. No: it serves another change and goes in that change's issue. When the test is unclear, ask the job seeker one question with your recommendation before filing. Write each title to the 60-character limit and each body by the Formatting code: **Why** · **Scene** · **Done when** · **Links** (`docs/agents/github.md`, Title, #455, #456). Pass the body as one quoted `--body "..."`, line breaks included, or write it to `scratch/<n>.md` and pass `--body-file scratch/<n>.md`, a relative path (#834, #681). End Done when with the Check line: `- [ ] Check: <command> passes` for a code issue, the check in words for a notes or writing issue (`docs/agents/issue-tracker.md`, Formatting code, #527). Then give each issue its move and area labels (`docs/agents/triage-labels.md`), listed in chat for the job seeker to correct; the board has no Track, Size or Priority (#940), and an issue with no parent is the job seeker's pick. Add the links it needs (`AGENTS.md`, Finding an order). Proof after filing: `gh-app gh issue view <n> --json title,labels --jq '.title, [.labels[].name]'` shows a title of at most 60 characters and the labels listed in chat; a label missing or an error: stop and ask.

- **Search first** (#251): before each filing, search all issues by its key words (`gh-app gh issue list --state all --search "<words>"`) and read the hits. Name a find in chat; with none, say nothing. Proof: the command ran in this turn and its output is a list of issues (an empty list means no match); an error or any other output is no verdict, so stop and ask.
  - The same change, open: comment the new ask there instead of filing.
  - The same change, closed as not planned: reopen it and comment the new ask.
  - The same change, closed as completed: file it; it says `Related: #n` and how this one differs.
  - Close-by, touching the same file, tool or feature: the new issue says `Related: #n` and how they connect. A shared word alone is no link; when unsure, leave it out.
  - **Work in progress** (2026-10-15): when a link proves wrong or a missed one turns up, tell the job seeker, propose a new bar, and update this skill on their ok.

## The Scene (#891)

An issue filed from a chat carries a **Scene**, right after Why, so the new pane's start check reads it back and asks only what it leaves open (`yaarjoy-navi-issue-start`, Start check). Write it from what this chat shows, never from memory of a similar case: the moment (date, time IST, the chat's issue or `main`, its pane), **Doing**, **What bugged them** (the job seeker's words word for word; no words given, mark it unverified), **Screen record** (the output or command that showed it, pasted), **Cause on record** (only when a file or commit shows it), and **Pattern, not one instance** or **One instance**; a pattern links its earlier occurrences (search all issues for them). Layout: `docs/agents/issue-tracker.md`, Formatting code. Done when the body has the `**Scene**` line and a Screen record row that holds pasted output, or the row says none was on screen. Proof: `grep -c '\*\*Scene\*\*' scratch/<n>.md` prints 1 for a body written to a file, or `gh-app gh issue view <n> --json body --jq .body` shows the line for a posted one; 0 or an error: stop and ask.

## What the chat said (#855)

Before posting, list every reason, constraint and pick the job seeker gave in this chat about the issue's change. Each goes in the body: a reason or constraint quoted in **Why**, a pick as a **Decisions** row with its ID (`D1`…, `docs/agents/issue-tracker.md`, Formatting code). These are what a later start check would otherwise ask again: in 14 days, 4 of the 6 corrections an issue caused were about something never written in it, and 3 of those repeated what the job seeker had said in the chat that filed or rewrote it ("one point of contact", "decide case by case"). Done when every item on the list is in the body, or named in chat as left out and why.

## Filing from a chat's hand-off

An issue filed to carry a chat's findings, and the choice between a new issue, a comment on an open one and nothing: `yaarjoy-navi-handoff` (#668). Its body adds **Found so far** and **Open for the job seeker** (`docs/agents/issue-tracker.md`, Formatting code).

## Filing a catch

When the job seeker asks in the chat to file a catch from the tray: file it by the steps above and add their note to the issue. The reply's closing 🪤 line: `~/.claude/rules/catch-tray.md`, Filing from the tray.

## A security review finding

The rule lives in `AGENTS.md`, A security review finding (#338). A finding is its own issue with `Follow-up of #A` in its body (`--add-blocked-by` allowed), never a sub-issue: a sub-issue is only a piece of its parent, linked by `gh-app gh issue edit <child> --parent <parent>` (`docs/agents/github.md`, Sub-issue, #918). Several findings on one piece of work share one issue, a row each.
