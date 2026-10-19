---
name: yaarjoy-navi-issue-file
description: Steps for filing a new navigator GitHub issue - split the request into one change per issue, search all issues first and link close-by ones, then place each in a Track with its blocked-by links. Use before any gh issue create in navigator, when work won't be finished in this chat, or when setup work on the VM or ~/.claude starts.
---

# Filing an issue

The rule lives in `AGENTS.md`, Issue order: work that won't be finished in this chat becomes an issue, and setup work that changes the VM or `~/.claude` gets one when it starts. These are the steps.

One change per issue, small enough for one PR: a change with more than about 6 Done-when boxes, or more than one PR, files as a parent with a sub-issue per piece (`docs/agents/issue-tracker.md`, Sub-issue, #460). First list the changes the request holds. The test: if the other parts were dropped, would the job seeker still want this one? Yes: it is its own change, with its own issue. No: it serves another change and goes in that change's issue. When the test is unclear, ask the job seeker one question with your recommendation before filing. Write each title to the 60-character limit and each body by the Formatting code: **Why** · **Done when** · **Links** (`docs/agents/issue-tracker.md`, Title, #455, #456). Then place each issue in a Track (`gh-project set <n> <track>`), give it a Size and a Priority (`gh-project size <n> <XS|S|M|L|XL>`, `gh-project priority <n> <P0|P1|P2>`; meanings in `gh-project`, #459), listed in chat with the labels for the job seeker to correct, and add the links it needs (`AGENTS.md`, Finding an order).

- **Search first** (#251): before each filing, search all issues by its key words (`gh issue list --state all --search "<words>"`) and read the hits. Name a find in chat; with none, say nothing.
  - The same change, open: comment the new ask there instead of filing.
  - The same change, closed as not planned: reopen it and comment the new ask.
  - The same change, closed as completed: file it; it says `Related: #n` and how this one differs.
  - Close-by, touching the same file, tool or feature: the new issue says `Related: #n` and how they connect. A shared word alone is no link; when unsure, leave it out.
  - **Work in progress** (2026-10-15): when a link proves wrong or a missed one turns up, tell the job seeker, propose a new bar, and update this skill on their ok.
