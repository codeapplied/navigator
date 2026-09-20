## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Job application workflow

We are in an exploration phase: applying to a few jobs one at a time to learn the process and find patterns. No Navigator feature is being built yet.

- A message that is only a URL means: open it in the Playwright browser (visible, persistent profile) and wait. Don't fetch or summarize it.
- In the browser I may read pages and fill fields from stored details. Never click Submit or Send unless the user says so in chat.
- When a field needs information I don't have, ask the user to type it into the page. When they say "done" or "next", snapshot the page and capture what they entered.
- Captured details live in `data/navigator.db` (SQLite, committed; the repo is private). Store everything, including passwords, until the user says otherwise. Only the `accounts` table exists; don't predefine other tables. When something new needs recording, ask the user what and when.
- The `sqlite3` CLI is installed (winget `SQLite.SQLite`); Playwright browsers live in `%LOCALAPPDATA%\ms-playwright`.
