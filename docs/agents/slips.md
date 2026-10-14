# Slips review

A **slip** is Claude getting it wrong while the instructions were right: a wrong command form, a doc it skipped, a claim it never checked. A **tool problem** is the opposite: a guard blocking harmless work, a doc that is wrong, an outside service failing; it goes on that problem's issue (`AGENTS.md`, A step fails).

Slips are found from the saved chats (`~/.claude/projects`, every project on the VM), never from Claude's memory: a new chat can't remember an old one, and written lessons alone don't stop repeats (#220). Two sources, each covering what the other can't:

- `bun scripts/slips.ts` counts failed tool calls by exact error text, free. Its default output is a what's-waiting section; `--all` prints every kind.
- `/insights`, Claude Code's built-in report on the last 30 days of chats, finds what no count shows: unchecked claims, explanations too technical to decide on. It costs Claude usage (about 7% of the 5-hour limit on 2026-10-14), and only a typed command starts it.

## Weekly review

Due when what's-waiting shows `Slips review: weekly report due`, or when the job seeker asks. It runs on the job seeker's yes, never on a timer.

1. **Run `/insights`** in a new window the job seeker can see: in their attached tmux session, `tmux new-window -d -P -F '#{pane_id}' -t <session>: -n insights -c /home/joy/navigator "CLAUDE_PANE=1 bash -lc 'claude; exec bash -l'"`, then `tmux select-window`. Once the prompt shows, send `/insights` and Enter. Done when the pane shows `insights report is ready` with a `report-<date>.html` path under `~/.claude/usage-data/`.
2. **Read the report** as text (strip the tags from `~/.claude/usage-data/report.html`): every finding under "Where Things Go Wrong", with its examples.
3. **Count**: `bun scripts/slips.ts --all`.
4. **Sort** each repeated kind (3 or more chats) and each `/insights` finding: slip or tool problem. Tool problems go to their issue, found or proposed, as `AGENTS.md` says.
5. **Rank** the slips by what they cost the job seeker: wrong information told to them first, then work they had to redo, then a retry that cost only time.
6. **Pick a fix per slip**, lowest rung that would have stopped it: a clearer error message from the tool → a hook that reminds → a hook that blocks. A line in `CLAUDE.md` or `AGENTS.md` only where no guard can see the slip (an unchecked claim, jargon).
7. **Write the report** to `docs/slips/<YYYY-MM-DD>.md` (IST date), in the shape below. Quote error text, never a token, key or password.
8. **Propose the fixes** to the job seeker in plain words. Each yes becomes its own issue with a Track (`AGENTS.md`, Filing an issue).
9. **Close the insights window** (Claude's own) and commit the report.

Done when the report is committed, every repeated kind and every `/insights` finding sits in it as a slip or a tool problem, and each proposed fix has the job seeker's yes or no.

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

## Counts
<the --all lines seen in 3 or more chats>
```
