# Issue anatomy

One map of how an issue works in navigator (#421, #497): every step from a thought to a closed issue, who acts at each, the files and tools taking part, how issues are written, the board, and the worktrees and branches the work runs in. Written by hand from the files as they stood on 2026-10-20 (after #454's changes). The rules themselves live where the **Parts** table points; this map only shows how they fit.

**Keep it current**: a change to any part listed here updates this map in the same PR (`AGENTS.md`, Issue order). `scripts/issue-anatomy.ts` checks the Parts table against disk, and whats-waiting prints its `Map:` line when they differ (#498). The machine around it (hooks firing, tmux, keys): `docs/vm-anatomy.md`, "Life of one chat".

## Lifecycle

Who acts: 🧑 the job seeker · 🤖 Claude · 🪝 a hook or mod · 🐙 GitHub (an Action or a built-in board rule).

```mermaid
flowchart TD
  T["A thought, a failure, a new ask"] --> C{"Finished in this chat?"}
  C -- yes --> Done0["Done in the chat, no issue<br/>(setup on the VM or ~/.claude still gets one)"]
  C -- no --> Catch["🤖 writes a 🔔 side note<br/>🪝 catch tray shows it in the band"]
  C -- "no, and the job seeker asked" --> File
  Catch -- "🧑 presses File" --> Helper["🪝 background Sonnet helper files it"] --> File
  Catch -- "🧑 Drop / Watch" --> Gone["stays out, or watched"]
  File["🤖 yaarjoy-navi-issue-file:<br/>one change per issue, search all issues,<br/>title ≤ 60, body by the Formatting code"] --> Place["🤖 labels (move + area), Track,<br/>Size, Priority, blocked-by links"]
  Place --> Board["🐙 board auto-add → Status Open"]
  Board --> Pick["🧑 'issue n', or 🤖 picks Next up:<br/>claude-next, unblocked, P0 → P2, most unblocking;<br/>in a family: the parent's sub-issue order"]
  Pick --> Claim["🤖 yaarjoy-navi-issue-start:<br/>blockers check, choices read,<br/>ship open: draft PR = the claim"]
  Claim --> Grill["🤖↔🧑 start check: still-needed check first (settled? close on your yes); then a read-back of the issue's own words and an answer check (#855);<br/>no open decision: two lines + trace.ts history; open decisions: grilling + domain-modeling on those only"]
  Grill -- "a choice that outlives the chat" --> Choice["🤖 posts a choice, you-next<br/>🐙 assignee follows you-next<br/>🐙 choices.yml flips to claude-next when met"]
  Choice --> Grill
  Grill -- "🧑 go" --> Body["🤖 renames if unclear, rewrites the body<br/>(Why quoted · Done when, last box the Check line · Decisions with IDs · Handover · Not included · Links),<br/>comments 'body updated'"]
  Body --> Pane["🤖 issue-window.sh open:<br/>worktree issue-n-slug from origin/main,<br/>new chat in a split pane, on Sonnet or Opus,<br/>told 'issue n'"]
  Pane -. "launching chat" .-> Watch["🤖 issue-window.sh watch, every 2 min:<br/>reports answered, waiting, check red, merged,<br/>crashed, stuck (#873), at the limit (#887)<br/>or at the limit with room to resume (#946),<br/>ends at the change map or pane closed"]
  Pane --> Build["🤖 builds in the pane: commit per step,<br/>ticks each box as it finishes"]
  Build --> Review["🤖 bun test, then review-model.ts picks<br/>skip · Sonnet · Opus; yaarjoy-navi-pr-review reads the diff"]
  Review -- "bugs" --> Fixes["🤖 ✅ one-line comment as codeapplied-reviewer[bot],<br/>Claude fixes, stamps the decision"]
  Fixes --> PR
  Review -- "a choice" --> Findings["🤖 🟪 everyday question, you-next on the PR<br/>🧑 tick one box per question, or answer in chat"]
  Findings --> PR
  Review -- "no findings or skip" --> PR["🤖 ship open: push, PR 'Closes #n'<br/>🤖 ship land: auto-merge, checks, cleanup<br/>🐙 test check must pass"]
  PR --> Merge["🐙 merges, deletes the branch,<br/>closes the issue → board Done"]
  Merge --> Map["🤖 change map comment (change-map.ts, also flags open issues it may have settled),<br/>milestone check, names what it unblocked"]
  Map --> Next["🤖 names the next issue in the change map (next-issue.ts); 🤖 the parent chat,<br/>told done by its watch, opens it once, from its own family (none: says why)"]
  Next --> Exit["🧑 /exit → 🪝 pane saves leftovers (WIP commit, push, draft PR), removes worktree and branch<br/>🪝 work guard drops the claim"]
```

Side paths:

| When | What happens | Where it's written |
|---|---|---|
| A step fails (tool, hook, doc) | matching open issue: one dated comment per chat; none: a 🔔 side note | `AGENTS.md`, A step fails |
| A security finding | filed in the same turn as its own issue, `Follow-up of #A` when the hole is in this issue's work, never a sub-issue (#918) | `AGENTS.md`, A security review finding |
| A new ask mid-issue | needed for this issue: goes in; else done here or a new linked issue | `AGENTS.md`, A new ask |
| Plan past ~6 Done-when boxes or one PR | split into sub-issues before the go | `issue-tracker.md`, Sub-issue (#460) |
| A sub-issue filed in the chat that built its parent | gets its own `issue-<n>-<slug>` worktree and pane, like any issue (#839, reversing #429) | `yaarjoy-navi-issue-start`, The issue's own pane |
| The chat turns aside | a 📍 line; the parking band draws the trail | `~/.claude/rules/parking-band.md` (#397) |
| Issue already claimed | `ship open` refuses (an open PR from another branch holds it): wait, take another, or take over by opening that branch on the job seeker's ok | `yaarjoy-navi-issue-start`, Claim it (#213, #938) |
| An issue is done | the build chat names the next one in its change map and opens no pane; its parent chat (the one that opened it), told `done` by its watch, picks the next ready issue in its own family (`scripts/vm/next-issue.ts`), claims it, runs its start check and opens it once (`issue-window.sh open ... --after <done>`); nothing ready: it says why. A failed child (red check, waiting, crashed, stuck) is told once and opens nothing. Then the done chat's last reply ends with the `/exit` box; a sub-issue built in its parent's chat (#429) is the one exception | `yaarjoy-navi-issue-start`, The parent's moves and Closing it (#520, #526, #873) |
| `/clear` in the pane | claim and catches stay; the cleared chat is told its issue | `work-guard.ts` (#435) |
| `/clear` or not, then a new issue B in A's worktree | keeps the worktree when B is a follow-up of an unmerged A; else a new worktree and pane, A saved and released first; the choice named in one line | `yaarjoy-navi-issue-start`, After a /clear (#606) |
| Change reverses an earlier issue | put to the job seeker; body says `Reverses #A: …`, `#A` gets a comment | `~/.claude/rules/look-back.md` (#248) |

## Parts

Every file and tool taking part, grouped by stage. "Made by" is the issue in the commit that created the file, then the ones that reshaped it most.

<!-- parts:start -->
| Part | What it does | Made by |
|---|---|---|
| **Rules** | | |
| `AGENTS.md`, Issue order | the rules: starting, filing, failures, security, shipping, ticking, closing; pointers to the how-to | setup, then #251, #293, #338, #340, #507 |
| `docs/agents/issue-tracker.md` | `gh-app` use, title and body conventions, the failure comment, the Formatting code, choices, milestones | setup, #241, #256, #455, #456, #507 |
| `docs/agents/triage-labels.md` | move and area labels, the assignee rule | setup, #168 |
| Pinned issue #469 | the key to the colored boxes and line tables | #458 |
| `~/.claude/rules/look-back.md` | trace before changing, stop on a reversal | #248 |
| `~/.claude/rules/catch-tray.md` | when and how to write a 🔔 side note so the tray shows it | #413, #570, #573 |
| `~/.claude/rules/parking-band.md` | when and how to write a 📍 line | #397, #407 |
| **Skills** | | |
| `.claude/skills/yaarjoy-navi-issue-file` | one change per issue, search first, Track, Size, Priority, links; filing a catch; the Scene block; a security finding as a `Follow-up of` issue | #293, #251, #507, #891 |
| `.claude/skills/yaarjoy-navi-handoff` | where a chat's state goes (Stopped at, touched issue, new issue, tray, repo file) and the Stopped at template | #668 |
| `.claude/skills/yaarjoy-navi-issue-start` | claim, start check (a new role on GitHub gets its own bot), body rewrite, own pane, worktree refusals, building, change map, next up | #293, #340, #446, #507, #531, #891 |
| `~/.claude/skills/yaarjoy-git` | branch, commit, push, review, PR, auto-merge, clean up | setup (2026-10-11), #528 |
| `grilling`, `domain-modeling` (mattpocock-skills) | the start check's questioning and domain terms | plugin |
| **Scripts** | | |
| `scripts/vm/gh-app` | runs `gh` and `git` with the GitHub App key, as `navi-keys`; `--body-file <relative path>` reads one single-name file in the project checkout or a fork and hands it to gh as `--body`; a `gh api` write runs only tagged `--write`, which an ask rule boxes; `issue edit` with `--add-blocked-by`, `--add-blocking`, `--parent` or `--add-sub-issue` refuses a link that closes a loop (blocked-by and parent → sub-issue links); `scripts/issue-loops.ts` scans the repo for one; `issue close` refuses while the issue has an open sub-issue | #104, #337, #837, #827, #834, #918 |
| `scripts/vm/claims.ts` | the one reader of claims: each open PR claims the issues it closes and the one its `issue-<n>-*` branch names; read by `ship open`, `next-issue.ts`, `issue-brief.ts`, the work guard, `whats-waiting` | #938 |
| `scripts/vm/gh-project` | the board: `start`, `release`, `set` Track, `size`, `priority`, `items`, `fields` (one issue's Track, Size, Priority, read by the catch tray), `views` | #104, #459, #481 |
| `scripts/vm/issue-window.sh` | `open`: worktree + split pane beside the pane of the chat that opened it, in its window, whatever the line of work (#920, reversing #520/#595/#614); an opener with no pane (a background chat) opens it in the line's tab and is recorded as its parent (`family.ts launch` writes the session and name); `run`: Claude in it; on `/exit` saves leftovers as a WIP commit (key/password shapes skipped), pushes, opens a draft PR if unmerged, keeps the folder and lists them when git-ignored files exist (not `node_modules/`, `.venv/`; #924), else removes worktree and local branch, deletes other merged branches; `watch`: the launching chat's background job, printing each change of the build (a Question answered, waiting, check red, merged) until it ends at the change map, the pane closing, a crash or 30 min with no saved line; `limit, room` when a chat paused at the usage limit can be resumed (`family.ts check <pane> resume`, a dry run; the watch never types, #946); on `answered` it pings the build; `open --after <done>` opens the next issue once per done, and stamps the opener's pane as `NAVI_PARENT`; each open writes a launch record (`family.ts launch`) and the child's first Claude start completes it (`family-launch.sh`) | #340, #453, #510, #519, #559, #595, #614, #869, #873, #883, #920, #924, #946 |
| `scripts/vm/next-issue.ts` | the parent's next pick after a done child: the first ready issue in its own sub-issue family, by the parent's sub-issue order, with the reason; `none:` and why when nothing is ready | #873 |
| `scripts/vm/issue-brief.ts` | one read of all a start check searches: title, state, labels, the body or an older issue's rewrite comment, every comment, Decisions in force and Handover, blockers, board fields, milestone, the parent's number, Decisions and this issue's place in its order | #383 |
| `scripts/vm/issue-order.ts` | sets the order of a parent's sub-issues on its GitHub page, the one order inside a family; the reason for each place goes in the parent's Decisions | #914 |
| `scripts/vm/family.ts` | the family access matrix: which chat may reach which, checked live right before each send (launch record, Claude's session file, process start time); `exit <pane>` types `/exit` into an own child on a Clean stop (same chat, idle, no open Question; no change map, #924); `resume <pane>` types Esc and `<parent-resume account="<name>"/> continue` into an own child paused at the usage limit once the signed-in account has room (the limit line on screen and in its saved chat, a reading since the swap under the alert line; the signer never signs it, #946): the only two things a chat types into another; `check <pane or name> message` before a SendMessage; `family-replay.ts` runs past sends through it | #883, #924, #946 |
| `scripts/pane-tree.ts` | who opened which pane, from saved chats and tmux's `NAVI_PARENT`/`CLAUDE_FROM`: Mermaid graph, `--lint` for a build that opened a pane and for a live Claude pane with no opener recorded or its opener in another tab (#920), `--tmux` naming a background opener from its launch record, `--replay` of the next-pick rule | #873 |
| `scripts/scene.ts`, `scripts/scene-replay.ts`, `scripts/scene-live.ts` | the Scene block (#891): `scene.ts check` lists issues filed since the rollout with no `**Scene**` (or a `<!-- no-scene: reason -->` mark); `read <n>` prints the two-line read-back the start check opens with; `scene-replay.ts` counts, over saved chats, new chats whose first question asked what the filed body already said, rule printed with every row; `scene-live.ts` plants an issue with a Scene and checks a headless chat's first reply quotes it | #891 |
| `scripts/takeover/` | the start-check audit (#855): `start-questions.ts` every start-check question in a window, `issue-at.ts` an issue as it stood at a moment (GitHub's edit history), `kappa.ts` two labellers' agreement, `misses.ts` each issue start's reads, first change and correction candidates, `vanished.ts` decisions dropped between body versions, `question-rule.ts` the frozen question rule and its score | #855 |
| `scripts/vm/ship` | `open <issue>…`: push the branch (navigator through `gh-app`, claude-config plain git) and open its PR with a `Closes #n` line per issue (navigator: a draft, opened at the start from the main folder as the claim, refused when another branch holds one; `land` marks it ready, #938); `land <pr>`: auto-merge, wait for checks and `MERGED`, refresh and fast-forward main, wait out `config.lock`, delete the branch; refuses first when the PR closes an issue with an open sub-issue; stops at the first failing step, a re-run continues (the review stays with Claude between the two) | #382, #918 |
| `scripts/vm/claude-pane-place.sh` | places the new pane: beside the pane named by `NAVI_PARENT` (a build) or `CLAUDE_FROM` (a chat), in that chat's tab, no bar notice (#615, #920); in its line of work's tab (`line-<n>`, with a bar notice) for a build whose opener has no pane; beside the job seeker's pane for a plain Claude window | #335, #520, #920 |
| `scripts/vm/tab-name.ts` | renames the tab (`<n>-<slug>`, `main·<topic>`), window (`chat`) and VS Code title (`#<n> <slug>`, `⏳`) as the work changes; tabs are found by `@line` | #583 |
| `scripts/vm/tabs.ts`, `scripts/vm/navi-tab.sh` | the bar's `🆕 press +` notice and `✂` close suggestion; the VS Code `+` profile that joins the waiting tab | #520 |
| `scripts/vm/pane-where.sh` | the strip on each pane: the family chip (`family-look.ts`, #890), folder, branch, unsaved | #389, #390, #890 |
| `scripts/vm/worktrees.ts` | every worktree's state (issue open or closed, PR and checks, pane, unsaved, claim, live chat, size, 🧹 removable), the bar's 🧹 segment, `list` for a chat | #547, #521 |
| `scripts/vm/workmap.ts` | `Ctrl+b W` Work map pop-up, by tab: the tab on screen, then 🙈 hidden sessions, each pane by address and pane ID (`pane 6:0.1 %99`) with its worktree and chat (⏳ you, ✏️ working); worktrees with no chat; Enter jumps to the pane | #521 #563 |
| `scripts/trace.ts` | commits and issues behind a file's lines | #248 |
| `scripts/choices.ts` | reads choices through `scripts/relay/check.ts`, notes answers, flips the label; a Question's state comes from `relay/life.ts` | #256, #863, #864 |
| `scripts/relay/ask.ts` | a build's one way to ask: posts, refuses, withdraws, supersedes, tidies expired questions | #864 |
| `scripts/relay/wait.ts` | the asking chat's background wait: ends `answered Q-…` once the answered note is on GitHub, `ended Q-… <state>` once it can't be answered; `--once` feeds the build watch | #869 |
| `scripts/relay/life.ts` | a Question's life as a state table every reader runs on | #864 |
| `scripts/relay/authority.ts`, `signer.ts` | a child checks whose decision a parent's message carries: the parent's own (Alone, Act then tell) or the job seeker's typed yes, signed by `navi-signer` when typed; logs each refusal | #897 |
| `scripts/relay/queue.ts`, `brief.ts` | the parent's one queue of what needs the job seeker across its family, oldest first; the goal and limits it sends each child at the start | #898 |
| `scripts/relay/stall.ts`, `lint.ts` | proof: asks in a child's own pane and minutes lost, before and after; no child asked in its pane, no signed yes refused, every job-seeker action traces to a typed line | #861, #898 |
| `scripts/relay/reconcile.ts` | every 5 min (`scripts/vm/systemd/relay-reconcile.*`): lists answers no chat spent, keeps `answer-waiting` in step, reopens an orphaned answer once | #870 |
| `scripts/change-map.ts` | the facts for the closing change map, and open issues naming a changed file | #446, #669 |
| `scripts/review-comment.ts` | builds and checks the PR review comment: one line, or a choice of everyday questions; code details folded; the decision stamp | #535 |
| `scripts/review-model.ts` | picks the PR review's model: Opus for a protected place, Sonnet otherwise, skip for notes only | #528 |
| `scripts/vm/gh-app` review mode | posts the PR review comment as `codeapplied-reviewer[bot]`, a second GitHub App that can only read PRs and comment on them | #531 |
| `scripts/issue-anatomy.ts` | checks this Parts table against the files on disk; `--write` adds and drops rows | #498 |
| `scripts/slips.ts`, `docs/agents/slips.md` | Claude's own slips, from saved chats | #220 |
| `scripts/waits.ts`, `docs/agents/decision-rights.md`, `scripts/decision-log.ts` | every wait on the job seeker from saved chats; which calls Claude makes alone, makes then tells, or leaves to the job seeker; the log of calls made alone (`~/navigator-data/decision-log.md`), by row, with overrides, the digest and the rows moved to ask-me | #822, #898 |
| **Hooks and mods** | | |
| `~/.claude/hooks/work-guard.ts` (a root copy runs) | claims a worktree at chat start (a claim whose chat no longer runs passes to the chat started there, or is dropped with its issues set back to Open; a claim under a minute old is never dead), lists other running chats' claims, releases the board claim at chat end, and every issue the chat started with `gh-project start` (main-folder chats too) | setup (2026-10-12), #142, #168, #340, #355, #360, #435, #448 |
| `~/.claude/hooks/navigator-refresh.sh` | SessionStart: refreshes `origin/main` | setup (2026-10-12) |
| `~/.claude/hooks/branch-report.sh` | SessionStart: branches with work not on `origin/main` | #118 |
| `~/.claude/hooks/stop-check.sh` | Stop: uncommitted or unpushed work sends Claude back (unpushed = commits GitHub itself lacks; "couldn't check GitHub" when unreachable); the VM map behind shows a notice once per chat | setup (2026-10-12), #181, #501, #776 |
| `~/.claude/hooks/workaround-check.ts` | Stop: names blocks Claude went around | #252 |
| `plugins/catch-tray` | the tray in the band: File (a helper files it; ✓ #n once GitHub shows it, ⚠ beside it for any Track, Size, Priority or labels missing), Drop, Watch | #413, #438, #481 |
| `plugins/parking-band` | the 📍 trail in the band | #397, #401 |
| **GitHub** | | |
| `.github/workflows/test.yml` | the `test` check every PR to `main` must pass | #169, #170 |
| `.github/workflows/assignee-follows-you-next.yml` | `codeapplied` assigned exactly when `you-next` | #168 |
| `.github/workflows/choices.yml`, `choices-timer.yml` | run `choices.ts` on edits and comments, or hourly for reactions | #256 |
| `.github/ISSUE_TEMPLATE/*.yml` | forms: Job lead, navigator problems | #173 |
| Navigator board (project 6) | Status, Track, Size, Priority; views My turn and Next up | #104, #459 |
| `.claude/agents/yaarjoy-navi-pr-review.md` | fresh-eyes PR review before merge: bugs and unmet Done-when boxes only | #528 |
| `.claude/agents/whats-waiting.md` | daily check: Start now, In progress, Not placed, Unblocked, Milestones, this map's `Map:` line | setup, #168, #498 |
<!-- parts:end -->

## Writing style

The rules: `docs/agents/issue-tracker.md` (Conventions, Formatting code) and the key in pinned #469. In short:

| Piece | Rule |
|---|---|
| Title | ≤ 60 characters, part name first (`Issue map:`), the task or problem only (#455) |
| Body | bold labels, not headings: **Why** (the job seeker's words quoted word for word, then one line) · **Scene** (on an issue filed from a chat: the moment, what bugged them, the screen record; the start check reads it back, #891) · **Done when** (task list, last box the Check line, #527) · **Links**; **Not included**, **Decisions** (IDs `D1`…, a Status each, superseded both ways, #855), **Handover** (Stands at, Next step, Waiting on, #855), **Result** only when they carry something (#456) |
| Start check | first a still-needed check on both paths (#669); then a read-back of the Why or Scene and an answer check that quotes the issue for each question it settles; small with no open decision left, full with one or more, Size aside (#855, reversing #425's Size); both rewrite the body itself; a `body updated` comment notifies (#457) |
| Colored boxes | 🟦 NOTE facts · 🟩 TIP Claude's pick · 🟪 IMPORTANT job seeker's turn · 🟨 WARNING risk · 🟥 CAUTION can't undo (#241) |
| Line tables | solid: checks · double: decisions · dotted: before/after; ≤ 40 chars wide for a phone |
| Folds, diagrams | `<details>` for logs; Mermaid only when order or flow matters |
| Ticking | tick each box the moment its step finishes; a dropped step struck through with its reason; all settled before close or merge; `scripts/open-boxes.ts` scans closed issues for a box left open with no comment (#313, #316, #838) |
| Labels | one move (`claude-next`, `you-next`, `waiting`, `dropped`) + one area (`resume`, `applying`, `portfolio`, `freelance`, `setup`); Claude applies and lists each with a reason (`triage-labels.md`); `answer-waiting` is kept by `relay/reconcile.ts` alone (#870) |
| Assignee | `codeapplied` only while `you-next`, kept by an Action; Claude never sets it (#168) |

## Board

The **Navigator** board (GitHub Projects, board 6 on `codeapplied`), reached only through `gh-project`: the GitHub App can't see a personal account's board.

| Field | Values | Set by | Means |
|---|---|---|---|
| Status | Open · In progress · Done | 🐙 auto-add (Open), close (Done); 🤖 `gh-project start` until #938, then 🐙 the draft PR once #939 is on; 🪝 work guard `board-release` (only an open issue with no open PR) | whether a Claude chat is on it, not whose turn (#168); the claim itself is the draft PR (`claims.ts`, #938) |
| Track | Job hunt · Elocity evidence · VM & tools · Repo upkeep | 🤖 `gh-project set` at filing | a line of work moving in parallel |
| Size | XS · S · M · L · XL | 🤖 `gh-project size` | meanings in `issue-tracker.md`, Size and Priority (#459, #479) |
| Priority | P0 · P1 · P2 | 🤖 `gh-project priority` | meanings in `issue-tracker.md`, Size and Priority (#459, #479) |
| Iteration | unused so far | — | a time box, when one is needed (`issue-tracker.md`, Milestones) |
| Parent issue, Sub-issues progress | from GitHub's sub-issues | 🤖 `gh issue edit --parent` | a parent's progress (#460) |

| Other link | How | Read by |
|---|---|---|
| Blocked by | `gh issue edit <n> --add-blocked-by <m>`, one-line reason on the blocked issue | the start's blockers check, Next up, whats-waiting |
| Milestone | one per issue; a finish line with a due day (IST time in its title) | start and close checks, whats-waiting |
| Views | My turn (`label:you-next`), Next up (`label:claude-next`; it still lists issues with a parent, which are recommended by their parent's sub-issue order instead, #914) | the job seeker in the browser |
| Numbers | Insights charts: [Burn up](https://github.com/users/codeapplied/projects/6/insights) (open, completed, not planned over time) and [Issues by label](https://github.com/users/codeapplied/projects/6/insights/2) (each label, split by Status); live, nothing to rebuild (#498) | the job seeker in the browser |

## Worktrees and branches

Every chat that changes navigator works in its own worktree on its own branch, from `origin/main` (`yaarjoy-git`, Start). Three kinds:

| Kind | Made by | Folder · branch | Held by | Merged | Removed |
|---|---|---|---|---|---|
| Issue's own pane | `issue-window.sh open <n> <slug> [opus]`, plain git; the build chat starts on Sonnet unless the start check picked Opus (#551), with Remote Control off so it carries on by itself after a usage limit (#887) | `.claude/worktrees/issue-<n>-<slug>` · same name | the chat started inside it (work guard claim at SessionStart) | from inside: push, PR, auto-merge via `gh-app` | on `/exit` by `issue-window.sh run`, after leftovers are pushed (WIP commit, draft PR); kept only when the push fails or a file looks like a key/password, or after a crash (`r` resumes) |
| No issue (quick work) | `EnterWorktree <slug>` | `.claude/worktrees/<slug>` · `worktree-<slug>` | the chat that entered it | `ExitWorktree` keep, then push and PR from the main folder | `git worktree remove` right after the push |
| `~/.claude` change | `git -C ~/.claude worktree add ~/claude-wt/<branch> -b <branch>`; required for behaviour files (hooks, settings, rules, skills, agents, output styles, `CLAUDE.md`): `claude-autocommit.sh` refuses their direct edit, and the PR names its navigator issue (#532) | `~/claude-wt/<branch>` | the chat that made it | into `claude-config` main by a reviewed PR, then the live merge (#560) | by hand; merged ones linger (#369) |

| Chat | Refusals | Use |
|---|---|---|
| Started inside a worktree (issue pane) | none (#334) | all issue work |
| Moved in with EnterWorktree | Claude Code refuses Bash it can't show runs no git: pane typing, multi-line `gh-app` bodies, `$TMUX_PANE` (#159) | quick work; step out (ExitWorktree keep) for each refused step |

- **The main folder** (`/home/joy/navigator`) only refreshes and merges; the band mods load from it, so `band-update.sh` brings a merged band change there (#411). `main-ff.sh` fast-forwards its `main` to `origin/main` at chat start (the `navigator-refresh.sh` hook) and in `issue-window.sh open`, and says why when it can't (another branch, unsaved changes); `issue-window.sh` runs as one `{ }` group so an update mid-run can't change a pane's exit step (#480).
- **Seeing them all**: `Ctrl+b W` opens the Work map, every tab and hidden session with the worktree and chat in each pane, then the worktrees with no chat, 💤 sessions nobody sees with no Claude in them (listed, never closed, #519), and the bar names the 🧹 removable ones; `bun scripts/vm/workmap.ts print` prints the map and `bun scripts/vm/worktrees.ts list` every worktree of both repos with its issue, PR and size (#547, #521).
- **Claims**: `~/.claude/state/claims.json`. Every chat's start lists the worktrees others hold; leave those alone and ask. A claim follows a chat moved to the background (#142) and survives `/clear` (#435). Hand-off to another chat is by GitHub, not by folder (`yaarjoy-navi-handoff`, #668): the pushed branch, a draft PR and a **Stopped at** issue comment; `issue-window.sh open` starts from the pushed branch (#579).
- **Pushing**: plain `git push` gets 403 on the VM; `gh-app git push navigator origin <branch>` goes through a mirror owned by `navi-keys` (#337). GitHub deletes the remote branch on merge (#172); the local branch goes with `git branch -d`.
- **Limits**: a branch lives at most 1 day, at most 3 open per repo; every turn ends with its commits pushed (`stop-check.sh` sends Claude back otherwise).
