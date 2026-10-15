@AGENTS.md

## Folder structure

```
/
├── CLAUDE.md            agent instructions (this file)
├── AGENTS.md            issue tracker, triage labels, domain docs; imported by the line above
├── CONTEXT.md           domain language (Job, Application, ...)
├── data/
│   ├── resumes/
│   │   └── current/     the Base Resume to send, one PDF and its Selection JSON per market (gtm-engineering-india.pdf); earlier versions live in git history
│   └── documents/       other Documents kept as files: Cover letter PDFs, markdown
├── resume/              Template, build and verify code; drafts/ holds the latest Draft per target (git-ignored)
├── scripts/             Portfolio, Document log, freelance and fit-playbook code; vm/ holds gh-app, gh-project and tmux.conf; laptop/ the browser bridge
├── tools/parse-check/   Python readers (pdfplumber, docling) behind verify's parse check; .venv git-ignored
├── inbox/               raw career material in any format (stories, PDFs, drafts), the source the Portfolio is built from; .parked lists what is on hold until an issue closes
├── references/          one folder per Reference (video, article, book): text.md, briefing.md, decisions.md
├── freelance/
│   └── freelance.md     describes what is in freelance.db
├── portfolio/
│   └── portfolio.md     describes what is in portfolio.db, so an agent can find its way around it
├── docs/
│   ├── agents/          how skills use the issue tracker and domain docs; references.md for handling a Reference; work-export.md for working through a Work export
│   ├── adr/             architecture decisions, created when first recorded
│   ├── specs/           design specs the code and skills cite as "spec decision N"
│   ├── research/        cited research behind the writing rules
│   ├── slips/           the weekly slips review, one report per week (docs/agents/slips.md)
│   ├── fit-playbook.md  what Outcomes taught about fit; fed by /yaarjoy-navi-log-outcome
│   ├── resume-pipeline.md  map of how a Resume gets built, file to file; updated with any change to a stage
│   ├── vm-setup.md      how navigator-vm is built, step by step, to rebuild or change it
│   └── pet-projects.md  things the user builds themselves; structure not yet designed
├── scratch/             one-off code that needs several runs, emptied at the end of each task (git-ignored)
├── .lavish/             Lavish pages and the files they show (git-ignored)
└── .playwright-mcp/     browser snapshots and logs (git-ignored)
```

The live databases sit outside the repo, one shared copy for every session and worktree (ADR 0009, `scripts/data-dir.ts`):

```
/home/joy/navigator-data/   its own private repo, codeapplied/navigator-data
├── navigator.db     SQLite: profile (applicant details), applications (every job reviewed or approached), accounts (site logins), sent_document (every Sent Document), build_log (frozen, pre-2026-09-23 Resumes)
├── portfolio.db     SQLite: raw stories, Facts, narrative context, capabilities, working style, traits
├── freelance.db     SQLite: Gigs, Proposals, the platform profile record (account state, versions, weekly stats)
├── backups/         copies made before each write (newest 20 per database; not in git)
└── history/         readable text copy of each database, committed and pushed at the end of each turn that changed one
```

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

Exploration phase: apply to a few jobs one at a time, learn the process, find patterns. Navigator features come after.

- **Bare URL message**: a Job posting. Open it in the Playwright browser and wait for the user.
- **Gig message**: an `upwork.com/jobs/...` URL, or `gig <url>` for a direct request, is a Gig (see `CONTEXT.md`), never a Job. Run `yaarjoy-navi-gig`.
- **`ref <url>` message**: a Reference (see `CONTEXT.md`), never a Job. An optional last word says how well the user knows it: `gist` (the default), `know`, or `me` ("that's so me"). Follow `docs/agents/references.md`.
- **Browser bridge**: the browser is the laptop's Chrome, reached through a tunnel. Before a session's first browser action, and after any browser action that fails, run `bun scripts/browser-doctor.ts` outside the sandbox (inside it, VM port 9222 is hidden and the tunnel reads as down), then retry the action. The doctor reopens a Chrome closed while the launcher runs, and Playwright MCP reconnects to it in the same session (checked 2026-10-13, #141). On `FAIL`, give the user its `fix:` lines and wait for "done". One Claude session drives the browser at a time.
- **Browser actions**: read pages and fill fields from the `profile` table. After every `browser_file_upload`, snapshot and confirm the page shows the file's name. Submit and Send wait for the user's go-ahead in chat.
- **Missing information**: ask the user to type it into the page. On "done" or "next", snapshot the page and capture the entered values.
- **Records**: each job reviewed gets an `applications` row. Status is `prospect` while preparing (also a company approached with no Job, and the standing LinkedIn / standalone-Resume rows), `applied` on submit (recorded with the Documents sent, by `/yaarjoy-navi-write`'s last step), or `skipped` with a `skip_reason` when the user drops it. Timestamps are UTC ISO read from the system clock at write time, never a remembered date.
- **Documents**: any Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study, Proposal letter, Platform profile, Story card or Gap report, for a Job, a Gig or standalone, goes through `/yaarjoy-navi-write`. It holds the research, curation, wording and honesty rules, and logs every Sent Document in `sent_document`, the only record of what was claimed.
- **File delivery across Remote Control**: Claude Code does not expose which client (phone vs laptop/VS Code) sent the current message. When you share a file, always do both: send it with `SendUserFile` and include its absolute repo path in chat.
- **Outcomes**: when an Application reaches `screening`, `interview`, `offer`, `rejected`, `no_response` or `withdrawn`, run `/yaarjoy-navi-log-outcome` right away. It feeds `docs/fit-playbook.md`, and only writes to Learned on the user's explicit confirmation.
- **Storage**: `navigator.db` (SQLite, in the data folder above, history in a private repo) holds everything captured, passwords included, until the user says otherwise. Freelance records (Gigs, Proposals, platform profiles) live in `freelance.db`: read `freelance/freelance.md` first. The schema grows on demand: ask the user what to record and when before adding a table. The exception is the career context (raw stories, Facts, narrative context, capabilities, working style, traits): it lives in `portfolio.db`, never in `navigator.db`. Read `portfolio/portfolio.md` first, before any query or write. `sent_document` in `navigator.db` (and the frozen `build_log` before it) is a narrower, settled exception: it snapshots each cited Fact's statement and numbers as they were when the Document was approved, as that Document's own audit record, not a second home for career context.
- **Live databases**: every session reads and writes the same copy, so a write is seen everywhere at once and needs no branch or merge. Open them through `scripts/data-dir.ts` (`openDb` waits for another session's write instead of failing). A schema change may only add, and runs at merge time (`assertNothingRemoved`). Undo a bad write from `backups/` or `history/` (`bun scripts/data-snapshot.ts restore <name>`), on the user's yes.

## Environment gotchas

- **Playwright "browser not installed"**: run `bunx @playwright/mcp@latest install-browser chrome-for-testing`. Plain `playwright install chromium` installs a build that doesn't match the MCP server.
- **Tests**: `bun test` runs every suite, the laptop's Pester tests included.
- **Scripting**: use bun (`bun:sqlite` for the DB). Node 24 is installed. Python 3.14 is managed by uv: run it with `uv run` (`python3.14` is not on PATH), and add packages with `uv add`, not `pip`.
- **Workday postings**: read them in the browser. `WebFetch` returns an empty page because Workday renders with JavaScript.
- **LinkedIn redirect links** (`linkedin.com/safety/go/?url=...`) return 404 in Playwright: open the decoded `url` parameter instead.
- **Click blocked by an overlay** (Breezy chat widget): navigate to the link's `href` instead.
- **Resume upload** on Breezy auto-fills the form with mis-parsed values: re-read every field and overwrite before the user reviews.
- **Empty snapshot file**: take a fresh `browser_snapshot`.
- **Several "[File chooser]" modal states**: the user clicked "Choose file" in Chrome while Playwright held the picker, which queues pickers and can swallow an upload silently. Clear each with `browser_file_upload` and no paths, then click the input and upload again.
- **Tectonic "File ... not found"** (e.g. `size11.clo` on a Cover letter): `build.ts` compiles cache-only (`-C`), so a package no earlier build used is missing. Fill the cache once: in a scratch directory holding `letter.tex` (or `template.tex`), a `fonts/` copy and a `content.tex`, run Tectonic's `-X compile <file> --bundle` with `TECTONIC_BUNDLE` from `build.ts`, without `-C`.
- **A tool copies its cache into each worktree** (`Invalid cross-device link` inside the sandbox): uv's 6 GB copies filled the disk (#214). Before adding a tool that installs from a cache, check its size in a fresh worktree: `docs/vm-setup.md`, Disk space.
- **Line endings change file hashes**: a file that passed through the Windows laptop (`core.autocrlf=true` there) can come back CRLF, with new bytes. Record every file hash (`artifact.sha256`, a provenance `txt_hash`) with `sha256File` from `scripts/portfolio/inbox-status.ts`, which reads CRLF as LF.

## One-off code

Every repeated job has a command; reach for it before writing code.

- **Database lookups**: `sqlite3 -readonly -safe /home/joy/navigator-data/<name>.db "SELECT ..."`, no file; only this read-only form is pre-approved (#229).
- **Read-back replies**: pipe the plan into `bun scripts/portfolio/apply-readback.ts` (`portfolio/portfolio.md`, Writing).
- **Resume versions**: edit the version's Selection JSON with Edit, then `bun resume/build.ts <selection.json> <draft name>` builds it into `resume/drafts/`.
- **Anything else**: `bun -e '<code>'` in bash; single quotes keep backslashes and `$` intact. Code that needs several runs goes in `scratch/` (git-ignored). At the end of the task, `trash-put` `scratch/`'s files in a command of its own.
- **Code needed a second time** becomes a tested command in `scripts/`.
