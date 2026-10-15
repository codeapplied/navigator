## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI, run through `gh-app` on navigator-vm. See `docs/agents/issue-tracker.md`.

### Issue order

Every open issue sits on the `Navigator` board in a Track, a line of work that moves in parallel with the others; blocked-by links on the issues give the order within and across Tracks. The board is how the job seeker cross-checks the work and how each session avoids starting something out of order.

- **Starting an issue**: read its blockers (`gh issue view <n> --json blockedBy`). An open blocker: name it and stop. Read its choices too, and work from their answers (`docs/agents/issue-tracker.md`, Asking the job seeker to choose). Otherwise mark it **In progress** on the board first (`gh-project start <n>`), so other sessions skip it, and work in a worktree named `issue-<n>-<slug>`: when the chat ends, work-guard reads `<n>` from that name and sets the issue back to Open (`gh-project release <n>`). Assignees are not a session's to set: `codeapplied` assigned means the job seeker's turn (`triage-labels.md`, Assignee).
  - **Already In progress**: `start` refuses, since another chat holds the claim. Stop and tell the job seeker which chat holds it (the one in an `issue-<n>-*` worktree, if any; a chat still in its start check has none yet) and the choices: wait, take another issue, or take it over (`gh-project release <n>`, then `start`) on their ok (#213).
  - **Worktree refusals**: in a worktree, Claude Code refuses a Bash command whose text it can't show runs no git, and this can't be turned off (#159): typing into Claude's pane, a `$TMUX_PANE` lookup, a multi-line `gh-app` body, a bare `pwsh`. For each such step, ExitWorktree (keep), do it from the main folder, then EnterWorktree with the worktree's path. The Pester tests need none of this: `bun test` runs them.
- **Start check**: every issue started (`issue <n>`, any label, `claude-next` included) gets one before its first change. Open with two lines: what you read the issue as asking, and the skill or method you'll use, with one line why (the job seeker may swap it). Then call the Skill tool twice, for `grilling` and `domain-modeling` (grill-with-docs, the job seeker's choice), and work the rounds: facts you look up, decisions go to the job seeker. Among the facts: the history behind each file the plan changes (`~/.claude/rules/look-back.md`); a change that reverses an earlier decision is one of the decisions. Put to them only decisions that change what they get, pay or risk, each option with what goes wrong if it's the wrong pick and how to undo it; wording, order and method are yours, stated in one line. Done when no question is left: ask "ready to start?" and wait for their "go". On "go", rename the issue when its title doesn't yet say what it is (GitHub keeps the old title in its history; #267), and post one comment that a later chat reads as the issue's current meaning: first line `Rewrite of the issue above, agreed <date>`, then What you asked · Problem · Done when · Not included · Decisions. The job seeker's own text stays as written (#242).
  - **Work in progress** (2026-10-13): when the start check gets in the way or misses something, tell the job seeker, propose the change, and update this rule on their ok.
- **Filing an issue**: work that won't be finished in this chat becomes an issue; other work finished in this chat needs none. Setup work that changes the VM or `~/.claude` gets an issue when it starts, finished in this chat or not, so its record lives in this tracker (#182). One change per issue. First list the changes the request holds. The test: if the other parts were dropped, would the job seeker still want this one? Yes: it is its own change, with its own issue. No: it serves another change and goes in that change's issue. When the test is unclear, ask the job seeker one question with your recommendation before filing. Then place each issue in a Track (`gh-project set <n> <track>`) and add the links it needs (Finding an order).
  - **Search first** (#251): before each filing, search all issues by its key words (`gh issue list --state all --search "<words>"`) and read the hits. Name a find in chat; with none, say nothing.
    - The same change, open: comment the new ask there instead of filing.
    - The same change, closed as not planned: reopen it and comment the new ask.
    - The same change, closed as completed: file it; it says `Related: #n` and how this one differs.
    - Close-by, touching the same file, tool or feature: the new issue says `Related: #n` and how they connect. A shared word alone is no link; when unsure, leave it out.
    - **Work in progress** (2026-10-15): when a link proves wrong or a missed one turns up, tell the job seeker, propose a new bar, and update this rule on their ok.
- **A new ask while an issue is open**: same test. Needed to finish that issue: it goes in. Otherwise: done in this chat, or a new issue linked to it.
- **A step fails**: when a check, tool, hook, the sandbox or an outside service fails, or a doc's instruction proves wrong, search open issues for it and read the hits: a shared word isn't a match.
  - A match: name the issue in chat in the same message, and comment on it once per chat (date and time IST, the issue the chat was on, what failed, what it blocked, the workaround); a repeat in that chat updates that comment. These comments need no yes.
  - No match: propose filing one.
  - Claude's own slip (the instructions were right): say it in one line in chat, naming the instruction it missed, and carry on. The weekly slips review finds it in the saved chats and fixes repeats (`docs/agents/slips.md`).
- **Shipping**: several issues may ship in one PR, which closes each of them.
- **Finding an order**: when one issue must come before another, add the link (`gh issue edit <n> --add-blocked-by <m>`) and comment the one-line reason on the blocked issue.
- **Closing an issue**: name in chat what it unblocked.
- **Choosing what's next**: among open, unblocked `claude-next` issues not In progress, the one that unblocks the most others.
- Every change to Tracks or links is listed in chat, one line each.

### Milestones

A milestone is a finish line over one or more issues: a deadline goal (10 applications by a date), a release (Base Resume v6, WhatsApp working) or an outside event (an interview's date). An issue holds one milestone, so a time box goes in the board's Iteration field and a phase in a Phase field, added once a second phase starts. Commands: `docs/agents/issue-tracker.md`, Milestones.

- **Proposing**: when the job seeker names a goal, or one shows in what they say, propose a milestone: its name, its issues, and a due date, your recommended one with its reason when they gave none. Create it on their ok. A milestone they create, adopt: add the issues that plainly belong, listed in chat one line each. The goal and the date are theirs: changing either needs their ok.
- **Due date**: GitHub keeps the day only. Write the deadline's time in the title or description, in IST with UTC beside it, and read it from there.
- **Goals counted in a database** (Applications reaching `applied`): one issue per Job once the job seeker picks it, closed when its row reaches the goal.
- **Watching**: whats-waiting reports milestones due today or tomorrow, overdue, or with every issue closed. Starting or closing an issue in a milestone, check the milestone too:
  - due soon with open issues: flag it with the count and the time left;
  - overdue with open issues: ask the job seeker to push the date, carry the open issues into a new milestone, or close it with a comment of the count reached;
  - every issue closed: ask the job seeker whether the goal itself is met, then close it on their yes, or add an issue for what is left (milestone 1 was closed on its issues alone while the job seeker still saw resume work, 2026-10-13);
  - an issue in it dropped: ask the job seeker to replace it or shrink the goal.
- **Work in progress** (#149, 2026-10-13): when a case doesn't fit this rule, tell the job seeker what happened, propose the change, and update the rule on their ok.

### Labels

Labelling, creating or closing an issue: Claude applies each label itself and lists it in chat with a one-line reason; the job seeker corrects any they disagree with. Move and area labels, and the mattpocock-skills roles they replace: `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
