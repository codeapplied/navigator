@AGENTS.md

## Folder structure

Top level: `data/` (the Base Resume and other Documents), `resume/` (Template, build, verify), `scripts/` (all commands; `vm/`, `capture/`, `mail/`, `tooling-audit/`), `tools/parse-check/`, `inbox/` (raw career material, the Portfolio's source; `.parked` lists what is on hold), `references/` (one folder per Reference), `freelance/`, `portfolio/`, `docs/` (`agents/`, `adr/`, `specs/`, `research/`, `slips/`, `role-scorecards/`, `audits/`), `scratch/`, `.lavish/`, `.playwright-mcp/` (the last three git-ignored). Entry files: `CLAUDE.md`, `AGENTS.md`, `CONTEXT.md` (domain language).

Every part of the repo and the VM, each in its folder: `docs/vm-anatomy.md`. The resume build, file to file: `docs/resume-pipeline.md`. The issue system: `docs/issue-anatomy.md`.

The live databases sit outside the repo, one shared copy for every session and worktree (ADR 0009, `scripts/data-dir.ts`): `/home/joy/navigator-data/` (its own private repo, codeapplied/navigator-data) holds `navigator.db`, `portfolio.db`, `freelance.db`, `drafts/`, `backups/` and `history/`. What each holds: `portfolio/portfolio.md`, `docs/archive/gig/freelance.md`, `.claude/rules/live-databases.md`.

## Agent files

Load `mattpocock-skills:writing-for-agents` before writing or editing any agent-facing file: CLAUDE.md, AGENTS.md, `portfolio/portfolio.md`, skills, and the docs they point to.

## Verify before you ask

Before asking the user a question or flagging a risk, check whether a tool can answer it: git, gh, the DB, the filesystem. Ask only what tools can't settle.

## Working with the user

The user learns as they decide and may not know the concepts, methods, terms or options that apply.

- **Knowledge gaps**: apply the best-fitting method yourself and do the work. Name the method only when it helps them decide or reuse it, in one line: what it is, what it changed. Shape questions by the method and phrase them plainly. Explain any term they ask about.
- **Alternatives**: when they describe an idea, also recommend the best option they may not know, at a medium learning curve. Give its cost to learn or do, what it gains over their idea, what it gives up, and how easy it is to reverse. Name the option you passed over and why. Favor approaches they drive by talking to you over ones that need tools or schema design.
- **Unknown facts**: when they say they don't know, keep the fact as *unconfirmed*.
- **Research first**: when a question turns on how something is usually done (an industry practice, a tool's built-in features), research it before asking, then ask them to pick from what you found, with sources.
- **Skill gaps**: when a skill is outdated or limits the task at hand, finish the task, then report the gap and how the skill could be improved. Leave the skill unchanged; the user decides.
- **Prevent, don't patch**: when you spot a problem that will surface later, fix its cause before calling the task done. A "fix it if it happens" note is not done.

## Job application workflow

Three workflows (#1257): W1 one Job, start to submitted, one at a time (`docs/agents/apply-process.md`); W2 the daily check (`docs/agents/notifications.md`); W3 profile upkeep (`yaarjoy-navi-ingest`). Job work needs no issue or start check; issues are for changing how Claude works. Each Job runs in its own **job chat**, a pane the **desk** splits in beside itself (the chat holding `find jobs` and W2), so the desk stays light (#1270): `docs/agents/apply-process.md`, Job chats. Open every reply on job work with the state line, and push once when you start waiting on the job seeker (#1300): `docs/agents/apply-process.md`, State line.

| What the job seeker says | Starts |
|---|---|
| a Job link, a LinkedIn post, "apply to X", `post <url or mention>` | the desk opens a job chat, which runs W1 · S0 (`post`: a Share only in the desk, unless they ask to apply) |
| `find jobs` | the next-jobs list (`docs/agents/job-needs.md`, Finding jobs) |
| "who replied?", "check mails", `check notifications on linkedin\|gmail` | W2; mail goes through `/home/joy/.local/bin/navi-mail`: read `.claude/rules/mail.md` first |
| "outreach to next N", `/yaarjoy-navi-outreach` | W2 · career calls (`docs/agents/people-outreach.md`) |
| `jot`, a story, a correction, a file, "show resume" | W3 |
| `ref <url> [gist\|know\|me]` | a Reference, never a Job: `docs/agents/references.md` |

- **Browser**: the laptop's Chrome, reached through a tunnel. Claude sessions share it, a tab each (#600), and Submit and Send wait for the user's go-ahead in chat. Before a session's first browser action, and after any that fails, load the `yaarjoy-navi-browser` skill: the browser doctor check, filling and uploads, and site gotchas (#293).
- **Records**: each job reviewed gets an `applications` row. Status is `prospect` while preparing (also a company approached with no Job, and the standing LinkedIn / standalone-Resume rows), `applied` on submit (recorded with the Documents sent, by `/yaarjoy-navi-write`'s last step), or `skipped` with a `skip_reason` when the user drops it. Timestamps are UTC ISO read from the system clock at write time, never a remembered date.
- **Accounts**: every site account is created with `joypal.careers@outlook.in` (the job seeker's rule, 2026-11-19). Before creating one, look for an existing account for the site: the `accounts` table, then the job alias inbox (`/home/joy/.local/bin/navi-mail outlook list`). Confirmation mail arrives there. The job seeker types any password into the page; get it for `accounts` through the `yaarjoy-secret-handoff` skill, then save the login there.
- **Documents**: any Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study, Proposal letter, Platform profile, Story card or Gap report, for a Job, a Gig or standalone, goes through `/yaarjoy-navi-write`. It holds the research, curation and wording rules, and logs every Sent Document in `sent_document`, the only record of what was claimed.
- **File delivery across Remote Control**: Claude Code does not expose which client (phone vs laptop/VS Code) sent the current message. When you share a file, always do both: send it with `SendUserFile` and include its absolute repo path in chat.
- **Outcomes**: when an Application reaches `screening`, `interview`, `offer`, `rejected`, `no_response` or `withdrawn`, run `/yaarjoy-navi-log-outcome` right away. It feeds `docs/fit-playbook.md`, and only writes to Learned on the user's explicit confirmation.
- **Storage**: `navigator.db` (SQLite, in the data folder above, history in a private repo) holds everything captured, passwords included, until the user says otherwise. Freelance records (Gigs, Proposals, platform profiles) live in `freelance.db`: read `docs/archive/gig/freelance.md` first. The schema grows on demand: ask the user what to record and when before adding a table. The exception is the career context (raw stories, Facts, narrative context, capabilities, working style, traits): it lives in `portfolio.db`, never in `navigator.db`. Read `portfolio/portfolio.md` first, before any query or write; it holds the `sent_document` exception.
- **Live databases**: every session reads and writes the same copy, so a write is seen everywhere at once and needs no branch or merge. Opening one, a schema change, and undoing a bad write (on the user's yes): `.claude/rules/live-databases.md`.

## Tooling audit

`show the audit` message (#962): `docs/agents/tooling-audit.md`.

## Environment gotchas

- **Tests**: `bun test` runs every suite, the laptop's Pester tests included. **A change to anything on the job seeker's screen** (a page, a band, a pane, a rendered Document) needs one test fed real, messy input: a saved case from the live data or a past bug (long text, quotes, empty fields, a mixed-case name), not a tidy made-up one (#1334 D21). Home: always-read here, since no check can tell what reaches the screen; `ship land`'s reviewer asks for the test (#1326 D23).
- **Scripting**: use bun (`bun:sqlite` for the DB). Node 24 is installed. Python 3.14 is managed by uv: run it with `uv run` (`python3.14` is not on PATH), and add packages with `uv add`, not `pip`.
- **Browser and job-site gotchas** (Playwright install, Workday, LinkedIn redirects, Breezy, file choosers): the `yaarjoy-navi-browser` skill. **Resume build gotchas** (Tectonic): `.claude/rules/resume-build.md`, which loads when a `resume/` or `data/resumes/` file is opened.
- **A tool copies its cache into each worktree** (`Invalid cross-device link` inside the sandbox): uv's 6 GB copies filled the disk (#214). Before adding a tool that installs from a cache, check its size in a fresh worktree: `docs/vm-setup.md`, Disk space.
- **Line endings change file hashes**: `.claude/rules/file-hashes.md`, before recording a file hash.

## One-off code

Build a script only when the step is exact, repeatable and independently checkable (a DB constraint, hash, exit code or test can judge it), and say why in one line. Input that varies (postings, pages, chat or git states) you read against a written rule, quoting the line you used. A kept script stops loudly on input it doesn't recognise and hands back, checks its own result, and has its false positives counted on labelled past cases.

- **Database lookups**: `sqlite3 -readonly -safe /home/joy/navigator-data/<name>.db "SELECT ..."`, no file; only this read-only form is pre-approved (#229).
- **Read-back replies**: pipe the plan into `bun scripts/portfolio/apply-readback.ts` (`portfolio/portfolio.md`, Writing).
- **Resume versions**: `.claude/rules/resume-build.md`.
- **Anything else**: `bun -e '<code>'` in bash; single quotes keep backslashes and `$` intact. Code that needs several runs goes in `scratch/` (git-ignored). At the end of the task, `trash-put` `scratch/`'s files in a command of its own.
- **Code needed a second time**: first ask whether the step is exact and checkable. If yes, a tested command in `scripts/`. If not, write the rule down where you read it.
