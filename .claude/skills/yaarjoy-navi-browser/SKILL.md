---
name: yaarjoy-navi-browser
description: How to drive the browser in navigator - the laptop's Chrome reached through a tunnel from the VM, via Playwright MCP. Holds the browser doctor check, filling and uploading on job sites, and site gotchas (Workday, LinkedIn redirects, Breezy, file choosers). Use before the first browser action in a session, after any browser action fails, and when a job site misbehaves.
---

# Driving the browser

The rule lives in `CLAUDE.md`, Job application workflow: Claude sessions share Chrome, a tab each, and Submit and Send wait for the user's go-ahead in chat.

## Sharing Chrome: a tab each (#600)

Several sessions drive the same Chrome at once; the doctor's `session` hop never fails and lists the others as a note. Tabs carry no owner, so the rule is yours to keep:

- Your first browser action opens your own tab (`browser_tabs` `new`) and works only in it.
- Never close, navigate or select another session's tab; a tab you didn't open is someone else's.
- When your browser work ends, close your own tab, never the last tab in the window. Closing leaves another session's tab as the current one, so select your own tab (`browser_tabs` `select`) before your next action while you still have one open (checked 2026-10-25, #600).
- The doctor's `tabs` hop may wake or name sleeping tabs of other sessions: that is expected.

## Before the first action, and after any failure

The browser is the laptop's Chrome, reached through a tunnel. Before a session's first browser action, and after any browser action that fails, run `bun scripts/browser-doctor.ts`, then retry the action. The doctor reopens a Chrome closed while the launcher runs, and Playwright MCP reconnects to it in the same session (checked 2026-10-13, #141). It also wakes tabs Chrome's Memory Saver put to sleep: a 30 s `initializeServer` timeout on the first Playwright call after hours idle, while the doctor says `bridge ok`, is a sleeping tab (#417); run the doctor, which wakes it (the laptop briefly shows that tab), then retry. On `FAIL`, give the user its `fix:` lines and wait for "done".

## Filling a page

- **Browser actions**: read pages and fill fields from the `profile` table. After every `browser_file_upload`, snapshot and confirm the page shows the file's name. Submit and Send wait for the user's go-ahead in chat.
- **Missing information**: ask the user to type it into the page. On "done" or "next", snapshot the page and capture the entered values.

## Gotchas

- **Playwright "browser not installed"**: run `bunx @playwright/mcp@latest install-browser chrome-for-testing`. Plain `playwright install chromium` installs a build that doesn't match the MCP server.
- **Workday postings**: read them in the browser. `WebFetch` returns an empty page because Workday renders with JavaScript.
- **LinkedIn redirect links** (`linkedin.com/safety/go/?url=...`) return 404 in Playwright: open the decoded `url` parameter instead.
- **Click blocked by an overlay** (Breezy chat widget): navigate to the link's `href` instead.
- **Resume upload** on Breezy auto-fills the form with mis-parsed values: re-read every field and overwrite before the user reviews.
- **Private issue attachment** (a PDF or image on a navigator issue, `github.com/user-attachments/files/...`): GitHub answers 404 to the bot's login (`gh-app me` is gone, #856). Read it through Playwright's own request (`page.request.get(url)`), which uses Chrome's GitHub login, and save the bytes to `scratch/` through `browser_evaluate`'s `filename`, then read the file with the Read tool (PDF via `pages`). Delete the `scratch/` copy when done. Untested as of 2026-10-24 (#588): confirm on first use and fix this line.
- **Empty snapshot file**: take a fresh `browser_snapshot`.
- **White screenshot**: the site is zoomed in the laptop's Chrome (GitHub sits at 80%, the job seeker's choice), and Playwright aims a viewport screenshot as if at 100%. Take it with `fullPage: true`, which captures the page at any zoom (#465).
- **Several "[File chooser]" modal states**: the user clicked "Choose file" in Chrome while Playwright held the picker, which queues pickers and can swallow an upload silently. Clear each with `browser_file_upload` and no paths, then click the input and upload again.
