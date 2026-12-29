# Build pane states

The states a build pane (a Claude chat in an `issue-<n>-*` worktree) can be in, how each shows in the chat's saved record, and which waiting check sees it (#826). The replay script that rebuilt these states from `~/.claude/projects` was deleted in #1365 (git has it); #828 picked the check from its numbers.

| State | What is true | How the saved record shows it | Current alert | B: Stop hook | A: screen read |
|---|---|---|---|---|---|
| **working** | Claude runs a turn | an assistant row or tool result since the last turn end | off | off | off |
| **waiting on you** | the turn ended and nothing will wake Claude but the job seeker | a `stop_hook_summary` or `turn_duration` row, no helper running, or the reply asked something (`asks()` in `waits.ts`) | on only if Claude Code's idle signal fires: about 60 s idle, nothing typed in the box, no helper running, the terminal seems unattended | on | on |
| **waiting on you, through a helper** | the turn ended with a helper that itself waits for the job seeker: a Lavish poll, a watch for their presses | a background helper whose command is a `lavish-axi … poll` or whose description names you, your or the job seeker, a press or Send (`waitsOnYou()`) | off: a running helper keeps the idle signal quiet | on | off: the screen shows a helper running, not which kind |
| **waiting on you, a box open** | a permission box, an AskUserQuestion, or Claude Code's own confirm box (`/ultrareview`) holds the pane | permission or AskUserQuestion: a tool call whose result came over 1 s later with a user decision. A confirm box: a queued message (`queue-operation` enqueue) left unread over 30 s while idle | permission: on (`permission_prompt`). AskUserQuestion and confirm boxes: off | on | on |
| **waiting on a helper** | the turn ended, a helper Claude started still runs, and the reply asked nothing: Claude wakes when it ends | a `backgroundTaskId` or `async_launched` agent with no `<status>completed</status>` notification yet | off | on: a false alarm | off |
| **closed** | the pane is gone | the record stops; the replay drops a chat's last idle stretch since its end isn't recorded | off | off | off |

## What the record can't show

- **Text typed but unsent** in the prompt box: not saved. It is one reason the idle signal stays quiet (stall 2, 2026-11-06).
- **The idle signal itself**: Claude Code saves no `Notification` hook rows (0 in 2 weeks of chats, checked 2026-11-07). The current alert is scored from what `issue-window.sh watch` reported instead, so only waits a watch was running for are scored.
- **The screen**: no pane screens are saved, so A's score is modeled, an upper bound. #828's trial captures real screens.

## Gotchas

- A watch that ends a few seconds into a wait still says the state before it. A check counts as catching a wait only when it says waiting 5 min in (`CATCH_WITHIN`).
- A build chat can watch another issue's pane (#586 watched #600's): its watch reports count for that issue.
