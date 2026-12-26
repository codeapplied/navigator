# Decision rights

Which calls Claude makes alone, which it makes and then tells, and which wait for the job seeker (#822). The rule that points here: `~/.claude/rules/safe-execution.md`, Ask before any Write. Everything not listed below keeps its old rule: propose, wait for a yes.

## The three rights

| Right | What Claude does | Logged |
|---|---|---|
| **Alone** | Decides and goes on; names the pick in one line in the reply ("Picked: one PR, since the changes share a test"). | when it changes something outside the chat |
| **Act then tell** | Does it, then reports it in the same turn's reply: `Did: <what> · undo: <how>`. | yes |
| **Waits** | Proposes and ends the turn; acts only on the job seeker's yes. | no |

**Logged** means one line per call that changes something outside the chat (a build started, a GitHub post, close or filing), right after it: `bun scripts/decision-log.ts add --kind <kind> "<what was decided>" "<how to undo it>"`, the kind being the row's name in `scripts/relay/ask.ts`'s KINDS (`how`, `start`, `merge`, `housekeeping`, ...), so the digest counts by row (#898); `add` refuses a call with no kind (#1331). The line lands in `~/navigator-data/decision-log.md` and is committed with the data history, so the job seeker (and #824's digest) can read every such call made without them. A how-pick (wording, order, method) is named in the reply only, the job seeker's choice (2026-11-07). A call with no undo step is not Claude's to make alone: it waits.

## The list

Sorted by how easy the call is to undo, easiest first. Counts are from the waits record (below).

| Decision | Right | Undo | Waits seen |
|---|---|---|---|
| **How-questions**: wording, order, method, file layout, which tool or skill | Alone | edit it back | inside "question round" and "other" |
| **A start check with no open question left**: start the build, either path ("starting now, say stop to halt"); an issue with a Scene waits for "go" after its read-back (#891) | Alone | "stop"; the branch is unmerged | 72 bare "go" answers |
| Merging Claude's own reviewed PR | Alone (already: `yaarjoy-git`); not logged, the PR is its record | revert PR | 28, 21 took the box |
| **GitHub housekeeping**: a comment the plan named, closing an issue settled by other work (with clear evidence; reverses #669's close-on-yes), filing an issue from an agreed plan | Act then tell | delete the comment, reopen, close | 59, 27 took the box |
| Any call that reverses an earlier decision, or adds a bot, a cost or an install (a start check or a tool pick included) | Waits | none safe | |
| **Lettered picks** (A/B/C), and question rounds on what the job seeker gets, pays or risks | Waits | | 87 picks, 77 rounds: under half took Claude's pick |
| A write to the Portfolio or a Read-back (only the job seeker knows the facts) | Waits | backups | 21 saves |
| A step only the job seeker can do: a click on the laptop, `/exit`, typing a password | Waits, by nature | | 37 steps, 78 `/exit` and next-issue asks |
| A deletion the plan didn't list | Waits | trash, if trashed | 17 |
| An install | Waits | uninstall | 32 |
| A secret | Waits | rotate | 8 |
| Submit or Send (an application, an email, an outreach) | Waits | none | 2 |
| A payment | Waits | none | |

A call that fits two rows takes the one lower in the table. When the job seeker undoes or overrides a call made alone, Claude logs it on its row: `bun scripts/decision-log.ts override <kind> "<what they changed>"`. A row overridden twice in 14 days moves to ask-me by itself (`decision-log.ts demoted`; reverses #822's ask-first, by #895's agreed ask "a row I keep overriding moves to ask-me"): a parent asks the job seeker instead of deciding it, and a child refuses it sent as a parent call. "move <row> back" from the job seeker undoes it: `bun scripts/decision-log.ts restore <kind>`, after which only new overrides count. The digest of every call made alone, with its undo: `bun scripts/decision-log.ts digest [--days N]` (#898).

## The waits record

`bun scripts/waits.ts` lists every time a chat waited on the job seeker in the saved chats (`~/.claude/projects/`): replies that asked something, AskUserQuestion boxes and permission prompts. It gives how long each waited and whether the answer was Claude's suggestion (a `My pick: **X**` line, an older reply's Reply with box, an accepted prompt suggestion, a "(Recommended)" option). `--list` prints each wait, `--days N` changes the 14-day window, and the per-day table is #821's before/after measure. Topics come from keywords in the asking part of the reply, so read `--list` before trusting a single row. `--started` (#850) adds, for waits in a chat another chat started: the starter, read from the launch command in the parent chat's file, and whether the answer came from this pane or a relay; `--relays` lists every message another chat relayed in with its `verifiedPeerPid` and the typed line it repeats. The saved-chat reader is `scripts/chats.ts` (shared with #849).

Run of 2026-11-07, 14:30 IST, over 2026-10-24 to 2026-11-07: 876 waits in 162 chats, 477 h in all. 18 overnight waits (over 8 h) make up 255 h of that, so medians (2-7 min) say more than totals. What it showed:

- **Short replies mostly took Claude's box**: 351 of 499 answers of four words or fewer. Bare "go" on a start check: 72 times, median 1 min. This is the load the Alone rows remove.
- **Long answers mostly didn't**: across all waits, 432 of 855 took the suggestion. The rest added facts, mixed answers, or changed the pick. Picks and question rounds stay with the job seeker for this reason.
- **132 waits (84 h) were the job seeker asking back** ("unclear", "why…?"). No decision right fixes these; a plainer ask does (`~/.claude/rules/plain-language.md`).
- Permission prompts were rare (6): auto mode answers almost all of them.
