---
name: yaarjoy-navi-handoff
description: Hands a chat's state to the next reader through GitHub - a Stopped at comment on the chat's own issue, facts on an issue it touched, a new issue, the catch tray, or a repo file. Use when a chat on an issue stops before the merge, before a /clear to another issue, when the job seeker says "hand off", "stopping here" or "continue later", or when a chat that is not on an issue holds news a later chat needs.
---

# Handoff

A **Handoff** (`CONTEXT.md`) is what a chat leaves for the next reader: a later Claude chat with no memory, or the job seeker on a phone. It lands on GitHub, never only in `/tmp` (#667, #668). Pointers over copies: link the body, Decisions, PR and commits, never restate them. No secrets.

## Where it goes

Take the first row that fits.

| Situation | Destination | Who decides |
|---|---|---|
| Work merged and the change map posted | nothing: the change map is the handoff | |
| The chat's own issue, stopping before the merge | **Stopped at** comment on it (below) | automatic (#579) |
| An issue the chat only touched, with news a later chat needs | comment on it, once per chat (a repeat edits it) | facts: free. A decision or a question: ask the job seeker first |
| New topic, planned work, won't finish here | new issue by `yaarjoy-navi-issue-file` (its search-first branches pick comment, reopen or new); body by the Formatting code with a **Scene** (`yaarjoy-navi-issue-file`, #891) and **Found so far** | propose it in chat, post on the job seeker's yes |
| A problem seen along the way, nobody asked | no handoff: a 🔔 side note for the catch tray | the job seeker presses File |
| A lasting decision or finding | a repo file (ADR, spec, `docs/research/`) by PR, plus a one-line pointer on the issue | |
| Only how Claude runs the work (model, window) | the issue's rewrite comment | |

A file that a tool needs (a draft Resume, a Lavish page) stays where it lives; the comment links it.

## Before writing

1. Read the target issue with its comments and the draft PR (`gh-app gh pr list --head <branch> --state open`): the note holds only what is new. Proof: `gh-app gh issue view <n> --comments` and the `gh pr list` output are in this turn; an empty PR list means no draft PR yet (say so), an error or output of another shape: stop and ask.
2. Check what you report in this turn; mark anything unchecked unverified.
3. Split the open questions: **the job seeker's** (what they get, pay or risk) and **Claude can settle** (a tool answers it: name the command).
4. Update the body's **Handover** (Stands at, Next step, Waiting on; `docs/agents/issue-tracker.md`, Formatting code, #855) to match the comment, and any **Decisions** row this chat changed (its Status, a new ID): a chat taking over cold reads the body first. Done when the Handover's Next step and the comment's say the same. Proof: `gh-app gh issue view <n> --json body --jq .body` shows the Handover's Next step line; no Handover section or an error: stop and ask.

## Stopped at comment

The heading keeps the literal bold **Stopped at**: the `/exit` backstop in `scripts/vm/issue-window.sh` posts its stub only when no comment matches `Stopped at`. Laid out by the Formatting code; leave out any part with nothing to say.

````
**Stopped at** (<date time IST>) · chat on #<n>

**State** <one line, plain words>

| | |
|---|---|
| Done | <what, with PR or commit link> |
| Not done | <one line each> |
| Where | Branch `<branch>` · draft PR #<p> · last commit <id> |
| First check | `<command>`: prints `<text>` while the problem exists |
| Next step | <the one action, verb first> |

<details><summary>Found so far (Claude, <date>)</summary>

| | |
|---|---|
| Seen | <command and the output lines that matter, dated> |
| Checked | <what was read or run, what it showed> |
| Not checked | <marked unverified> |
| Suspected cause (unconfirmed) | <one line> |

</details>

> [!IMPORTANT]
> The job seeker needs to decide (add `@codeapplied` and the choice marker only for a choice that outlives the chat):
> - <a question only they can answer, options, Claude's pick>

**Claude can settle** <facts a tool can check, and the command>

**Suggested skills** `yaarjoy-navi-issue-start`, <others>

**Links** Body and Decisions: this issue · Related: #<m> (how)
````

- The 🟪 box and its line appear only when something is the job seeker's. It tags `@codeapplied` and carries the choice marker and the `you-next` label only when the answer outlives the chat (`docs/agents/issue-tracker.md`, Asking the job seeker to choose); a one-word question stays a plain bullet.
- A chat that stops with no commits still posts one when it learned something.
- A pickup chat runs **First check** first and says in one line whether the problem still exists.

## New issue from a chat

Body by the Formatting code: **Why** (with `Caught in the chat on #<n> (<date>)`) · **Found so far** · **Done when** ending in the Check line · **Open for the job seeker** · **Not included** · **Links**. No **Stopped at** heading: nothing has stopped. Propose the title, labels and links in chat; file on the job seeker's yes.

## After posting

Check the post on GitHub: for a Stopped at or facts comment, `gh-app gh issue view <n> --comments` lists it (a Stopped at one under its `**Stopped at**` heading); for a new issue, `gh-app gh issue view <new n> --json title,url` answers; not found, or an error: stop and ask. Then say in chat which issue, the link, and the one line the job seeker needs.
