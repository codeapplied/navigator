## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI, run through `gh-app` on navigator-vm. See `docs/agents/github.md` (commands, what GitHub refuses, PRs and merges) and `docs/agents/issue-tracker.md` (writing and asking). Every issue body and comment is laid out by its Formatting code; its key is the pinned issue #469 (#300, #458).

### Issue rules: when X, read Y

Every open issue sits on the `Navigator` board; the rules (order, small changes, fast lane, filing, ticking, closing, maps) are in `docs/agents/issue-rules.md` (#1362 D2), read when the row fits.

| When | Read |
|---|---|
| `issue <n>`, any label (start, claim, start check) | skill `yaarjoy-navi-issue-start` |
| About to change anything in the repo, or a new ask while an issue is open | `docs/agents/issue-rules.md`, Small changes, Fast lane, A new ask |
| Before `gh issue create`, or work that will not finish in this chat | skill `yaarjoy-navi-issue-file`; `docs/agents/issue-rules.md`, Filing an issue |
| A security review finding | `docs/agents/issue-rules.md`, A security review finding |
| The build pane, a family, the next issue | skill `yaarjoy-navi-issue-watch`; `docs/agents/issue-rules.md`, Finding an order, No cap |
| Ticking a box, closing, shipping | skill `yaarjoy-navi-issue-close`; `docs/agents/issue-rules.md`, Ticking, Closing, Shipping |
| A PR that changes the issue system or a VM part | `docs/agents/issue-rules.md`, The issue map, The VM map |
| A label or link changes | list each in chat, one line each |

- **Starting an issue** (`issue <n>`, any label, `claude-next` included): load the `yaarjoy-navi-issue-start` skill before anything else: blockers, the claim (its draft PR, #938), the **start check** and its go (#855, #822), the body rewrite. An agreed issue of about 30 min is built in the current chat (#1332, D16); the issue's own pane for long or parallel work, the watch and the parent's moves are `yaarjoy-navi-issue-watch` (#340, #873); a chat started inside its `issue-<n>-<slug>` worktree does the build.
  - **Worktree refusals** in a chat that moved in with EnterWorktree: `yaarjoy-navi-issue-watch`, Worktree refusals.
- **A step fails**: when a check, tool, hook, the sandbox or an outside service fails, or a doc's instruction proves wrong, search open issues for it and read the hits: a shared word isn't a match.
  - A match: name the issue in chat in the same message, and comment on it once per chat (`docs/agents/github.md`, Failure comment). These comments need no yes.
  - No match: a 🔔 side note (`~/.claude/rules/catch-tray.md`), then carry on.
  - Claude's own slip (the instructions were right): say it in one line in chat, naming the instruction it missed, and carry on. The weekly slips review finds it in the saved chats and fixes repeats (`docs/agents/slips.md`).

### Milestones

A milestone is a finish line over issues: a deadline goal, a release or an outside event. One per issue; a time box goes in the board's Iteration field. When the job seeker names a goal, propose one; the goal and date are theirs. Steps: `docs/agents/issue-tracker.md`, Milestones.

### Labels

Labelling, creating or closing an issue: Claude applies each label itself and lists it in chat with a one-line reason; the job seeker corrects any they disagree with. Move and area labels, and the mattpocock-skills roles they replace: `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
