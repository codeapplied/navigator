## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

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
│   └── navigator.db     SQLite: profile (applicant details), applications (every job reviewed), accounts (site logins)
├── inbox/               raw career material in any format (stories, PDFs, drafts), the source the Portfolio is built from
├── portfolio/           career context on a timeline; exactly two files, nothing else beside them
│   ├── portfolio.db     SQLite: raw stories, Facts, narrative context, capabilities, working style, traits
│   └── portfolio.md     describes what is in portfolio.db, so an agent can find its way around it
├── docs/
│   ├── agents/          how skills use the issue tracker and domain docs
│   └── adr/             architecture decisions, created when first recorded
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

## Job application workflow

Exploration phase: apply to a few jobs one at a time, learn the process, find patterns. Navigator features come after.

- **Bare URL message**: open it in the Playwright browser and wait for the user.
- **Browser actions**: read pages and fill fields from the `profile` table. Submit and Send wait for the user's go-ahead in chat.
- **Missing information**: ask the user to type it into the page. On "done" or "next", snapshot the page and capture the entered values.
- **Records**: each job reviewed gets an `applications` row. Status is `applied` on submit, or `skipped` with a `skip_reason` when the user drops it. Timestamps are UTC ISO read from the system clock at write time, never a remembered date.
- **Curating a Selection**: before building a Selection for a stated Job, follow `docs/agents/resume-curation.md` in full — per-job research, surveying the whole confirmed Portfolio, mapping requirements, and (its Reference section) verifying every Fact/number/claim-limit yourself. Nothing mechanical does this anymore; skipping a step is the only way it gets skipped.
- **Bullet wording**: drafting or selecting a resume Bullet's text, consult `docs/agents/resume-authoring.md` (XYZ formula, verb bank, cross-bullet coherence) before treating it as final. This governs wording quality only — correctness (citation, claim limits) is `resume-curation.md`'s Reference section.
- **Base/full Resume request**: asked for a general or full Resume rather than one for a stated Job, follow `resume-curation.md` identically except the one-page rule (step 6) doesn't apply — the render is allowed to run longer than a page.
- **After a Resume is finalized**: append one entry to `docs/resume-log.md` (`resume-curation.md` step 7) — the only record of what was actually claimed.
- **Outcomes**: when an Application reaches `screening`/`interview` or closes (`rejected`/`offer`/`no_response`; `withdrawn` excluded), log it to `docs/fit-playbook.md` via `scripts/fit-playbook/playbook.ts`'s `logObservation()` right away — don't wait for a later status. A noticed pattern goes through the same file's `canPromote()`/`promoteToLearned()`, which only writes to Learned on the user's explicit confirmation.
- **Storage**: `data/navigator.db` (SQLite, committed, private repo) holds everything captured, passwords included, until the user says otherwise. The schema grows on demand: ask the user what to record and when before adding a table. The exception is the career context (raw stories, Facts, narrative context, capabilities, working style, traits): it lives in `portfolio/portfolio.db`, never in `data/navigator.db`. Read `portfolio/portfolio.md` first, before any query or write. `build_log` in `data/navigator.db` is a narrower, settled exception to that: it snapshots a cited Fact's statement and numbers as they were at render time, as that render's own audit record — not a second home for career context.

## Environment gotchas

- **Playwright "browser not installed"**: run `bunx @playwright/mcp@latest install-browser chrome-for-testing`. Plain `playwright install chromium` installs a build that doesn't match the MCP server.
- **Scripting**: use bun (`bun:sqlite` for the DB) or PowerShell. `python` is the Microsoft Store stub and Node is absent.
- **Workday postings**: read them in the browser. `WebFetch` returns an empty page because Workday renders with JavaScript.
- **LinkedIn redirect links** (`linkedin.com/safety/go/?url=...`) return 404 in Playwright: open the decoded `url` parameter instead.
- **Click blocked by an overlay** (Breezy chat widget): navigate to the link's `href` instead.
- **Resume upload** on Breezy auto-fills the form with mis-parsed values: re-read every field and overwrite before the user reviews.
- **Empty snapshot file**: take a fresh `browser_snapshot`.
- **Windows paths in scripts**: `bun -e` in bash strips backslashes, so write the script to the scratchpad and `bun run` it. A PowerShell command chained to `Remove-Item` was blocked and never ran, so leave scratch scripts in the scratchpad.
