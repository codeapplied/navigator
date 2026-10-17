# Slips review

A **slip** is Claude getting it wrong while the instructions were right: a wrong command form, a doc it skipped, a claim it never checked. A **tool problem** is the opposite: a guard blocking harmless work, a doc that is wrong, an outside service failing; it goes on that problem's issue (`AGENTS.md`, A step fails).

Slips are found from the saved chats (`~/.claude/projects`, every project on the VM), never from Claude's memory: a new chat can't remember an old one, and written lessons alone don't stop repeats (#220). Two sources, each covering what the other can't:

- `bun scripts/slips.ts` counts failed tool calls by exact error text, free. Its default output is a what's-waiting section; `--all` prints every kind.
- `/insights`, Claude Code's built-in report on the last 30 days of chats, finds what no count shows: unchecked claims, explanations too technical to decide on. It costs Claude usage (about 7% of the 5-hour limit on 2026-10-14), and only a typed command starts it.

## Weekly review

Due when what's-waiting shows `Slips review: weekly report due`, or when the job seeker asks. It runs on the job seeker's yes, never on a timer.

1. **Run `/insights`** in a new pane the job seeker can see: in their attached tmux session, `tmux new-window -d -P -F '#{pane_id}' -t <session>: -n insights -c /home/joy/navigator "CLAUDE_PANE=1 bash -lc 'claude; exec bash -l'"`; tmux moves it in as a split beside their pane, keeping its pane id (`docs/vm-setup.md`, tmux). Once the prompt shows, send `/insights` and Enter. Done when the pane shows `insights report is ready` with a `report-<date>.html` path under `~/.claude/usage-data/`.
2. **Read the report** as text (strip the tags from `~/.claude/usage-data/report.html`): every finding under "Where Things Go Wrong", with its examples.
3. **Count**: `bun scripts/slips.ts --all`: failure kinds, then costly calls and the 3 most-searched chats.
4. **Sort** each repeated kind (3 or more chats) and each `/insights` finding: slip or tool problem. Tool problems go to their issue, found or proposed, as `AGENTS.md` says.
5. **Rank** the slips by what they cost the job seeker: wrong information told to them first, then work they had to redo, then a retry that cost only time.
6. **Pick a fix per slip**, lowest rung that would have stopped it: a clearer error message from the tool → a hook that reminds → a hook that blocks. A line in `CLAUDE.md` or `AGENTS.md` only where no guard can see the slip (an unchecked claim, jargon).
7. **Prune** (from `retro`, #296). Read the 5h usage on the insights pane's statusline (`tmux capture-pane -p -t <pane>`) before this step and after it; the difference is the step's cost, for the report.
   - **Costly calls**: for each line, a cheaper form or "fine as is": a Read of the needed part (`offset`, `limit`), a narrower WebFetch, a command that prints less.
   - **Slow finds**: in each most-searched chat, read the searches and what followed. Each file or fact Claude hunted for gets a **navigation pointer**: one line, in the doc Claude was reading at the time, naming where it lives.
   - **No-ops**: read `~/.claude/CLAUDE.md`, `~/.claude/rules/*.md`, navigator `CLAUDE.md` and `AGENTS.md` sentence by sentence. A no-op is a sentence that changes nothing versus Claude's default, repeats another line, or names something that no longer exists; propose deleting the whole sentence.
8. **Boxes** (#321): `bun ~/.claude/hooks/box-log.ts report` lists each kind of Yes/No box with its Yes and No counts, the kinds answered Yes 10+ times and never No, and what the job seeker said in chat ("box: ...", "too many boxes"). Search the week's saved chats for the notes they typed in a box (Tab), which no hook sees. Each listed kind and each note gets a proposed rule change, or "keep the box" with the reason; a rule gets looser only on the job seeker's yes.
9. **Write the report** to `docs/slips/<YYYY-MM-DD>.md` (IST date), in the shape below. Quote error text, never a token, key or password.
10. **Propose the fixes, removals and box changes** to the job seeker in plain words. Each yes becomes its own issue with a Track (`AGENTS.md`, Filing an issue).
11. **Close the insights pane** (Claude's own) and commit the report.

Done when the report is committed, every repeated kind and every `/insights` finding sits in it as a slip or a tool problem, every costly call and most-searched chat has a verdict, every always-loaded file was read for no-ops, every box kind listed and every box note has a verdict, and each proposal has the job seeker's yes or no.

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

## Boxes
| Kind | Yes / No | Note or chat feedback | Proposed |
|---|---|---|---|
| gh-project set | 12 / 0 | | no box (ask rule removed) |

Prune step cost: <5h usage before → after>

## Counts
<the --all lines seen in 3 or more chats>
```
