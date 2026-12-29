# Issue anatomy

One map of how an issue works (#421, #497): its life from a thought to a close, who acts, and the parts taking part. The rules live where the Parts table points; how an issue is written: `docs/agents/issue-tracker.md`; GitHub, the board, worktrees and merges: `docs/agents/github.md`.

**Keep it current**: a change to any part listed here updates this map in the same PR (`docs/agents/issue-rules.md`, The issue map). `scripts/issue-anatomy.ts` checks the Parts table against disk; whats-waiting prints its `Map:` line when they differ (#498). The machine around it: `docs/vm-anatomy.md`, "Life of one chat".

## Lifecycle

🧑 the job seeker · 🤖 Claude · 🪝 a hook or mod · 🐙 GitHub

```mermaid
flowchart TD
  T["A thought, a failure, a new ask"] --> C{"Finished in this chat?"}
  C -- yes --> Sm{"Small change?<br/>(issue-rules.md test)"}
  Sm -- yes --> Done0["🤖 ship open --no-issue:<br/>draft PR on small-slug, ship land"]
  Sm -- "no or unsure" --> File
  C -- no --> Catch["🤖 🔔 side note → 🪝 catch tray"]
  C -- "no, and asked" --> File
  Catch -- "🧑 File" --> Helper["🪝 helper files it"] --> File
  File["🤖 yaarjoy-navi-issue-file"] --> Board["🐙 board: Open"]
  Board --> Pick["🧑 'issue n', or 🤖 Next up"]
  Pick --> Claim["🤖 yaarjoy-navi-issue-start:<br/>ship open = claim"]
  Claim --> Grill["🤖↔🧑 start check: still needed?<br/>read-back + answer check (#855)"]
  Grill -- "lasting choice" --> Choice["🤖 choice, you-next<br/>🐙 choices.yml → claude-next"] --> Grill
  Grill -- "go" --> Body["🤖 body rewritten, 'body updated'"]
  Body --> Pane["🤖 yaarjoy-navi-issue-watch:<br/>issue-window.sh open, worktree + pane"]
  Pane -. parent .-> Watch["🤖 issue-window.sh watch"]
  Pane --> Build["🤖 build: commit per step, tick boxes"]
  Build --> Review["🤖 bun test, review-model.ts tier,<br/>finders, then the checker"]
  Review --> PR["🤖 ship open / ship land<br/>🐙 test check, auto-merge"]
  PR --> Merge["🐙 merge closes issue → Done"]
  Merge --> Map["🤖 yaarjoy-navi-issue-close:<br/>change map, milestone check"]
  Map --> Next["🤖 parent opens the next in its family<br/>(next-issue.ts), or says why not"]
  Next --> Exit["/exit → 🪝 leftovers saved,<br/>worktree removed, claim dropped"]
```

| When | Where |
|---|---|
| A step fails | `AGENTS.md` |
| A security finding, a new ask mid-issue, small changes, fast lane, ticking, closing | `docs/agents/issue-rules.md` (pointer table in `AGENTS.md`) |
| Plan past ~6 boxes or one PR | `github.md`, Sub-issue (#460) |
| Already claimed, a sub-issue, `/clear` | `yaarjoy-navi-issue-start` |
| The pane, the watch, the parent's moves, the next pick | `yaarjoy-navi-issue-watch` |
| Done: the change map | `yaarjoy-navi-issue-close` |
| The chat turns aside | `~/.claude/rules/parking-band.md` |
| A reversal | `~/.claude/rules/look-back.md` |

## Parts

"Made by": the issue that created it, then the ones that reshaped it most.

<!-- parts:start -->
| Part | What it does | Made by |
|---|---|---|
| **Rules** | | |
| `AGENTS.md`, Issue rules table | the pointer table: when X, read Y; "A step fails" | setup, #251, #293, #338, #340, #507, #1362 |
| `docs/agents/issue-rules.md` | small changes, fast lane, filing, security, shipping, ticking, closing, the two maps | #1362 (moved from `AGENTS.md`) |
| `docs/agents/github.md` | `gh-app`, what GitHub refuses, issue commands, labels, board, worktrees, PRs, merges | #842, #833 |
| `docs/agents/issue-tracker.md` | the Formatting code, choices, a build's question, relaying, milestones | setup, #241, #256, #455, #456, #507 |
| `docs/agents/triage-labels.md` | the move, area and script labels | setup, #168 |
| Pinned issue #469 | the key to the boxes and line tables | #458 |
| `~/.claude/rules/look-back.md` | trace before changing, stop on a reversal | #248 |
| `~/.claude/rules/catch-tray.md` | writing a 🔔 side note | #413, #570, #573 |
| `~/.claude/rules/parking-band.md` | writing a 📍 line | #397, #407 |
| **Skills** | | |
| `.claude/skills/yaarjoy-navi-issue-file` | one change per issue, search, labels, links, Scene, security follow-ups | #293, #251, #507, #891 |
| `.claude/skills/yaarjoy-navi-handoff` | where a chat's state goes; the Stopped at template | #668 |
| `.claude/skills/yaarjoy-navi-issue-start` | claim, start check, the build's own side, `/clear` | #293, #855, #891, #1330 |
| `.claude/skills/yaarjoy-navi-issue-watch` | own pane, the watch, the parent's moves, the next pick | #340, #873, #898, #1330, #1332 |
| `.claude/skills/yaarjoy-navi-issue-close` | the change map and the next-issue line | #446, #1326, #1330 |
| `~/.claude/skills/yaarjoy-git` | git policy: merge when complete, short branches, still the user's call | setup, #528 |
| `grilling`, `domain-modeling` (mattpocock-skills) | the full start check's questioning | plugin |
| **Scripts** | | |
| `scripts/vm/gh-app` | `gh` and `git` with the App key, as `navi-keys`; its refusals and review mode: `github.md` | #104, #337, #531, #827, #834, #918 |
| `scripts/vm/ship` | `open` claims with a draft PR; `land` gates and merges; `drop-claim` closes an unused claim (`github.md`, PRs and merges); `note` ships `skip:` files with no worktree, `wait` reads until the merge (`issue-rules.md`, Review tiers) | #382, #918, #938, #1245, #1326, #1393 |
| `scripts/vm/claims.ts` | the one reader of claims (open PRs) | #938 |
| `scripts/vm/issue-window.sh` | `open` worktree and pane; `run` Claude and the `/exit` save; `watch` the build's states; `open --after` once per done | #340, #510, #559, #873, #883, #920, #924, #946, #1332 |
| `scripts/vm/clear.ts` | the delete core: each leftover's verdict and the one delete step, with its logged undo (`restore`) | #1001, #998, #1002 |
| `scripts/vm/cleanup.ts` | the clean-up page, `c` in the Work map: leftovers by verdict, tick, dry run, `y` clears, `u` undoes | #1002, #998 |
| `scripts/vm/next-issue.ts` | the parent's next pick in its family | #873 |
| `scripts/vm/issue-brief.ts` | one read of all a start check searches | #383 |
| `scripts/vm/issue-order.ts` | sets a parent's sub-issue order | #914 |
| `scripts/vm/family.ts` | the family access matrix; `exit`, `resume`, `check`; `pair`, `unpair`, `pairs` for two of the job seeker's own chats | #883, #924, #946, #1101 |
| `scripts/pane-tree.ts` | who opened which pane; `--lint` (a job chat in its own tab is no fault) | #873, #1270 |
| `scripts/scene.ts` | the Scene: check, read-back | #891 |
| `scripts/vm/claude-pane-place.sh` | places a new pane beside its opener | #335, #520, #920 |
| `scripts/vm/tab-name.ts` | names tab, window and title by the work | #583 |
| `scripts/vm/tabs.ts`, `scripts/vm/navi-tab.sh`, `scripts/vm/open-menu.sh` | `ready: Ctrl+b w` and `opened beside` notices, the `+` profile (a bare terminal), the open menu | #520, PR #1308 |
| `scripts/vm/pane-where.sh` | the strip atop each pane | #389, #390, #890 |
| `scripts/vm/worktrees.ts` | every worktree's state, the 🧹 segment | #547, #521 |
| `scripts/vm/workmap.ts` | the `Ctrl+b W` Work map; `c` opens the clean-up page, 🌱 lists branches with no worktree | #521, #563, #1002 |
| `scripts/trace.ts` | commits and issues behind a file's lines | #248 |
| `scripts/choices.ts` | reads choices, notes answers, flips the label | #256, #863, #864 |
| `scripts/relay/ask.ts` | a build's one way to ask | #864 |
| `scripts/relay/wait.ts` | the asking chat's background wait | #869 |
| `scripts/relay/life.ts` | a Question's life table; `cells` prints each why | #864, #842 |
| `scripts/relay/authority.ts`, `signer.ts` | whose decision a parent's message carries | #897 |
| `scripts/relay/queue.ts`, `brief.ts` | the parent's queue; the child's brief | #898 |
| `scripts/relay/stall.ts`, `lint.ts` | proof the relay holds | #861, #898 |
| `scripts/relay/reconcile.ts` | every 5 min: orphaned answers, `answer-waiting` | #870 |
| `scripts/change-map.ts` | facts for the closing change map | #446, #669 |
| `scripts/review-comment.ts` | builds and checks the PR review comment | #535 |
| `scripts/review-model.ts` | picks the review's model | #528 |
| `scripts/review/read.sh`, `read.ts`, `guard.ts` | the reviewers' only shell command, and the hook that holds them to it | #1379, #1382 |
| `scripts/review/findings.ts` | records each find, its checker verdict and fate; per-finder stats | #1382 |
| `scripts/review/runs.ts` | checks the typed review tier against the chat's saved reviewer runs, before `review-comment.ts build` writes it | #1407, #1410 |
| `scripts/issue-anatomy.ts` | checks this table against disk | #498 |
| `scripts/gh-dora.ts` | GitHub use numbers and how-to word counts | #968, #842 |
| `scripts/slips.ts`, `docs/agents/slips.md`, `scripts/weekly-report.ts`, `scripts/vm/systemd/weekly-report.*` | Claude's own slips; the Monday report on #1354 | #220, #1331 |
| `scripts/waits.ts`, `docs/agents/decision-rights.md`, `scripts/decision-log.ts` | waits on the job seeker; who decides what; calls made alone | #822, #898 |
| **Hooks and mods** | | |
| `~/.claude/hooks/work-guard.ts` (a root copy runs) | claims a worktree at chat start, lists others' | setup, #142, #340, #435, #941 |
| `~/.claude/hooks/navigator-refresh.sh` | refreshes `origin/main` | setup |
| `~/.claude/hooks/branch-report.sh` | branches with work not on `origin/main` | #118 |
| `~/.claude/hooks/claude-waiting.sh` | marks a chat as waiting on the job seeker, so the bar lists it and the watch prints `waiting on you` | #253 |
| `~/.claude/hooks/stop-check.sh` | unsaved or unpushed work sends Claude back | setup, #181, #501, #776 |
| `~/.claude/hooks/workaround-check.ts` | names blocks Claude went around | #252 |
| `plugins/catch-tray` | the tray: File, Drop, Watch, in its pane from the band's 🪤 | #413, #438, #481, #1318 |
| `plugins/parking-band` | the 📍 trail, in its pane from the band's 📍 | #397, #401, #1318 |
| **GitHub** | | |
| `.github/workflows/test.yml` | the required `test` check | #169, #170 |
| `.github/workflows/assignee-follows-you-next.yml` | assignee follows `you-next` | #168 |
| `.github/workflows/choices.yml`, `choices-timer.yml` | run `choices.ts` | #256 |
| `.github/workflows/source-intake.yml` | scans a Source intake issue for secrets, adds its Scene (runs `intake-source.ts`) | #1120 |
| `.github/workflows/voice-notes.yml` | scans a Voice notes issue for secrets (runs `voice-notes.ts scan`); `voice-notes.ts save <n>` saves the notes as `own_words` chunks at `issue <n>` | #1111 |
| `.github/ISSUE_TEMPLATE/*.yml` | issue forms (the Source intake form is `3-source-intake.yml`, the Voice notes form `4-voice-notes.yml`) | #173, #1120, #1111 |
| Navigator board (project 6) | Status, views, Insights | #104, #459, #940 |
| `.claude/agents/yaarjoy-navi-pr-review.md`, `yaarjoy-navi-pr-spec-review.md`, `yaarjoy-navi-pr-check.md` | PR review: code finder, spec finder, checker | #528, #1382 |
| `.claude/agents/whats-waiting.md` | the daily check | setup, #168, #498 |
<!-- parts:end -->
