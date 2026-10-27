# Research: filing an issue for the job seeker and for a later cold agent

Read on 2026-10-27. Context: the catch-tray File helper and Claude chats file issues that a later chat, with no memory of the original, must pick up, verify, and ask the job seeker only the decisions that are theirs. A second question was added mid-research: how a later chat tells that an old issue has been settled by other work.

Confidence tags (as in `docs/research/pr-review-reporting.md`): **Verified** (page fetched or read, claim is on it), **Search-only** (seen in a search excerpt only), **Judgement** (synthesis for navigator), **Unverified** (no primary source found).

## Questions

1. What should an issue carry so a cold agent can start without re-investigating?
2. How do you separate "decided" from "the job seeker's to decide"?
3. What does the catch-tray File helper lose today?
4. What body shape fits navigator's Formatting code, and how does the helper get the evidence?
5. How does a later chat detect that an issue was settled by other work (issues B, C, D changed the area), and where does that check fit in navigator's flow?

## Findings

### 1. What primary sources say a task or issue should carry

| Source | Recommends | Tag |
|---|---|---|
| GitHub Docs, "Best practices for using GitHub Copilot to work on tasks" (docs.github.com/en/copilot/how-tos/agents/copilot-coding-agent/best-practices-for-using-copilot-to-work-on-tasks, read 2026-10-27) | An ideal task has: a clear description of the problem, complete acceptance criteria ("for example, should there be unit tests?"), directions on which files to change. Think of the issue "as a prompt". The agent can search the code, so exact paths are often not needed. Tasks with ambiguous requirements or open-ended work are poor fits | Verified (search excerpts of the page and its mirrors) |
| Anthropic, Claude Code best practices (code.claude.com/docs/en/best-practices, read 2026-10-27) | "Name the file, describe the symptom, and say what 'fixed' looks like up front." Example: "users report login fails after the session times out. look at token refresh in src/auth/, write a failing test that reproduces it, then fix it". "Give Claude a check to run": a pass/fail check (test, build exit code, linter, diff against a fixture); "ask Claude for evidence: the command it ran and its output". Unattended runs need: what done looks like, a way to check, what it may touch, what stops it, who signs off | Verified |
| Same page, "Keep CLAUDE.md short" | Write down only what the repo does not show: how to confirm work, places where code is misleading, decisions that are not in the repo | Verified |
| OpenAI Codex, Best practices (developers.openai.com/codex/learn/best-practices, read 2026-10-27) | Four parts to a prompt: Goal, Context (files, docs, errors), Constraints, Done when ("such as tests"). Prompting page: "names the behavior you want, points to the relevant code or reproduction steps, preserves important constraints, and says how to verify the change" | Search-only (excerpts) |
| Anthropic, "Effective context engineering for AI agents" (anthropic.com/engineering/effective-context-engineering-for-ai-agents, 2025-09-29, read 2026-10-27) | The smallest set of high-signal tokens; keep lightweight identifiers (paths, links) and load data just in time; structured notes outside the chat that a later context reads back; compaction keeps "unresolved bugs" and decisions | Verified |
| mattpocock-skills 1.3.1, `triage/AGENT-BRIEF.md` (read as source in `~/.claude/plugins/cache/mattpocock/`) | A brief is the contract: Category, Summary, Current behavior, Desired behavior, Key interfaces, testable Acceptance criteria, Out of scope. Prefer behaviour over file paths and line numbers because they go stale | Verified (source) |
| Same, `triage/SKILL.md`, step 3 "Verify the claim" | Before grilling, reproduce the bug from the reporter's steps; "A confirmed verification makes a much stronger agent brief"; a failed reproduction or too little detail is a `needs-info` signal. Redundancy check: search for an existing implementation by concept and report where you looked | Verified (source) |
| Same, `needs-info` template | Two lists: "What we've established so far" and "What we still need from you". "Questions must be specific and actionable" | Verified (source) |
| Same, `to-tickets/SKILL.md` | Ticket = what to build, blocked-by edges, acceptance criteria; avoid file paths and snippets because they go stale (exception: a decision-bearing snippet from a prototype) | Verified (source) |
| Claude Code GitHub Actions (code.claude.com/docs/en/github-actions, read 2026-10-27) | Cost advice: "Write specific `@claude` requests", "Use issue templates to provide context up front". `@claude` in an issue or its body starts a run that reads the issue | Verified |
| GitHub Docs, issue forms syntax (docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms, read 2026-10-27) | Forms hold typed fields (`textarea`, `dropdown`, `checkboxes`, `upload`) with `validations.required`; their own bug example has what happened / expected / steps to reproduce / logs. Forms are for a human filling a web page, not for a bot calling `gh issue create` | Verified |

Reading across these: the vendors agree on four items (problem, evidence or reproduction, a done-test that can run, scope limits). Files and paths are the one contested item: GitHub says hint at files, Matt Pocock says avoid paths because they go stale, Anthropic's example names a directory. **Judgement**: name the topic and one anchor (a file or command seen today, dated), not a plan of edits.

Not found in any first-party source read: a field for "suspected cause" or "proposed fix". The sources talk about the symptom and the done-test. **Unverified** that a vendor recommends a suspected-cause field; **Judgement** that it helps a cold agent if marked as unconfirmed, because the Triage skill insists on reproducing the claim first, and an unmarked cause would anchor the agent.

### 2. Decided versus the job seeker's to decide

- Triage's `needs-info` template is the closest primary pattern: two lists, "established so far" and "still need from you", questions "specific and actionable" (source above).
- navigator already has the container: a **Decisions** part after the start check, and the `[!IMPORTANT]` box tagging `@codeapplied` for a choice, with options, a rule and a marker (`docs/agents/issue-tracker.md`, Formatting code and Asking the job seeker to choose). The start check says to put to the job seeker only decisions that change what they get, pay or risk (`yaarjoy-navi-issue-start`, Start check).
- **Judgement**: a filed issue with no start check has no Decisions yet. The agent needs to know which of its open questions are the job seeker's. A one-line split inside the body is enough: `Open for the job seeker:` (a question only they can answer) versus `Claude can settle:` (a fact a tool can check). This follows the user's own rule "Verify before you ask" in `CLAUDE.md`.

### 3. What the File helper loses today

From `plugins/catch-tray/hooks/tray.ts`, `helperPrompt` (about line 338, read 2026-10-27):

| Passed to the helper | Limit |
|---|---|
| topic | 120 characters |
| the side note's sentence | 300 characters |
| the suggestion | 200 characters |
| the job seeker's note | 500 characters |
| where it was caught | `the chat working on #n` or `the main chat`, from the folder name only (`chatOf`) |

The helper is told "Write only what the catch says, and mark anything else unverified." So by design it cannot add a command, an error text, a file, what was already checked, or the date. A cold agent that reads the filed issue gets a sentence and a tip.

Evidence from real issues (read via `gh-app gh issue view`, 2026-10-27): the bodies of #603, #559 and #528 read as complete (Why with quotes, Done when, Decisions, Not included, Links). Those are bodies rewritten at a start check, so they show the target shape, not what the helper first filed; the original helper-filed bodies could not be read this session (no issue's edit history was fetched). **Unverified** what the helper's first body looked like. #603 does show the surviving trace of the catch: "Caught in the chat working on #448 (2026-10-24)", with the sentence quoted.

Form of a good body today: #658 carries a dated quote, the symptom with the two code lines where it happens (`tab-name.ts` lines 63 and 108), a screenshot, Done when ending in `Check: bun test ...`, a Decisions table, a sources table in a NOTE box, Not included and Links. That is the evidence-rich version a cold agent can start from; the helper cannot produce it from 300 characters.

Check-line coverage: the coordinator counted that 41 of 44 open issues have no literal `Check:` text (main chat, 2026-10-27; not recounted here). `docs/agents/issue-tracker.md` requires a Check line on every issue since #527 and the start check adds it "on any issue started, older ones included", so the gap is mostly issues not yet started.

### 4. A body shape inside the Formatting code

The Formatting code allows three parts (Why, Done when, Links) plus Not included, Decisions, Result "only when they carry something" (`issue-tracker.md`). Proposed addition: one more optional part, **Found so far**, placed after Why. It is the cold agent's starting evidence and also what the skimming job seeker can ignore, so it is a fold.

Why a new part and not more text in Why: Why is "the job seeker's ask quoted, then one line of the problem" (`issue-tracker.md`), read first on a phone. Evidence in Why would push the recall line off the screen. A `<details>` fold is already the code's way to hide material "read in full by Claude".

Parts and who they serve:

| Part | Job seeker | Cold agent | Source for the item |
|---|---|---|---|
| Why | recall: quote and one line | the ask in their words | existing code; Anthropic "describe the symptom" |
| Found so far (fold, new) | skips | the evidence and what was checked | Anthropic "name the file, describe the symptom"; Triage "verify the claim"; context-engineering "unresolved bugs" and just-in-time references |
| Done when | reads the boxes | testable criteria; last box the Check line | Copilot docs "acceptance criteria"; Anthropic "give Claude a check to run"; existing #527 |
| Decisions | what was settled | do not re-ask | existing |
| Open for the job seeker | what is theirs to answer | ask only these | Triage `needs-info` "what we still need from you" |
| Not included | scope | scope | Triage "Out of scope"; Copilot "well-scoped" |
| Links | related issues | related issues | existing |

Contents of **Found so far** (a table, one row each, per the Formatting code's "facts in tables"):

| Row | Holds | Mark |
|---|---|---|
| Seen | the symptom in one line, with date and where (chat, issue, file); the error text or command output verbatim, trimmed to the lines that matter | Verified in the chat |
| Checked | what was already looked at and what it showed ("`grep` for X in Y found nothing", "`#B` open, does not cover it") | Verified |
| Suspected cause | one line | `unconfirmed` |
| Proposed fix | one line, behaviour not edits | `unconfirmed` |
| Still needed? | a command the later chat runs first; expected output while the problem exists | see section 6 |

Example (not final):

```
**Why** "<job seeker's words, dated>" One line of the problem.

<details><summary>Found so far (Claude, 2026-10-27)</summary>

| | |
|---|---|
| Seen | `<command>` printed `<error>` in the chat on #n |
| Checked | read `<file>` lines a-b: <what it showed>; open issues searched: none match |
| Suspected cause (unconfirmed) | <one line> |
| Proposed fix (unconfirmed) | <behaviour, one line> |
| Still needed? | run `<command>`: prints `<text>` while the problem exists |

</details>

**Done when**
- [ ] <testable criterion>
- [ ] Check: `<command>` passes

**Open for the job seeker**
- <a question only they can answer, with the options if any>

**Not included** <close-by issue and why it is separate>

**Links** Related: #n (how it connects)
```

Tag **Judgement**; none of these vendor pages prescribe this layout. The fold stays within what GitHub renders (`<details>` is already used per the Formatting code).

### 5. How the tray helper could get the evidence

The helper sees only what `helperPrompt` passes. Options, from least to most change:

| Option | How | Gains | Gives up |
|---|---|---|---|
| A. Wider fields | Raise the 300 and 200 limits, or add a third field `found` that the side note's author writes (the command and output seen, one line) | The writer of the note, the main chat, holds the evidence at that moment; cheapest and truthful | Longer side notes in the band; the rule in `~/.claude/rules/catch-tray.md` must teach the format |
| B. Evidence file per catch | The main chat writes the evidence to a small file (path in the side note); the helper reads it | Unlimited size | A new file to clean; the helper then reads data the chat wrote, still "data" not instruction |
| C. Helper reads the chat | Pass the transcript path to the helper so it can look back | No change to how notes are written | The helper judges from a long transcript; slow; may invent; the current design chose "write only what the catch says" on purpose (#438, `tray.ts` comment). Whether the hook is given a transcript path was not checked: **Unverified** |
| D. Helper checks facts itself | Allow the helper read-only checks (grep, `gh issue list`) before filing, writing `Checked` rows from what it ran | Evidence is verified at filing time, by tools | More helper work and time; stays inside its current "run only the commands this one filing needs" limit only if the prompt says so |

**Judgement**: A plus D. The side note carries one more field, `seen`, written by the chat that saw the problem (the same place it writes the topic and the tip). The helper turns it into the Seen row, and runs the Still-needed check once to see that it still fails, writing the result as Checked. Anything it did not run is marked unverified, as the helper prompt already requires. This keeps the rule "Verified statements only" in `~/.claude/CLAUDE.md` intact.

### 6. Stale or already-settled issues

**Scenario**: issue A was filed a month ago and never picked up; B, C and D changed the same area and A no longer needs fixing.

#### 6.1 What first-party sources recommend

| Source | What it says | Tag |
|---|---|---|
| GitHub Docs, Closing an issue (docs.github.com/en/issues/tracking-your-work-with-issues/administering-issues/closing-an-issue, read 2026-10-27) | "You can close an issue when bugs are fixed, feedback is acted on, or to show that work is not planned." The reason is chosen from a dropdown next to Close issue | Verified |
| GitHub CLI manual, `gh issue close` (cli.github.com/manual/gh_issue_close, read 2026-10-27) | `--reason {completed\|not planned\|duplicate}`, `--duplicate-of <issue>`, `--comment` | Search-only |
| GitHub Docs, keywords (docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/using-keywords-in-issues-and-pull-requests) | `Closes #n` in a PR closes the issue on merge into the default branch; "Duplicate of #n" marks a duplicate | Search-only |
| GitHub Docs, linking a PR to an issue | The link closes the issue only for a PR into the default branch. An issue settled by a PR that did not name it is not closed | Search-only |
| `actions/stale` README (github.com/actions/stale, read 2026-10-27) | Marks an issue stale after 60 days of no activity by default, comments, closes 7 days later with default reason `not_planned`; activity resets the timer; exempt labels, milestones, assignees. Based on time idle, not on whether the problem is gone | Verified |
| Triage skill (mattpocock-skills 1.3.1) | Redundancy check at triage: "search for an existing implementation of the requested behavior by domain concept (not just the request's wording), and report where you looked. If found, it's an already-implemented `wontfix`"; point to where it lives; no `.out-of-scope` entry for built things | Verified (source) |
| Anthropic best practices | The evidence-of-done is a command with output, not a claim | Verified |
| GitHub Docs: a "superseded" or "settled by" close reason | Not found. GitHub offers `completed`, `not planned`, `duplicate` only (as read above). Closing as `not planned` with a comment naming the settling issue, or `completed` when the work was done elsewhere, are both used | Unverified that any source ranks them |

Pattern across the sources: time-based sweeps (`actions/stale`) close by silence; the Triage skill closes by testing the claim against the code. The scenario here needs the second kind. A time-based close would drop real unfixed problems and would not tell the job seeker that B settled it.

#### 6.2 What the issue must carry for a cheap "still needed?" test

From the sources and section 3:

| Carry | Why | Today |
|---|---|---|
| A runnable test that fails while the problem exists (or a grep or command whose output differs after the fix) | Triage "reproduce it from the reporter's steps"; Anthropic "a check to run" | The Check line is the *done* test; it passes after the fix. Before the fix it should fail, but the line is not required to show that, and 41 of 44 open issues lack it (main chat count) |
| The evidence seen at filing, dated | Lets a later chat compare "then" with "now" without guessing | Not required; the helper cannot write it (section 3) |
| The anchors: files, commands or topics named | Lets a cheap search find later issues and PRs on the same area | Links lists related issues only; `change-map.ts` already lists the files a closing issue changed |
| Filing date | Age is the cue to run the test | GitHub keeps it |

#### 6.3 Where the check fits in navigator's flow

Facts checked by the main chat on 2026-10-27: none of `AGENTS.md`, `issue-tracker.md`, `issue-anatomy.md`, the two issue skills, `whats-waiting.md` or `change-map.ts` has a "still needed?" step. I confirmed in this session that `change-map.ts` lists a closing issue's PRs, files and issues opened after it (header comment, read 2026-10-27), and that `whats-waiting.md` has a stale rule for Applications (`stale_prospect`) but I saw no stale rule for issues (grep of "stale" found only line 90). 35 issues are closed as not planned; #552 shows the existing form of a drop: `Dropped: "<job seeker's words>" (job seeker, 2026-10-25, at its start check)` (read 2026-10-27).

| Place | What it does | Gains | Gives up |
|---|---|---|---|
| 1. At pickup, before the plan (`yaarjoy-navi-issue-start`, Start check, line 1 of both paths) | Run the issue's still-needed command; search closed and open issues and merged PRs on its files and topic since the filing date; `git log` on its anchor files. If settled: show the job seeker "settled by #B, here is the output", and on their yes close with a comment (`Dropped: ... at its start check` form, #552) | Catches every case before work starts; costs one command and one search, at a point that already asks for the look-back trace (`~/.claude/rules/look-back.md`) | Only catches issues someone starts; settled issues stay in the list and clutter the board until then |
| 2. At another issue's close (the change-map step, `yaarjoy-navi-issue-start`, Closing it) | `change-map.ts` already knows the files changed; add a line "open issues that name these files or this topic: may be settled by #B", listed in chat, no auto-close | Finds the settled issue at the moment of cause, while the closing chat holds the knowledge; closes the scenario cheaply | Needs the issue to name its anchors; a text match gives false hits ("a shared word alone is no link", `yaarjoy-navi-issue-file`); more output on every close |
| 3. A periodic sweep (`whats-waiting`) | For issues open more than N days with no activity, list them with the still-needed command's result and "closed since: #B, #C, #D on the same files" | Cleans the list without anyone starting the issue; the job seeker sees it in their daily check | Runs commands for many issues; a time cutoff alone is the `actions/stale` problem; N is a guess (`actions/stale` default 60 days is its own, not a rule for navigator) |
| 4. A GitHub workflow (`actions/stale` style) | Mark stale by days idle, comment, close `not_planned` | No Claude time | Closes by silence not by evidence; wrong for a one-person tracker where nothing gets commented by others. Not recommended |

#### 6.4 Recommendation for this case

**Judgement**, in order of cost:

1. **Pickup check, always (place 1).** In the Start check, before "what you read the issue as asking", add one line: run the issue's still-needed command (the Found so far row, or its Check line run against today's code), then list issues and PRs closed since the filing date that touch the issue's anchors. Settled: stop, show the output and the settling issue, ask the job seeker to close it. Not settled: carry on and note "still needed, checked <date>" in the plan line. The job seeker's yes is needed before the close; the 35 not-planned closes show this is already their call.
2. **Close-time hint (place 2), small.** Add to the change-map step one read-only line: open issues whose body names a file the PR changed, as "may be settled by #B". No auto-close. The data is already in `change-map.ts`.
3. **Sweep (place 3), later.** Add to `whats-waiting` an "old issues" bucket (open for more than 30 days, no activity), each with the closed-since list; only if 1 and 2 leave stale issues behind. Whether 30 days fits the tracker is **Unverified**; the open-issue ages were not measured this session.
4. **Make the test cheap at filing.** Add the "Still needed?" row to Found so far (section 4) and require it to be a command that *fails now*: the Check line then doubles as the settle test, and the helper (option D in section 5) runs it once at filing.
5. **How to close.** Closed as `completed` when another issue did the work; comment `Settled by #B (output of <command> on <date>)`. `not planned` is reserved for the job seeker dropping it (#552 form), so the two meanings stay separate in the 35 existing not-planned closes. This split is **Judgement**: GitHub offers the reasons but no source ranks them.

What this does not fix: issues filed without a runnable test (the 41 of 44). For those the pickup check falls back to the search and `git log` only, and says "no command to run".

## Recommendation summary

- Add an optional **Found so far** fold to the Formatting code (Seen, Checked, Suspected cause and Proposed fix both marked unconfirmed, Still needed? command), plus **Open for the job seeker** for questions only they can answer.
- Widen the catch-tray side note by one field (`seen`) and let the helper run the still-needed command once at filing (options A and D).
- Add the pickup check to the Start check, the close-time hint to the change-map step, and the `whats-waiting` bucket only if needed.
- Each of these changes a rule or skill, so each is the job seeker's decision and a separate issue (`yaarjoy-navi-issue-file`, one change per issue); the issue map `docs/issue-anatomy.md` is updated with any of them (#497).

## Limits of this research

- `git fetch origin main` returned 403 in this session; the worktree was created from the local `origin/main` ref, whose tip was `a834178`.
- The Copilot, Codex and GitHub CLI claims come from search excerpts (marked Search-only); the Claude Code, context-engineering, issue-forms, `actions/stale` and GitHub "Closing an issue" pages were fetched. The Copilot "Best practices" page was seen in several mirrors with the same text; the fetch of the first URL returned 404, so the URL cited is the one the search returned.
- Original helper-filed issue bodies were not found; only rewritten bodies were read.
- Whether the tray's hook receives a transcript path was not checked.
- No source on a "superseded" close reason was found.
