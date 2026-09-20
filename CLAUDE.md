## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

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
├── joypalnavaneeth_6369555936.pdf   resume; path in profile.resume_path
├── docs/
│   ├── agents/          how skills use the issue tracker and domain docs
│   └── adr/             architecture decisions, created when first recorded
└── .playwright-mcp/     browser snapshots and logs (git-ignored)
```

## Agent files

Load `mattpocock-skills:writing-for-agents` before writing or editing any agent-facing file: CLAUDE.md, AGENTS.md, skills, and the docs they point to.

## Job application workflow

Exploration phase: apply to a few jobs one at a time, learn the process, find patterns. Navigator features come after.

- **Bare URL message**: open it in the Playwright browser and wait for the user.
- **Browser actions**: read pages and fill fields from the `profile` table. Submit and Send wait for the user's go-ahead in chat.
- **Missing information**: ask the user to type it into the page. On "done" or "next", snapshot the page and capture the entered values.
- **Records**: each job reviewed gets an `applications` row. Status is `applied` on submit, or `skipped` with a `skip_reason` when the user drops it. Timestamps are UTC ISO read from the system clock at write time, never a remembered date.
- **Storage**: `data/navigator.db` (SQLite, committed, private repo) holds everything captured, passwords included, until the user says otherwise. The schema grows on demand: ask the user what to record and when before adding a table.

## Environment gotchas

- **Playwright "browser not installed"**: run `bunx @playwright/mcp@latest install-browser chrome-for-testing`. Plain `playwright install chromium` installs a build that doesn't match the MCP server.
- **Scripting**: use bun (`bun:sqlite` for the DB) or PowerShell. `python` is the Microsoft Store stub and Node is absent.
- **Workday postings**: read them in the browser. `WebFetch` returns an empty page because Workday renders with JavaScript.
- **LinkedIn redirect links** (`linkedin.com/safety/go/?url=...`) return 404 in Playwright: open the decoded `url` parameter instead.
- **Click blocked by an overlay** (Breezy chat widget): navigate to the link's `href` instead.
- **Resume upload** on Breezy auto-fills the form with mis-parsed values: re-read every field and overwrite before the user reviews.
- **Empty snapshot file**: take a fresh `browser_snapshot`.
- **Windows paths in scripts**: `bun -e` in bash strips backslashes, so write the script to the scratchpad and `bun run` it. A PowerShell command chained to `Remove-Item` was blocked and never ran, so leave scratch scripts in the scratchpad.
