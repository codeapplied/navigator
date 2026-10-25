# Handling a Reference

Settled with the user on 2026-09-27. Done by hand, not yet a skill: the user says when the hand-run phase ends and the process becomes one.

## 1. Read it

Pick the reading method by, in order: least time, fewest tokens, least noise, runs on this laptop (i5-1135G7, 7.7 GB RAM, no NVIDIA GPU), free or open source, reliable by reviews. Ask the user before settling on one. Raise privacy whenever material would leave the machine. Every install follows the install hygiene rule in the global CLAUDE.md.

- **YouTube**: `yt-dlp --js-runtimes node --skip-download --write-subs --write-auto-subs --sub-langs "en.*" --sub-format json3`, then flatten the json3 to timestamped text. Auto-generated captions mishear names, numbers and jargon: list the likely ones in the Briefing and check only those a built thing depends on. When the transcript points at the screen ("as you can see"), screenshot that moment in the Playwright browser. A video with no captions: propose `whisper.cpp` (plus FFmpeg for audio) and wait for the go-ahead.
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
