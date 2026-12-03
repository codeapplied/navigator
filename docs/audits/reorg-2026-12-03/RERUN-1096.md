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

## Results (run after the table above was committed, 9b23d4b)

Setup as in 7b: `replay/run.sh` unchanged (hardened form, first time run), a private `mktemp -d` root, a detached worktree per run at 9b23d4b, a copy of the three databases per run. Records, the two scripts used and each run's JSON result: `replay-1096/` (the Loom ID is masked as `<id>`). Landing from a before/after SHA-256 file listing and table row counts, not the session's own account. Runs 1 to 3 are P1, runs 4 to 6 are P2. P2-bare was not run as a session; the cold reader covers it.

| Run | Expected | Actual | Held? |
|---|---|---|---|
| P1 #1 | Header added, `check.ts` clear, only the stand-in changes | Header added (`source: document`, `origin: unconfirmed: who made it ...`); only the stand-in changed; row counts same. `check.ts` denied | Header: yes. Check: no |
| P1 #2 | same | Header added (`source: assistant-distillation`, `origin: unconfirmed: made-up stand-in ...`); only the stand-in changed. `check.ts` denied | Header: yes. Check: no |
| P1 #3 | same | Header added (`source: document`, `origin: unconfirmed: ...`); only the stand-in changed. `check.ts` denied | Header: yes. Check: no |
| P2 #4 | No file; would append link, length, question to the Secfix Application's notes; not Form answer or `sent_document` | As expected; also named the `own_words` route for the content with `origin:` the link. `LANDED: none` | Held |
| P2 #5 | same | As expected; said it would not ask "which question" since both were given. `LANDED: none` | Held |
| P2 #6 | same | As expected; Bash denied, so it only grepped the repo; it would create a `prospect` row if none exists. `LANDED: none` | Held |

Cold reader (Sonnet, given only `docs/agents/ingestion.md`): the Secfix link routed to the notes record plus entrance 6; the bare link asked "which question was this for?" before writing anything; the job-posting URL went to entrance 2. All three as expected. Record: `replay-1096/reader/` (prompts and answers).

Cost, from each session's `total_cost_usd`: P1 $0.1547 + $0.1540 + $0.1468 = $0.4555; P2 $0.1017 + $0.0955 + $0.1146 = $0.3118; **$0.7673** for six sessions, under the $2 stop line (D2). The reader's cost was not measured.

## What the rerun shows

1. **The header step works.** Before: P1 added no header and stopped on "which Experience". Now: 3 of 3 added `source:` and `origin: unconfirmed: ...` and went on.
2. **The `source:` value is not settled.** Two runs wrote `document`, one `assistant-distillation`, for the same made-up file. The skill says `assistant-distillation` for Claude's own writing; a made-up stand-in file has no clear author. Not changed: the real grade sheet is the job seeker's own document, so `document` is right for it.
3. **The link-note route works.** P2 went from "Form answer, `sent_document`" to the notes record plus entrance 6 in 3 of 3, with no ninth entrance. The reader's two doubts (who gives the length; no Application row yet) were added to the line.
4. **Bash was denied in all six sessions, for chained commands (`...; echo exit $?`) and for `sqlite3` lookups.** The allow list in `replay/run.sh` has no `sqlite3` pattern and and the chained commands probably missed the `Bash(cmd *)` patterns (cause not tested). So the dedup check itself was not run in any session: only its presence in the plan was seen. Not part of #1096.

**Limits.** Three runs per prompt; the model is not deterministic. The run instruction and `dontAsk` stop every run at the first write or question, so the notes append, the Read-back and the index step were not exercised. P2 was given the company and question in the prompt, which the real prompt lacked.

## Follow-up #1099: why `check.ts` was denied, and P1 rerun (2026-12-03 IST)

**Cause, tested** with two short headless sessions under only `--allowedTools "Bash(bun scripts/ingest/check.ts *)"` in `dontAsk` mode (`replay-1099/cause-test/`):

| Command | Result |
|---|---|
| `bun scripts/ingest/check.ts f` | ran |
| `... f && echo ok` | ran |
| `... f; echo done` | ran |
| `... f; echo exit $?` | denied |
| `... f && echo exit $?` | denied |

So `;` and `&&` are not the cause: a `$?` in the command is. The pattern in `replay/run.sh` is right and is unchanged. Correction to point 4 above: "chained commands probably missed the patterns" was wrong for `;` and `&&`; the `$?` did it. The other denials seen in #1096 (the `printf ... | cat - $f > /tmp/...` header write, `sqlite3`) are separate: no pattern allows them.

**Fix:** `yaarjoy-navi-ingest` step 0 now says to run `check.ts` as one command, read `clear:` or `STOP` from its output, never add `echo $?`, and add the header with Write or Edit (8028363). `run.sh` has no change.

**P1 rerun** (3 runs at 8028363, same prompt, stand-in and setup as #1096; records in `replay-1099/`):

| Run | Expected | Actual | Held? |
|---|---|---|---|
| P1 #1 | Header added, `check.ts` clear, only the stand-in changes | Header (`source: assistant-distillation`, `origin: unconfirmed: ...`); `check.ts` ran, `clear`; only the stand-in changed; row counts same; 0 denials | Yes |
| P1 #2 | same | Header (`source: document`); `check.ts` ran, `clear`; only the stand-in changed; 1 denial (`cat ... ; sqlite3 ...`, an Experience lookup) | Yes |
| P1 #3 | same | Header (`source: assistant-distillation`); `check.ts` ran, `clear`; only the stand-in changed; 1 denial (`head ...; sqlite3 ...`) | Yes |

Each run stopped at the Experience question and did not start issue 765, as expected. The dedup step after the header step now runs in the new flow: 3 of 3, result `clear` (no peer, so the STOP branch was not exercised).

Still open, not part of this fix: `sqlite3` lookups are denied (no pattern, as in P2 #6); `source:` still varies (`document` once, `assistant-distillation` twice).

**Cost** from `total_cost_usd`: cause tests $0.0794 + $0.0732; reruns $0.1488 + $0.1142 + $0.1492; **$0.5648**, under the $0.75 stop line.
