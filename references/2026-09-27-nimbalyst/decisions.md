# Decisions

- 2026-09-27: outcome: **learning**. The user wants to learn how to set up and use Nimbalyst; no skill, agent or playbook note built. Setup path below is from docs.nimbalyst.com (read 2026-09-27), not yet run.
- 2026-09-27: the install (Nimbalyst 0.78.5, Windows `.exe` from GitHub releases, per the user) recorded in `~/.claude/installs.md`.
- 2026-09-27: `nimbalyst-local/` taken out of git and added to `.gitignore`, matching Nimbalyst's own repo. `nimbalyst-local/ai-actions.md` (the app's unedited seed template) stays on disk.
- 2026-09-27: `docs/agents/references.md` got a reading method for code repositories, first used here.

## Setup path (from the docs)

1. Learn the app outside Navigator first: **Help → Launch Tutorial** opens a sample workspace in `Documents\Nimbalyst Tutorial` (delete it when done).
2. **Settings → Application → Advanced → Analytics**: opt out of telemetry if wanted.
3. **Settings → Application → AI Providers → Claude Agent**: enable, log in with the Claude plan (a terminal opens; type `/login`), then **Refresh**.
4. Open `F:\navigator` as a workspace. Pick a permission mode at the trust gate; **Ask every time** or **Allow edits only** keep the "Submit and Send wait for the user" rule. Nimbalyst honours `.claude/settings.json`, and its `/` menu lists Navigator's skills (`/write`, `/ingest`, `/log-outcome`).
5. Optional: the guided quickstart prompt on docs.nimbalyst.com writes into `nimbalyst-quickstart/`; run it in the tutorial workspace, not Navigator.

## Paused (2026-09-28)

The user paused Nimbalyst to figure things out. Where it stood:

- A Claude session in `F:\navigator` hit "Workspace path is too shallow (depth 2, minimum 3)": Nimbalyst's check (`WorkspaceEventBus.ts`) counts `F:` as a level, so a folder at a drive root fails on Windows. Proposed fix, not done: a junction `F:\work\navigator` → `F:\navigator`. A `.lnk` shortcut does not work (Nimbalyst opens its parent folder).
- Every session opened in Navigator ran on OpenAI Codex `gpt-5.5`, which the user's ChatGPT login cannot access (404). Next step: start a new chat and pick a Claude model in the composer's model picker.
- A questionnaire (`/to-questionnaire`) was started, then set aside with this pause.

Open: whether Navigator's skills behave the same under Nimbalyst's bundled Claude Agent as under Claude Code (unverified).
