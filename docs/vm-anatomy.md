# navigator-vm anatomy

One map of everything on navigator-vm and around it (#366): the machines, the layers Claude reads, what fires in one chat, and every part found on disk. How each part was set up, step by step: `docs/vm-setup.md`. Why the VM exists: ADR 0007.

The drawings and findings are written by hand. The lists under **Parts** are rebuilt from disk by `bun scripts/vm-anatomy.ts --write`; with no flag it prints one `Map:` line when disk and lists differ, which `whats-waiting` reports and `stop-check.sh` shows once per chat. A change to a part updates the map in the same PR (`AGENTS.md`, The VM map, #501). Worktrees, chats and processes change by the hour, so the lists leave them out: `git -C /home/joy/navigator worktree list` and `git -C ~/.claude worktree list` show them live.

## Big picture

```mermaid
flowchart LR
  subgraph Laptop["Laptop (Windows): the job seeker's screen"]
    VSC["VS Code, Remote SSH"]
    Chrome["Chrome, navigator-chrome profile"]
    Bridge["browser-bridge.ps1<br/>'Navigator browser' shortcut"]
    Phone["Phone: Claude app<br/>(Remote Control)"]
  end
  subgraph VM["navigator-vm (Azure, Ubuntu)"]
    Tmux["tmux: job seeker's panes,<br/>Claude chats, Claude's panes,<br/>Ctrl+b W Work map (#521)"]
    CC["Claude Code<br/>(~/.local/bin/claude;<br/>claude-account swaps logins)"]
    Home["~/.claude<br/>rules, skills, hooks, settings,<br/>plugins: parking band, catch tray,<br/>account switch"]
    Root["Root-owned<br/>/etc/claude-code, /usr/local/lib/navi-claude"]
    Nav["~/navigator repo<br/>+ .claude/worktrees/issue-n-*"]
    Data["~/navigator-data<br/>navigator.db, portfolio.db, freelance.db"]
    Keys["navi-keys account<br/>GitHub keys"]
    Mail["scripts/mail<br/>job mail, tokens in<br/>~/.config/navigator-mail (#739)"]
    Gemma["~/llama.cpp + ~/models<br/>local Gemma (#119)"]
    Timer["systemd user timers<br/>relay-reconcile, every 5 min (#870)<br/>weekly-report, Mondays 09:00 IST (#1331)"]
  end
  subgraph GH["GitHub (codeapplied)"]
    RNav["navigator: issues, PRs, board"]
    RCfg["claude-config (~/.claude)"]
    RData["navigator-data"]
    RLearn["learn-vm"]
  end
  subgraph Cloud["Anthropic and other services"]
    Claude["Claude API, claude.ai account<br/>usage limits, connectors"]
    MCPs["MCP servers: Playwright,<br/>Parallel search, Gmail, Calendar, Drive …"]
    Mailboxes["Gmail API, Microsoft Graph<br/>the two job mailboxes"]
  end
  VSC -- SSH --> Tmux
  Tmux --> CC
  Tmux -. workmap.ts: tab, pane, chat, worktree; c: clean-up page, a: ask a chat .-> Nav
  CC --> Home
  Root -- managed settings, work guard --> CC
  CC --> Nav
  Nav --> Mail -- OAuth, send needs a yes --> Mailboxes
  Nav -- scripts/data-dir.ts --> Data
  CC -- gh-app, gh-public --> Keys --> GH
  Data -- Stop hook snapshot --> RData
  Home -- autocommit hook --> RCfg
  CC <--> Claude
  CC --> MCPs
  MCPs -- SSH reverse tunnel 9222 --> Bridge --> Chrome
  Phone -.-> Claude
  Timer -- "reconcile.ts: reads answers, label, Reopened marker" --> Keys
  Timer -. "issue-window.sh open: a fresh chat for an orphaned answer" .-> Tmux
```

## Layers Claude reads

Most general first; a later layer adds to the earlier ones.

| Layer | Where | Who can change it |
|---|---|---|
| Managed settings: deny and ask rules, work-guard hooks | `/etc/claude-code/managed-settings.json`, `/usr/local/lib/navi-claude` | root only, by `navi-claude-install` (#338) |
| User settings: hooks, plugins, output style, status line | `~/.claude/settings.json` | Claude, after the job seeker's yes (protected change) |
| Global instructions | `~/.claude/CLAUDE.md`, `~/.claude/rules/*.md`, `~/.claude/terms.md`, output style `yaarjoy-reply-format` | Claude, after a yes |
| Global skills | `~/.claude/skills/yaarjoy-*`, `lavish`, `axi`, `anatomy`; plugins' skills | Claude, after a yes |
| Project instructions | `CLAUDE.md` → `AGENTS.md`, `CONTEXT.md`, `docs/agents/*` | any issue's PR |
| Project skills, agents, rules | `.claude/skills`, `.claude/agents`, `.claude/rules` | any issue's PR |
| Project settings | `.claude/settings.local.json` (git-ignored, history kept by `settings-history.sh`) | Claude Code itself, mostly |

## Life of one chat

What fires, in order, in a navigator chat. Hooks on the same event run side by side (Claude Code runs an event's hooks in parallel, per its hooks docs; not re-checked for #366). How an issue moves through these chats, from a thought to closed: `docs/issue-anatomy.md`.

The same story as a moving figure: `docs/figures/life-of-a-chat/life-of-a-chat.html` (light: `life-of-a-chat-light.html`), a disc music box whose disc turns once per chat, one comb tooth per hook. Open it in a browser; rebuild with `node docs/figures/life-of-a-chat/build.mjs [--light]`, which needs the anatomy skill in `~/.claude/skills/anatomy`. When a hook is added or moved, update `HOOKS` and `EVENTS` in its `build.mjs` too.

```mermaid
sequenceDiagram
  autonumber
  participant J as Job seeker
  participant C as Claude Code
  participant H as Hooks
  participant G as GitHub
  J->>C: opens a chat (tmux pane, issue-window.sh split, or a job chat beside the desk by job-window.sh, #1270)
  C->>H: SessionStart: work-guard (root) lists worktrees other running chats hold; a dead chat's claim passes on or is dropped (#355)
  C->>H: SessionStart: branch-report, navigator-refresh (fetch origin), account-switch-check, disk-space
  C->>C: loads managed + user settings, CLAUDE.md files, rules, output style, skill list
  C->>C: plugins start: parking band (the one line above the prompt: 📍 🪤 📋, each opening its side pane), catch tray, what's waiting, account switch (status line, /account)
  J->>C: types "issue 366"
  C->>H: UserPromptSubmit: claude-waiting clear
  C->>C: Skill yaarjoy-navi-issue-start → start check (grilling, domain-modeling)
  C->>G: gh-app gh issue view, ship open (draft PR claim)
  loop each tool call
    C->>H: PreToolUse (Edit/Write): claude-autocommit commits ~/.claude edits
    C->>H: PreToolUse (Bash): family-guard refuses typing into a chat's pane unless family.ts allows it (#1368)
    C-->>J: a Yes/No box → Notification: claude-waiting set (tmux bar flashes)
    C->>H: PostToolUse: claude-autocommit, claude-waiting clear
  end
  C->>C: turn ends: the band reads the reply's 📍 lines, the tray its 🔔 side notes
  C->>H: Stop: stop-check (work left behind? VM map behind?), data-snapshot (DB history), workaround-check (blocks named?), settings-history
  H-->>C: a hook can send Claude back to finish (e.g. unpushed work)
  C->>G: yaarjoy-git: commit, push, PR, merge
  J->>C: /exit
  C->>H: SessionEnd: work-guard leaves the draft-PR claim as it is, claude-waiting clear
```

## Data stores

| Store | Where | History |
|---|---|---|
| `navigator.db` (Applications, Sent Documents, accounts, profile) | `~/navigator-data` | `history/` text copy, pushed to `codeapplied/navigator-data` by the Stop hook; `backups/` newest 20 (ADR 0009) |
| `portfolio.db` (stories, Facts, capabilities) | same | same, plus `row_history` triggers |
| `freelance.db` (Gigs, Proposals, platform profile) | same | same |
| `~/.claude` (rules, skills, hooks, settings, `installs.md`, `terms.md`) | `~/.claude` | git, `codeapplied/claude-config`, record files (`installs.md`, `terms.md`) committed on each edit by `claude-autocommit.sh`; behaviour files (rules, skills, hooks, settings) only by a reviewed claude-config PR, the hook refusing a direct edit (#532) |
| Saved chats | `~/.claude/projects/*/*.jsonl` (512 files, 2026-10-09 to 2026-10-17) | none: Claude Code deletes old ones |
| Prompt history | `~/.claude/history.jsonl` | none |

## Outside services

| Service | Used for | Reached by |
|---|---|---|
| Azure | the VM itself, started and stopped by hand from the laptop | `az`, Azure portal (`docs/azure-vm-guide.html`) |
| GitHub | issues, PRs, the Navigator board, three private repos, forks | `gh-app` (App key as `codeapplied-navigator[bot]`; `gh-app review`, PR review comments as `codeapplied-reviewer[bot]`, #531), `gh-public` (public-repo key), run as `navi-keys` (#337) |
| claude.ai / Anthropic | the model, usage limits, Remote Control, connectors (Gmail, Calendar, Drive, Docs, job boards) | Claude Code login, `~/.claude.json` |
| Parallel | web search and fetch (plugin `parallel`) | MCP |
| Laptop Chrome | job-site forms, LinkedIn | Playwright MCP over the SSH tunnel (`yaarjoy-navi-browser`) |

Scheduled jobs: one user timer, `relay-reconcile.timer` (#870): every 5 min it runs `scripts/relay/reconcile.ts run`, which lists answered Questions no chat spent and reopens an orphaned one (`docs/vm-setup.md`, Relay reconciler). It needs linger on (`loginctl show-user joy -p Linger`) to run with nobody logged in. No crontab (checked 2026-10-17). A second user timer, `weekly-report.timer` (#1331): Mondays 09:00 IST it runs `scripts/weekly-report.ts run`, which posts one comment on the log issue #1354 (`docs/vm-setup.md`, Weekly report). The deeper slips review and the daily check run when the job seeker asks (`whats-waiting`).

## Findings

Found 2026-10-17. Each filed as its own issue on 2026-10-17; fixing it is not part of #366.

- [x] **Merged `~/.claude` worktrees left behind**: `~/claude-wt/issue-320-fewer-boxes`, `issue-321-box-log`, `issue-339-sandbox-off`, branches merged into `claude-config` main. Nothing cleans `~/claude-wt` after a merge. Filed: #369
- [x] **`binance-agentic-wallet` kept switched off**, not removed (`installs.md` 2026-10-15). Install hygiene says remove what isn't used. Filed: #370
- [x] **`~/.claude/settings.json.bak`** from 2026-10-11 still in `~/.claude`. Filed: #371
- [x] **`~/.claude/box-log.jsonl`** (12 KB) left after the box log was retired (#362). Filed: #372
- [x] **`workaround-check.ts` still names "the sandbox"** in its header and checks, though the sandbox is off since #339. Filed: #373
- [x] **Saved chats before 2026-10-09 are gone**: Claude Code's default cleanup; `cleanupPeriodDays` is unset. The slips review and this map can only see 9 days back. Filed: #374
- [x] **`/grill-with-docs` typed 7 times** in 2 days; no skill has that name now (`grilling` and `domain-modeling` replace it). Filed: #375
- [x] **tmux typed in 60-70 chats, `yaarjoy-claude-pane` loaded in 21**: chats run pane commands without the skill that holds the rules. Filed: #376
- [x] **`yaarjoy-git`'s file read with `sed` in about 25 chats** instead of loading the skill. Filed: #377
- [x] **`yaarjoy-navi-apply-jobs` has no "Use when" in its description**, unlike every other skill, so Claude may not know when to load it. Filed: #378
- [x] **`docs/azure-vm-guide.html` missing from CLAUDE.md's folder structure.** Filed: #379
- [x] **Three skills nothing else names**: `yaarjoy-axi`, `yaarjoy-oracle-cloud`, `yaarjoy-navi-apply-jobs`. Done (#380): `apply-jobs` and `oracle-cloud` retired (deleted); `axi` kept, no pointer. The map now shows a skill nothing names as `loads by its description`, not `nothing found`.

## Repeated work

From all saved chats, 2026-10-09 to 2026-10-17 (1581 typed prompts, 512 chat files; a chat file may be a subagent's run). Each filed as its own issue on 2026-10-17.

- [x] **Pane routine** (60-70 chats): find or open Claude's pane, type, poll for a marker, read the tail; hand-written `for … sleep` loops in 27 chats → script `scripts/vm/pane-run` does all four. Filed: #381
- [x] **Ship** (60-72 chats): push, `pr create`, wait for checks, `pr merge`, `merge --ff-only`, remove worktree, delete branch, wait for `config.lock` → script `scripts/vm/ship <n>`. Filed: #382
- [x] **Read an issue** (~128 chats): `gh issue view` in many spellings (with and without `gh-app`, `--json`) → script `scripts/vm/issue-brief <n>`: body, rewrite comment, blockers, board status. Filed: #383
- [x] **IST stamp** (38 chats): `TZ=Asia/Kolkata date` for issue comments → a one-line helper, or the comment step prints it. Filed: #384
- [x] **Issue links** (22 chats): `blocked-by` and sub-issue links through `gh api` → no script: gh's `--add-blocked-by` and `--parent` do it, docs fixed. Filed: #385
- [x] **`~/.claude` commits by hand** (54 chats), though `claude-autocommit.sh` exists → check which files the hook skips, then widen it or add a commit helper. Filed: #386
- [x] **Worktree toggling** (65 chats): `EnterWorktree` / `ExitWorktree` to dodge refusals → make `issue-window.sh` the only way into issue work (#340 started this). Filed: #387

Leave as is, already a skill, script or agent and used: the start check (`grilling`, `domain-modeling`, 74-77 chats), `bun test`, `browser-doctor.ts`, `trace.ts`, `whats-waiting`, `lavish-axi`, `sqlite3 -readonly`.

## Parts

### Skills for every project
<!-- vm-anatomy:skills-global -->
| Name | What | Why | Used by |
|---|---|---|---|
| `anatomy` | Build crafted, highly detailed, interactive isometric SVG figures that explain a technical idea as a real physical object (a test rig, a dial gauge, … | — | 5: docs/README.md, docs/audits/reorg-2026-12-03/VERIFICATION.md |
| `axi` | AXI defines ergonomic standards for building CLI tools that autonomous agents interact with through shell execution. | — | 4: ~/.claude/skills/yaarjoy-axi/SKILL.md, ~/.claude/skills/yaarjoy-axi/catalog.md |
| `lavish` | Turn complex or visual agent responses into rich, reviewable HTML artifacts (HTML files) the user can annotate and send feedback on, using the lavish… | — | 23: ~/.claude/CLAUDE.md, CLAUDE.md |
| `yaarjoy-axi` | Suggests an AXI (agent-ergonomic CLI, axi.md) once a tool keeps fighting back - the same step fails a third time in a session, a workaround recurs ac… | — | loads by its description |
| `yaarjoy-claude-pane` | How Claude finds or opens its own tmux pane on the user's screen and runs work there - a command the user would otherwise run or paste, a long-runnin… | #476 #1295 #883 #615 | 6: ~/.claude/CLAUDE.md, ~/.claude/rules/safe-execution.md |
| `yaarjoy-git` | Git housekeeping Claude owns end to end (branch, commit, push, PR, merge, clean up), so the user never schedules it. | #842 #340 #528 #560 | 21: ~/.claude/rules/safe-execution.md, ~/.claude/hooks/branch-report.sh |
| `yaarjoy-reply-methods` | Steps and pitfalls for the Layer 2 reply methods the job seeker picked (Feynman, steelman and red team, Minto, Socratic). | — | loads by its description |
| `yaarjoy-secret-handoff` | Steps for getting a secret only the user holds (API token, key, password) into the file that reads it, without Claude ever seeing or printing it. | — | 3: CLAUDE.md, ~/.claude/rules/safe-execution.md |
| `yaarjoy-tool-notes` | The Look before building steps, and notes on vetted external tools. | #3012 | 1: ~/.claude/CLAUDE.md |
| `yaarjoy-upstream-contrib` | Contributing to a repo the user doesn't own. | #337 | 2: ~/.claude/skills/yaarjoy-git/SKILL.md, .claude/agents/whats-waiting.md |
<!-- /vm-anatomy:skills-global -->

Also present, not listed: `~/.claude/skills/synced/*`, the claude.ai account skills (`docx`, `pdf`, `xlsx` …) Claude Code copies down for each account signed in, and each plugin's skills.

### Navigator skills
<!-- vm-anatomy:skills-project -->
| Name | What | Why | Used by |
|---|---|---|---|
| `yaarjoy-navi-apply` | The records, Documents, storage and outcome rules for job work in navigator. | #1362 #1287 | 1: CLAUDE.md |
| `yaarjoy-navi-browser` | How to drive the browser in navigator - the laptop's Chrome reached through a tunnel from the VM, via Playwright MCP. | #600 #956 #141 #417 | 16: CLAUDE.md, ~/.claude/skills/yaarjoy-tool-notes/SKILL.md |
| `yaarjoy-navi-handoff` | Hands a chat's state to the next reader through GitHub - a Stopped at comment on the chat's own issue, facts on an issue it touched, a new issue, the… | #667 #668 #579 #891 | 6: .claude/skills/yaarjoy-navi-issue-file/SKILL.md, .claude/skills/yaarjoy-navi-issue-start/SKILL.md |
| `yaarjoy-navi-ingest` | Turns new career material into Portfolio drafts and confirms them in one batch Read-back, then re-reads the skill profile. | #1258 #1257 | 16: ~/.claude/settings.json, CLAUDE.md |
| `yaarjoy-navi-issue-close` | Steps for closing a navigator GitHub issue - the change map comment, what it unblocked, the next issue's line. | #446 #1326 #669 #413 | 7: AGENTS.md, .claude/skills/yaarjoy-navi-issue-start/SKILL.md |
| `yaarjoy-navi-issue-file` | Steps for filing a new navigator GitHub issue - split the request into one change per issue, search all issues first and link close-by ones, then lab… | #1325 #460 #455 #456 | 10: AGENTS.md, ~/.claude/rules/catch-tray.md |
| `yaarjoy-navi-issue-start` | Steps for starting work on a navigator GitHub issue - read its blockers and choices, claim it with a draft PR, run the start check (grilling and doma… | #603 #383 #938 #168 | 17: AGENTS.md, ~/.claude/rules/safe-execution.md |
| `yaarjoy-navi-issue-watch` | Steps for the parent chat after an issue's start check - open the issue's own worktree pane, brief it, watch the build's states, act on each (the par… | #1332 #340 #1325 #334 | 7: AGENTS.md, .claude/skills/yaarjoy-navi-issue-close/SKILL.md |
| `yaarjoy-navi-log-outcome` | Records an Application's outcome and feeds it into the fit playbook. | — | 7: CLAUDE.md, .claude/agents/whats-waiting.md |
| `yaarjoy-navi-outreach` | Ask one GTM practitioner for a 20-minute call in two touches, a LinkedIn touch (note, plain request or message by degree), then an email that points … | #1258 | 2: CLAUDE.md, docs/agents/people-outreach.md |
| `yaarjoy-navi-write` | Writes any Document from the Portfolio (Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study, Proposal letter, Platform pro… | — | 32: ~/.claude/CLAUDE.md, ~/.claude/settings.json |
<!-- /vm-anatomy:skills-project -->

### Agents for every project
<!-- vm-anatomy:agents-global -->
| Name | What | Why | Used by |
|---|---|---|---|
| `Explore` | Read-only search agent for broad fan-out searches — when answering means sweeping many files, directories, or naming conventions and you only need th… | — | 5: ~/.claude/CLAUDE.md, docs/agents/people-outreach.md |
<!-- /vm-anatomy:agents-global -->

### Navigator agents
<!-- vm-anatomy:agents -->
| Name | What | Why | Used by |
|---|---|---|---|
| `whats-waiting` | Reports what is waiting on the job seeker across the Inbox, Read-backs, Applications, Issues, unspent answers, Milestones, Dependabot alerts, leftove… | #88 #1190 #1331 #553 | 8: ~/.claude/settings.json, docs/agents/issue-tracker.md |
| `yaarjoy-navi-answer-reviewer` | Reads form answers cold against a job scorecard, as a hiring manager would, and credits a trait only from an action the answer shows. | #982 | 3: docs/agents/answer-review.md, docs/agents/pieces/form-answers.md |
| `yaarjoy-navi-blind-recompute` | Recomputes one Resume line's number from raw data, knowing only what the number measures, so it can be checked against the line. | — | 2: .claude/skills/yaarjoy-navi-write/SKILL.md, docs/agents/line-drill.md |
| `yaarjoy-navi-mock-interviewer` | Cross-examines one Resume line cold, as a hiring manager would, then grades it hold, soften or cut. | — | 1: docs/agents/line-drill.md |
| `yaarjoy-navi-pr-check` | The checker - takes both PR finders' finds, tries to disprove each one against the code, keeps every find it cannot disprove with a concrete reason, … | #1382 | 3: docs/agents/github.md, docs/issue-anatomy.md |
| `yaarjoy-navi-pr-review` | The code finder - reads a navigator or claude-config PR's diff with fresh eyes and lists every place it may fail when it runs or is followed, sure or… | #1382 | 5: .claude/agents/yaarjoy-navi-pr-check.md, .claude/agents/yaarjoy-navi-pr-spec-review.md |
| `yaarjoy-navi-pr-spec-review` | The spec finder - checks a navigator or claude-config PR against what it serves - its issue's Done-when boxes, reversals of earlier decisions, a new … | #1382 | 4: .claude/agents/yaarjoy-navi-pr-check.md, .claude/agents/yaarjoy-navi-pr-review.md |
| `yaarjoy-navi-resume-review` | Reviews a Resume PDF cold, as a recruiter would, against the Quality bar's three standard-reading rules. | #1045 | 3: .claude/skills/yaarjoy-navi-write/quality-bar.md, .claude/skills/yaarjoy-navi-write/resume.md |
<!-- /vm-anatomy:agents -->

### Rules
<!-- vm-anatomy:rules -->
| Name | What | Why |
|---|---|---|
| `~/.claude/rules/catch-tray.md` | The catch tray, in its pane (🪤 in the band above the prompt opens it, navigator #1319), holds the problems you show mid-task, so the job seeker deci… | #413 #429 #570 #573 |
| `~/.claude/rules/look-back.md` | Chesterton's fence: before changing what earlier work built, find out why it is there. | #248 |
| `~/.claude/rules/parking-band.md` | The 📍 in the band above the prompt shows where this chat is, and opens its Trail pane, the whole trail of detours; both are built only from 📍 lines… | #397 #401 #407 #1319 |
| `~/.claude/rules/plain-language.md` | Treat me as new to anything technical (servers, code, git, security, cloud) unless the list says I know it. | #707 #1199 #697 |
| `~/.claude/rules/safe-execution.md` | This gates changes, not thinking. | #822 #1331 #214 #222 |
| `~/.claude/rules/tab-names.md` | The VS Code tab (named by its tmux session) and its title follow the work; its tmux window stays named `chat`. | #583 |
| `.claude/rules/file-hashes.md` | Recording a file hash that line endings can't change. | — |
| `.claude/rules/live-databases.md` | Opening a live database, changing its schema, undoing a bad write (ADR 0009). | #1082 |
| `.claude/rules/mail.md` | Two mailboxes, read and sent through `scripts/mail/`, run as `navi-keys` by `~/.local/bin/navi-mail` (#957): `navi-mail gmail\|outlook <command> ...`… | #739 #957 #1200 #1258 |
| `.claude/rules/resume-build.md` | Resume build gotchas | — |
<!-- /vm-anatomy:rules -->

### Hooks wired in settings
<!-- vm-anatomy:hooks -->
| Name | What | Why |
|---|---|---|
| `SessionStart: work-guard` | root-owned, /usr/local/lib/navi-claude/run work-guard | — |
| `SessionEnd: work-guard` | root-owned, /usr/local/lib/navi-claude/run work-guard | — |
| `UserPromptSubmit: sign-typed` | root-owned, /usr/local/lib/navi-claude/run sign-typed | — |
| `PreToolUse (Edit/Write/NotebookEdit): claude-autocommit.sh` | ~/.claude/hooks/claude-autocommit.sh | — |
| `PreToolUse (Bash): family-guard.ts` | ~/.bun/bin/bun /home/joy/.claude/hooks/family-guard.ts | — |
| `SessionStart: branch-report.sh` | ~/.claude/hooks/branch-report.sh | — |
| `SessionStart: navigator-refresh.sh` | ~/.claude/hooks/navigator-refresh.sh | — |
| `SessionStart: account-switch-check.sh` | ~/.claude/hooks/account-switch-check.sh | — |
| `SessionStart: disk-space.ts` | ~/.bun/bin/bun /home/joy/navigator/scripts/disk-space.ts | — |
| `SessionStart: tab-name.ts` | ~/.bun/bin/bun /home/joy/.config/tmux/tab-name.ts start | — |
| `Stop: stop-check.sh` | ~/.claude/hooks/stop-check.sh | — |
| `Stop: data-snapshot.sh` | ~/.claude/hooks/data-snapshot.sh | — |
| `Stop: workaround-check.ts` | ~/.bun/bin/bun /home/joy/.claude/hooks/workaround-check.ts | — |
| `Stop: settings-history.sh` | ~/.claude/hooks/settings-history.sh | — |
| `Stop: tab-name.ts` | ~/.bun/bin/bun /home/joy/.config/tmux/tab-name.ts sync | — |
| `PostToolUse (Edit/Write/NotebookEdit): claude-autocommit.sh` | ~/.claude/hooks/claude-autocommit.sh | — |
| `PostToolUse: claude-waiting.sh` | ~/.claude/hooks/claude-waiting.sh clear | — |
| `SessionEnd: claude-waiting.sh` | ~/.claude/hooks/claude-waiting.sh clear | — |
| `Notification (permission_prompt/idle_prompt): claude-waiting.sh` | ~/.claude/hooks/claude-waiting.sh set | — |
| `UserPromptSubmit: claude-waiting.sh` | ~/.claude/hooks/claude-waiting.sh clear | — |
| `UserPromptSubmit: tab-name.ts` | ~/.bun/bin/bun /home/joy/.config/tmux/tab-name.ts sync | — |
<!-- /vm-anatomy:hooks -->

### Hook files
<!-- vm-anatomy:hook-files -->
| Name | What | Why | Used by |
|---|---|---|---|
| `account-switch-check.sh` | SessionStart hook: notices when Claude is signed in to a different claude.ai account than at the last session start (by the account email in ~/.claud… | — | 2: ~/.claude/settings.json, docs/vm-setup.md |
| `branch-report.sh` | SessionStart hook: lists the local branches with work not on origin/main (as of the last fetch), so a session sees stranded work (yaarjoy-git). | #118 | 2: ~/.claude/settings.json, docs/issue-anatomy.md |
| `claude-autocommit.sh` | Hook on Edit\|Write\|NotebookEdit for files in ~/.claude, so edits from parallel sessions never pile up uncommitted and mix (CLAUDE.md, "Unclear stat… | #146 #532 #289 | 6: ~/.claude/settings.json, ~/.claude/rules/safe-execution.md |
| `claude-waiting.sh` | Waiting alert (#253): marks a Claude chat as waiting on the user, so the bottom bar of every tmux client lists it until the chat is answered. | #253 | 8: ~/.claude/settings.json, .claude/skills/yaarjoy-navi-issue-watch/SKILL.md |
| `data-snapshot.sh` | Stop hook: records the history of navigator's live databases (navigator ADR 0009). | — | 3: ~/.claude/settings.json, docs/vm-setup.md |
| `family-guard.replay.ts` | **not run by any settings file.** Replays family-guard.ts over every tmux typing call in the saved chats (navigator #1368, Done when 2). | #1368 | 2: ~/.claude/hooks/family-guard.ts, ~/.claude/skills/yaarjoy-claude-pane/SKILL.md |
| `family-guard.ts` | PreToolUse hook on Bash: typing into another chat's pane goes through family.ts (navigator #1368; the family access matrix, #883). | #1368 #883 | 4: ~/.claude/settings.json, ~/.claude/rules/safe-execution.md |
| `navigator-refresh.sh` | SessionStart hook: refreshes navigator's origin/* from GitHub, so a new worktree (settings worktree.baseRef "fresh") starts from GitHub's latest main… | — | 2: ~/.claude/settings.json, docs/issue-anatomy.md |
| `settings-history.sh` | Stop hook: keeps the history of navigator's project settings files (.claude/settings.local.json, and settings.json if Claude Code ever writes one), w… | #91 #249 #311 | 4: ~/.claude/settings.json, docs/agents/github.md |
| `stop-check.sh` | Stop hook: before Claude ends a turn, it checks for work that would be left behind, and asks instead of guessing when the work isn't its own (CLAUDE.… | #181 #501 #118 #776 | 5: ~/.claude/settings.json, ~/.claude/hooks/branch-report.sh |
| `work-guard.ts` | Work guard: tells parallel Claude sessions which navigator worktrees other chats hold (yaarjoy-git, "One session, one worktree"). | #360 #142 #340 #938 | 5: ~/.claude/skills/yaarjoy-git/SKILL.md, docs/agents/github.md |
| `workaround-check.ts` | Stop hook: when a hook, a helper (gh-app), auto mode's reviewer or a deny rule blocked a tool call this turn and Claude's final message has no 🔔 sid… | #252 #339 #373 | 2: ~/.claude/settings.json, docs/issue-anatomy.md |
<!-- /vm-anatomy:hook-files -->

### Navigator scripts
<!-- vm-anatomy:scripts -->
| Name | What | Why | Used by |
|---|---|---|---|
| `scripts/alarm-audit.ts` | Stop hook alarm audit (#776): classify each saved "N commit(s) on <branch> not pushed" alarm. | #776 | 1: docs/agents/slips.md |
| `scripts/annoys-block.ts` | The "This annoys me" button every Lavish page carries (~/.claude/lavish.md, #239). | #239 #685 | 3: scripts/documents/market-tags.ts, scripts/documents/page-parts.ts |
| `scripts/azure-spend.ts` | Azure spend for the Check button (#553): this month's spend against the budget, from the Consumption budgets lookup (`az rest .../providers/Microsoft… | #553 | 2: .claude/agents/whats-waiting.md, docs/vm-setup.md |
| `scripts/backups.ts` | Backs a database up to <data folder>/backups/ before a write or migration, as <prefix>-<UTC ISO, ":" and "." as "-">.db, and keeps only the newest MA… | — | 10: docs/resume-pipeline.md, scripts/documents/fit-page.ts |
| `scripts/browser-doctor.ts` | Checks the browser bridge hop by hop (#98): Playwright MCP on the VM drives the laptop's Chrome through an SSH reverse tunnel. | #98 #600 #141 #417 | 5: .claude/skills/yaarjoy-navi-browser/SKILL.md, .claude/skills/yaarjoy-navi-write/resume.md |
| `scripts/change-map.ts` | Gathers what a piece of work changed, for the change map Claude posts when an issue closes (#446): the PRs that finish it or are part of it, their fi… | #446 #413 | 3: .claude/skills/yaarjoy-navi-issue-close/SKILL.md, docs/issue-anatomy.md |
| `scripts/chats.ts` | One reader of the saved chats (~/.claude/projects) for the questions that cross from chat to chat: who started a chat, and which messages another cha… | #850 #849 | 21: ~/.claude/hooks/family-guard.ts, docs/agents/decision-rights.md |
| `scripts/choices.ts` | Choices on an issue: a question to the job seeker that outlives the chat that asked it (#256, guide in docs/agents/issue-tracker.md, Asking the job s… | #256 #863 #535 | 12: .claude/skills/yaarjoy-navi-write/resume.md, docs/agents/github.md |
| `scripts/config-guard.ts` | Size and path guards for the always-loaded Claude config (#1087, D14 of #1082). | #1087 #1082 | nothing found |
| `scripts/data-dir.ts` | Where the live databases sit (ADR 0009): one shared folder outside the repo, so every session and worktree reads and writes the same copy, and git ne… | — | 38: CLAUDE.md, .claude/rules/live-databases.md |
| `scripts/data-snapshot.ts` | The live databases' history (ADR 0009). | #774 | 9: ~/.claude/settings.json, ~/.claude/hooks/data-snapshot.sh |
| `scripts/decision-log.ts` | The decision log (#822): one line for every call Claude makes alone under docs/agents/decision-rights.md, so the job seeker can read what was decided… | #822 #824 #1331 #898 | 9: ~/.claude/rules/safe-execution.md, .claude/skills/yaarjoy-navi-issue-start/SKILL.md |
| `scripts/disk-space.ts` | Warns before the VM's disk fills (#214): free space under 10 GB, or the trash over 5 GB, with the biggest trash items. | #214 #195 #547 | 4: ~/.claude/settings.json, .claude/agents/whats-waiting.md |
| `scripts/docs-index.ts` | docs/README.md, generated (#1085 step two, #1082 D9): every doc with a kind label (how-to, reference, explanation, record, source), found by path rul… | #1085 #1082 | 2: docs/README.md, docs/agents/ingestion.md |
| `scripts/documents/applications-waiting.ts` | Applications waiting on the job seeker's next move: a prospect left 3+ days (apply or skip), and an applied one silent 7+ days (follow up) or 28+ day… | — | 1: .claude/agents/whats-waiting.md |
| `scripts/documents/fit-page.ts` | The Fit check (#237): one Job's needs against the Base Resume. | #237 #1010 | 6: .claude/skills/yaarjoy-navi-write/resume.md, docs/agents/pieces/fit-check.md |
| `scripts/documents/fit-view.ts` | The one review page's first tab for a Job (#1010, D11 "Read the meaning"): the Resume as it prints, each weak line numbered, its note level beside it… | #1010 | 3: docs/resume-pipeline.md, scripts/documents/fit-page.ts |
| `scripts/documents/log.ts` | The Sent-Document log (spec decision 3): one sent_document row per Sent Document the job seeker approved, tied to its Application, recording what it … | — | 29: .claude/skills/yaarjoy-navi-ingest/SKILL.md, .claude/skills/yaarjoy-navi-write/SKILL.md |
| `scripts/documents/market-check.ts` | The Resume check on a market batch card (#714): each line a market-sample posting asks for, sorted into On your Resume / Silently ignored (in the Por… | #714 | nothing found |
| `scripts/documents/market-tags.ts` | Tags for the market codes (#715, target-role map step 4). | #715 | nothing found |
| `scripts/documents/migrate.ts` | Brings the live navigator.db (scripts/data-dir.ts) up to scripts/documents/schema.ts: rebuilds applications with the 'prospect' status and the job_ur… | #984 #230 #234 #710 | 5: scripts/documents/schema.ts, scripts/portfolio/history.ts |
| `scripts/documents/page-parts.ts` | Pieces the Resume review page (#230) and the Fit check page (#237) share: escaping, IST time, badges, a Fact's details, the act panel, the list tray,… | #230 #237 | 6: docs/resume-pipeline.md, scripts/documents/fit-page.ts |
| `scripts/documents/question-bank.ts` | The Question bank's two commands (#981, parent #980 D2, D7, D11): write a round of an answer, and find the version a new question starts from. | #981 #980 | 3: .claude/skills/yaarjoy-navi-write/form-answer.md, docs/agents/answer-review.md |
| `scripts/documents/resume-diff.ts` | Before and after of a Resume (#157): every line the Draft changed, moved, added or removed against the current Base Resume, so the job seeker sees ea… | #157 | 2: scripts/documents/fit-view.ts, scripts/documents/review-page.ts |
| `scripts/documents/review-page.ts` | The Resume review page (#230): the current Base Resume beside everything the Portfolio holds, so the job seeker sees what went in, what stayed out an… | #230 #700 #1010 | 5: .claude/skills/yaarjoy-navi-write/SKILL.md, .claude/skills/yaarjoy-navi-write/resume.md |
| `scripts/documents/schema.ts` | navigator.db's schema for the Sent-Document log and the Applications it hangs off (spec decision 3). | — | 9: docs/archive/gig/freelance.md, scripts/documents/log.ts |
| `scripts/documents/scorecard.ts` | The job scorecard and the blind reader's results (#982, parent #980 D3, D6, D10). | #982 #980 | 4: .claude/agents/yaarjoy-navi-answer-reviewer.md, .claude/skills/yaarjoy-navi-write/form-answer.md |
| `scripts/documents/suggestions.ts` | Suggestions (#1010, D8, D12): where a Job's Fit check finds the Resume doesn't make the case for the role. | #1010 | 4: .claude/skills/yaarjoy-navi-write/resume.md, docs/resume-pipeline.md |
| `scripts/fit-playbook/playbook.ts` | The fit playbook (issue #32, closing the loop from wayfinder issue #19): turns a Sent Document's outcome into feedback for future ones, without ever … | #32 #19 | 3: .claude/skills/yaarjoy-navi-log-outcome/SKILL.md, .claude/skills/yaarjoy-navi-write/SKILL.md |
| `scripts/freelance/freelance.ts` | Reads and writes the live freelance.db (scripts/data-dir.ts) (freelance spec, decisions 4-11): the platform profile record, Gigs, and the Proposals m… | — | 6: .claude/agents/whats-waiting.md, docs/archive/gig/freelance.md |
| `scripts/freelance/schema.ts` | freelance.db's schema (freelance spec, decisions 4-11): Gigs and the Proposals made on them, and the platform profile record in three layers: the pro… | — | 9: docs/archive/gig/freelance.md, scripts/documents/log.ts |
| `scripts/gh-dora.ts` | gh-dora (#968): #830's GitHub-use numbers for any window, counted the way #830 counted them on 2026-11-07 with one-off code, so Proof 3 on #830 and t… | #968 #830 #836 #849 | 2: docs/issue-anatomy.md, scripts/weekly-report.ts |
| `scripts/ingest/check.ts` | Dedup before write (docs/agents/ingestion.md, step 3). | — | 37: ~/.claude/hooks/family-guard.replay.ts, ~/.claude/hooks/family-guard.ts |
| `scripts/intake-source.ts` | Source intake form (#1120): runs from .github/workflows/source-intake.yml on a new issue filed with .github/ISSUE_TEMPLATE/3-source-intake.yml. | #1120 #891 | 3: docs/agents/references.md, docs/issue-anatomy.md |
| `scripts/issue-anatomy.ts` | The issue map's Parts table (#498): docs/issue-anatomy.md lists every file taking part in an issue's life, by hand, between <!-- parts:start/end -->. | #498 | 2: .claude/agents/whats-waiting.md, docs/issue-anatomy.md |
| `scripts/issue-loops.ts` | Blocker-loop scan (#827): finds loops among open issues, through blocked-by links and parent → sub-issue links ("A can't finish before B"). | #827 | 3: docs/agents/github.md, scripts/tooling-audit/page.ts |
| `scripts/job-needs/job-needs.ts` | The job-needs tally (#234, #717): the Base Resume's Requirement list. | #234 #717 #1040 | 7: .claude/skills/yaarjoy-navi-write/SKILL.md, .claude/skills/yaarjoy-navi-write/resume.md |
| `scripts/job-needs/liveness.ts` | Still-open check on a Job posting, before its Fit check (#688). | #688 | 1: docs/agents/job-needs.md |
| `scripts/keys-expiring.ts` | VM keys that run out within 30 days, read from docs/vm-setup.md: each key's line there holds its date as **expires YYYY-MM-DD**, the one place the re… | — | 4: .claude/agents/whats-waiting.md, docs/vm-setup.md |
| `scripts/laptop/browser-bridge.ps1` | Browser bridge launcher (#98). | #98 #693 #141 #794 | 2: docs/vm-setup.md, scripts/browser-doctor.ts |
| `scripts/laptop/network-report.ps1` | Network report (#789). | #789 | 2: docs/vm-setup.md, scripts/laptop/browser-bridge.ps1 |
| `scripts/leftovers.ts` | Leftovers the Check button reports (#553): worktrees ready to remove (#547's 🧹 test, read from the worktree refresh's saved rows), the tmux panes st… | #553 #547 | 2: .claude/agents/whats-waiting.md, docs/vm-setup.md |
| `scripts/limit-replay.ts` | Limit replay (#887): every usage-limit line Claude Code wrote in the saved chats since a date, with the chat's state at the hit, the reset time, the … | #887 | 3: docs/vm-setup.md, scripts/vm/family.ts |
| `scripts/mail/gmail.ts` | Gmail access for the job account (#739): Google's own OAuth and Gmail REST endpoints through fetch, no packages. | #739 #740 | 5: docs/vm-setup.md, scripts/mail/outlook.ts |
| `scripts/mail/outlook.ts` | Outlook access for the job account (#739): Microsoft's own sign-in and Graph endpoints through fetch, no packages. | #739 #740 | 3: docs/vm-setup.md, scripts/vm/helper-drift.ts |
| `scripts/mail/send-gate.ts` | The send gate (#739): "every send needs the job seeker's yes on the exact text". | #739 | 7: .claude/rules/mail.md, docs/agents/people-outreach.md |
| `scripts/open-boxes.ts` | Open-box scan (#838): issues closed in a window whose body still has a `- [ ]` box that is neither ticked nor struck through, with no comment within … | #838 #830 #245 | 7: .claude/agents/whats-waiting.md, docs/agents/issue-rules.md |
| `scripts/orphan-subs.ts` | Orphan sub-issue scan (#918): open issues whose parent is closed. | #918 | 4: .claude/agents/whats-waiting.md, docs/agents/github.md |
| `scripts/outreach/contacts.ts` | One person from an outreach `applications` row (#1259): the fields the `contacts` table holds, read from the row's job_title, company, URLs and notes. | #1259 | 3: .claude/skills/yaarjoy-navi-write/wording.md, scripts/documents/migrate.ts |
| `scripts/outreach/log-sent.ts` | Logs one sent outreach touch from a spec file (#1222): the `applications` row when there is none yet, the Sent Document (`outreach_message`) with the… | #1222 #1190 | 3: docs/agents/people-outreach.md, docs/agents/pieces/messages.md |
| `scripts/outreach/profile-own-text.ts` | What a LinkedIn profile snapshot says in the person's OWN voice (#1215). | #1215 #1190 | 1: docs/agents/people-outreach.md |
| `scripts/outreach/replies-waiting.ts` | Lists the replies and bounces waiting for the job seeker's outreach (#1190), for the what's-waiting report. | #1190 | 2: .claude/agents/whats-waiting.md, docs/agents/notifications.md |
| `scripts/pane-replay.ts` | Replays the saved chats of every build pane (a chat in an issue-<n>-* worktree) and scores each candidate waiting check against what really happened … | #826 #828 | 1: docs/agents/pane-states.md |
| `scripts/pane-tree.ts` | Who opened which chat pane, from the saved chats and tmux's own launch records (#873). | #873 #615 #920 | 5: .claude/skills/yaarjoy-navi-issue-watch/SKILL.md, docs/issue-anatomy.md |
| `scripts/portfolio/apply-readback.ts` | Applies the job seeker's Read-back reply: saves it verbatim as an own_words chunk, records the Read-back, sets fields, answers open questions and con… | #1104 | 6: CLAUDE.md, .claude/skills/yaarjoy-navi-ingest/SKILL.md |
| `scripts/portfolio/esco.ts` | ESCO, the shared skill list (#755): search its public API, and save an entry with every parent up to the top of its hierarchy (esco_entry, esco_paren… | #755 #756 | 2: .claude/skills/yaarjoy-navi-ingest/SKILL.md, scripts/portfolio/schema.ts |
| `scripts/portfolio/framing.ts` | Framings (spec decision 15): a saved way of telling one Experience's Facts for one discipline -- its lead and its Bullets in order, each Bullet the F… | — | 2: .claude/skills/yaarjoy-navi-write/SKILL.md, docs/resume-pipeline.md |
| `scripts/portfolio/history.ts` | Automatic history: one AFTER INSERT/UPDATE/DELETE trigger per table writes a full-row JSON snapshot into row_history, with the job seeker's words for… | — | 9: ~/.claude/skills/anatomy/references/webgl.md, docs/agents/people-outreach.md |
| `scripts/portfolio/inbox-status.ts` | Which files in inbox/ still need ingesting: a file is "new" when no Artifact row has its path as location, and "changed" when that row's sha256 diffe… | — | 10: .claude/agents/whats-waiting.md, .claude/rules/file-hashes.md |
| `scripts/portfolio/influences.ts` | The "who shaped me" listing (#1104, #1098 D4): speakers whose quoted claims the job seeker endorsed (agree or partly), grouped by the source they sai… | #1104 #1098 | 1: .claude/skills/yaarjoy-navi-ingest/SKILL.md |
| `scripts/portfolio/init.ts` | Creates the live portfolio.db (scripts/data-dir.ts) from empty: schema only, plus the fixed competency list. | — | 2: scripts/portfolio/migrate.ts, scripts/portfolio/schema.ts |
| `scripts/portfolio/line-drill.ts` | Line drill and blind recompute (#814): the two tests a Resume line resting on Line evidence passes before it ships (#812). | #814 #812 | 4: .claude/skills/yaarjoy-navi-write/SKILL.md, docs/agents/line-drill.md |
| `scripts/portfolio/line-evidence.ts` | Line evidence (#813): the working behind one Resume line, kept in portfolio.db's line_evidence table (schema.ts). | #813 | 4: .claude/skills/yaarjoy-navi-write/SKILL.md, scripts/documents/review-page.ts |
| `scripts/portfolio/migrate.ts` | Brings the real portfolio.db up to schema.ts, additively and idempotently: adds missing columns, rebuilds row_history if its action list predates aut… | — | 5: scripts/documents/migrate.ts, scripts/documents/schema.ts |
| `scripts/portfolio/parked.ts` | Items the job seeker has put on hold until an issue closes, listed in inbox/.parked, one per line: what, then the issue it waits on. | #88 | 3: scripts/portfolio/inbox-status.ts, scripts/portfolio/pending.ts |
| `scripts/portfolio/pending.ts` | Everything still waiting on a Read-back for one Experience, with what blocks each Fact and Artifact from confirming -- the material for one batch Rea… | — | 3: .claude/agents/whats-waiting.md, .claude/skills/yaarjoy-navi-ingest/SKILL.md |
| `scripts/portfolio/profile.ts` | The profile pass (#755): turns the agent's skill readings (skill_reading, one per evidence row and ESCO skill, on O*NET's 0-7 scale) into each skill'… | #755 #989 #756 #778 | 17: ~/.claude/skills/anatomy/SKILL.md, ~/.claude/skills/anatomy/references/craft.md |
| `scripts/portfolio/readback-page.ts` | The Read-back page (#236): everything pending for one Experience as one Lavish card per item, grouped by kind in tabs, open questions last. | #236 | 1: .claude/skills/yaarjoy-navi-ingest/SKILL.md |
| `scripts/portfolio/readback.ts` | Records a Read-back (the job seeker's reply, verbatim) and confirms the rows it settled. | — | 1: scripts/portfolio/apply-readback.ts |
| `scripts/portfolio/schema.ts` | The portfolio.db schema, shared by scripts/portfolio/init.ts (creates the real file) and scripts/portfolio/apply.test.ts (creates an in-memory copy t… | #26 #15 #14 | 9: docs/archive/gig/freelance.md, scripts/documents/log.ts |
| `scripts/portfolio/trace-check.ts` | Trace listing (#1107 D6): which `quoting` claims lack a speaker, a source artifact or a quote position, and, apart, which rows have no stance yet. | #1107 | nothing found |
| `scripts/portfolio/undo.ts` | Reverses one recorded change (a row_history insert/update/delete entry). | — | 4: scripts/documents/fit-view.ts, scripts/documents/suggestions.ts |
| `scripts/portfolio/verify-provenance.ts` | Re-hashes every PDF and its .txt extraction under inbox/ against its <name>.pdf.provenance.json sidecar, and flags any mismatch. | #18 | 2: .claude/skills/yaarjoy-navi-ingest/pdf-sources.md, docs/audits/reorg-2026-12-03/DESIGN.md |
| `scripts/portfolio/voice-measure.ts` | Voice measuring script (#1105, #1098 D4): numbers about how the job seeker writes and speaks, from `own_words` chunks plus any the job seeker confirm… | #1105 #1098 | 2: scripts/portfolio/voice-test.ts, scripts/voice-notes.ts |
| `scripts/portfolio/voice-test.ts` | Held-out voice test (#1107). | #1107 | nothing found |
| `scripts/portfolio/write.ts` | A write session on the live portfolio.db (ADR 0009): back up, open, and record the job seeker's words in write_context so every change the history tr… | — | 21: .claude/skills/yaarjoy-navi-write/resume.md, docs/agents/line-drill.md |
| `scripts/relay/agree.ts` | Every recorded 🟪 choice (fixtures/choices, saved by record-choices.ts) fed to both readers (#864): choices.ts, which the Choices Action runs, and ch… | #864 #863 | 7: .claude/skills/yaarjoy-navi-write/SKILL.md, scripts/portfolio/apply-readback.ts |
| `scripts/relay/answer.ts` | The caller of the answer check (#859): reads GitHub's record fresh on every call, never a cached answer, and spends a question before acting on it. | #859 | 26: .claude/agents/yaarjoy-navi-answer-reviewer.md, .claude/skills/yaarjoy-navi-issue-start/SKILL.md |
| `scripts/relay/armed.ts` | The wait marker (#880, parent #860): wait.ts writes its pid to one file per Question while it runs, and ask.ts post reads it, so a chat that skipped … | #880 #860 #871 | 3: ~/.claude/skills/anatomy/references/motion.md, scripts/relay/ask.ts |
| `scripts/relay/ask.ts` | The question tool (#864, parent #860): a build chat asks the job seeker through this one tool, on its own issue, as a 🟪 choice in #863's format, and… | #864 #860 #863 #881 | 27: ~/.claude/CLAUDE.md, /etc/claude-code/managed-settings.json |
| `scripts/relay/audit.ts` | The audit of relayed answers (#861, parent #852): after the fact, from GitHub's record alone, every action a build took on a relayed answer is matche… | #861 #852 #822 | 5: ~/.claude/skills/anatomy/references/3d.md, ~/.claude/skills/anatomy/references/craft.md |
| `scripts/relay/authority.ts` | The authority check (#897): a child chat runs this on every message its parent sends down before acting on it, naming the kind of what it is about to… | #897 #898 #1092 #860 | 11: .claude/skills/yaarjoy-navi-issue-start/SKILL.md, docs/agents/issue-tracker.md |
| `scripts/relay/backtest.ts` | The backtest (#871, parent #865): every answered note the Choices Action posted on GitHub in a window, replayed through reconcile.ts by Question ID a… | #871 #865 #864 #869 | 1: scripts/relay/audit.ts |
| `scripts/relay/breaks.ts` | Hand-written breaks of the answer check (#859, #852 Q4: no installs, so in place of a mutation tool), and of the question tool and its life (#864). | #859 #852 #864 | nothing found |
| `scripts/relay/brief.ts` | The brief (#898, parent #895): what a parent chat sends a child right after opening it, so the child asks less. | #898 #895 | 6: .claude/skills/yaarjoy-navi-issue-watch/SKILL.md, docs/agents/issue-tracker.md |
| `scripts/relay/check.ts` | The answer check for relayed answers (#859, design on #848 issuecomment-6716978222, decisions on #852). | #859 #848 #852 | 38: ~/.claude/hooks/family-guard.replay.ts, ~/.claude/hooks/family-guard.ts |
| `scripts/relay/forgeries.ts` | Test records for the answer check (#859). | #859 #852 #521 | 1: scripts/relay/sim.ts |
| `scripts/relay/life.ts` | A Question's life (#864, parent #860 R2): every state against every event, each cell allowed, refused or impossible, with why. | #864 #860 #842 | 13: docs/agents/issue-tracker.md, docs/issue-anatomy.md |
| `scripts/relay/lint.ts` | The lint over saved chats after the rollout (#861, parent #852; widened by #898): what the relay promises, read from the raw saved lines (~/.claude/p… | #861 #852 #898 #860 | 4: docs/agents/issue-tracker.md, docs/issue-anatomy.md |
| `scripts/relay/queue.ts` | The parent's queue (#898, parent #895): one list of what needs the job seeker across the parent chat's whole family, oldest first, so they answer in … | #898 #895 | 4: .claude/skills/yaarjoy-navi-issue-watch/SKILL.md, docs/agents/issue-tracker.md |
| `scripts/relay/reconcile.ts` | The reconciler (#870, parent #865): a missed wake-up makes an answer slow, never lost. | #870 #865 #938 | 8: .claude/agents/whats-waiting.md, docs/agents/issue-tracker.md |
| `scripts/relay/record-choices.ts` | Saves GitHub's own record of every past 🟪 choice (#864): each issue or PR whose body or a comment holds a choice marker, read with check.ts's THREAD… | #864 | 5: scripts/relay/agree.ts, scripts/relay/audit.ts |
| `scripts/relay/replay-authority.ts` | The replay by authority (#896, parent #895): every question a child chat (one another chat started, chats.ts) put to the job seeker in a window, sort… | #896 #895 #822 | nothing found |
| `scripts/relay/replay-refuse.ts` | The refuse rule over the real questions (#864): every question a build chat (a chat started in an issue-<n> worktree) asked the job seeker in the las… | #864 #861 | 5: scripts/relay/ask.ts, scripts/relay/breaks.ts |
| `scripts/relay/replay.ts` | The replay (#861, parent #852): every question a build chat put to the job seeker in a window, read from the raw saved chats (~/.claude/projects), so… | #861 #852 #864 | 8: ~/.claude/hooks/family-guard.replay.ts, ~/.claude/hooks/family-guard.ts |
| `scripts/relay/signer.ts` | The signer (#897, decisions 1-5): turns a line the job seeker typed into a receipt a child chat can check, so their yes in the top chat can travel do… | #897 | 10: docs/agents/issue-tracker.md, docs/issue-anatomy.md |
| `scripts/relay/sim.ts` | A fake GitHub for a question's life (#864): it plays one event at a time on a GitHub-shaped record, through the real code (ask.ts posts, withdraws an… | #864 | nothing found |
| `scripts/relay/stall.ts` | The stall audit (#898, parent #895): every time a child chat asked the job seeker in its own pane, and how long they were kept waiting, by kind of as… | #898 #895 #860 #520 | 4: docs/agents/issue-tracker.md, docs/issue-anatomy.md |
| `scripts/relay/wait.ts` | The answer wake-up (#869, parent #865): a read-only wait the asking chat runs as a background job (run_in_background) right after ask.ts posts, so th… | #869 #865 #924 #867 | 17: ~/.claude/settings.json, ~/.claude/rules/safe-execution.md |
| `scripts/review/findings.ts` | The PR reviewers' finds and their fate (#1382 D6), in navigator.db's review_findings, so each finder's precision can be read on real PRs instead of a… | #1382 | 5: docs/agents/github.md, docs/issue-anatomy.md |
| `scripts/review/guard.ts` | The review agents' Bash fence (#1382): a PreToolUse hook in each of the three agent files (.claude/agents/yaarjoy-navi-pr-*.md). | #1382 | 9: .claude/agents/yaarjoy-navi-pr-check.md, .claude/agents/yaarjoy-navi-pr-review.md |
| `scripts/review/read.sh` | The PR reviewers' one allowed command (#1382, from #1379): runs read.ts from its own checkout with no env file, so no .env is read. | #1382 #1379 | 16: .claude/agents/yaarjoy-navi-pr-check.md, .claude/agents/yaarjoy-navi-pr-review.md |
| `scripts/review/read.ts` | The PR reviewers' only shell command (#1382, restored from #1379's companion wrapper, PR #1377): fixed read actions on the PR's checkout, every argum… | #1382 #1379 #1377 | 16: .claude/agents/yaarjoy-navi-pr-check.md, .claude/agents/yaarjoy-navi-pr-review.md |
| `scripts/review-comment.ts` | The PR review comment (#535): built from the checker's report (yaarjoy-navi-pr-check, #1382), checked before posting, and the decision stamp once set… | #535 #1382 | 5: .claude/agents/yaarjoy-navi-pr-check.md, docs/agents/github.md |
| `scripts/review-model.ts` | Picks the model for a PR's fresh-eyes review (#528): Opus when the PR touches a protected place, where a missed bug is costly; Sonnet otherwise; no r… | #528 | 6: .claude/agents/yaarjoy-navi-pr-review.md, docs/agents/github.md |
| `scripts/scene-live.ts` | Live check for #891: a planted issue with a Scene, handed to a headless Claude (Sonnet, no tools) with the start-check text from the skill; its first… | #891 | 1: docs/issue-anatomy.md |
| `scripts/scene-replay.ts` | Replay over the saved chats (#891): for each issue whose pane a chat opened, the new chat's first question, set beside the issue body as it was filed… | #891 | 1: docs/issue-anatomy.md |
| `scripts/scene.ts` | The Scene block of an issue (#891): the moment a chat filed it, so the new pane's start check reads it back instead of asking the job seeker to re-te… | #891 | 3: docs/agents/issue-tracker.md, docs/issue-anatomy.md |
| `scripts/slips.ts` | Counts Claude's failed tool calls in the saved chats, by error text, so slips are found from the record instead of Claude's own reports (#220). | #220 #1331 | 14: .claude/agents/whats-waiting.md, docs/agents/slips.md |
| `scripts/takeover/cold-start.ts` | The cold-start test (#855, Done when box 6): can a fresh chat, given only an issue, tell the next step and the decisions in force? | #855 | nothing found |
| `scripts/takeover/issue-at.ts` | An issue as it stood at a moment, rebuilt from GitHub's edit history (#855): the body and every comment cut to time t, each back to its newest versio… | #855 | 2: scripts/takeover/cold-start.ts, scripts/takeover/vanished.ts |
| `scripts/takeover/kappa.ts` | Cohen's kappa between two labellers (#855, Done when box 2): how far they agree beyond what chance would give. | #855 | nothing found |
| `scripts/takeover/misses.ts` | Every issue start or takeover in a window, from the saved chats (#855, Done when box 3): what the chat read before it first acted, what that first ac… | #855 | 1: scripts/takeover/cold-start.ts |
| `scripts/takeover/question-rule.ts` | The question rule (#855, Done when box 4): from what a chat can see before it asks, whether a start-check question is worth the job seeker's time. | #855 #822 | nothing found |
| `scripts/takeover/start-questions.ts` | Every question a start check put to the job seeker, from the saved chats (#855, Done when box 2). | #855 | 1: scripts/takeover/misses.ts |
| `scripts/takeover/vanished.ts` | Decisions that changed or vanished between an issue's body versions, from GitHub's edit history (#855, Done when box 3). | #855 | nothing found |
| `scripts/tooling-audit/fetch.ts` | Tooling audit (#962): downloads everything the page counts, read only: the setup issues with their links, closers and timeline (gh-app GraphQL, inclu… | #962 | 6: ~/.claude/settings.json, scripts/relay/reconcile.ts |
| `scripts/tooling-audit/lib.ts` | Tooling audit (#962): the pure counting behind the page, with no network, disk or clock of its own, so a test can feed it a few made-up issues. | #962 | 3: scripts/tooling-audit/fetch.ts, scripts/tooling-audit/page.ts |
| `scripts/tooling-audit/open-window.ts` | Tooling audit (#962): opens a URL in a new Chrome window of the laptop's Chrome (through the tunnel on localhost:9222), so the audit page does not ta… | #962 | 1: docs/agents/tooling-audit.md |
| `scripts/tooling-audit/page.ts` | Tooling audit (#962): draws the 8-tab Lavish page from the analysis. | #962 | 34: ~/.claude/rules/plain-language.md, ~/.claude/skills/anatomy/references/3d.md |
| `scripts/tooling-audit/run.ts` | Tooling audit (#962): one command refreshes the audit page. | #962 | 22: /etc/claude-code/managed-settings.json, ~/.claude/hooks/family-guard.ts |
| `scripts/tooling-audit/usage.ts` | Tooling audit (#962): which scripts, helpers and hooks the saved chats actually run, and who calls each from code. | #962 | 4: ~/.claude/skills/anatomy/README.md, scripts/tooling-audit/lib.ts |
| `scripts/trace.ts` | Lists the commits behind a file, or some of its lines, and the issues, chats and decision records each one names, so a change can be checked against … | #248 | 6: ~/.claude/rules/look-back.md, .claude/skills/yaarjoy-navi-issue-start/SKILL.md |
| `scripts/usage-audit.ts` | Usage audit (#945): tokens per issue, chat, model and subagent, and the cache hit rate, counted from the raw saved chats (~/.claude/projects/**/*.jso… | #945 | 2: scripts/tooling-audit/page.ts, scripts/tooling-audit/run.ts |
| `scripts/vm/account-alert` | account-alert: tells the job seeker when the signed-in Claude account nears its usage limit, and after each account swap (navigator #927). | #927 | 3: .claude/skills/yaarjoy-navi-issue-watch/SKILL.md, docs/vm-setup.md |
| `scripts/vm/ansi-svg.ts` | A picture of a tmux tab (#890): `tmux capture-pane -e` output drawn as an SVG, in full colour as tmux draws it with RGB on (tmux.conf, #890), or roun… | #890 | nothing found |
| `scripts/vm/band-update.sh` | After a parking band or catch tray change merges (#411, #413): bring the main folder up to origin/main, so the mods on screen are the merged ones. | #411 #413 | 2: docs/agents/github.md, docs/vm-setup.md |
| `scripts/vm/claims.ts` | The one reader of claims (#938, part of #840): an issue is claimed while an open PR works on it, the draft PR `ship open <n>` makes at the start. | #938 #840 #168 #213 | 10: .claude/agents/whats-waiting.md, .claude/skills/yaarjoy-navi-issue-start/SKILL.md |
| `scripts/vm/claude-account` | claude-account: keep one saved login per Claude account and swap between them (#478). | #478 #927 | 5: docs/vm-setup.md, scripts/review-model.ts |
| `scripts/vm/claude-pane-place.sh` | Puts a new Claude pane on screen (#335, #520): a pane started with CLAUDE_PANE=1 in a window of its own moves in as a split beside the pane the job s… | #335 #520 #615 #873 | 8: docs/issue-anatomy.md, docs/vm-setup.md |
| `scripts/vm/cleanup.ts` | The clean-up page (#1002, #998 D1, D6): `c` in the Work map (Ctrl+b W) swaps the map for every leftover worktree and local branch of navigator and ~/… | #1002 #998 #1003 #1000 | 5: docs/issue-anatomy.md, docs/vm-setup.md |
| `scripts/vm/clear.ts` | The delete core (#1001, #998): the one place a leftover worktree or local branch is cleared, in navigator and ~/.claude (its worktrees in ~/claude-wt… | #1001 #998 #1002 #434 | 11: ~/.claude/settings.json, ~/.claude/hooks/work-guard.ts |
| `scripts/vm/close-claude-panes.sh` | Close Claude's helper panes (started as "CLAUDE_PANE=1 bash -l") in one tmux window. | — | 2: docs/vm-setup.md, scripts/vm/tmux.conf |
| `scripts/vm/exit-picker.sh` | Ctrl+b w after exit (#781): run on every client-session-changed. | #781 | 2: docs/vm-setup.md, scripts/vm/tmux.conf |
| `scripts/vm/family-bg.sh` | Starts a background chat (`claude --bg`) as this chat's child (#942). | #942 | 3: ~/.claude/skills/yaarjoy-claude-pane/SKILL.md, scripts/vm/family-grid.ts |
| `scripts/vm/family-check.ts` | The family check (#890): every pane's strip, as pane-where.sh draws it, against the pane's launch record. | #890 | 1: docs/vm-setup.md |
| `scripts/vm/family-demo.ts` | The live look-book for #890: each way of colouring the pane family, drawn by real tmux on a planted family 3 generations deep, so the job seeker pick… | #890 | nothing found |
| `scripts/vm/family-grid.ts` | The family grid (#942): every way a chat starts × every family action, each cell with the verdict the family access matrix expects (#883, #924). | #942 #883 #924 | 1: scripts/vm/family.ts |
| `scripts/vm/family-launch.sh` | Starts a chat its parent launched, and records it as the launch's child (#883): this shell's process id and start time become Claude's by exec, so th… | #883 | 7: ~/.claude/skills/yaarjoy-claude-pane/SKILL.md, scripts/pane-tree.ts |
| `scripts/vm/family-look.ts` | The pane family by colour (#890): which chat opened which, readable at a glance. | #890 #848 #873 #615 | 5: docs/vm-setup.md, scripts/vm/ansi-svg.ts |
| `scripts/vm/family-pair.ts` | Approved pairs of top-level chats (#1101): two chats the job seeker opened themselves (no launcher) may SendMessage each other once the job seeker ap… | #1101 #883 | 2: scripts/relay/breaks.ts, scripts/vm/family.ts |
| `scripts/vm/family-replay.ts` | The family access matrix (#883) replayed on past saved chats: every key a chat typed into another chat's pane, and every time a chat asked the job se… | #883 #924 | nothing found |
| `scripts/vm/family.ts` | Which chat may reach which, by the family access matrix (#883). | #883 #924 #946 #1101 | 40: ~/.claude/rules/safe-execution.md, ~/.claude/hooks/family-guard.replay.ts |
| `scripts/vm/gh-app` | GitHub through the job seeker's own GitHub App, codeapplied-navigator (App ID 5267191), installed on 4 repositories of the personal account codeappli… | #837 #531 #1328 #834 | 76: ~/.claude/settings.json, /etc/claude-code/managed-settings.json |
| `scripts/vm/gh-public` | gh with the public-repos-only key: a classic GitHub token with only the public_repo scope (#91). | #91 #337 | 11: ~/.claude/settings.json, ~/.claude/skills/yaarjoy-git/SKILL.md |
| `scripts/vm/git-remote-navi` | Installed as ~/.local/bin/git-remote-navi (#391, chosen on Q-391-1). | #391 | 2: docs/agents/github.md, docs/vm-setup.md |
| `scripts/vm/helper-drift.ts` | Root-owned helper copies that fell behind the repo (#1327, #1325 D41). | #1327 #1325 #1156 | 2: docs/vm-setup.md, scripts/vm/ship |
| `scripts/vm/issue-brief.ts` | One read of everything a start check searches (#383, feeding #855's answer check): the issue's title, state and labels; its body, or an older issue's… | #383 #855 #938 #914 | 6: .claude/agents/yaarjoy-navi-pr-check.md, .claude/agents/yaarjoy-navi-pr-review.md |
| `scripts/vm/issue-order.ts` | Sets the order of a parent's sub-issues on its GitHub page: the one source of order inside a family (#914 D4). | #914 #837 #827 | 4: .claude/skills/yaarjoy-navi-issue-watch/SKILL.md, docs/agents/github.md |
| `scripts/vm/issue-window.sh` | An issue's own chat: its worktree made with plain git, and Claude started inside it in a pane beside the chat that opened it (#340, #920; between #52… | #340 #920 #520 #335 | 28: ~/.claude/rules/safe-execution.md, ~/.claude/hooks/family-guard.replay.ts |
| `scripts/vm/job-window.sh` | A job chat (#1270): one Claude chat per Job, in a pane split in beside the desk, labelled <company>·<role> (D7, the job seeker's pick C, reversing D4… | #1270 #1257 #898 | 2: docs/agents/apply-process.md, scripts/pane-tree.ts |
| `scripts/vm/look.ts` | The ask-a-chat key (#1003, #998 D1's V3): `a` on a 👀 "needs a look" row of the clean-up page opens a Haiku chat in a pane beside the page, given a p… | #1003 #998 | 4: docs/vm-setup.md, scripts/relay/ask.ts |
| `scripts/vm/main-ff.sh` | Fast-forward the main folder's main to origin/main (#480), so a chat or a build started there reads current rules, skills and scripts. | #480 | 4: ~/.claude/hooks/navigator-refresh.sh, docs/agents/github.md |
| `scripts/vm/navi-keys-forward` | ~/.local/bin/gh-app and gh-public are each a copy of this file: it runs the tool of its own name as navi-keys, the only account that can read the key… | #337 | 6: docs/vm-setup.md, scripts/review-model.ts |
| `scripts/vm/navi-mail` | The job mail tools (scripts/mail/gmail.ts and outlook.ts) run as navi-keys, the only account that can read the Gmail and Outlook logins (#957, #953 p… | #957 #953 #964 #1260 | 12: CLAUDE.md, .claude/rules/mail.md |
| `scripts/vm/navi-tab.sh` | The VS Code `navi-tab` terminal profile, run by the + button (#520; changed by PR #1308, reversing #520's "+ joins the oldest waiting tab" and its "f… | #520 #1308 | 4: docs/issue-anatomy.md, docs/vm-setup.md |
| `scripts/vm/next-issue.ts` | The parent chat's next move after a child issue is done (#873): which issue it opens next. | #873 #938 #914 #899 | 12: .claude/agents/whats-waiting.md, .claude/skills/yaarjoy-navi-issue-close/SKILL.md |
| `scripts/vm/note.ts` | Worker notes (#1299, part of #1287 D11). | #1299 #1287 | 17: docs/agents/apply-process.md, docs/agents/ingestion.md |
| `scripts/vm/open-menu.sh` | The open menu (2026-12-25, fast lane, PR #1308; reverses #521's "Ctrl+b w stays as tmux ships it"): Enter in the Ctrl+b w list, or in the Work map (C… | #1308 #521 | 6: docs/issue-anatomy.md, docs/vm-setup.md |
| `scripts/vm/order-replay.ts` | Replays every issue claim of the last N days against the one source of order inside a family (#914): the parent's sub-issue order. | #914 #938 | 1: scripts/vm/ship |
| `scripts/vm/pane-watch.sh` | Claude's follow-through on its own pane (#476): re-reads the pane every 2 s and ends printing one line. | #476 #473 | 3: ~/.claude/settings.json, ~/.claude/rules/safe-execution.md |
| `scripts/vm/pane-where.sh` | Pane location strip (#389): the title line on top of every tmux pane, saying which folder kind and branch the pane is in. | #389 #890 #848 #396 | 6: docs/issue-anatomy.md, docs/vm-setup.md |
| `scripts/vm/ship` | One command for the ship steps Claude hand-typed in 60-72 chats (#382): push, open the PR, wait for the checks, wait for the merge, refresh main, del… | #382 #528 #531 #535 | 29: CLAUDE.md, ~/.claude/skills/anatomy/SKILL.md |
| `scripts/vm/ship-tests.ts` | The tests a change touches (#1326 D20), run by `ship open` before it pushes. | #1326 | 3: docs/agents/github.md, docs/agents/writing-eval.md |
| `scripts/vm/shutdown-chats.ts` | Shutdown chats (2026-12-26, fast lane): the nightly 01:00 IST Azure shutdown (set 2026-12-21) closes every chat still open, with no word. | — | 4: docs/vm-setup.md, scripts/vm/systemd/shutdown-chats.service |
| `scripts/vm/tab-name.ts` | Work names (#583): the tmux tab (session), window and VS Code tab title follow the work, renamed live. | #583 | 9: ~/.claude/settings.json, ~/.claude/rules/tab-names.md |
| `scripts/vm/tabs.ts` | Tab notices (#520, changed by PR #1308): a chat Claude opens out of the job seeker's sight leaves a notice file in ~/.cache/navi-tabs, its text the b… | #520 #1308 #514 | 9: docs/issue-anatomy.md, docs/vm-setup.md |
| `scripts/vm/worker-window.sh` | A worker chat (#1297, part of #1287): one Claude chat per piece of a Job, opened by the Job's lead from the piece's card, in a pane split in beside t… | #1297 #1287 #1293 #883 | 2: docs/agents/apply-process.md, docs/agents/pieces/README.md |
| `scripts/vm/workmap.ts` | Work map (#521): Ctrl+b W opens a tmux pop-up of every tab, then the hidden sessions, each pane with the worktree it is in and its Claude chat; one v… | #521 #1308 #1002 #998 | 4: docs/issue-anatomy.md, docs/vm-setup.md |
| `scripts/vm/worktrees.ts` | Worktree state (#547): one row per git worktree of navigator and ~/.claude (~/claude-wt), saying its issue open or closed (or, with no issue in its n… | #547 #521 | 12: ~/.claude/hooks/work-guard.ts, docs/agents/github.md |
| `scripts/vm-anatomy.ts` | The VM's anatomy lists (#366): every skill, agent, rule, hook, script, helper, plugin, MCP server and repo found on disk, each with what it does (its… | #366 | 7: ~/.claude/hooks/stop-check.sh, .claude/agents/whats-waiting.md |
| `scripts/voice-notes.ts` | Voice notes form (#1111): notes the job seeker dictated and pasted into .github/ISSUE_TEMPLATE/4-voice-notes.yml. | #1111 | 1: docs/issue-anatomy.md |
| `scripts/waits.ts` | Lists every time a chat waited on the job seeker, from the saved chats, so the decision-rights list (docs/agents/decision-rights.md) rests on the rec… | #822 #821 #850 | 15: docs/agents/decision-rights.md, docs/agents/pane-states.md |
| `scripts/weekly-report.ts` | The weekly report (#1331; #1325 D34, D35): one comment each Monday on the log issue #1354, built by a timer (scripts/vm/systemd/weekly-report.*), nev… | #1331 #1325 #1354 | 5: docs/agents/slips.md, docs/issue-anatomy.md |
| `scripts/writing-eval.ts` | The writing eval (#1334, #1325 D22): runs the writing rules over drafts the job seeker rejected and reports which rule flags each one. | #1334 #1325 | 1: docs/agents/writing-eval.md |
<!-- /vm-anatomy:scripts -->

### Helper commands
<!-- vm-anatomy:helpers -->
| Name | What | Why |
|---|---|---|
| `account-alert` | account-alert: tells the job seeker when the signed-in Claude account nears its usage limit, and after each account swap (navigator #927). | — |
| `az` | link to ~/.local/share/uv/tools/azure-cli/bin/az | — |
| `az.bat` | link to ~/.local/share/uv/tools/azure-cli/bin/az.bat | — |
| `az.completion.sh` | link to ~/.local/share/uv/tools/azure-cli/bin/az.completion.sh | — |
| `azps.ps1` | link to ~/.local/share/uv/tools/azure-cli/bin/azps.ps1 | — |
| `bun` | link to ~/.bun/bin/bun | — |
| `claude` | link to ~/.local/share/claude/versions/2.1.352 | — |
| `claude-account` | claude-account: keep one saved login per Claude account and swap between them (#478). | — |
| `gh-app` | ~/.local/bin/gh-app and gh-public are each a copy of this file: it runs the tool of its own name as navi-keys, the only account that can read the key… | — |
| `gh-public` | ~/.local/bin/gh-app and gh-public are each a copy of this file: it runs the tool of its own name as navi-keys, the only account that can read the key… | — |
| `git-remote-navi` | Installed as ~/.local/bin/git-remote-navi (#391, chosen on Q-391-1). | — |
| `lychee` | program | — |
| `navi-mail` | ~/.local/bin/gh-app and gh-public are each a copy of this file: it runs the tool of its own name as navi-keys, the only account that can read the key… | — |
| `node` | link to ~/.local/node-v24.21.0/bin/node | — |
| `npm` | link to ~/.local/node-v24.21.0/bin/npm | — |
| `npx` | link to ~/.local/node-v24.21.0/bin/npx | — |
| `tectonic` | program | — |
| `tsc` | link to ../lib/node_modules/typescript/bin/tsc | — |
| `tsserver` | link to ../lib/node_modules/typescript/bin/tsserver | — |
| `typescript-language-server` | link to ../lib/node_modules/typescript-language-server/lib/cli.mjs | — |
| `uv` | program | — |
| `uvx` | program | — |
| `yt-dlp` | link to ~/.local/share/uv/tools/yt-dlp/bin/yt-dlp | — |
<!-- /vm-anatomy:helpers -->

### Plugins
<!-- vm-anatomy:plugins -->
| Name | What | Why |
|---|---|---|
| `commit-commands@claude-plugins-official` | **off.** Streamline your git workflow with simple commands for committing, pushing, and creating pull requests | — |
| `security-guidance@claude-plugins-official` | Security review for Claude-generated code. | — |
| `claude-md-management@claude-plugins-official` | **off.** Tools to maintain and improve CLAUDE.md files - audit quality, capture session learnings, and keep project memory current. | — |
| `typescript-lsp@claude-plugins-official` | — | — |
| `mattpocock-skills@mattpocock` | Matt Pocock's agent skills for real engineering: grilling, spec/ticket flows, TDD, code review, domain modelling and more. | — |
| `parallel@parallel-agent-skills` | Web search, web research, and web scraping for public pages. | — |
| `parking-band@navigator-plugins` | Parking box (navigator #397, #401): the chat's trail of detours in a band above the prompt, from its own 📍 lines | — |
| `catch-tray@navigator-plugins` | Catch tray (navigator #413): possible issues Claude catches mid-task, in a side pane where the job seeker files, drops or watches each | — |
| `document-skills@anthropic-agent-skills` | — | — |
| `skill-creator@claude-plugins-official` | Create new skills, improve existing skills, and measure skill performance. | — |
| `account-switch@navigator-plugins` | Account switch (navigator #478, #486): /account opens a pane with each saved Claude account's usage side by side and a Switch button; /account <name>… | — |
| `whats-waiting@navigator-plugins` | What's waiting (navigator #553): a Check button in the band that hands the whats-waiting report to a background helper and shows one counts line, a c… | — |
<!-- /vm-anatomy:plugins -->

### MCP servers
<!-- vm-anatomy:mcp -->
| Name | What | Why |
|---|---|---|
| `playwright` | every project (`~/.claude.json`) | — |
| `calendar` | navigator (`.mcp.json`) | — |
<!-- /vm-anatomy:mcp -->

The claude.ai connectors (Gmail, Calendar, Drive, Docs, Dice, ZipRecruiter, Ahrefs, Composio …) come with the signed-in account, not from disk.

### Repos
<!-- vm-anatomy:repos -->
| Name | What | Why |
|---|---|---|
| `~/.claude` | codeapplied/claude-config.git | — |
| `~/learn-vm` | codeapplied/learn-vm.git | — |
| `~/navigator` | codeapplied/navigator.git | — |
| `~/navigator-data` | codeapplied/navigator-data | — |
<!-- /vm-anatomy:repos -->
