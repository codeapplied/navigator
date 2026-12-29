# Slips review

A **slip** is Claude getting it wrong while the instructions were right: a wrong command form, a doc it skipped, a claim it never checked. A **tool problem** is the opposite: a guard blocking harmless work, a doc that is wrong, an outside service failing; it goes on that problem's issue (`AGENTS.md`, A step fails).

Slips are found from the saved chats (`~/.claude/projects`, every project on the VM), never from Claude's memory: a new chat can't remember an old one, and written lessons alone don't stop repeats (#220). Two sources, each covering what the other can't:

- `bun scripts/slips.ts` counts failed tool calls by exact error text, free. Its default output is a what's-waiting section; `--all` prints every kind.
- `/insights`, Claude Code's built-in report on the last 30 days of chats, finds what no count shows: unchecked claims, explanations too technical to decide on. It costs Claude usage (about 7% of the 5-hour limit on 2026-10-14), and only a typed command starts it.

## Weekly report

A timer posts one comment each Monday on the pinned log issue #1354 (`docs/vm-setup.md`, Weekly report; `scripts/weekly-report.ts`, #1331). **Reverses** "runs on the job seeker's yes, never on a timer" and #426's drop of weekly numbers: the numbers run by themselves (#1325 D34), about 5% of a 5-hour limit. Four parts: this week's repeated failures with a proposed fix each, the calls made alone with their undo, review precision, and the D3 yardstick (waits and asks back, breaks, how-to words); the first report of each month adds a fifth, the parts newly at 0 runs (#1366). Each fix is a proposal; nothing changes until the job seeker says yes, and each yes becomes its own issue (step 9 below). What's-waiting shows `Weekly report: overdue` when no comment has been posted for 9 days.

## Weekly review

The deeper read the comment can't do (what `/insights` finds, the prune step, the misreads count) runs when the job seeker asks, and on that yes only. It starts from the week's comment, so its counts are not run twice.

1. **Run `/insights`** in a new pane the job seeker can see: in their attached tmux session, `tmux new-window -d -P -F '#{pane_id}' -t <session>: -n insights -c /home/joy/navigator "CLAUDE_PANE=1 bash -lc 'claude; exec bash -l'"`; tmux moves it in as a split beside their pane, keeping its pane id (`docs/vm-setup.md`, tmux). Once the prompt shows, send `/insights` and Enter. Done when the pane shows `insights report is ready` with a `report-<date>.html` path under `~/.claude/usage-data/`.
2. **Read the report** as text (strip the tags from `~/.claude/usage-data/report.html`): every finding under "Where Things Go Wrong", with its examples.
3. **Count**: `bun scripts/slips.ts --all`: failure kinds, then costly calls and the 3 most-searched chats. Then the Stop hook's "not pushed" alarms: `bun scripts/alarm-audit.ts --since <last review date>`. Any FALSE after #776 merged is a hook bug: file it, naming #776. Then `bun scripts/open-boxes.ts --since <last review date>`: each line is an issue closed with an open box and no reason (#838); list them in the report.
   - **Misreads** (the job seeker's pick, 2026-12-26): dispatch an Explore subagent on Haiku over the job seeker's typed messages since the last review, told to write no file, `/tmp` included. Let it count every correction of how Claude read a prompt ("I meant", "I said", "why did you") by cause: a word read one way, scope cut short, an example or "if" taken too literally, "you" misread, a quoted phrase, a rule that overrode the ask, other. Put the rate beside the baseline: about 26 in 766 typed messages, the 14 days to 2026-12-26. A cause seen in 3 or more chats is a slip for step 4; its fix is a check, since the rules in `~/.claude/output-styles/yaarjoy-reply-format.md`, Reading my prompt, already exist.
4. **Sort** each repeated kind (3 or more chats) and each `/insights` finding: slip or tool problem. Tool problems go to their issue, found or proposed, as `AGENTS.md` says.
5. **Rank** the slips by what they cost the job seeker: wrong information told to them first, then work they had to redo, then a retry that cost only time.
6. **Pick a fix per slip**, lowest rung that would have stopped it: a clearer error message from the tool → a hook that reminds → a hook that blocks. A line in `CLAUDE.md` or `AGENTS.md` only where no guard can see the slip (an unchecked claim, jargon).
7. **Prune** (from `retro`, #296). Read the 5h usage on the insights pane's statusline (`tmux capture-pane -p -t <pane>`) before this step and after it; the difference is the step's cost, for the report.
   - **Costly calls**: for each line, a cheaper form or "fine as is": a Read of the needed part (`offset`, `limit`), a narrower WebFetch, a command that prints less.
   - **Slow finds**: in each most-searched chat, read the searches and what followed. Each file or fact Claude hunted for gets a **navigation pointer**: one line, in the doc Claude was reading at the time, naming where it lives.
   - **No-ops**: read `~/.claude/CLAUDE.md`, `~/.claude/rules/*.md`, navigator `CLAUDE.md` and `AGENTS.md` sentence by sentence. A no-op is a sentence that changes nothing versus Claude's default, repeats another line, or names something that no longer exists; propose deleting the whole sentence.
8. **Write the report** to `docs/slips/<YYYY-MM-DD>.md` (IST date), in the shape below. Quote error text, never a token, key or password.
9. **Propose the fixes and removals** to the job seeker in plain words. Each yes becomes its own issue with its labels (`docs/agents/issue-rules.md`, Filing an issue).
10. **Close the insights pane** (Claude's own) and commit the report.

Done when the report is committed, every repeated kind and every `/insights` finding sits in it as a slip or a tool problem, every costly call and most-searched chat has a verdict, every always-loaded file was read for no-ops, and each proposal has the job seeker's yes or no.

## Report shape

```
# Slips review, 2026-10-21

Chats read: <n> (slips.ts, last 7 days) · /insights: <date range>

## Slips, costliest first
| Slip | Seen | Cost | Fix proposed | Issue |
|---|---|---|---|---|
| Told the job seeker a pane was open without checking | /insights: 2 chats | wrong information | ... | #... |
| Plain `gh` instead of `gh-app gh` | 14× in 12 chats | retry | gh-app hint + blocking hook | #221 |

## Tool problems
| Failure | Seen | Issue |
|---|---|---|

## Costly calls
| Call | Size | Cheaper form | Issue |
|---|---|---|---|
| WebFetch code.claude.com/docs/en/worktrees | 40k chars | a narrower objective | ... |

## Slow finds
| Chat | Hunted for | Pointer proposed (file, line) | Issue |
|---|---|---|---|

## No-ops
| File | Sentence | Why it changes nothing | Issue |
|---|---|---|---|

Prune step cost: <5h usage before → after>

## Misreads
<n> in <typed messages> (baseline about 26 in 766, 2026-12-26)
| Cause | Count | Chats | Fix proposed | Issue |
|---|---|---|---|---|

## Counts
<the --all lines seen in 3 or more chats>
```
