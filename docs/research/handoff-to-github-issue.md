# Research: a hand-off that writes to a GitHub issue, not a temp file

Read on 2026-10-27. Companion note: `docs/research/issue-filing-for-two-readers.md` (what an issue must carry for a cold agent and a skimming job seeker; its findings stand and are not redone here). Context: the mattpocock `handoff` skill writes a Markdown file to `/tmp`. The job seeker wants the hand-off to land on GitHub, chosen case by case: a new issue, a comment on an existing issue, or a file only where a file is the right artifact. The reader is a later Claude chat with no memory, or the job seeker on a phone, and Claude should ask the job seeker only what is theirs to decide.

Confidence tags (as in `docs/research/pr-review-reporting.md`): **Verified** (page fetched or file read, the claim is on it), **Search-only** (seen in a search excerpt only), **Judgement** (synthesis for navigator), **Unverified** (no primary source found).

## Questions

1. How do first-party sources hand a session's state to the next session?
2. What must a hand-off carry, and what must it not repeat?
3. Where should it go: new issue, comment, sub-issue, file, or nothing?
4. How does that fit what navigator already has (the **Stopped at** comment, the `/exit` backstop, the catch tray, the filing skill)?
5. What should a `yaarjoy-navi-handoff` skill be, and what is the job seeker's to decide?

## Findings

### 1. First-party sources

| Source (read 2026-10-27) | What it says about carrying state to a new session | Tag |
|---|---|---|
| Anthropic, "Effective harnesses for long-running agents" (anthropic.com/engineering/effective-harnesses-for-long-running-agents, 2025-11-26) | "each new session begins with no memory of what came before"; "compaction isn't sufficient" (it "doesn't always pass perfectly clear instructions to the next agent"); the failure to avoid is a feature "half-implemented and undocumented" so the next session must "guess". Remedy: each session commits with a descriptive message and writes a progress file; the next one starts by reading `pwd`, git log and the progress file, then runs a basic check before new work. Status flags live in a JSON feature list because "the model is less likely to inappropriately change or overwrite JSON files compared to Markdown" | Verified |
| Anthropic, "Effective context engineering for AI agents" (anthropic.com/engineering/effective-context-engineering-for-ai-agents, 2025-09-29) | Compaction keeps "architectural decisions, unresolved bugs, and implementation details" and drops redundant tool output; **structured note-taking** = notes "persisted to memory outside of the context window" and "pulled back" later; keep "lightweight identifiers (file paths, stored queries, web links)" and load just in time; "the smallest set of high-signal tokens". Notes suit "iterative development with clear milestones" | Verified |
| Claude Code, How Claude Code works (code.claude.com/docs/en/how-claude-code-works) | "Sessions are independent": a new session has a fresh context window with no history of earlier ones. `--continue` / `--resume` reopen the same session ID; `--fork-session` copies history into a new ID. Compaction "keeps your requests and key code snippets, but detailed instructions from early in the conversation may be lost" | Verified |
| Claude Code, Memory (code.claude.com/docs/en/memory) | Two carriers across sessions: CLAUDE.md (written by the user) and auto memory (written by Claude; first 200 lines or 25 KB load at start; "Claude skips anything it can derive from the codebase"). Auto memory is per repository and shared across worktrees. Instructions given only in conversation vanish after `/compact` | Verified |
| Claude Code GitHub Actions (code.claude.com/docs/en/github-actions) | Advice is about requests, not state: "Write specific `@claude` requests", "Use issue templates to provide context up front" | Verified (cost section only; the companion note records the `@claude` mechanics) |
| GitHub Docs, Copilot cloud agent (docs.github.com/en/copilot/how-tos/copilot-on-github/use-copilot-agents/kick-off-a-task and .../use-copilot-agents/cloud-agent/use-cloud-agent-on-github) | Assigning an issue gives Copilot the description, the comments that exist at assignment, and extra instructions; it "does not see comments added after assignment, so post follow-up information on the pull request instead". Work continues on the PR: `@copilot` mentions on a PR assigned to Copilot, session logs linked from the PR timeline. Copilot stops responding once the PR is merged or closed | Search-only (excerpts of both pages) |
| GitHub Docs, tracking sessions (docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/track-copilot-sessions) | Session log and overview per task; `gh agent-task view <n> --log` | Search-only |
| OpenAI Codex, AGENTS.md guide (developers.openai.com/codex/guides/agents-md) | Codex "reads `AGENTS.md` files before doing any work", rebuilt on every run, global then project then nested. This is standing instructions, not a task hand-off | Verified |
| OpenAI Codex, Cloud and CLI (developers.openai.com/codex/cloud, .../codex/cli/features) | Each cloud task has its own workspace; you "request follow-up changes, and commit or open a pull request". CLI: `codex resume` reopens a saved chat, `codex cloud` moves work to the cloud | Verified (excerpts of fetched pages) |
| mattpocock-skills 1.3.1, `productivity/handoff/SKILL.md` (`~/.claude/plugins/cache/mattpocock/mattpocock-skills/1.3.1/skills/`) | Writes a summary "so a fresh agent can continue" to `$TMPDIR` or `/tmp`, "not the current workspace"; must include a "suggested skills" section; "Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL"; redact secrets; an argument says what the next session is for. `disable-model-invocation: true`, so only the user starts it | Verified (source) |
| Same, `in-progress/claude-handoff/SKILL.md` | Same, then launches `claude --bg --name "<name>" -- "$(cat <file>)"` so a background agent starts at once. Same `disable-model-invocation: true` | Verified (source) |
| Same, `engineering/triage/SKILL.md` | A comment on an existing issue is the hand-off: `needs-info` posts "What we've established so far" and "What we still need from you (@reporter)"; "Resuming a previous session: read prior triage notes... Don't re-ask resolved questions"; every comment starts with an AI disclaimer. `ready-for-agent` posts an agent brief (`AGENT-BRIEF.md`: behaviour over file paths) | Verified (source) |
| Same, `engineering/wayfinder/SKILL.md` | The tracker is the memory: a map issue (Destination, Notes, "Decisions so far" as an index of one-line gists with links, "Not yet specified"), child tickets as sub-issues, "a decision lives in exactly one place, its ticket, so the map never restates it". Each ticket resolves with a resolution comment, then close, then a pointer on the map. "Never resolve more than one ticket per session". A claim is an assignee | Verified (source) |
| Same, `engineering/to-tickets/SKILL.md` | New issues for new work, as sub-issues of a source issue when there is one; "Do NOT close or modify any parent issue"; avoid file paths and snippets (they go stale) | Verified (source) |
| Same, `in-progress/chief-of-staff/SKILL.md` | Subagents and parent talk "primarily through context pointers: research notes, previous commits, and others. Don't duplicate information already available via pointers" | Verified (source) |

What this shows:

- **No first-party source ships a hand-off to an issue comment as a named feature.** Anthropic's harness post uses a progress file in the repo plus git history; Copilot uses the PR and its session log; Codex uses its own task workspace and `resume`. I found no Codex or Copilot page describing a written hand-off note. The mattpocock `triage` and `wayfinder` skills are the closest: the tracker holds state, comments hold the resolution. **Unverified** that any vendor documents the exact pattern; **Judgement** that navigator's #579 choice (a comment on the issue) is the same idea as `triage` notes, applied to a stop instead of a triage.
- **All sources agree** on three items: pointers over copies, decisions and unresolved items kept, and the next session starting by reading the state and checking it before new work (Anthropic harness "getting up to speed" list; Triage "Resuming a previous session"; mattpocock handoff "do not duplicate").
- **A temp file is the weakest carrier for navigator.** It is gone with `/tmp`, it is tied to one machine, and the job seeker cannot read it on a phone (**Judgement**, from `~/.claude/CLAUDE.md` "Machine gotchas": Claude runs only on `navigator-vm`; the laptop is the screen). The harness post's progress file is in the repo, which differs from `/tmp`: it travels with the branch. #579 chose an issue comment over a progress file in the branch on stated grounds (decision 1, read below), and the harness post's file has no reader who skims on a phone.
- **Both mattpocock hand-off skills are start-by-user only** (`disable-model-invocation: true`). Neither is in this session's skill list (read 2026-10-27). A navigator skill that runs at a stop or `/exit` would need a different trigger; that is an open decision (section 6).

### 2. What a hand-off carries, and what it must not repeat

Carry (a cold agent cannot get these from the repo):

| Item | Why | Source |
|---|---|---|
| State: done, not done, in doubt, each with the evidence seen (command, output, date) | The harness failure was the half-done, undocumented feature; "unresolved bugs" survive compaction | Harness post; context-engineering post |
| Decisions made in this chat that no artifact holds yet | Compaction keeps "architectural decisions"; Triage "don't re-ask resolved questions" | Same; Triage source |
| Open questions, split: **the job seeker's to decide** versus **Claude can settle by a tool** | Triage "what we still need from you"; `CLAUDE.md` "Verify before you ask" | Triage source; `/home/joy/navigator/CLAUDE.md`; companion note section 2 |
| The one next step, and the first check to run on pickup | Harness "getting up to speed": run a basic check before new work | Harness post |
| Where: branch, draft PR, worktree name, the files touched | Pointers, not content | context-engineering post; mattpocock handoff |
| Suggested skills, one line | mattpocock handoff requires the section | handoff source |
| What was not checked (marked unverified) | `~/.claude/CLAUDE.md` "Verified statements only" | user instructions |

Do not repeat (link instead): the issue body and Decisions, the rewrite comment, the change map, the diff and commits, the PR description, an ADR or spec, the plan the start check already put in the body (mattpocock handoff; wayfinder "a decision lives in exactly one place"; chief-of-staff "context pointers"). **Judgement**: a hand-off that restates the body makes the later chat read two versions and trust the stale one.

Also leave out: instructions for how Claude runs the work (which model, which window). `docs/agents/issue-tracker.md` ("Asking the job seeker to choose") sends those answers to the rewrite comment, not to a choice. And never a secret (mattpocock handoff "redact"; `~/.claude/rules/safe-execution.md`, Secrets).

### 3. What navigator has today (read 2026-10-27)

| Piece | What it does | Where |
|---|---|---|
| **Stopped at** comment | A chat that stops before the merge pushes, keeps a draft PR, and posts a **Stopped at** comment: "what is done, what is next, the branch, the draft PR". The next chat reads the draft PR and the *last* Stopped at comment first. #579 decision 1: "an issue comment headed **Stopped at**, not a progress file in the branch: the next chat starts from `issue <n>`, and the job seeker reads issues on the phone" | `.claude/skills/yaarjoy-navi-issue-start/SKILL.md` (Building); `docs/issue-anatomy.md` line 168; `~/.claude/skills/yaarjoy-git/SKILL.md` line 48; issue #579 body |
| `/exit` backstop | In `issue-window.sh run`, only when the branch has commits ahead of `origin/main`: push, open a draft PR if none, then count comments created since the run began whose body matches `test("Stopped at")`; if zero, post `**Stopped at** (the chat ended without a note). Last commit: ... Branch: ... Draft PR: ...` | `scripts/vm/issue-window.sh` lines 270 to 287, test at `issue-window.test.ts` line 212 |
| After a `/clear` | Chat free A first: "commit, push, keep a draft PR and post the **Stopped at** comment", then `gh-project release A` | `yaarjoy-navi-issue-start`, After a /clear (#606) |
| Catch tray File | Background Sonnet helper gets the catch (topic 120 chars, sentence 300, tip 200, note 500, where it was caught) and files a new issue or comments on one clearly matching issue; "Write only what the catch says, and mark anything else unverified" | `plugins/catch-tray/hooks/tray.ts` `helperPrompt` (line 338); companion note section 3 |
| Filing skill | One change per issue; search all issues first with branches: same change open, comment; closed as not planned, reopen and comment; closed as completed, file new with `Related: #n`; close-by, `Related:` | `.claude/skills/yaarjoy-navi-issue-file/SKILL.md` |
| Rewrite comment, change map | Rewrite comment holds how the work runs (#257); change map comment is the last step on close (#446) | `docs/agents/issue-tracker.md`; `yaarjoy-navi-issue-start`, Closing it |
| Choices | A question that outlives the chat goes in a `[!IMPORTANT]` box tagging `@codeapplied`, with `<!-- choice id=<slug> way=<A-D> rule=<rule> -->` and the `you-next` label, so `scripts/choices.ts` sees when it is answered | `docs/agents/issue-tracker.md`, Asking the job seeker to choose |
| Failure comment | On a matching open issue, once per chat, dated IST, what failed, what it blocked, workaround | `docs/agents/issue-tracker.md`, Conventions; `AGENTS.md`, A step fails |

#### Real "Stopped at" comments

Search (2026-10-27): `gh-app gh issue list --state all --limit 400 --json number,title,comments --jq` selecting comments whose first 40 characters match "Stopped at". Navigator had 406 issues at the time (`--limit 1000` count), so the query covered 400 of 406; the 6 not scanned are the oldest by default order (**Judgement**, `gh issue list` sorts newest first). Result: **1 agent-written Stopped at comment (#417), 0 comments from the `/exit` backstop** in 400 issues. A `gh search issues "Stopped at"` also returned #579, #606, #519, #514, #382, #265, #417 and #88; of these, #579, #606 and #519 only mention the phrase in their change maps and bodies (their comments read 2026-10-27), #88 has no such comment, and #514, #382, #265 were not opened (the 400-issue query found no Stopped at comment on them). Mentions in change maps are not samples.

The one sample, #417 (posted 2026-10-24, 12:17 UTC):

```
**Stopped at** (2026-10-24 ~18:00 IST)
- Done and merged: the doctor's `tabs` hop, its tests and the skill note (PR #598).
- Not run: the forced-sleep test. `chrome://discards` is disabled in this Chrome ... (checked 2026-10-24).
- Waiting on: the first Playwright call after several idle hours. An `example.com` test tab was left open ...
  - Hangs 30 s at `initializeServer`: run `bun scripts/browser-doctor.ts`; ... Then tick the cause box and the last box.
  - Works first time: the cause stays unconfirmed; write that on this issue and close.
- Open boxes: cause written, next browser call works. Related: #600 (...)
```

Reading it against section 2: it has Done, Not run (with evidence and date), Waiting on with the next step for each outcome, and the open boxes, and a Related link. It has no branch or draft-PR field (the work was merged), no "decisions for the job seeker" list, no suggested skills, and no split between "job seeker decides" and "Claude can settle". All **Verified** (read via `gh-app gh issue list`, 2026-10-27).

What the count does and does not show:

- **Verified**: one agent-written note exists in 400 issues, dated 2026-10-24, the date #579's start check is quoted.
- **Unverified**: how many chats ended with unpushed work. The backstop's log lines (`issue-window: Stopped at comment posted on #n`) go to the pane, not to a file I read, so the absence of backstop comments does not prove it never fired. Possible reasons for zero, each untested: no chat since #579 ended with commits ahead of `origin/main`; the post failed (the script prints "not posted" and carries on); `gh issue list --json comments` returns only a limited number of comments per issue (not checked).
- **Judgement**: the existing backstop note is a stub (last commit, branch, PR) with no state, decisions or questions. It is a safety net, not the hand-off.
- **Gap, Verified from code**: the backstop sits inside `if [ -n "$(git rev-list origin/main..$name)" ]`, so a chat with no commits (a research or grilling chat that learned something) posts nothing. A chat not started in an `issue-<n>-*` pane has no backstop at all (the script is the issue pane's exit step; **Judgement** that main-folder chats are therefore uncovered).

### 4. Destination rule

Grounded in: `AGENTS.md` (Issue order: filing an issue = work that won't finish here; a new ask mid-issue goes in if the issue needs it; the 🔔 tray for problems found along the way), `yaarjoy-navi-issue-file` (search first; one change per issue; reopen rules), `issue-tracker.md` (Sub-issue when more than about 6 Done-when boxes; GitHub allows 100 sub-issues per parent and 8 levels, docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues, **Search-only**), and the mattpocock rule that the tracker holds each decision once.

| Situation | Destination | Why | Tag |
|---|---|---|---|
| Chat on issue #n stops before done (exit, `/clear` to another issue, switch) | **Stopped at comment on #n** (extend the existing one). One self-contained comment; heading keeps the literal "Stopped at" | #579 decision 1; the Building step reads "the last Stopped at comment"; the backstop's `test("Stopped at")` would double-post under a new heading | Judgement, on Verified code |
| Chat touched an existing issue #m (not its own) and holds news a later chat needs: it is settled, new evidence, a decision | **Comment on #m**, laid out by the Formatting code, once per chat (a repeat edits it) | Failure comment is already "once per chat, repeat updates" | Judgement |
| New topic, planned work, will not finish here | **New issue** by `yaarjoy-navi-issue-file`; its search-first branches decide comment versus reopen versus new. Body carries Why, Found so far, Done when with Check line, Open for the job seeker (companion note) | `AGENTS.md`, Filing an issue | Verified rule, Judgement on body |
| Problem seen along the way, no one asked for it | **Not a hand-off**: 🔔 side note to the catch tray; the job seeker presses File | Catch tray design (#413): the job seeker decides what becomes an issue | Verified rule |
| Piece of a work too big for one PR, from the chat's own issue | **Sub-issue** (`--parent`), with a Stopped at on the parent only if the parent's chat also stops | `issue-tracker.md`, Sub-issue (#460) | Verified rule |
| Durable fact the repo should keep: a decision, a reason, a spec, research | **A file in the repo** (ADR, spec, `docs/research/`), shipped by PR; the issue comment gives a one-line pointer | Wayfinder/mattpocock "decision lives in one place"; navigator already keeps `docs/adr`, `docs/specs`, `docs/research` | Judgement |
| Chat's work fully merged and the change map is posted | **Nothing**: the change map is the hand-off | `yaarjoy-navi-issue-start`, Closing it | Verified rule |
| Only "how Claude runs the work" (model, window, tool) | **Rewrite comment** of that issue, not a hand-off | `issue-tracker.md` (#257) | Verified rule |
| Target issue is closed as not planned and the chat revives it | **Reopen and comment** (filing skill) | Filing skill | Verified rule |
| Target issue is closed as completed | **New issue** with `Related: #n` | Filing skill | Verified rule |
| A file is the artifact because a tool needs it (a draft Resume PDF, a Lavish page) | **That file** in its own place, linked from the issue comment | Not a hand-off file; part of the work | Judgement |
| Temp file in `/tmp` | **Never the only copy**; it is allowed as scratch the comment replaces | CLAUDE.md "Machine gotchas": VM only; `/tmp` gone on rebuild (**Unverified** that the VM's `/tmp` is cleared on reboot; not checked) | Judgement |

Decision order Claude can follow in one pass: (1) already merged and mapped? nothing. (2) Is it a durable artifact? file plus pointer. (3) Does an open issue own it (own issue or one touched)? comment. (4) Is it a problem not asked for? tray. (5) Is it planned work that will not finish here? new issue (filing skill's search first). The default for a chat on an issue is the Stopped at comment. **Judgement**.

No reversal: #579 chose a comment, not a progress file; this extends it. Writing a progress file *in the branch* for continuity would reverse #579 decision 1 and must go through the look-back rule (`~/.claude/rules/look-back.md`). **Judgement**.

### 5. Why not follow the harness post's progress file, and what navigator adds

The harness post's setting is one agent in a loop over one repo; the reader is the next agent only. Navigator has two readers, and one of them reads on a phone and answers questions. **Judgement**: the comment keeps the harness post's contents (what is done, state, next step, a check to run first) and adds the two things the post does not need: a section for the job seeker's decisions, and a pointer-only discipline so a skimming reader does not meet two copies of the body. The harness post also warns against a half-done, undocumented state; the existing rule (push, draft PR) is that same "clean state", in git.

Anthropic's "pick up by running a basic check first" (harness post, "Getting up to speed") maps to the companion note's **Still needed?** command, and to #606's/#579's rule that the next chat reads the draft PR and last comment first. **Judgement**.

### 6. Recommendation: `yaarjoy-navi-handoff`

**Judgement** throughout; each point is a proposal for the job seeker, not a decision.

**Triggers** (the skill description should list them):

| Trigger | Fires how |
|---|---|
| The job seeker says "hand off", "stopping here", "continue later", "write this up for the next chat" | Claude loads the skill |
| A chat on an issue is about to stop with work not merged (before `/exit`, when switching issue after `/clear`) | Claude loads the skill (replaces the prose in the Building step and After a /clear) |
| A chat that is not on an issue ends with something a later chat needs | Claude loads the skill; destination rule picks new issue or comment |
| `/exit` with no note | Existing backstop keeps posting its stub (unchanged, still the net) |

**What it does, in order**: (1) run the decision order in section 4; (2) when the destination is an issue, read it first (`gh-app gh issue view <n> --comments`) and the draft PR, so the note is only new facts; (3) call `yaarjoy-navi-issue-file` for any new issue, never restating its branches; (4) write the comment or body from the template below; (5) post questions that outlive the chat as a choice (box, marker, `you-next`), plain questions as one list in the Stopped at; (6) check the post on GitHub and say in chat which issue, with the link and the one line the job seeker needs.

**Comment template** (Stopped at, on the chat's own or a touched issue). The first line keeps the literal bold **Stopped at** so the backstop's check still passes:

````
**Stopped at** (2026-10-27 ~14:30 IST) · chat on #n

**State** One line: where the work stands, in plain words.

| | |
|---|---|
| Done | <what, with PR or commit link> |
| Not done | <what, one line each> |
| Where | Branch `issue-n-slug` · draft PR #p · last commit <id> |
| First check | `<command>`: prints `<text>` while the problem exists |
| Next step | <the one action, a verb first> |

<details><summary>Found so far (Claude, 2026-10-27)</summary>

| | |
|---|---|
| Seen | <command and the lines of output that matter, dated> |
| Checked | <what was read or run and what it showed> |
| Not checked | <marked unverified> |
| Suspected cause (unconfirmed) | <one line> |

</details>

> [!IMPORTANT]
> @codeapplied needs you for:
> - <a question only the job seeker can answer, with options and Claude's pick>

**Claude can settle:** <facts a tool can check, and which command>

**Suggested skills** `yaarjoy-navi-issue-start`, `<other>`

**Links** Body and Decisions: this issue · Related: #m (how it connects)
````

Rules for the comment: the `[!IMPORTANT]` box and the line above it appear only when something is the job seeker's; with a choice that outlives the chat it carries the `<!-- choice ... -->` marker. A section with nothing to say is left out (the Formatting code's "only when they carry something"). Decisions already in the body are linked, not repeated. Secrets redacted. The whole stays one comment (GitHub limits a comment to 65,536 characters, github.com/orgs/community/discussions/27190, 2020, **Search-only**; far above what this needs).

**Body template** (new issue, from a chat that holds the evidence): the companion note's body (Why, **Found so far** fold, Done when with the Check line, **Open for the job seeker**, Not included, Links), with one added line in Why: `Caught in the chat on #n (date)`, and Found so far's **Still needed?** row. No **Stopped at** heading (nothing has stopped).

**What it reuses and what it replaces**

| Existing piece | Fate |
|---|---|
| **Stopped at** comment | Kept; the skill becomes its template and gives it the Open-for-job-seeker and First-check parts it lacks (compare #417) |
| `/exit` backstop in `issue-window.sh` | Kept unchanged as the net. Optional: also post when the branch has no commits ahead of `origin/main` but the chat held news (needs the chat's state, so not the script's job) |
| Prose in `yaarjoy-navi-issue-start` (Building, After a /clear) and `~/.claude/skills/yaarjoy-git` line 48 | Shrink to one line each pointing at the skill (a navigator PR and a claude-config PR; `~/.claude` skills change only by a reviewed claude-config PR, `~/.claude/rules/safe-execution.md`) |
| `yaarjoy-navi-issue-file` | Called, not duplicated; the skill supplies the body shape |
| Catch tray File helper | Unchanged; the companion note's wider `seen` field is the matching change for tray-filed issues. Hand-off does not file tray catches |
| mattpocock `handoff` / `claude-handoff` | Not used for navigator. Its principles are kept (pointers, no duplicates, suggested skills, redact). `claude-handoff`'s background launch has no navigator equivalent; chats open as issue panes by `issue-window.sh open` |
| Issue map | A new skill is a VM part: `bun scripts/vm-anatomy.ts --write` and `docs/issue-anatomy.md` updated in the same PR (`AGENTS.md`, The issue map, The VM map) |

**Open decisions for the job seeker** (for the grilling session; each with options, Claude's pick marked)

| # | Question | Options | Pick |
|---|---|---|---|
| 1 | When does a hand-off happen? | A. Only when you say so. B. Claude writes one by itself whenever a chat on an issue stops with work not merged (before `/exit`, on `/clear` to another issue). C. Both: Claude proposes it in the last reply, you say yes | C: B keeps the net you already have (#579) but writes without asking; A leaves chats that end suddenly with nothing but the stub |
| 2 | May Claude post to an issue it only touched (not its own) without asking? | A. Yes, once per chat, like a Failure comment. B. Ask first each time | A for facts (settled, evidence); B for a decision, since a post on someone else's issue is a lasting record |
| 3 | Questions for you: where do they go? | A. Always the `[!IMPORTANT]` box with a choice marker and `you-next`. B. Box only; marker only when the answer must outlive the chat. C. Plain list in the comment | B: the marker also moves the issue to `you-next` and makes `choices.ts` watch it, which is heavy for a one-word question |
| 4 | A chat on no issue that learned something: new issue or the tray? | A. Always a new issue. B. A 🔔 side note first; issue only if planned work. | B: matches "problems found along the way go to the tray" |
| 5 | How long may a Stopped at be? | A. Short (a phone screen, links only). B. As long as needed, the fold holds the rest | B: the fold is already how the Formatting code hides detail from a skimmer |
| 6 | Should the backstop also cover chats with no commits and chats outside issue panes? | A. No, keep as is. B. Yes: a Stop-hook check that the chat left a note when it ends with news | A now; the count (1 note in 400 issues) is too small to design from; revisit after more samples |
| 7 | Should the first thing a picking-up chat does be the "First check" command and then say in one line whether the problem still exists (the companion note's pickup check)? | A. Yes, in `yaarjoy-navi-issue-start` Building. B. No | A: Anthropic's harness post does this (verified), and it is where a settled issue shows up |
| 8 | Suggested skills line: names or description only? | A. Names. B. Names plus a reason each | A |
| 9 | Do you want the hand-off in a file when it is long, on top of the comment? | A. No: comment only. B. Yes: a `docs/research` or spec file for large findings, comment links it | B, for findings only, never for state |
| 10 | Naming: `yaarjoy-navi-handoff`, or fold into `yaarjoy-navi-issue-file`? | A. New skill. B. Section inside the filing skill | A: the filing skill is about new issues; this adds comments and stops |

## Limits of this research

- No source found documenting a hand-off-to-issue-comment feature from Anthropic, GitHub, or OpenAI. The pattern here is built from #579, the triage/wayfinder skills' use of the tracker as memory, and the harness post's progress-file idea (all Verified individually); their combination is **Judgement**.
- Copilot claims (comments after assignment, `@copilot` on PRs, session logs) come from search excerpts only.
- The Codex pages fetched showed no hand-off mechanism beyond `AGENTS.md`, `codex resume`, `codex cloud` and cloud follow-ups. I did not infer one.
- The Stopped at count is from one query (400 of 406 issues); whether `gh issue list --json comments` returns every comment on each issue was not checked.
- Whether the `/exit` backstop ever fired was not checked (its pane output is not a file I read).
- Whether the VM's `/tmp` survives a reboot was not checked.
- `git fetch origin main` was not run (plain git fetch returns 403 here); the worktree came from the local `origin/main` ref, tip `c671f18`.
- Nothing was written to GitHub, the board or `~/.claude`.
