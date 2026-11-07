---
name: yaarjoy-navi-issue-start
description: Steps for starting work on a navigator GitHub issue - read its blockers and choices, claim it on the Navigator board, open its issue-<n> worktree, run the start check (grilling and domain-modeling with the job seeker before the first change), rewrite the body, check its milestone, and post its change map at close. Use when the job seeker writes "issue <n>", asks to work on, pick up or continue an issue, Claude picks the next claude-next issue, or an issue is closing.
---

# Starting an issue

The rule lives in `AGENTS.md`, Issue order: every issue started gets a start check before its first change, small or full by its Size. These are the steps.

## Claim it

Already inside a worktree named `issue-<n>-*` (the issue's own pane, below): skip to **Building**, unless the job seeker names a different issue there (a cleared chat or not, **After a /clear**, below, #603).

Read its blockers (`gh-app gh issue view <n> --json blockedBy`). An open blocker: name it and stop. Read its choices too, and work from their answers (`docs/agents/issue-tracker.md`, Asking the job seeker to choose). Otherwise mark it **In progress** on the board first (`gh-project start <n>`), so other sessions skip it. Assignees are not a session's to set: `codeapplied` assigned means the job seeker's turn (`triage-labels.md`, Assignee).

- **Five already In progress** (WIP cap, #526): `start` refuses a 6th and names the 5 running. Tell the job seeker, with the choices: finish or release one, or override. Run `gh-project start <n> --over-limit` only after their ok in chat. A sub-issue built in its parent's chat (#429) counts toward the 5.
- **Already In progress**: `start` refuses, since another chat holds the claim. Stop and tell the job seeker which chat holds it (the one in an `issue-<n>-*` worktree, if any; a chat still in its start check has none yet) and the choices: wait, take another issue, or take it over (`gh-project release <n>`, then `start`) on their ok (#213).

## Start check

Every issue started (`issue <n>`, any label, `claude-next` included) gets one before its first change, sized to the issue (#425).

**Still needed? (both paths, before the plan, about a minute, #669)**: other work may have settled the issue since it was filed. Run the issue's own check, or repeat its problem as the body or **Found so far** describes it. List the issues and PRs closed since the issue was filed that touched its files (`gh-app gh pr list --state merged --search "<path>"`, and `trace.ts` on a file the body names). Then tell the job seeker, in plain words:
- the problem is still there: "still a problem: <output>", then go on; or
- "settled by #B: <evidence>": close it as completed with a comment "Settled by #B: <evidence>" (`docs/agents/issue-tracker.md`, Conventions, Close), then tell the job seeker and log it (Act then tell, `docs/agents/decision-rights.md`, #822). When the evidence only suggests it, ask "looks settled by #B. Close it?" instead and close on their yes. On "unclear", reword with an everyday example.
- A `you-next` issue picked up with no 🟪 box in its body or comments: ask what it waits on, then post the box (`docs/agents/issue-tracker.md`, Asking the job seeker to choose).

Then name the path in one line, from the board's Size (`docs/agents/issue-tracker.md`, Size and Priority): **XS or S is the small path, M and up the full path, no Size set the full path too**. The job seeker's "full" or "small" overrides the size.

**Small path**: two lines (what you read the issue as asking, the plan), the look-back trace (`~/.claude/rules/look-back.md`), then **the go** (below). On "go", post the body rewrite and the `body updated (start check agreed <date>)` comment as below. No `grilling` or `domain-modeling` rounds.

**Move up to the full path**, saying so in one line, when the issue (at the start or found mid-way) has any of: new behaviour, a reversal of an earlier decision, a choice that is the job seeker's (what they get, pay or risk), a new bot, cost or risk. A flag beats a small Size.

**Full path**: open with two lines: what you read the issue as asking, and the skill or method you'll use, with one line why (the job seeker may swap it). Then call the Skill tool twice, for `grilling` and `domain-modeling` (grill-with-docs, the job seeker's choice). `domain-modeling`'s `GLOSSARY.md` is `CONTEXT.md` here (`docs/agents/domain.md`); its ADRs go in `docs/adr/`. Never create a `GLOSSARY.md` (#760). Then work the rounds: facts you look up, decisions go to the job seeker. The first round is one **open question**: a single sentence with no options listed, anchored in a real moment ("Walk me through the last time this got in your way"), so the job seeker describes what they want and why in their own words; the numbered rounds start from their answer (borrowed from superpowers' `brainstorming`, 2026-11-04). Among the facts: the history behind each file the plan changes (`~/.claude/rules/look-back.md`); a change that reverses an earlier decision is one of the decisions. So is a **new bot**: when the plan has Claude post on GitHub in a role the builder's bot doesn't play (a reviewer, a reporter, a sorter), or with narrower permissions than the builder's, recommend its own GitHub App (`docs/vm-setup.md`, Adding a bot); more work in an existing role stays with that role's bot (#531). The **build model** is yours to pick, stated in one line the job seeker may swap: Sonnet, or Opus when the issue is design work or hard debugging (#551). Put to them only decisions that change what they get, pay or risk, each option with what goes wrong if it's the wrong pick and how to undo it; wording, order and method are yours, stated in one line. A plan that grows past about 6 Done-when boxes, or more than one PR, splits into sub-issues before the go (`docs/agents/issue-tracker.md`, Sub-issue, #460). Done when no question is left: **the go** (below). On "go", rename the issue when its title doesn't yet say what it is, within the 60-character limit (GitHub keeps the old title in its history; #267, #455), and rewrite the body as the issue's current meaning, by the Formatting code (`docs/agents/issue-tracker.md`): **Why** opens with the job seeker's own words quoted word for word (#242), then **Done when** (ending with the Check line, kept from the old body or added when missing, on any issue started, older ones included: `docs/agents/issue-tracker.md`, Formatting code, #527), **Decisions** (a reversal as `Reverses #A: <what>`), **Not included**, **Links**. GitHub keeps every earlier version under "edited". Then comment `body updated (start check agreed <date>)`, since a body edit sends no notification (#457). An older issue with a `Rewrite of the issue above` comment: that comment is its meaning until the body is rewritten.

**The go** (#822, `docs/agents/decision-rights.md`): with no open question left, the go is Claude's, any Size. Say "starting now, say stop to halt", log it (`bun /home/joy/navigator/scripts/decision-log.ts add "started #<n>: start check had no open question" "say stop; the branch is unmerged"`) and go on. A plan that reverses an earlier decision, or adds a bot, a cost or an install, asks "ready to start?" instead and waits for the job seeker's "go". Either way, "go" below means this go.

- **Work in progress** (2026-10-13): when the start check gets in the way or misses something, tell the job seeker, propose the change, and update this skill on their ok.

## The issue's own pane

After the body is rewritten, the build moves to a chat started inside the issue's worktree: Claude Code's worktree refusals hit only chats that moved in with EnterWorktree (#334, #340).

1. Refresh `origin/main` (`yaarjoy-git`, Repo access), then run `/home/joy/navigator/scripts/vm/issue-window.sh open <n> <slug>` from the main folder, adding `opus` when that is the build model. It makes `.claude/worktrees/issue-<n>-<slug>` with plain git, and opens Claude inside it on the build model, told `issue <n>`, in a split pane beside the pane the job seeker is looking at; their cursor stays put and the bar names `issue-<n>` for 4 s (#335).
2. Tell the job seeker the pane is open, the build carries on there, and this chat reports each change. This chat writes nothing into that worktree: the chat started inside it holds it (work guard).
3. Follow it to its end (`~/.claude/rules/safe-execution.md`, Delegated work, #510): run `/home/joy/navigator/scripts/vm/issue-window.sh watch <n> <slug> <last>` (`<slug>` is the one `open` printed on its `slug:` line, which differs from the typed one when it picked up a pushed branch, #579) as a background job (`run_in_background`), `<last>` being the state last reported, `working` the first time. Every 2 min it reads the build, and it ends by printing the new state once that differs: `waiting on you` (the build chat's `claude-waiting.sh` marker, #253), `check red on #<pr>`, `working` again, `merged #<pr>` (`, waiting on you` added when it waits) while the build chat posts its change map, or an end: `done: change map on #<n>; ...` once a `## Change map` comment is on the issue, `pane closed` after the merge, or `pane closed, no merge` (#559). Report each state in one line and start the watch again with it as `<last>`, until an end; on `done`, the report tells the job seeker to type `/exit` in the issue's pane. The build chat keeps its own `/exit` and change map, and opens the next issue's chat (Closing it, step 5); this chat opens none (#736).

**A sub-issue or follow-up filed in the chat that built its parent**, while that chat is open: build it right there, no new pane. That chat already holds the rules, the issue and the code; a new pane would read them all again (#429). In its worktree, `git switch -c issue-<n>-<slug> origin/main`; the start check and the body rewrite stay. When the chat ends, the work guard frees the parent's number (the folder's name) and every issue the chat started with `gh-project start` (#448).

### Worktree refusals

A chat that moved into a worktree with EnterWorktree gets Claude Code's refusals for any Bash command whose text it can't show runs no git (#159): typing into Claude's pane, a `$TMUX_PANE` lookup, a multi-line `gh-app` body, a bare `pwsh`. A chat started inside the worktree gets none (#334), so issue work runs in the issue's pane. In an EnterWorktree chat, for each such step: ExitWorktree (keep), do it from the main folder, then EnterWorktree with the worktree's path. The Pester tests need none of this: `bun test` runs them.

## Building

The chat in the issue's pane reads the body as the issue's meaning (on an older issue, its rewrite comment). When an earlier chat stopped before the merge, `open` started this worktree from its pushed branch: read the draft PR (`gh-app gh pr list --head <branch> --state open`) and the issue's last **Stopped at** comment first (#579). Then it builds by `yaarjoy-git`: commit, push, PR, merge from inside the worktree. A chat that stops before the merge pushes, keeps a draft PR open, and posts a **Stopped at** comment on the issue, written by `yaarjoy-navi-handoff` (#668); the `/exit` backstop posts a short one when the chat left none. Its last reply ends with the one action left in this pane, a code box holding `/exit`: a reply meant for another chat would be typed here. It also says a new topic opens in a new tab (#520, #526): one issue per chat, since a chat gets worse as it fills. A sub-issue built in its parent's chat (#429) is the one exception. When the job seeker ends the chat, the pane removes the worktree if nothing is left unsaved and closes; otherwise it keeps both and lists what is unsaved. The work guard sets the issue back to Open on the board (`gh-project release <n>`) when this chat ends, reading `<n>` from the worktree's name. A `/clear` is no end: the claim and the tray's catches stay, and the cleared chat is told its issue (#435).

## Closing it: the change map

The last step before the chat's final reply, once the PR that closes the issue has merged: a change map comment on the issue, so the job seeker and a later chat can see what the work changed, and undo any part (#446).

1. `bun scripts/change-map.ts <n>` prints the facts: the PRs, the `~/.claude` commits (by `navigator #n` in their message, and by commit id in the issue's comments), every changed file sorted by kind with its record and undo, the sub-issues, the issues opened after it that name it, and the layout.
2. Read the PRs it lists as only mentioning the issue; add the files of any that were part of the work. Drop the opened-after issues this work didn't file. For each open issue it lists as naming a changed file, read it: if the work may have settled it, comment on it "may be settled by #<n>: <file, one line>"; never close it (#669).
3. Word it: one plain line per change, files merged into rows by purpose (a test goes with what it tests). **Small** layout: the table only. **Big**: the #413 sample (`issuecomment-6259856124`): Mermaid diagram by kind, the table, What changed from the plan, Filed along the way.
4. Post it with `gh-app gh issue comment <n>` under `## Change map (<date IST>)`, laid out by the Formatting code. Done when the comment is on the issue and every file the script listed sits in a row.
5. Open the next issue's chat, without asking (#736): pick it by Choosing what's next, then `tmux new-window -d -P -F '#{pane_id}' -t "$(tmux display -p -t "$TMUX_PANE" '#{session_name}')": -n issue-<n> -c /home/joy/navigator "CLAUDE_PANE=1 CLAUDE_FROM=$TMUX_PANE bash -lc 'claude --name main-<n> \"issue <n>\"; exec bash -l'"`. It joins as a split beside this pane, in this tab (`yaarjoy-claude-pane`, A new Claude session); its start check runs there, and its build pane still goes to its line's tab. Read the pane back (`tmux capture-pane -p -t <pane id>`) until it shows `issue <n>` picked up, and name in the reply the issue and where the pane sits ("the right-most pane in this tab, `main-<n>`"). A wrong pick is undone by `/exit` in that pane. Nothing fits (every candidate blocked or `you-next`, or 5 already In progress, #526): open nothing and say why in one line. Only the build chat opens it: the chat that launched the build reports `done` and opens none. A sub-issue built in this chat (#429) skips this step.
6. The final reply ends with the `/exit` box, after the next chat is open (Building, #520, #526); a sub-issue built in this chat (#429) is the one exception.

## After a /clear

A chat whose pane sits in `issue-A-*`'s worktree is told `issue B` (a `/clear` keeps the claim and the worktree, #435). Decide, then name it in one line before the first change, with the reason, for the job seeker to swap: `Keeping issue-A's worktree: #B is its follow-up and the branch isn't merged` (#606).

- **First, free A.** A not done: commit, push, keep a draft PR and post the **Stopped at** comment (`yaarjoy-navi-handoff`, #579), then `gh-project release A`, so A stops counting toward the cap of 5. A done (closed, or its PR merged) needs nothing.
- **Then keep the worktree** when B is a sub-issue or follow-up of A and A's branch is not merged: `gh-project start B`, then `git switch -c issue-B-<slug> origin/main` in this worktree (#429), the start check as usual.
- **Otherwise** (A's branch is merged, or B is unrelated): `gh-project start B`, run the start check, then open B's own pane with `issue-window.sh open` and follow it (The issue's own pane). Tell the job seeker to `/exit` this pane: one issue per chat.

## Choosing what's next

When an issue is done, pick the next one, whose chat Closing it opens (step 5, #736), that fits the worktree: first its open, unblocked sub-issues and follow-ups, which can reuse the worktree while its branch is not merged (After a /clear). Then its siblings: the open, unblocked sub-issues of its parent (`gh-app gh api repos/codeapplied/navigator/issues/<parent>/sub_issues`), so the parent's work carries on (the job seeker, 2026-11-08: "After 837 you need to pick the one which will continue the work on the same parent issue"). Then, among open, unblocked `claude-next` issues not In progress, the highest Priority (P0, then P1, then P2), then the one that unblocks the most others (the board view Next up, #459); the same order picks within the first two steps. Made when an issue is done, not on every `/clear` (#606).

## Its milestone

An issue in a milestone: check the milestone when starting it and when closing it (`docs/agents/issue-tracker.md`, Milestones, Watching).
