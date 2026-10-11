## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI, run through `gh-app` on navigator-vm. See `docs/agents/issue-tracker.md`.

### Issue order

Every open issue sits on the `Navigator` board in a Track, a line of work that moves in parallel with the others; blocked-by links on the issues give the order within and across Tracks. The board is how the job seeker cross-checks the work and how each session avoids starting something out of order.

- **Starting an issue**: read its blockers (`gh issue view <n> --json blockedBy`). An open blocker: name it and stop. Otherwise assign the issue to `codeapplied` first, so other sessions skip it; unassign it if the session ends with the issue still open.
- **Filing an issue**: place it in a Track (`gh-project set <n> <track>`) and add the links it needs.
- **Finding an order**: when one issue must come before another, add the link (`gh issue edit <n> --add-blocked-by <m>`) and comment the one-line reason on the blocked issue.
- **Closing an issue**: name in chat what it unblocked.
- **Choosing what's next**: among open, unblocked, unassigned issues, the one that unblocks the most others.
- Every change to Tracks or links is listed in chat, one line each.

### Triage labels

Defaults kept as-is: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Folder structure

```
/
├── CLAUDE.md            agent instructions (this file)
├── AGENTS.md            copy of the Agent skills section, for non-Claude tools
├── CONTEXT.md           domain language (Job, Application, ...)
├── data/
│   ├── navigator.db     SQLite: profile (applicant details), applications (every job reviewed or approached), accounts (site logins), sent_document (every Sent Document), build_log (frozen, pre-2026-09-23 Resumes)
│   ├── resumes/
│   │   └── current/     the Base Resume to send, one PDF and its Selection JSON per market (gtm-engineering-india.pdf); earlier versions live in git history
│   ├── documents/       other Documents kept as files: Cover letter PDFs, markdown
│   └── backups/         database copies made before each write (git-ignored, newest 20 per database)
├── resume/              Template, build and verify code; drafts/ holds the latest Draft per target (git-ignored)
├── scripts/             Portfolio, Document log, freelance and fit-playbook code
├── tools/parse-check/   Python readers (pdfplumber, docling) behind verify's parse check; .venv git-ignored
├── inbox/               raw career material in any format (stories, PDFs, drafts), the source the Portfolio is built from
├── references/          one folder per Reference (video, article, book): text.md, briefing.md, decisions.md
├── freelance/           freelance work, apart from job hunting; exactly two files
│   ├── freelance.db     SQLite: Gigs, Proposals, the platform profile record (account state, versions, weekly stats)
│   └── freelance.md     describes what is in freelance.db
├── portfolio/           career context on a timeline; exactly two files, nothing else beside them
│   ├── portfolio.db     SQLite: raw stories, Facts, narrative context, capabilities, working style, traits
│   └── portfolio.md     describes what is in portfolio.db, so an agent can find its way around it
├── docs/
│   ├── agents/          how skills use the issue tracker and domain docs; references.md for handling a Reference; work-export.md for working through a Work export
│   ├── adr/             architecture decisions, created when first recorded
│   ├── specs/           design specs the code and skills cite as "spec decision N"
│   ├── research/        cited research behind the writing rules
│   ├── vm-setup.md      how navigator-vm is built, step by step, to rebuild or change it
│   └── pet-projects.md  things the user builds themselves; structure not yet designed
├── scratch/             one-off code that needs several runs, emptied at the end of each task (git-ignored)
└── .playwright-mcp/     browser snapshots and logs (git-ignored)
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
- **Browser bridge**: the browser is the laptop's Chrome, reached through a tunnel. Before a session's first browser action, run `bun scripts/browser-doctor.ts` outside the sandbox (inside it, VM port 9222 is hidden and the tunnel reads as down); on `FAIL`, give the user its `fix:` lines and wait for "done". One Claude session drives the browser at a time.
- **Browser actions**: read pages and fill fields from the `profile` table. After every `browser_file_upload`, snapshot and confirm the page shows the file's name. Submit and Send wait for the user's go-ahead in chat.
- **Missing information**: ask the user to type it into the page. On "done" or "next", snapshot the page and capture the entered values.
- **Records**: each job reviewed gets an `applications` row. Status is `prospect` while preparing (also a company approached with no Job, and the standing LinkedIn / standalone-Resume rows), `applied` on submit (recorded with the Documents sent, by `/yaarjoy-navi-write`'s last step), or `skipped` with a `skip_reason` when the user drops it. Timestamps are UTC ISO read from the system clock at write time, never a remembered date.
- **Documents**: any Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study, Proposal letter, Platform profile, Story card or Gap report, for a Job, a Gig or standalone, goes through `/yaarjoy-navi-write`. It holds the research, curation, wording and honesty rules, and logs every Sent Document in `sent_document`, the only record of what was claimed.
- **Outcomes**: when an Application reaches `screening`, `interview`, `offer`, `rejected`, `no_response` or `withdrawn`, run `/yaarjoy-navi-log-outcome` right away. It feeds `docs/fit-playbook.md`, and only writes to Learned on the user's explicit confirmation.
- **Storage**: `data/navigator.db` (SQLite, committed, private repo) holds everything captured, passwords included, until the user says otherwise. Freelance records (Gigs, Proposals, platform profiles) live in `freelance/freelance.db`: read `freelance/freelance.md` first. The schema grows on demand: ask the user what to record and when before adding a table. The exception is the career context (raw stories, Facts, narrative context, capabilities, working style, traits): it lives in `portfolio/portfolio.db`, never in `data/navigator.db`. Read `portfolio/portfolio.md` first, before any query or write. `sent_document` in `data/navigator.db` (and the frozen `build_log` before it) is a narrower, settled exception: it snapshots each cited Fact's statement and numbers as they were when the Document was approved, as that Document's own audit record, not a second home for career context.
- **One branch writes a database at a time**: git can't merge two copies of a `.db`, so before writing to one, run `git log --branches --remotes --not HEAD --oneline -- <db>`. Any commit it lists is a write on another branch that this one lacks: stop and show the user the list, so that branch gets merged first.

## Environment gotchas

- **Playwright "browser not installed"**: run `bunx @playwright/mcp@latest install-browser chrome-for-testing`. Plain `playwright install chromium` installs a build that doesn't match the MCP server.
- **Scripting**: use bun (`bun:sqlite` for the DB) or PowerShell. Node 24 is installed. Python 3.14 is managed by uv: run it with `uv run` or `python3.14`, and add packages with `uv add`, not `pip`.
- **Workday postings**: read them in the browser. `WebFetch` returns an empty page because Workday renders with JavaScript.
- **LinkedIn redirect links** (`linkedin.com/safety/go/?url=...`) return 404 in Playwright: open the decoded `url` parameter instead.
- **Click blocked by an overlay** (Breezy chat widget): navigate to the link's `href` instead.
- **Resume upload** on Breezy auto-fills the form with mis-parsed values: re-read every field and overwrite before the user reviews.
- **Empty snapshot file**: take a fresh `browser_snapshot`.
- **Several "[File chooser]" modal states**: the user clicked "Choose file" in Chrome while Playwright held the picker, which queues pickers and can swallow an upload silently. Clear each with `browser_file_upload` and no paths, then click the input and upload again.
- **Tectonic "File ... not found"** (e.g. `size11.clo` on a Cover letter): `build.ts` compiles cache-only (`-C`), so a package no earlier build used is missing. Fill the cache once: in a scratch directory holding `letter.tex` (or `template.tex`), a `fonts/` copy and a `content.tex`, run Tectonic's `-X compile <file> --bundle` with `TECTONIC_BUNDLE` from `build.ts`, without `-C`.
- **Line endings change file hashes**: `core.autocrlf=true` stores text as LF and checks it out as CRLF, so a file written with LF gets new bytes on its next checkout. Record every file hash (`artifact.sha256`, a provenance `txt_hash`) with `sha256File` from `scripts/portfolio/inbox-status.ts`, which reads CRLF as LF.

## One-off code

Every repeated job has a command; reach for it before writing code.

- **Database lookups**: `sqlite3 <path to .db> "SELECT ..."`, no file.
- **Read-back replies**: pipe the plan into `bun scripts/portfolio/apply-readback.ts` (`portfolio/portfolio.md`, Writing).
- **Resume versions**: edit the version's Selection JSON with Edit, then `bun resume/build.ts <selection.json> <draft name>` builds it into `resume/drafts/`.
- **Anything else**: pipe the code into `bun run -` from a PowerShell single-quoted here-string (`@'...'@ | bun run -`), which keeps backslashes and `$` intact; `bun -e` in bash strips backslashes. Code that needs several runs goes in `scratch/` (git-ignored). At the end of the task, move `scratch/`'s files to the Recycle Bin in a command of its own: a PowerShell command chained to a delete was blocked and never ran.
- **Code needed a second time** becomes a tested command in `scripts/`.
