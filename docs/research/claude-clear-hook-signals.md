# Claude Code `/clear`: which hook signals fire, and whether a hook can rename the chat

For navigator #658 (a tmux tab keeps an old issue's name after `/clear`). Written 2026-10-27. All "seen" dates are **2026-10-27** unless stated. Tags: **[P]** primary source (Claude Code docs, changelog, anthropics/claude-code issues, tmux man page on this VM), **[O]** observed on this VM today, **[U]** unverified.

Sources used:
- Hooks reference: https://code.claude.com/docs/en/hooks.md (fetched 2026-10-27, 282,618 bytes; line numbers below refer to that copy)
- Commands: https://code.claude.com/docs/en/commands.md; Sessions: https://code.claude.com/docs/en/sessions.md (both 2026-10-27)
- Changelog: https://raw.githubusercontent.com/anthropics/claude-code/main/CHANGELOG.md (2026-10-27; newest entry 2.1.310)
- tmux 3.4 man page on navigator-vm (`man tmux`, `tmux -V` = 3.4, 2026-10-27)

---

## 1. Hook events on `/clear`

| Finding | Source |
|---|---|
| SessionStart `source` values: `startup`, `resume`, `clear` (after `/clear`), `compact`, and a fifth, `fork` (`--fork-session`, `/fork`, `/branch`, moving a conversation to the background). The matcher table lists the same five. [P] | hooks.md, "SessionStart" matcher table and "SessionStart input" table (lines ~294, 1240-1262) |
| SessionEnd `reason` values: `clear` ("Session cleared with `/clear` command"), `resume` (switch via interactive `/resume`), `logout`, `prompt_input_exit`, `other`. `bypass_permissions_disabled` was removed in v2.1.234. [P] | hooks.md, "SessionEnd" (lines ~3545-3556) |
| SessionEnd hooks have a default 1.5 s budget, and it applies on exit, on `/clear` and on interactive `/resume`. Raise it with a per-hook `timeout` (budget rises to match, up to 60 s) or `CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS`. [P] | hooks.md, SessionEnd (line ~3576) |
| SessionStart input fields: the common fields (`session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`) plus `source`, optional `model` ("can be omitted, for example after `/clear`"), optional `agent_type`, optional `session_title` (the custom title, present when one is set: `--name`, `/rename`, a hook's `sessionTitle`, SDK `renameSession()`). A generated (AI) title is not a custom title and does not appear in `session_title`. [P] | hooks.md, "SessionStart input" (lines ~1258-1268) |
| SessionEnd input: common fields plus `reason`. [P] | hooks.md, "SessionEnd input" |
| **Order on `/clear`**: the docs name SessionEnd(`clear`) and SessionStart(`clear`) but do not state their order in one sentence. The lifecycle diagram puts SessionEnd after the turn loop and SessionStart before it. Issue #6428 (opened 2025-08-24) expected "SessionEnd and then SessionStart in succession". Treat "SessionEnd then SessionStart" as the expected order, not a quoted guarantee. [U] | hooks.md line 27 (diagram alt text); https://github.com/anthropics/claude-code/issues/6428 |
| **New `session_id` after `/clear`**: yes by evidence, not by one doc sentence. The `/clear` doc says it starts a new conversation and "Claude Code saves the previous session" for `/resume`. Issue #59237 (2026-05-14) describes the new session as having "new sessionId, `parentUuid:null`, `SessionStart:clear` hook" and a new transcript JSONL named by the new UUID. Issue #53037 (2026-04-24, v2.1.119, Windows) shows a new transcript UUID after `/clear` and the `SessionStart:clear` hook printing the new id. `transcript_path` follows the new session's file (transcript files are named `<session-uuid>.jsonl`, per the example path in the hooks reference). [P, issues are user reports, not docs] | sessions.md line 223; issues #59237, #53037 |
| Gap in Claude Code itself (closed issue #53037, 2026-04-24, closed 2026-06-03): `~/.claude/sessions/<PID>.json` kept the old `sessionId` after `/clear`; only `updatedAt` changed. Do not read the PID file to learn the current session id (state after the fix: unverified). [P, issue] | https://github.com/anthropics/claude-code/issues/53037 |
| **`UserPromptSubmit` / `Stop` for `/clear` itself**: the docs do not say. UserPromptSubmit receives a typed skill or custom command line "as you typed it" (hooks.md line ~1509), and a separate `UserPromptExpansion` event fires "when a user-typed command expands into a prompt". `/clear` is a built-in command (commands.md line 70), not a skill that expands into a prompt, so neither is documented to fire. No source states it either way. [U] Test needed: log all hook events across a `/clear`. | hooks.md lines 36, 1509; commands.md line 70 |
| `/clear [name]` (since the changelog entry "Fixed `/clear <name>` not labeling the cleared session for `/resume`", changelog line 5930): the name labels the **previous** conversation; the new session "then starts unnamed". With no argument, the new session keeps a name set with `--name` or `/rename`, but not an AI-generated title. [P] | commands.md line 70; sessions.md line 223 |
| SessionStart hooks run in the background on `/clear`: "If you run `/clear` or switch to another conversation while background hooks are still running, nothing they return applies to the session." [P] | hooks.md line ~1250 |
| VS Code extension: issue #26794 (2026-02-19, closed 2026-03-19) reported `/clear` delivering `source: "startup"` instead of `"clear"` there. Closed; fixed or not in today's build: unverified. Navigator runs the terminal CLI in tmux, so this does not apply directly. [P, issue] | https://github.com/anthropics/claude-code/issues/26794 |

---

## 2. Can a hook rename the chat on a `/clear` start?

**No, for SessionStart. The docs say so in one line.**

| Finding | Source |
|---|---|
| `hookSpecificOutput.sessionTitle` from SessionStart "sets the session title, with the same effect as `/rename`. **Applies when `source` is `"startup"`, `"resume"`, or `"fork"`**". `clear` and `compact` are not in the list. [P] | hooks.md, "SessionStart decision control" (line 1303) |
| Issue #67389 (2026-06-11, closed 2026-07-31 by the stale bot, "inactive for too long", not by a fix): a SessionStart hook with matcher `startup\|clear` returning `sessionTitle` titles the session on startup but the title is "silently discarded" on `clear`, although the hook ran. The reporter found the source test `startup`/`resume` only in the 2.1.173 bundle. The current docs (fetched today) still list only startup, resume, fork, so the limit stands. [P] | https://github.com/anthropics/claude-code/issues/67389 |
| History: "`SessionStart` hooks can now set the session title via `hookSpecificOutput.sessionTitle` on startup and resume" (changelog, entry under 2.1.152; the entry sits at changelog line 5510). The `fork` source is in today's docs and is not in that entry. [P] | CHANGELOG.md |
| **Other way a hook can rename: `UserPromptSubmit`**. `hookSpecificOutput.sessionTitle` "sets the session title. Use to name sessions automatically based on the prompt content". Added in 2.1.94 (changelog: "Added `hookSpecificOutput.sessionTitle` to `UserPromptSubmit` hooks for setting the session title"). It runs on the first prompt after `/clear`, so the session is unnamed until then. #67389 gives the same workaround: emit it only when the input has no `session_title`, so a manual `/rename` is not overwritten (UserPromptSubmit input carrying `session_title`: not confirmed in the docs I read, [U]). [P] | hooks.md line 1529; CHANGELOG.md line 6717 (under 2.1.94); issue #67389 |
| Feature request #67386 (2026-06-11, closed 2026-07-21 stale, not implemented): "Allow hooks to set the session name (e.g. reset tab title on /clear)". It confirms `SessionStart` with matcher `clear` fires and that `terminalSequence` OSC 2 only reaches real terminals, not the VS Code tab. [P] | https://github.com/anthropics/claude-code/issues/67386 |
| Changelog: "Fixed `/clear` not resetting the terminal tab title after a conversation" (changelog line 6017, 2.1.x entry before 2.1.94 line; exact version not read). Whether this resets a tmux window name set by navigator's own tmux tooling: unverified, almost certainly not, since tmux names come from tmux, not the terminal title unless `allow-rename`/`automatic-rename` are on. [U] | CHANGELOG.md line 6017 |
| Not a rename, but relevant: SessionStart plain stdout and `additionalContext` reach Claude, not the tmux tab. A hook that must rename a tmux tab does it by side effect (runs a command), which is what `~/.config/tmux/tab-name.ts sync` already does. [P-derived] | hooks.md lines 814, 1169 |

Consequence for #658: a **SessionStart(`clear`) hook can still run a side effect** (call tmux), because it does fire on `/clear` (#67386, #59237 both observe `SessionStart:clear`). It just cannot also set Claude's own session title there. Setting Claude's title after `/clear` needs UserPromptSubmit or `/rename`.

---

## 3. tmux behaviour

| Question | Finding | Source |
|---|---|---|
| Are user options `@name` allowed on a session? | Yes. "tmux also supports user options which are prefixed with a '@'. User options may have any name ... and be set to any string." `set-option` sets a session option by default (`-w` window, `-p` pane, `-s` server), so `set-option -t <session> @name value` is a session user option. [P] | `man tmux`, OPTIONS section (man lines ~1764-1781) |
| `set-option -u` | "The -u flag unsets an option, so a session inherits the option from the global options." After `-u`, `show-options -t <session> @name` reads the global value, or nothing if no global exists (the empty-result case: unverified here). [P] | `man tmux`, set-option |
| Do session options persist for the session's life? | The man page does not state a lifetime sentence. Options are stored on the session object and survive pane/program exit by design; no expiry is documented. I did not create a test option (read-only task). Observed: 2 session options starting with `@` exist on a live session of this VM today, so session user options are in use here. [O] The persistence claim itself: [U] beyond that. | `tmux show-options -t annoys-button` (2026-10-27) |
| Does `#{pane_start_command}` stay after the program exits or is replaced? | Not stated in the man page: it lists `pane_start_command` as "Command pane started with" only. **Observed**: pane `%173` shows `start=["claude --name main; exec bash -l"]` while `pane_current_command` is `bash`, so the start command is the spawn-time string and does not follow the running program. A pane whose program has exited stays listed only with `remain-on-exit` on (man: "not destroyed when the program running in it exits", reactivated with `respawn-pane`); otherwise the pane is destroyed and has no format values at all. `respawn-pane` may set a new command: not read. [O] for the first claim, [P] for `remain-on-exit`. | `tmux list-panes -s -t annoys-button -F ...` (2026-10-27); `man tmux` lines ~2530, 2927 |
| Does `list-panes -s` cover all windows of a session? | Yes: "If -s is given, target is a session (or the current session)." With no `-s` or `-a`, only a window is listed; `-a` lists every pane on the server. The check on this VM listed the session's panes with their window index in one call. [P] [O] | `man tmux`, list-panes (man line ~1390); same command today |
| tmux version | 3.4 | `tmux -V` |

---

## 4. Known Claude Code issues touching hooks and `/clear`

All from https://github.com/anthropics/claude-code/issues, searched with `gh search issues` on 2026-10-27. Every one below is closed except #96699.

| Issue | What it says | State |
|---|---|---|
| #6428 "SessionEnd hook does not fire with /clear as documentation states" (opened 2025-08-24) | Reporter tested with `--debug` and could not make SessionEnd fire on `/clear`; SessionStart did. Closed 2026-05-28 by the stale bot, no fix recorded in the thread I read. Whether SessionEnd(`clear`) fires today: **unverified**. The docs today still list `clear` as a reason. | closed |
| #45627, #25009 | Requests for a pre-clear hook (PreClear). No such event exists in today's hooks events list (`SessionEnd` is the closest). | closed |
| #67389 | `sessionTitle` ignored for source `clear`. See section 2. | closed (stale) |
| #67386 | Request: hook sets session name on `/clear`. See section 2. | closed (stale) |
| #26794 | VS Code: `/clear` fires SessionStart as `startup`. | closed |
| #14433 | `CLAUDE_ENV_FILE` not sourced after `/clear` creates a new session. Changelog 2.1.x: "Fixed env vars from `CLAUDE_ENV_FILE` SessionStart hooks going stale after `/resume` or `/clear`" (changelog line 5922). | closed |
| #53037 | `~/.claude/sessions/<PID>.json` `sessionId` stale after `/clear`. | closed |
| #59237 | `/clear` after `/rename`: new session inherits the old custom title. Matches docs: a `/rename` or `--name` name is kept for the new session. | closed |
| #88845 (2026-08-22, closed 2026-09-14) | After `/clear` then `/rename`, then returning to the pre-clear conversation, the live-session registry keeps the name of the discarded session. | closed |
| #96699 | `SessionStart:clear` `systemMessage` not rendered after `/clear` in the default TUI renderer (shown only in ctrl+o or fullscreen). The hook runs; only display is affected. | open |

No issue found, by title search, reporting that **SessionStart fails to fire on `/clear` in the terminal CLI**. The only "does not fire" report is SessionEnd (#6428). Search terms used: "SessionStart clear hook", "/clear hook", "SessionEnd clear", "SessionEnd /clear hook not firing", "UserPromptSubmit clear". A title-only search can miss issues whose title does not contain these words. [U]

---

## 5. What stays unverified (needs a live test in one `/clear`)

1. The exact order of SessionEnd(`clear`) and SessionStart(`clear`), and whether SessionEnd(`clear`) fires at all in the current build (#6428 says not in Aug 2025; the docs say yes).
2. Whether `UserPromptSubmit`, `UserPromptExpansion` or `Stop` fire for `/clear` itself.
3. That `session_id` and `transcript_path` differ between the SessionEnd and the following SessionStart (strong evidence from issues #59237 and #53037, not a doc sentence).
4. Whether UserPromptSubmit's input carries `session_title` (the docs I read say it exists for SessionStart; not read for UserPromptSubmit).
5. Session user option lifetime in tmux (no documented lifetime), and `show-options` output after `set-option -u` on a name with no global value.
6. The exact Claude Code version of the "`/clear` not resetting the terminal tab title" fix, and its effect on tmux window names.

A cheap test: a debug hook on SessionStart, SessionEnd, UserPromptSubmit and Stop that appends `hook_event_name`, `source` or `reason`, `session_id` and `transcript_path` to a temp log, then one `/clear` and one prompt.
