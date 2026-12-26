## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI, run through `gh-app` on navigator-vm. See `docs/agents/github.md` (commands, what GitHub refuses, PRs and merges) and `docs/agents/issue-tracker.md` (writing and asking). Every issue body and comment is laid out by its Formatting code; its key is the pinned issue #469 (#300, #458).

### Issue order

Every open issue sits on the `Navigator` board; inside a family, the order of sub-issues on the parent's GitHub page is the one order, its reasons in the parent's Decisions (`scripts/vm/issue-order.ts` sets it); blocked-by links mark what can't start before another closes; an issue with no parent is the job seeker's pick, with no Priority (#940, reversing #914's Priority line). The board is how the job seeker cross-checks the work and how each session avoids starting something out of order.

- **No cap on issues In progress** (#899, reversing #526's cap of 5). When an issue is done, its parent chat (the one the job seeker asked to work on it) opens the next issue's pane from the parent's family, and the done chat ends (`/exit`); a build opens no pane (#873, reversing #736's step 5); a sub-issue gets its own worktree and pane (#839, reversing #429).
- **Starting an issue** (`issue <n>`, any label, `claude-next` included): load the `yaarjoy-navi-issue-start` skill before anything else. It holds the blockers check, the claim (its draft PR, #938), the **start check** (a read-back of the issue's own words, then an answer check that quotes the issue for every question it settles; no open decision left is two lines and the look-back trace, an open decision is grilling the job seeker on those only, #855 reversing #425's Size; both end in the go, Claude's own when no question is left and the plan reverses nothing and adds no bot, cost or install, #822, and the body rewritten, #293, #457, #425), then the issue's own pane: a chat started inside its `issue-<n>-<slug>` worktree, made with plain git, does the build (#340).
  - **Worktree refusals** in a chat that moved in with EnterWorktree: `yaarjoy-navi-issue-start`, Worktree refusals.
- **Small changes skip the issue** (#1207): a **Small change** (`CONTEXT.md`) passes all of: target named; no earlier decision changed (`trace.ts` first); nothing sent or spent outside the repo; no choice needed from the job seeker; expected to finish in one chat. Any no or unsure means an issue. Size is never counted in lines. Claim it with `scripts/vm/ship open --no-issue --title <t>` from the main folder (draft PR on `small-<slug>`), build, then `ship land <pr>`. Why in the commit body, change map in the PR description under `## Change map` (`ship land` refuses without it, #1326), no boxes. If a test above flips mid-work, file the issue and run `ship open <n>` on the same branch: the PR gains `Closes #n`.
- **Fast lane** (job seeker, 2026-12-21; reverses #1207's machinery test and Look-back's stop): a direct ask to change how Claude works (rule, skill, hook, tool) is done in that chat: no issue, no start check, no question about a reversal, which the report names. A PR keeps the undo (`ship open --no-issue`; `~/.claude` files go by claude-config's PR; the ask names protected ones). Still asked: a send, delete, spend, install, a root install, and `yaarjoy-git`'s "Still the user's call".
- **Filing an issue** (#1325 D11, reversing #1207's shared-machinery line and #182's setup-work line): an issue is filed only when the work won't finish in this chat or waits on the job seeker's decision; a Small change (above) and a Fast-lane change need none. Nothing is filed from a **design talk** (`CONTEXT.md`) until the job seeker and Claude reach a shared understanding (D15); an issue filed from that agreed plan carries `Agreed: <date>, <where>` in its body, and its start check runs only still-needed and the look-back trace, then starts (D13, `yaarjoy-navi-issue-start`). Before filing, load the `yaarjoy-navi-issue-file` skill: one change per issue, search all issues first and link close-by ones, then the labels and links (#251, #293).
- **A new ask while an issue is open**: same test. Needed to finish that issue: it goes in. Otherwise: done in this chat, or a new issue linked to it.
- **A step fails**: when a check, tool, hook, the sandbox or an outside service fails, or a doc's instruction proves wrong, search open issues for it and read the hits: a shared word isn't a match.
  - A match: name the issue in chat in the same message, and comment on it once per chat (`docs/agents/github.md`, Failure comment). These comments need no yes.
  - No match: show it as a 🔔 side note ending `· 💡 <suggestion>` and carry on; the job seeker files it from the catch tray (`~/.claude/rules/catch-tray.md`, #413).
  - Claude's own slip (the instructions were right): say it in one line in chat, naming the instruction it missed, and carry on. The weekly slips review finds it in the saved chats and fixes repeats (`docs/agents/slips.md`).
- **A security review finding** (the security-guidance commit review, or any review that names a hole): filed in the same turn by `yaarjoy-navi-issue-file`, as its own issue, named `Follow-up of #A` when the hole is in open issue `#A`'s work (blocked-by allowed), never as its sub-issue: a sub-issue is only a piece of its parent, and a parent can't close over an open child (#918, reversing #338's sub-issue line). The fix goes inside the open issue when that issue's change isn't safe without it, and the finding closes naming the fix; otherwise it waits its turn on the board. The job seeker asked for every finding on record (2026-10-16, #338).
- **Shipping**: several issues may ship in one PR, which closes each of them.
- **Finding an order**: inside a family, set the sub-issue order (`bun scripts/vm/issue-order.ts <parent> <n>...`) and write each place's reason in the parent's Decisions. When one issue can't start before another closes, also add the link (`gh-app gh issue edit <n> --add-blocked-by <m>`) and comment the one-line reason on the blocked issue.
- **Ticking**: tick each box Claude wrote (body, an older issue's rewrite comment, any list) the moment its step finishes; a step not done is struck through with its reason, box left empty: `- [ ] ~~step~~ dropped: why`. Every box is ticked or struck through before a close, and before merging a PR that closes the issue (#313, #316). `bun scripts/open-boxes.ts` lists closes that left a box open with no comment near the close; what's-waiting and the slips review run it (#838).
- **Closing an issue**: name in chat what it unblocked, check its milestone (`docs/agents/issue-tracker.md`, Milestones, Watching), and post its change map as the last step (`ship land` writes it into the PR and links it from the issue, #1326; `yaarjoy-navi-issue-start`, Closing it, #446).
- **Choosing what's next**: `yaarjoy-navi-issue-start`, Choosing what's next.
- Every change to labels or links is listed in chat, one line each.
- **The issue map**: a PR that changes any part of the issue system (a rule, skill, script, hook, workflow or board field `docs/issue-anatomy.md` lists) updates that map too (#497).
- **The VM map**: a change that adds, removes or renames a VM part (a skill, agent, rule, hook, script, helper, plugin, MCP server or repo `docs/vm-anatomy.md` lists) runs `bun scripts/vm-anatomy.ts --write` and updates the map's drawings in the same PR; a `~/.claude` change, in a navigator PR the same day. `stop-check.sh` shows a notice once per chat while the map is behind (#501).

### Milestones

A milestone is a finish line over issues: a deadline goal, a release or an outside event. One per issue; a time box goes in the board's Iteration field. When the job seeker names a goal, propose one; the goal and date are theirs. Steps: `docs/agents/issue-tracker.md`, Milestones.

### Labels

Labelling, creating or closing an issue: Claude applies each label itself and lists it in chat with a one-line reason; the job seeker corrects any they disagree with. Move and area labels, and the mattpocock-skills roles they replace: `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
