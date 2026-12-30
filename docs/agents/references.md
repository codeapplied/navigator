# Handling a Reference

Settled with the user on 2026-09-27. Done by hand, not yet a skill: the user says when the hand-run phase ends and the process becomes one.

## 0. From the phone: the Source intake form (#1120)

The job seeker can file a source from the phone with the **Source intake** issue form (`.github/ISSUE_TEMPLATE/3-source-intake.yml`): link, kind (video, article, book, code repository, file, other), pasted text or an attachment, why it matters in their words, what they want from it. It only files an issue labelled `claude-next` (nothing is written to the Portfolio before the Read-back). `.github/workflows/source-intake.yml` (`scripts/intake-source.ts`) then comments a warning asking them to rotate when the text looks like a secret (their text is never edited), and appends the Scene from their own words. Run `issue <n>` to start; the Scene read-back opens the start check.

- **An attachment**: the workflow cannot download it (a private repo's attachment opens only in a signed-in browser; `GITHUB_TOKEN` gets 404, #1120 D6). At `issue <n>`, open the issue in Claude's Chrome (`yaarjoy-navi-browser`; confirm it is signed in to GitHub first), download the file, save it under `inbox/` with its header (`docs/agents/ingestion.md`). Never store a session cookie.
- **Then** go on as below: a video, article, book or repository follows sections 1 to 3; a file follows ingestion entrance 6.

## 1. Read it

Pick the reading method by, in order: least time, fewest tokens, least noise, runs on this laptop (i5-1135G7, 7.7 GB RAM, no NVIDIA GPU), free or open source, reliable by reviews. Ask the user before settling on one. Raise privacy whenever material would leave the machine. Every install follows the install hygiene rule in the global CLAUDE.md.

- **YouTube**: try `yt-dlp --js-runtimes node --skip-download --write-subs --write-auto-subs --sub-langs "en.*" --sub-format json3` first, then flatten the json3 to timestamped text. It is not installed on the laptop yet: ask first (3 MB). On the VM it usually stopped at "Sign in to confirm you're not a bot", since YouTube blocks cloud IP ranges (#1118); from the laptop's home connection it is untested, so replace this line with what the first try shows. When it fails, use the fallback, `youtube-transcript.io` (#1118):
  - **Call**: `POST https://www.youtube-transcript.io/api/transcripts`, body `{"ids":["<video id>"]}`, header `Authorization: Basic <token>`. Read the token from `~/.config/youtube-transcript-io.env` (outside the repo) inside the command; never print, echo or log it, and never open that file to show it. Only the public video ID leaves the machine. Limits: 5 requests per 10 s, 50 ids per request.
  - **Token form** (a cold read found this 2026-12-04; the variable name was not read): the file holds one `NAME=value` line, and the bare token worked after `Basic `. Take the value inside the curl command, for example `-H "Authorization: Basic $(sed -n '1s/^[^=]*=//p' ~/.config/youtube-transcript-io.env)"`. Listing or sourcing the file in a separate command is blocked by auto mode.
  - **Flatten** (the response is a JSON array; `[0].tracks[0].transcript` is a list of `{start, dur, text}`, `start` in seconds, `text` may hold line breaks): pipe the response to `bun -e 'const r=JSON.parse(await Bun.stdin.text());for(const s of r[0].tracks[0].transcript){const t=Math.floor(+s.start);console.log("["+String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0")+"] "+s.text.replace(/\s+/g," "))}'`, the `[mm:ss] text` form `text.md` uses. Keep the raw response out of the repo (a new folder under `/tmp`) and delete it afterwards.
  - **Plan, as checked 2026-12-04**: the job seeker's key is on the **Free** plan and worked (HTTP 200, 1 of 25 monthly transcripts used). The site's pricing page (fetched 2026-12-01) lists API access as not included in Free (Plus: $9.99 a month, 1,000 transcripts). So it may stop working: check before relying on it, and on an HTTP 401/403/429 or a spent quota, treat it as failed. No plan is bought or changed by Claude.
  - **On failure** (service down, quota spent, no key): ask the job seeker to paste the transcript, as the ingest skill does. Never pass browser cookies to any tool (`--cookies-from-browser` included), and never add a proxy.
  - **Record the route** in the Reference's `text.md` `Fetched:` line, under the `Source:` URL: `yt-dlp`, `youtube-transcript.io API` or `pasted by the user`, with the fetch date. When `yt-dlp` was tried and failed first, name only the route that gave the text.
  - Auto-generated captions mishear names, numbers and jargon: list the likely ones in the Briefing and check only those a built thing depends on. When the transcript points at the screen ("as you can see"), screenshot that moment in the Playwright browser. A video with no captions: propose `whisper.cpp` (plus FFmpeg for audio) and wait for the go-ahead.
- **Article**: Mozilla Readability for the article text (ask before installing it); the Playwright browser for pages built by JavaScript; a PDF the user saves for paywalled ones.
- **Code repository**: the README through `gh-app gh api repos/<owner>/<repo>/readme -H "Accept: application/vnd.github.raw"`, no clone; `gh-app gh search code --repo` for specific questions. Brief its licence, last push and stars (`gh-app gh repo view --json`), and what it sends off the machine (telemetry, servers). Check whether it is already installed or already in Navigator's files.
- **Book**: `pdftotext` for a PDF; unzip an EPUB and strip its HTML with bun; a scanned book needs OCR, proposed when one comes up. One chapter at a time, one Briefing per chapter; the user picks which chapters to go deeper on.

## 2. Brief

The Briefing: what it claims, what could be acted on, what is weak or unproven, the creator's stake in the claims, and what is new against earlier References and existing skills. About 5 lines when the user said `know`.

## 3. Grill

Grill the user on what is useful and what is not, until each part has an outcome: an Upgrade to an existing skill (check first), a new skill, agent or tool, a playbook note, a Portfolio entry, or nothing (with one line why). A Reference the user says describes them (`me`) goes through `/yaarjoy-navi-ingest`: a Viewpoint, Goal or Stand-in source confirmed in their own words, never a Fact or trait on its own. A thing the user wants to build themselves goes on `docs/pet-projects.md`.

## 4. Build and hand over

Anything built that decides for the user ships with an Operator's card beside it (e.g. `.claude/skills/<name>/OPERATOR.md`), and the user runs it once on a real case, each step explained, before relying on it. Check against independent sources only the Reference's claims the built thing depends on.

## 5. Keep

`references/<YYYY-MM-DD>-<slug>/`: `text.md` (the cleaned text; for a book, the file path instead; for a code repository, the README), `briefing.md`, `decisions.md` (what became what, what was dropped and why, claims checked, links to Operator's cards). Delete raw downloads once cleaned.
