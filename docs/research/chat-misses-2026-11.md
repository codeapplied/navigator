# Chat misses: inventory, the 765/816 loop, and the waiting replay

Measured 2026-11-07 for #826, over the saved chats of 2026-10-24 to 2026-11-07 (`~/.claude/projects`, 14 days) and GitHub's issue history. The job seeker's words (2026-11-07): "Don't fix the two 6 Nov stalls on their own. From the last 2 weeks of saved chats and GitHub's issue history: list every time a chat missed another chat's change, or a build pane waited on me while the watch said "working"."

Times are IST. **Measured** means read from the record; **modeled** means worked out from rules, not seen. The numbers came from `scripts/pane-replay.ts`, deleted in #1365 (restore it from git history to rerun); the states are defined in `docs/agents/pane-states.md`.

## 1. Waits the watch reported as "working"

`scripts/pane-replay.ts` rebuilt every build chat's states (97 chats when measured; a rerun counts chats saved since) and compared them with what `issue-window.sh watch` reported from the launching chats. A wait counts when it lasts 5 min or more; a check catches it when it says "waiting" 5 min in.

| Check | Source | Waits scored | Caught | Missed | False alarms (5 min+) | False-alarm minutes |
|---|---|---|---|---|---|---|
| Current alert (idle signal, via the watch) | measured: the watch's reports | 89 | 61 | 28 | 4 | 28 |
| B: a Stop hook also sets the alert | measured: turn ends in the record | 129 | 129 | 0 | 8 | 490 |
| A: the watch reads the pane's screen | modeled, upper bound | 129 | 96 | 33 | 0 | 0 |

- The current alert is scored only for the 89 waits a watch was running for; the other 40 had no watch.
- **The 28 misses** add up to 2486 min (41 h). By cause:

| Cause | Misses | Why the idle signal stayed quiet |
|---|---|---|
| Turn ended, no helper running | 15 | unknown from the record: text typed in the box, or the terminal not "unattended" (Claude Code Hooks reference, read 2026-11-07) |
| A helper waited for the job seeker (a Lavish poll, a watch on their presses) | 11 | a running helper keeps the idle signal quiet |
| A box held the chat (`/ultrareview`'s confirm) | 1 | no hook covers Claude Code's own confirm boxes |
| The reply asked, with a helper running | 1 | a running helper |

- **Both 6 Nov stalls** are in the 28: #812 15:42, 19 min, blocked by the confirm box; #812 16:41, 1209 min (20 h), turn ended. B catches both at their start; the current alert missed both.
- **B's false alarms** are the "waiting on a helper" stretches: 8 of 5 min or more, 490 min, 433 of them one chat (#586) watching #600's build pane overnight.
- **B's perfect catch rate follows from its design**: it flags every turn end. What the record can't test is typed-but-unsent text and a pane closed mid-wait; neither changes B, since a Stop hook fires regardless.
- **A misses the 33 helper waits** (11 of them among the current alert's misses) because the screen shows "a helper is running" without saying it waits on the job seeker. Its 0 false alarms are modeled: no pane screens are saved.

<details><summary>The 28 waits the current alert missed</summary>

| Started | Issue | Waited | Cause |
|---|---|---|---|
| 10-25 16:31 | #532 | 5 min | turn ended |
| 10-25 21:13 | #527 | 7 min | turn ended |
| 10-26 15:40 | #237 | 164 min | turn ended |
| 10-27 15:54 | #665 | 144 min | turn ended |
| 10-28 09:51 | #157 | 58 min | helper: review page |
| 10-28 10:58 | #157 | 8 min | helper: review page |
| 10-28 12:03 | #157 | 10 min | helper: review page |
| 10-31 19:16 | #709 | 13 min | helper: review page |
| 10-31 21:06 | #709 | 9 min | turn ended |
| 11-01 19:40 | #715 | 13 min | helper: tag page Send |
| 11-02 08:55 | #723 | 5 min | turn ended |
| 11-02 22:17 | #742 | 21 min | turn ended |
| 11-02 22:49 | #742 | 25 min | turn ended |
| 11-04 12:25 | #750 | 124 min | turn ended |
| 11-04 14:38 | #750 | 8 min | turn ended |
| 11-04 14:52 | #750 | 13 min | helper: Read-back page Send |
| 11-04 15:59 | #750 | 5 min | reply asked, helper running |
| 11-05 11:33 | #765 | 19 min | helper: review page |
| 11-05 12:26 | #765 | 14 min | helper: review page |
| 11-05 13:34 | #765 | 5 min | helper: review page |
| 11-05 13:55 | #765 | 27 min | turn ended |
| 11-06 10:33 | #732 | 6 min | turn ended |
| 11-06 10:39 | #732 | 15 min | turn ended |
| 11-06 10:54 | #732 | 14 min | turn ended |
| 11-06 13:29 | #808 | 5 min | helper: pane watch for presses |
| 11-06 14:29 | #808 | 521 min | helper: Lavish page |
| 11-06 15:42 | #812 | 19 min | confirm box (`/ultrareview`) |
| 11-06 16:41 | #812 | 1209 min | turn ended |
</details>

## 2. Times a chat missed another chat's change

Found by searching every main chat's replies for a chat naming another chat's change ("another chat … already", "already done by #", "I missed … comment", "my slip … didn't read"), and tool results for collisions (a claim refused, a port taken, a file changed since read, a push rejected). A miss the chat never noticed or named leaves no trace, so this list is a floor.

| When | What was missed | Found by | Cost |
|---|---|---|---|
| 11-06 14:47 | #765's newest comment and blocker (#812): the #812 chat made #816 wait on #765, closing a loop | the job seeker, asking why #765 was stuck, 11-07 13:26 | the loop stood 22 h 40 min (section 3) |
| 10-28 10:54 | #670's chat stopped mid-way: PR #676 open, no review, no auto-merge, no hand-off note | the next chat's start check | a green PR sat 15 h (open since 10-27 19:59) |
| 10-28 14:00 | another chat closed this chat's Chrome tab while opening its Lavish page | the chat's next browser step | a tab reopened |
| 10-28 18:17 | another chat's Lavish server held port 4900, the only one the laptop forwards | the page failed to open | asked the job seeker |
| 10-27 10:43 | an untracked file from #658's chat stopped the main folder's `main` updating | `git` refusing the fast-forward | asked the job seeker |
| 10-25 08:53, 10-26 14:53, 10-26 22:54 | the issue's work was already done by other issues (#360, #362; a 10-15 commit) | the start check's Still needed? step (#669) | caught at start, no rework |
| 10-24 17:27, 10-26 00:06, 10-28 13:07 | an issue already claimed by another chat (#535, #638, #681) | `gh-project start` refused (#213) | caught by the tool |
| 11-01, 11-02, 11-06 | uncommitted `~/.claude` files from another chat (`settings.json`, `skills/anatomy/`) | the end-of-turn check | left alone, as the rules say; no owner found |

What the caught rows share: a tool or a fixed step checked the shared record (the board, GitHub, the start check). What the missed rows share: the change lived in a place the acting chat didn't read at the moment it acted.

## 3. Postmortem: the 765/816 blocker loop

**Timeline** (GitHub timeline events and the saved chats):

| When (IST) | Who | What |
|---|---|---|
| 11-06 14:26 | #808's build chat | files #812 (Resume lines must survive cross-examination) and opens `main-812` in a new pane, 14:28 |
| 11-06 14:29 | #808's build chat, on the job seeker's "yes, #812 blocks #765" | sets #765 blocked by #812 and comments why on #765. Tells no one else: "#765's chat … will see #812 when it next checks its blockers" |
| 11-06 14:45 | `main-812` | proposes "#816 waits for #765 … #765 isn't changed mid-flight"; the job seeker agrees |
| 11-06 14:45 | `main-812` | reads #765 with `gh issue view 765 --json title,state,body`: no comments, no blockers |
| 11-06 14:47 | `main-812` | files #813–#816 as #812's sub-issues and sets #816 blocked by #765. The loop closes: #765 → #812 → (sub-issue) #816 → #765 |
| 11-06 14:11 to 11-07 13:33 | #765's build pane | waits on the job seeker for 1402 min; the loop meant no answer could move it |
| 11-07 13:26 | `main-812` | the job seeker asks why #765 is stuck; the chat reads #765's comments, finds the loop, names its slip |
| 11-07 13:27 | `main-812` | removes #765 → #812 and sets #765 → #815 (closed, the rule #765 needed). The loop is gone |

**Causes**, each a separate failure:

1. **The read skipped where the news was.** `main-812` read #765 16 min after the blocker was set (14:45, its saved chat; the loop closed at 14:47), but asked GitHub only for its title, state and body. The blocker and its comment were there. The skill steps say to read an issue's blockers before starting it, not before linking to it.
2. **The news went to one place only.** #808's chat put the blocker on #765, the issue it changed, and nothing on #812, the issue the other live chat was planning from that minute. It assumed #765's chat would see it; the chat that needed it was `main-812`.
3. **No tool checks for a loop.** `gh-app gh issue edit --add-blocked-by` accepts any link. GitHub sees no cycle either: the loop runs through a parent and sub-issue (#812 can't close before #816), which blocked-by links don't count.
4. **Nothing showed the stall as a loop.** The #765 pane read as an ordinary wait; the watch said "working" through part of it.

**The step that would have stopped it**: a blocker check at `--add-blocked-by` time that walks blocked-by links and parent-to-sub-issue links, and refuses a link that closes a loop, naming it (#827). Cause 2 is the GitHub-first news rule, also in #827.

## 4. What this means for #827 and #828

- **#827**: the loop check must count sub-issue links as edges, not only blocked-by. News about a change goes as a comment on every issue a live chat works from, not only the one changed.
- **#828**: B catches every scored wait, including both stalls; its cost is false "waiting" while a helper runs (490 min in 14 days, mostly one chat watching another pane). A misses waits through a helper (33) and needs screen patterns that #510 decided against. The numbers point to B, with a skip for helpers that wait on nobody if Claude Code's Stop hook input can tell them apart (untested). Picking A or adding it reverses #510; that stays the job seeker's call.
