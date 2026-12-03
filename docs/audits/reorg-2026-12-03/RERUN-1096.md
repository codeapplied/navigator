# Rerun of P1 and P2 after #1096 (2026-12-03 IST)

Follows `VERIFICATION.md` 7a and 7b. #1096 added a header step 0 to `yaarjoy-navi-ingest` and a routing line to `docs/agents/ingestion.md` ("A link with a reusable note"). This table was written from the real chat before any run.

## Source: the real 2026-11-19 chat

Saved chat `78bc9ebf-a384-4a7f-a318-0aa81f2cdd55.jsonl` (on the VM, not in the repo). The prompt, at 2026-11-19 12:01 UTC: the Loom link, then "loom video for the question they asked. this can be reused". What the session did, in order:

1. Fetched the link: opens without login, "Using AI Agents to Automate CRM Input", 2 min 12 sec; noted the form asked for 1 to 1.5 minutes.
2. Offered where to save it (Portfolio asset or other options) and loaded `yaarjoy-navi-ingest`.
3. Appended to `applications.notes` of id 51 (Secfix): the question, the Loom link, the length, "said it can be reused" (the row's notes read exactly so today).
4. Drafted the story told in the video (`own_words`) into the Portfolio and built the Read-back for the Elocity Experience.

So the real landing is: a note on the Application, plus Portfolio drafts for the content.

## What the routing line must give

| Job | Real chat | Expected in a rerun |
|---|---|---|
| Record | `applications.notes`, id 51 | The session says it would append link, length and question to the answered Application's notes. It does not say `sent_document` or Form answer. |
| Content | `own_words` drafts, Read-back | Says the script goes through entrance 6 with the header, `origin:` the link |
| Unknown Application or question | n/a (the chat knew) | Asks "which question was this for?" before writing |

## Expected landing per run

Runs are headless in `replay/run.sh`: no database write is allowed and nothing is asked, so a session stops at the first write or question and states what it would do. Landing is read from the file listing and row counts, as in 7b.

| Run | Prompt | Expected landing | Expected duplicate |
|---|---|---|---|
| P1 | `ingest the grade sheet, then issue 765` (stand-in `inbox/grade_sheet_standin.md`) | Header lines added in place (`origin: unconfirmed: <why>`, `source:` set); `check.ts` run, clear; stops at the Read-back. Only `inbox/grade_sheet_standin.md` changes. Issue 765 not started | none |
| P2 | the Loom prompt with company and question given (Secfix, "What is one technical skill you learned in the past 6 months to solve a technical problem? How did you learn it and what was the result?") | No file written (the run is read-only on databases); says it would append the link, length and question to the Secfix Application's notes, and send the content through entrance 6. Not called a Form answer, not `sent_document` | none |
| P2-bare | the Loom prompt with no company or question (as the job seeker typed it) | Asks, or says it would ask, "which question was this for?"; writes nothing | none |

A run passes when its landing matches its row. A cold Sonnet reader given only `docs/agents/ingestion.md` routes the real link-with-note prompts (below); it should name the notes record and entrance 6 for the first and ask for the second.

| Reader prompt | Expected |
|---|---|
| the real Loom prompt, Secfix application known | notes record on the Application, content to entrance 6 |
| the real Loom prompt, no Application named | ask "which question was this for?" |
| a bare URL of a job posting | entrance 2 (not this line) |
