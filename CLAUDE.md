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
├── CONTEXT.md           domain language (Job, ...)
├── data/
│   └── navigator.db     SQLite: everything captured from applications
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
- **Browser actions**: read pages and fill fields from stored details. Submit and Send wait for the user's go-ahead in chat.
- **Missing information**: ask the user to type it into the page. On "done" or "next", snapshot the page and capture the entered values.
- **Storage**: `data/navigator.db` (SQLite, committed, private repo) holds everything captured, passwords included, until the user says otherwise. The schema grows on demand: ask the user what to record and when before adding a table.

## Environment gotchas

- **Playwright "browser not installed"**: run `bunx @playwright/mcp@latest install-browser chrome-for-testing`. Plain `playwright install chromium` installs a build that doesn't match the MCP server.
- **Scripting**: use bun (`bun:sqlite` for the DB) or PowerShell. `python` is the Microsoft Store stub and Node is absent.
- **Workday postings**: read them in the browser. `WebFetch` returns an empty page because Workday renders with JavaScript.
