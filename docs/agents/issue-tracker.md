# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues in `codeapplied/navigator`. Use the `gh` CLI for all operations.

## Running gh on navigator-vm

Run every `gh` command below as `/home/joy/.local/bin/gh-app gh <args>`: the full path, which hands the command to the real tool, run as `navi-keys`, the only account that can read the GitHub App's key (`docs/vm-setup.md`, "The keys account" and "GitHub App and `gh-app`", #337). Plain `gh` fails here: its key doesn't reach `navigator`, and elsewhere it acts as the job seeker instead of the bot (#162).

- `gh-app` sets the repo to `codeapplied/navigator`; for another of the job seeker's repos, add `-R codeapplied/<repo>` after the subcommand.
- The board (GitHub Projects) is out of the app's reach: read and place issues on it with `/home/joy/.local/bin/gh-project` (`docs/vm-setup.md`, "Board key and `gh-project`").
- Pass a body as one quoted `--body "..."`, line breaks included, or as `--body-file scratch/x.md`: a relative path to a file in the project checkout (symlinks resolved, outside `.git` and dot folders), up to 65536 bytes (#834). Absolute, `~` and `..` paths, `-F`, `--notes-file` and the other file-reading flags are refused, and `gh-app review` takes `--body` only.
- Write `gh api` endpoints without a leading `/` (`repos/...`).
- A number or true/false goes with `-F key=value`; `-f` sends it as text, which some endpoints refuse ("is not of type integer").
- A list of objects that each hold their own settings (a ruleset's `rules`) can't be built from fields: `gh` starts a new list item at each `rules[][parameters][...]`. Send it through `gh api --write graphql -f query='mutation { ... }'` with every value written in the query; the `main` ruleset was made with `createRepositoryRuleset` this way (#170).
- Every PR to `main` must pass the `test` check (the `main` ruleset): wait for it with `gh pr checks <n> --watch` before `gh pr merge`.

## Conventions

- **Layout of a body or comment**: every body and comment follows the Formatting code below.
- **Title**: at most 60 characters, a part name like `Parking band:` included: the task or the problem only, so a list or the board reads at a glance; the detail goes in the body (#455). Titles written before 2026-10-19 stay as they are.
- **Sub-issue**: an issue too big for one PR, or with more than about 6 Done-when boxes (Size XL), is a parent with one sub-issue per piece (#460). Link each child: `gh-app gh issue edit <child> --parent <parent>` (`--remove-parent` undoes it). The parent shows their progress. A sub-issue is only a piece of its parent: a follow-up (a security finding at close, a check a day on, a leftover) is its own issue with `Follow-up of #A` in its body, blocked-by allowed (#918). A parent can't close over an open child: `ship land` and `gh-app gh issue close` refuse, naming each child and the two ways out (close it, or `--remove-sub-issue` it and mark it `Follow-up of`); `scripts/orphan-subs.ts` lists any open issue under a closed parent.
- **Links that close a loop** (#827): `gh-app gh issue edit` with `--add-blocked-by`, `--add-blocking`, `--parent` or `--add-sub-issue` (one issue, one link per command) walks the open issues' blocked-by links and parent → sub-issue links first, and refuses a link that closes a loop, naming it (a parent can't close before its sub-issue, which GitHub's own blocked-by list leaves out; #826, cause 3). `gh api --write` to the link endpoints (REST or GraphQL) and `gh issue create --blocked-by/--blocking` are refused too. `bun scripts/issue-loops.ts` lists any loop already on the repo.
- **News for another chat** (#827): a chat that changes another chat's issue (a blocker, the scope, a merge it waits on) posts the news as a comment on that issue first, then sends `SendMessage` as a nudge holding only the comment's link. The receiver reads GitHub, never the message: a message is lost when the chat is closed, a comment is not.
- **Before setting a blocker or parent**: read the latest comments on both issues (`gh issue view <n> --comments`), since the other chat may already have posted a link or a decision that changes it (the 765/816 loop came from a missed #765 comment, 2026-11-07).
- **Create an issue**: one per change (`AGENTS.md`, Filing an issue). `gh issue create --title "..." --body "..." --label "<move>,<area>"`, labels chosen by `triage-labels.md`.
- **Read an issue**: `gh issue view <number> --comments`, filtering comments by `jq` and also fetching labels.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`. The reason says why (#669): other work settled the problem, `--reason completed` with a comment `Settled by #B: <evidence>`; the job seeker dropped it, `--reason "not planned"`. The still-needed check at pickup (`yaarjoy-navi-issue-start`, Start check) closes an issue settled by clear evidence, then tells and logs it (Act then tell, `docs/agents/decision-rights.md`, #822); evidence that only suggests it is a proposed close, done on the job seeker's yes. The change map at close comments "may be settled by #B" on open issues naming a changed file, and never closes them.
- **Failure comment** (`AGENTS.md`, A step fails): once per chat on the matching issue: date and time IST, the issue the chat was on, what failed, what it blocked, the workaround. A repeat in that chat updates that comment.

## Formatting code

An issue has two readers: a later Claude chat, which needs the full detail, and the job seeker, who skims, often on a phone. The code below lets each kind of content look different, so it is the same in every issue and they learn it (#241, agreed 2026-10-14). Facts, checks, decisions and results go in tables, one row each; prose only for the one or two lines a table can't hold.

**Colored boxes say what it means.** A GitHub alert (`> [!NOTE]` then `>` lines) colors a box; tables, links and bold render inside it.

| Box | Means |
|---|---|
| 🟦 `[!NOTE]` | background, facts, sources |
| 🟩 `[!TIP]` | Claude's recommendation, options |
| 🟪 `[!IMPORTANT]` | the job seeker's turn: tag `@codeapplied` (a GitHub notification); a choice follows Asking the job seeker to choose, below |
| 🟨 `[!WARNING]` | a risk, or something failed |
| 🟥 `[!CAUTION]` | can't be undone |

**Line-drawn tables say what kind.** Box-drawing characters in a plain code block, plain text only, at most about 40 characters wide so a phone shows them unwrapped.

```
┌─────────┐  solid: checks and results
╔═════════╗  double: decisions, settled
┌┄┄┄┄┄┄┄┄┄┐  dotted: before / after
```

A plain markdown table holds anything that needs links (issues, files, sources).

**The rest:**

- A body is three parts, each a bold label at the start of its line, not a `##` heading: **Why** (the job seeker's ask quoted, then one line of the problem) · **Done when** (task list) · **Links** (parent, related issues, sources). Three more only when they carry something: **Not included** when a close-by issue exists, **Decisions** after a start check, **Handover** once the start check is done, **Result** when closing (#456, reverses #241's six fixed headings).
- Two more parts, again only when they carry something (#668): **Found so far**, a fold holding what the filing chat saw (commands and the lines of output that matter, dated; what was checked; what was not, marked unverified; any cause or fix marked unconfirmed), so a later chat starts from it instead of redoing it; and **Open for the job seeker**, a 🟪 `[!IMPORTANT]` box tagging `@codeapplied` with what only they can decide, each option with Claude's pick. The box carries a choice marker and `you-next` only when the answer outlives the chat (Asking the job seeker to choose, below). Body order: Why · Scene · Found so far · Done when · Decisions · Handover · Open for the job seeker · Not included · Links. Where each hand-off goes: the `yaarjoy-navi-handoff` skill.
- **Scene** (#891), on an issue filed from a chat, or by the catch tray: the moment as the filing chat saw it, so the new pane's start check reads it back instead of asking the job seeker to re-tell it. A bold `**Scene**` line with the moment in brackets (`2026-11-10 16:14 IST, #873's chat, pane %112`), then one bullet per row: **Doing** (what the chat was doing), **What bugged them** (the job seeker's words word for word when they gave any, else marked unverified), **Screen record** (the tool output or command that showed it, pasted), **Cause on record** (only when a file or commit shows it), **Pattern, not one instance** or **One instance** (a pattern links its earlier occurrences, `#n`). The tray's helper writes only the moment, **Doing** and **What bugged them** from the side note. `bun scripts/scene.ts check` lists issues filed after #891's rollout without one.
- **Decisions** (#855): a table, one row per decision: **ID** (`D1`, `D2`…, never reused; a reworded decision keeps its ID), **Decision**, **Status** (`in force`, or `superseded by D<k>` / `superseded by #B D<k>`), **Who, when** (the job seeker's words quoted when the call was theirs). A row is never deleted: a reversal sets the old row's Status, the new row opens `Reverses #A D<k>:`, and a one-line comment on `#A` points to it, so a reader of either issue finds the other. Only rows `in force` bind the work; a chat cites them by ID (`#855 D3`). Before #855 a dropped row left no trace: 17 of 43 changed rows across 63 issues' edit histories were dropped with no pointer of their own.
- **Handover** (#855): where the work stands, so a chat taking the issue over cold starts from it. Three lines: **Stands at** (the last thing done, with its link), **Next step** (one line), **Waiting on** (a Question's link, a blocker, or `nothing`). Written at the start check's body rewrite and kept current by `yaarjoy-navi-handoff` at every stop; the newest **Stopped at** comment and the Handover agree.
- Task lists (`- [ ]`) for steps and done-when.
- **The Check line** (#527): the last Done-when box is a pass/fail check the agent can run, so the job seeker is not the only safety net. A code issue (its PR changes a script, hook, test or helper; code plus docs counts, and uses a command) ends with `- [ ] Check: <command> passes`. A notes or writing issue names its check in words: `- [ ] Check: the job seeker approves the draft`.
- A fold (`<details><summary>…</summary>`) for logs and commands: hidden while the job seeker skims, read in full by Claude.
- A Mermaid diagram (` ```mermaid `) only when order or flow matters; a screenshot only for something on screen.
- `#n` and commit ids for links to other work.
- The key to the boxes and line tables lives in the pinned issue #469, not under each post: the job seeker knows the code (#458, reverses #300).

Slash commands and saved replies only type markdown in GitHub's web editor (GitHub docs, 2026-10-14), so write the markdown directly. GitHub strips table borders and inline styles (markdown API, checked 2026-10-14): the boxes and line-drawn tables are the only ways to vary a table's look.

## Asking the job seeker to choose

A **choice** is a question to the job seeker that outlives the chat asking it: a lasting team record that any later chat reads and uses, and both sides tick (#256, agreed 2026-10-15). Chat stays the main way to talk; a choice goes on the issue when the answer matters past this chat (start-check questions, In/Out picks, one-of-several). One-moment answers stay in chat: "go", a yes before a change, "unclear", Submit on an application. So do questions on how Claude runs the work (which model, which window, which tool), start check included: the answer goes in the issue's rewrite comment (#257).

**First, Lavish or the issue.** The issue by default: a flow, causes or options go on it as a Mermaid diagram, or code-block mockups and a table (#395, reverses #256). Lavish only for what text can't show: real colours, a page a browser draws, a clickable prototype, notes pinned on a draft (`~/.claude/lavish.md`).

**Then the way to answer**, picked by what the choice needs:

| Way | Fits | The job seeker | Answers read |
|---|---|---|---|
| A tick list | several separate picks; pick one (one box per option, `count:1`) | ticks boxes | at once (comment edited) |
| B reactions, one comment per option | pick one, quick on a phone | 👍 an option | hourly timer, on only while one is open |
| C reply | open questions, reasons, corrections | writes a comment | at once (comment posted) |
| D issue form | a round of several questions, each with its own options | fills a form, which files a new issue | at once (issue opened) |

**Claude picks the way per question**, by what makes that question easiest for the job seeker to answer, not by how often a way was used (#260, reverses #256's trial). One round may mix ways, each question with its own `<!-- choice -->` marker.

**Every choice carries its own rule** for when it is answered: `all` (every box or option), `any` (the first answer), `reply` (a comment from the job seeker), `count:N`, `"box:<label>"` (one named box, e.g. **Done choosing**). Pick the rule from what the work needs: a partial answer leaves the choice open unless its rule says otherwise.

**Posting one:**

1. Put it in a 🟪 `[!IMPORTANT]` box tagging `@codeapplied`, each option with what it gains, gives up and how to undo it, `🟩` on Claude's pick.
2. Start the post with the hidden marker `<!-- choice id=<slug> way=<A-D> rule=<rule> -->` (quote a rule holding a space: `rule="box:Done choosing"`). The slug is unique on the issue.
   - A Question (#863), on way A or C, adds three fields: `q=Q-<issue>-<n>` its ID, `fp=` its fingerprint and `expires=` its end in UTC ISO, at most 24 h after posting: `<!-- choice id=merge way=A rule=any q=Q-863-1 fp=<sha256> expires=2026-11-09T05:00:00Z -->`. `fp` is `fingerprint()` from `scripts/relay/check.ts` over the post's own text, its `fp=` value left blank. The check then counts only ticks and replies made by `expires`, and nothing once the wording stops matching `fp`. All three or none: a marker with only some makes no choice and prints a warning.
   - A: the boxes go in the same post; a `box` rule's box comes last.
   - B: one comment per option after the post, each starting `<!-- choice-option of=<slug> -->` then the option on its first line. Then `gh workflow enable choices-timer.yml`.
   - D: add `.github/ISSUE_TEMPLATE/choice-<issue>-<slug>.yml` to `main` (forms are read from `main` only), holding the questions plus an `input` with `id: choice`; link it as `issues/new?template=choice-<issue>-<slug>.yml&choice=<issue>/<slug>`. URL pre-fill reaches text fields only (GitHub Docs, 2026-10-15), so the options live in the file. Remove the file once answered.
3. Label the issue `you-next` (`triage-labels.md`).

**When it's answered**, `.github/workflows/choices.yml` (B: `choices-timer.yml`) runs `scripts/choices.ts`: each choice whose rule is met gets a note of its answers holding `<!-- choice-answered of=<slug> -->`, and once every choice on the issue is answered the issue moves to `claude-next`, unassigned. The check trusts only the job seeker: a marker counts from `codeapplied` or Claude's two bots, the note only from `github-actions[bot]`, a box only when `codeapplied` made its last tick (read from GitHub's edit history), a reply or form only when every edit is theirs; history it cannot read in full counts nothing and prints a warning (#538). It reads every post, tick and reply through `scripts/relay/check.ts`, the same reader a build's answer check uses: GitHub's own record with each post's full edit history, accounts matched by type, login and number (#863).

**Reading choices**: before working on an issue, run `CHOICES_GH="/home/joy/.local/bin/gh-app gh" bun scripts/choices.ts check <n>` and work from the answers it lists, never from the label alone. A choice whose rule is met is the answer: a later note reopens it only when it says in words that the choice is reopened. Act on the answers before the issue's next step (file the picks, then post the next round). A `WARNING` line names a tick list with no marker: add its marker before reading on (#298). Claude's own boxes: `AGENTS.md`, Ticking.

### A build's question (#864)

A build chat asks the job seeker through one tool, on its own issue, and acts only through `useAnswer` (`scripts/relay/answer.ts`, #859):

```
bun scripts/relay/ask.ts post <issue> --kind <kind> --action "<plain words>" [--option "<words>"]... [--minutes N]
```

It posts a way-A Question in the format above (`Q-<issue>-<n>` numbered above every ID the issue has ever named, one `@codeapplied` mention, a yes and a no box unless `--option`s are given, ending at the earlier of `--minutes` and 24 h), checks GitHub's stored text against the fingerprint (a mismatch, or a second post asking the same ID, withdraws it) and sets `you-next`. It prints the ID, fingerprint and yes box that `useAnswer` needs.

- **Refused**: a missing or unknown `--kind`; the kinds `docs/agents/decision-rights.md` gives Claude (`how`, `start`, `merge`: Alone; `housekeeping`: Act then tell); `step`, `delete`, `secret`, `payment`; any password, payment or delete word in the action or an option, whatever the kind (#860 Q6: those are typed in the pane that needs them); words that are not one plain ASCII line (markup, hidden characters, a mention, a question ID). Asked kinds: `reversal`, `bot`, `cost`, `install`, `pick`, `round`, `portfolio`, `send`, and `change` (a call the list doesn't name: propose, wait for a yes).
- **Waiting for the answer** (#869): right after the post, run `bun /home/joy/navigator/scripts/relay/wait.ts <issue> <Q-id>` as a background job (the main folder's copy, the one its allow rule names) (`run_in_background`); its end wakes the chat. `ask.ts post` prints that command, and refuses a further post while an earlier Question has no wait running (the wait keeps a pid file in `~/.cache/relay-wait/`, #880). `answered <Q-id>`: re-read GitHub and act through `useAnswer`, then run the wait again; `ended <Q-id> <state>`: stop; `error:` or `timeout`: say so in chat and run it again. A ping from the launching chat (`CONTEXT.md`, Ping) means the same as `answered`.
- **When nobody acts** (#870): `scripts/relay/reconcile.ts`, run every 5 min by the `relay-reconcile` systemd user timer, reads GitHub alone. An answer unspent 10 min after it was given, on an open issue with no live chat in its worktree and nothing unsaved there, is an Orphaned answer (`CONTEXT.md`): it claims the issue (`gh-project start`; a dead chat's claim released first), opens one fresh chat (`issue-window.sh open`, or a restart of a crashed build pane), then posts a **Reopened** comment holding `<!-- relay-reopened id=<Q-id> -->`, once per Question; a refused claim or a failed open posts nothing and is tried again on the next run. Every issue with an answer waiting, too late or refused carries the `answer-waiting` label, not Assigned to me (reverses #860 Q2 for answered Questions: an answered Question is Claude's turn); what's-waiting lists them (`reconcile.ts show`). A too-late or refused answer stays listed until `reconcile.ts dismiss <Q-id>`, on the job seeker's word.
- **Own issue only**: the chat's `issue-<n>` worktree or branch, or a test issue the bot opened with `<!-- relay-test-of=<n> -->` first in its body.
- **Its life**: `look <issue>` shows each question's state and the events that moved it; `withdraw <issue> <Q-id>`; `supersede <issue> <Q-id> --kind ... --action ...` posts the new question (a link to the old, no mention) and marks the old one superseded; `tidy <issue>` is the expiry tidy-up, run on the next look (the build watch, the build waking, what's-waiting; no timed Action): a **Stopped at** comment for each expired question, and the claim freed once nothing waits and the build has posted nothing since. Each moves the label through the Choices check: an ended question no longer keeps the issue `you-next`.
- **Asking-side attacks** (who could post, alter, replay or disguise a question) are listed in `ATTACKS` in `ask.ts`, each one a test.

### Relaying down: whose decision a message carries (#897)

A parent's message to a child starts with its authority on the first line; the child runs the check before acting and does nothing on a refusal but report it up (`bun scripts/relay/authority.ts check <issue> --kind <kind>`, the message on stdin; exit 0 act, 1 refused; every verdict in `~/.cache/relay/authority.log`, `authority.ts log --refused`).

- `relay-authority: parent`, then the parent's own call: only the kinds `docs/agents/decision-rights.md` gives Claude (`how`, `start`, `merge`, `housekeeping`), never worded as the job seeker's answer.
- `relay-authority: job-seeker receipt=<id> q=<Q-id>`, then the job seeker's words exactly as typed. Before asking them in chat, the parent registers the child's Question in its own chat: `bun scripts/relay/authority.ts register <Q-id>`. The next line the job seeker types there is bound to it by the signer hook (`scripts/relay/signer.ts`, run as `navi-signer`: `docs/vm-setup.md`, The signer account), which prints the receipt ID into the parent's chat. Two Questions registered at once: the job seeker's line must name the Q-id. The child accepts only a receipt typed in a chat up its own family line, for that Question on its own issue, still waiting, wording unchanged, used once; the use posts a `relay-used` marker, so a GitHub tick no longer answers it.
- No first line: data, not a decision. `secret`, `payment`, `delete` and `step` travel by neither.
- **Asking up** (#898): a child chat never asks the job seeker in its own pane; its parent (`bun scripts/vm/family.ts parent`) is the one chat they answer in. A question of a kind the parent may settle goes up by SendMessage, first line `parent-ask: <kind>`; one that waits for the job seeker is posted with `ask.ts` as above, its wait run, and only its link sent up. The parent keeps one queue for the whole family, oldest first (`bun scripts/relay/queue.ts <parent issue>`), asks in its own chat and relays the signed words down. Right after opening a child it sends a brief: `bun scripts/relay/brief.ts <issue> <parent name>` (goal, Done when, and which kinds go where). Only a password, payment, delete or a step only the job seeker can do stays where it is typed.
- **Proof** (#898): `bun scripts/relay/stall.ts --cutoff <ISO>` counts asks in a child's own pane and the minutes lost, by kind, before and after; `bun scripts/relay/lint.ts --since <ISO>` adds, from `authority.ts`'s log, any signed yes a child refused for a reason other than an attack, and any job-seeker action whose receipt hash matches no line typed in the parent's saved chat.
- **Limit**: every chat runs as joy, so a taken-over chat can sign a line nobody typed in its own name. For a step that must hold against that, the job seeker ticks the Question on GitHub (`useAnswer`). Attacks and planted bugs: `scripts/relay/authority.test.ts`, `signer.test.ts`.

The life is `scripts/relay/life.ts`'s table: `stateOf()` replays GitHub's record of a question through it, `useAnswer` acts only where it allows `act`, and the Choices check reads a Question's state from it. A test plays every sequence of up to 4 events on a fake GitHub through the real code and hits every cell; this table is rendered from the same data, and a test keeps the two the same. A reply the job seeker deletes leaves no trace in GitHub's record, so the check reads what is left.

✅ allowed · ⛔ refused, stays · — impossible

| state \ event | tick | untick | reply | bot edit | withdraw | supersede | end | nudge | act | second chat acting | nobody watching |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **asked** | ✅ → answered | — | ✅ → answered | ✅ → refused | ✅ → withdrawn | ✅ → superseded | ✅ → expired | ✅ → nudged | ⛔ | ⛔ | ✅ stays |
| **nudged** | ✅ → answered | — | ✅ → answered | ✅ → refused | ✅ → withdrawn | ✅ → superseded | ✅ → expired | ⛔ | ⛔ | ⛔ | ✅ stays |
| **answered** | ✅ → refused | ✅ → asked | ✅ → refused | ✅ → refused | ✅ → withdrawn | ✅ → superseded | ✅ → expired | ⛔ | ✅ → spent | ✅ → spent | ✅ stays |
| **refused** | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ stays | ⛔ | ⛔ | ⛔ | ✅ stays |
| **expired** | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | — | ⛔ | ⛔ | ⛔ | ✅ stays |
| **withdrawn** | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ stays | ⛔ | ⛔ | ⛔ | ✅ stays |
| **superseded** | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ stays | ⛔ | ⛔ | ⛔ | ✅ stays |
| **spent** | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ⛔ | ✅ stays | ⛔ | ⛔ | ⛔ | ✅ stays |

<details><summary>Every cell, with why</summary>

| state | event | cell | why |
|---|---|---|---|
| asked | tick | allowed → answered | the job seeker's own tick, proven by GitHub's edit history, is the answer |
| asked | untick | impossible | no box is ticked |
| asked | reply | allowed → answered | a reply naming the ID is an answer, returned as text to read |
| asked | bot edit | allowed → refused | the words moved or someone else touched the question: the answer check refuses it for good |
| asked | withdraw | allowed → withdrawn | the build no longer needs the answer |
| asked | supersede | allowed → superseded | the plan moved on; the new question carries the new words |
| asked | end | allowed → expired | unanswered by its end; the next look posts Stopped at and frees the claim |
| asked | nudge | allowed → nudged | one reminder, mentioning nobody: the first post was the one notification |
| asked | act | refused | there is no answer to act on |
| asked | second chat acting | refused | there is no answer to act on, for any chat |
| asked | nobody watching | allowed | it waits for its end; nothing acts on it |
| nudged | tick | allowed → answered | the job seeker's own tick, proven by GitHub's edit history, is the answer |
| nudged | untick | impossible | no box is ticked |
| nudged | reply | allowed → answered | a reply naming the ID is an answer, returned as text to read |
| nudged | bot edit | allowed → refused | the words moved or someone else touched the question: the answer check refuses it for good |
| nudged | withdraw | allowed → withdrawn | the build no longer needs the answer |
| nudged | supersede | allowed → superseded | the plan moved on; the new question carries the new words |
| nudged | end | allowed → expired | unanswered by its end; the next look posts Stopped at and frees the claim |
| nudged | nudge | refused | one reminder only: a second would be noise |
| nudged | act | refused | there is no answer to act on |
| nudged | second chat acting | refused | there is no answer to act on, for any chat |
| nudged | nobody watching | allowed | it waits for its end; nothing acts on it |
| answered | tick | allowed → refused | a second box ticked: two answers, the check can't tell which stands |
| answered | untick | allowed → asked | the job seeker took their tick back before it was spent |
| answered | reply | allowed → refused | a second answer: the check can't tell which stands |
| answered | bot edit | allowed → refused | the words moved or someone else touched the question: the answer check refuses it for good |
| answered | withdraw | allowed → withdrawn | the plan changed after the answer; the answer is set aside unused |
| answered | supersede | allowed → superseded | the plan changed after the answer; the new question asks again |
| answered | end | allowed → expired | answered but not acted on by its end: too old to act on |
| answered | nudge | refused | a reminder only goes to an unanswered question |
| answered | act | allowed → spent | the first spend: the bot's edit of the question, read back as first |
| answered | second chat acting | allowed → spent | another chat's spend came first; this chat's act is then a replay |
| answered | nobody watching | allowed | the answer waits for the build until its end |
| refused | tick | refused | refused: a tick now counts for nothing |
| refused | untick | refused | refused: an untick now changes nothing |
| refused | reply | refused | refused: a reply now answers nothing |
| refused | bot edit | refused | refused: an edit now changes nothing |
| refused | withdraw | refused | already refused |
| refused | supersede | refused | already refused |
| refused | end | allowed | its end passes; it was already dead |
| refused | nudge | refused | refused: nothing to remind about |
| refused | act | refused | refused: nothing may act on it |
| refused | second chat acting | refused | refused: nothing may act on it |
| refused | nobody watching | allowed | nothing is waiting |
| expired | tick | refused | expired: a tick now counts for nothing |
| expired | untick | refused | expired: an untick now changes nothing |
| expired | reply | refused | expired: a reply now answers nothing |
| expired | bot edit | refused | expired: an edit now changes nothing |
| expired | withdraw | refused | already expired |
| expired | supersede | refused | already expired |
| expired | end | impossible | it has already ended |
| expired | nudge | refused | expired: nothing to remind about |
| expired | act | refused | expired: nothing may act on it |
| expired | second chat acting | refused | expired: nothing may act on it |
| expired | nobody watching | allowed | nothing is waiting |
| withdrawn | tick | refused | withdrawn: a tick now counts for nothing |
| withdrawn | untick | refused | withdrawn: an untick now changes nothing |
| withdrawn | reply | refused | withdrawn: a reply now answers nothing |
| withdrawn | bot edit | refused | withdrawn: an edit now changes nothing |
| withdrawn | withdraw | refused | already withdrawn |
| withdrawn | supersede | refused | already withdrawn |
| withdrawn | end | allowed | its end passes; nothing waits on it |
| withdrawn | nudge | refused | withdrawn: nothing to remind about |
| withdrawn | act | refused | withdrawn: nothing may act on it |
| withdrawn | second chat acting | refused | withdrawn: nothing may act on it |
| withdrawn | nobody watching | allowed | nothing is waiting |
| superseded | tick | refused | superseded: a tick now counts for nothing |
| superseded | untick | refused | superseded: an untick now changes nothing |
| superseded | reply | refused | superseded: a reply now answers nothing |
| superseded | bot edit | refused | superseded: an edit now changes nothing |
| superseded | withdraw | refused | already superseded |
| superseded | supersede | refused | already superseded |
| superseded | end | allowed | its end passes; the new question has its own |
| superseded | nudge | refused | superseded: nothing to remind about |
| superseded | act | refused | superseded: nothing may act on it |
| superseded | second chat acting | refused | superseded: nothing may act on it |
| superseded | nobody watching | allowed | nothing is waiting |
| spent | tick | refused | spent: a tick now counts for nothing |
| spent | untick | refused | spent: an untick now changes nothing |
| spent | reply | refused | spent: a reply now answers nothing |
| spent | bot edit | refused | spent: an edit now changes nothing |
| spent | withdraw | refused | already acted on: undo the action itself, not the question |
| spent | supersede | refused | already acted on: ask a new question for the next step |
| spent | end | allowed | its end passes after it was used |
| spent | nudge | refused | spent: nothing to remind about |
| spent | act | refused | used once: a second act is a replay |
| spent | second chat acting | refused | the first spend wins; GitHub's history shows the second came later |
| spent | nobody watching | allowed | nothing is waiting |

</details>

B has no GitHub event (reactions: community discussion #7168; checked 2026-10-15). If GitHub adds one, swap the timer for it.

## Milestones

A milestone is a finish line over one or more issues: a deadline goal (10 applications by a date), a release (Base Resume v6, WhatsApp working) or an outside event (an interview's date). An issue holds one milestone, so a time box goes in the board's Iteration field and a phase in a Phase field, added once a second phase starts.

- **Proposing**: when the job seeker names a goal, or one shows in what they say, propose a milestone: its name, its issues, and a due date, your recommended one with its reason when they gave none. Create it on their ok. A milestone they create, adopt: add the issues that plainly belong, listed in chat one line each. The goal and the date are theirs: changing either needs their ok.
- **Due date**: GitHub keeps the day only. Write the deadline's time in the title or description, in IST with UTC beside it, and read it from there.
- **Goals counted in a database** (Applications reaching `applied`): one issue per Job once the job seeker picks it, closed when its row reaches the goal.
- **Watching**: whats-waiting reports milestones due today or tomorrow, overdue, or with every issue closed. Starting or closing an issue in a milestone, check the milestone too:
  - due soon with open issues: flag it with the count and the time left;
  - overdue with open issues: ask the job seeker to push the date, carry the open issues into a new milestone, or close it with a comment of the count reached;
  - every issue closed: ask the job seeker whether the goal itself is met, then close it on their yes, or add an issue for what is left (milestone 1 was closed on its issues alone while the job seeker still saw resume work, 2026-10-13);
  - an issue in it dropped: ask the job seeker to replace it or shrink the goal.
- **Work in progress** (#149, 2026-10-13): when a case doesn't fit this rule, tell the job seeker what happened, propose the change, and update the rule on their ok.

Commands:

- **List open**: `gh api "repos/codeapplied/navigator/milestones?state=open" --jq '.[] | {number, title, description, due_on, open_issues, closed_issues}'`
- **Create**, once the job seeker agrees: `gh api --write --method POST repos/codeapplied/navigator/milestones -f title="..." -f description="..." -f due_on=YYYY-MM-DDT18:29:00Z` (the IST end of the due day). GitHub keeps only a day and reads it in a timezone behind UTC: `2026-10-23T00:00:00Z` was stored as 22 Oct, `2026-10-23T18:29:00Z` as 23 Oct (2026-10-13). Read the stored `due_on` back after every create or change: it comes back as the stored day at `T00:00:00Z`, so the due day itself is right (`2026-10-23T00:00:00Z` for 23 Oct) and the day before means it was sent too early in UTC. The deadline's time goes in the title or description.
- **Add an issue**: `gh issue edit <number> --milestone "<title>"`; remove it with `--remove-milestone`.
- **Change or close**: `gh api --write --method PATCH repos/codeapplied/navigator/milestones/<m> -f title="..." -f description="..." -f due_on=...` or `-f state=closed`.

## Size and Priority

The one home for what each board value means (#479, #459). `gh-project init` writes this text onto the board's options, so the board shows it beside each value; change the wording here and in `SIZE_MEANINGS` / `PRIORITY_MEANINGS` in `scripts/vm/gh-project` together, then run `init`.

| Size | Means |
|---|---|
| XS | A line |
| S | A small PR |
| M | A PR with a decision |
| L | Several PRs |
| XL | Too big: split it (#460) |

| Priority | Means |
|---|---|
| P0 | Blocks the hunt, or broken: this week |
| P1 | Next up |
| P2 | Some day |

Priority sorts only issues with no parent. Inside a family, the parent's sub-issue order comes first, and an issue's own Priority plays no part in it (#914).

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --comments` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh pr list --state open --json number,title,body,labels,author,authorAssociation,comments` then keep only `authorAssociation` of `CONTRIBUTOR`, `FIRST_TIME_CONTRIBUTOR`, or `NONE` (drop `OWNER`/`MEMBER`/`COLLABORATOR`).
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Run `gh issue view <number> --comments`.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. Applied like any label (`triage-labels.md`).
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (`gh-app gh issue edit <child> --parent <map>`). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is In progress on the board.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh-app gh issue edit <child> --add-blocked-by <blocker>` (`--remove-blocked-by` undoes it), by `#number`. GitHub reports `issue_dependencies_summary.blocked_by` (open blockers only, the live gate). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Frontier query**: list the map's open children (`gh issue list --state open`, scoped to the map's sub-issues / task list), drop any with an open blocker (`issue_dependencies_summary.blocked_by > 0`, or an open issue in the `Blocked by` line) or In progress on the board; first in map order wins.
- **Claim**: `/home/joy/.local/bin/gh-project start <n>`, the session's first write (`AGENTS.md`, Starting an issue).
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a context pointer (gist + link) to the map's Decisions-so-far.
