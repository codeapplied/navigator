# Ingestion contract

Settled in #1082 (D9, D10, D13, D16). One contract under every entrance, so a note is checked against what exists before it lands, and its route is on it. `yaarjoy-navi-ingest` stays the Portfolio stage (steps 3 to 5 for entrances 6 and 7).

## The five steps

1. **Land**: write to the entrance's canonical location (table below).
2. **Identify**: every `inbox/` note and Reference starts with a header (below).
3. **Dedup before write**: `bun scripts/ingest/check.ts <file> [--against <file-or-folder>...]`. A folder named with `--against` is searched with its sub-folders (`--against references` for a new Reference, #1087). It hashes with `sha256File` (CRLF read as LF), then compares 5-word shingles against the files of the same kind (default: the same folder), either way round. At 0.5 or more it stops and prints the line diff for the job seeker; they decide: drop the new note, replace the old, or keep both with a reason in the header. It also lists each employer from `portfolio.db` the note names without the stored title: the database holds the title, a note never restates it. Exit 0 clear, 1 stop.
4. **Draft and Read-back**: `yaarjoy-navi-ingest` steps 3 to 5, unchanged.
5. **Index**: `bun scripts/docs-index.ts --write` regenerates `docs/README.md` (a kind label per doc: how-to, reference, explanation, record, source; never hand-edited, no folder moves). `--check` exits 1 when it is stale or a doc has no kind rule yet; a new folder under `docs/` gets its rule in the script.

## Header

First lines of every `inbox/` note and Reference text, then a blank line:

```
source: sync | own_words | assistant-distillation | document
origin: <path or URL; "unconfirmed: <why>" when the route is not known>
```

A note that fails Dedup and is kept anyway adds `kept-beside: <path>` and the reason. Raw files that cannot carry text (PDFs, images) keep their `.provenance.json` sidecar instead.

A header changes a recorded note's hash, so `inbox-status.ts` lists it as `changed` until a Read-back updates its `artifact.sha256` (`yaarjoy-navi-ingest`, step 3).

## Entrances

| # | Entrance | Canonical location | Filename | Template | Dedup key |
|---|---|---|---|---|---|
| 1 | `jot` | Capture page, then by card kind | none for chat answers; story to Portfolio | `docs/agents/capture.md` cards | chunk text hash |
| 2 | bare URL, `post` | a Share row (job-needs tally) | n/a | `docs/agents/job-needs.md` | URL |
| 3 | `ref <url>` | `references/` | `YYYY-MM-DD-slug/` | text.md, briefing.md, decisions.md | URL, then `check.ts` containment |
| 4 | `find jobs` | table in chat, then entrance 2 | n/a | n/a | URL |
| 5 | `gig <url>` | `freelance.db` | n/a | `yaarjoy-navi-gig` | URL |
| 6 | file in `inbox/`, career story, recall | Portfolio via `yaarjoy-navi-ingest` | `<topic>.md` with the header | `own_words` chunk | `inbox-status.ts` hash and location, then `check.ts` |
| 7 | Work export | drafts to `yaarjoy-navi-ingest` | n/a | `docs/agents/work-export.md` | as 6 |
| 8 | mail | `scripts/mail/` | n/a | `.claude/rules/mail.md` | message id |

The user's words stay as they are; the contract adds no ninth.

**A link with a "reusable" note** (a Loom or other link the job seeker made for a question an employer asked, with "this can be reused", #1096) matches no row above, and is no Share, Reference or Form answer. It is a Document asset with two jobs:

1. **A record on what it answered**: append the link, its length and the question to the `notes` of the Application it answered (`applications`, the way a Resume's note is kept). `sent_document` does not fit: its `kind` list has no video or link, its rows need cited confirmed Facts, and a row is never edited. The question bank (`answer_version`) does not fit either: it holds scored text rounds.
2. **Its content, when it has some** (the script, the story told in it): follows entrance 6, as an `own_words` note with the header, `origin:` the link.

The length is the job seeker's to give, or read from the link when a fetch is allowed; leave it out rather than guess. No Application row for the company yet: make it a `prospect` first (`CLAUDE.md`, Records). When the Application or question is unknown, ask "which question was this for?" before writing either.

## Naming (new files only; existing names stay, D10)

| Kind | Rule | Example |
|---|---|---|
| Reference | `YYYY-MM-DD-slug/` | `references/2026-10-19-linear-write-issues/` |
| Sent Document | `<kind>-<slug>_<UTC stamp>.md` | `data/documents/platform_profile-upwork_20260928T081544Z.md` |
| ADR | `NNNN-slug.md` | `docs/adr/0009-live-databases-outside-git.md` |
| Research note | `<topic>-<slug>.md`; a topic with 3+ notes gets a subfolder from then on | `docs/research/resume-summary-structure.md` |
| Audit | `docs/audits/<topic>/` | `docs/audits/tooling/` |
| Inbox source | `<topic>.md` with the header | `inbox/easyflux/narrative.md` |

## One source per fact

Job titles, dates and numbers about the job seeker live in `portfolio.db`; any other file points there or uses a placeholder. What a Sent Document claimed lives in `sent_document`; files in `data/documents/` are never edited.
