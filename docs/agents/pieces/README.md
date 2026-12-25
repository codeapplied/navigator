# Piece cards (#1298, part of #1287)

A **piece card** is the one prompt a worker chat starts from. The lead copies the card's file here to `<job folder>/cards/<piece>.md` (`<job folder>` = `/home/joy/navigator-data/companies/<company>/job-<n>`), fills each `<…>` (check: `grep -n "<[^>]*>" <card> | grep -v "piece done:\|<job folder>\|<slug>\|<IST>"` prints nothing (those four stay by design: the worker fills them)), and opens the worker with `scripts/vm/worker-window.sh open <card> <model>` (#1297). Nothing is handed to a worker by memory: what it needs is on its card or arrives by the hand-off rule below.

The pilot's lessons the template answers (Job 139, `pilot-log.md`): a worker contradicted S1's checked posting date (08:06), could not find the Hunter key (08:08), sent to a profile that did not match (08:26), left `applications.stage` unwritten (09:35), and its tray notes died with its chat (09:35).

## The template

`_template.md` holds every field. Each card, in order:

| Field | What goes in it |
|---|---|
| `label:` (line 1) | `label: <emoji> <company>·<piece>`: the launcher refuses a card without it (#1297 D1). No quote, `$`, backtick, backslash, `#` or `\|`. |
| Lead | The lead's session name and pane, so the worker can SendMessage it (`family.ts check <lead> message` first). |
| The piece | What to do, by the stage's rule file and section. |
| Inputs | Files by path. **S1's checked facts** go in full, each with its source and date (a worker without them redoes or contradicts them). |
| `waits on:` | Files the worker needs that may not exist yet, comma-separated, paths relative to the job folder (`../dossier.md` for company files). `waits on: none` when it needs nothing. The worker starts on the rest and does not guess what is missing. |
| Output | Exactly one file, by path. |
| Tools and keys | Each tool the piece uses and where its key sits (`/home/joy/.config/email-finders/hunter.env`; read into a variable, never printed). |
| Stage | Who writes `applications.stage` and the `S<n> done` note: the lead, unless the card says the worker. |
| Stops | Conditions where the worker stops and asks before acting (below). |
| Done when | A check the lead can read in the output file. |
| Model | Sonnet to read and search, Opus to write and judge (#1287 D6). |
| Rules | The shared block: writes only its output file, asks the lead first, the job seeker confirms every send, upload and Submit in the worker's own pane, notes (below), and the closing `piece done:` message. |

**Stops, every card:** an identity that does not match the people file or the posting (a different place, title or company): stop before the click and tell the job seeker. A box that asks for something new (a limit, a Premium offer, a sign-in): stop and ask. A fact on the card that the page contradicts: stop, quote both, and ask the lead.

**State line (#1300):** the shared Rules block opens every worker reply with the state line and sends one push per wait; the format is in `docs/agents/apply-process.md`, State line.

**Notes (#1299):** each worker logs with `bun scripts/vm/note.ts add "<job folder>" <piece> worker "<what>" --cause .. --suggestion .. --evidence ..`, one row at once in `<job folder>/notes/<piece>.md` (N1, N2 ..: when IST from the clock, from, what happened, cause, suggestion, evidence), so a crash loses none. The job seeker's `📝` lines go in the same way with `job-seeker`, word for word, never acted on, in any job chat, lead included (the lead logs them under piece `lead`). The worker's catch-tray notes end with its chat, so they go here too (pilot-log 09:35). Nothing is fixed mid-run (#1287 D11).

**After Submit** the lead runs `bun scripts/vm/note.ts merge "<job folder>"`: one table in `<job folder>/notes.md`, rows with the same words counted `seen n×`; it joins near-duplicates in other words by hand, then shows the table and clarifies each row with the job seeker, one at a time, with its recommendation. Accepted rows become issues by `yaarjoy-navi-issue-file`; declined rows go on `/home/joy/navigator-data/notes-dropped.md` with the date, the note and the reason. The Job is not closed until every row is accepted, declined or parked.

## The hand-off rule (the lead's)

`waits on:` names files; the lead carries them (#1298 D3).

1. When opening a worker, the lead reads its `waits on:` line and records each file it still lacks in `index.md`, under the worker's row: `waits on <file> since <IST>`.
2. The lead watches the job folder for those files (`ls` of the paths, each time a worker reports `piece done:`; a piece that is slow gets one `ls` per reply).
3. When a file lands, the lead sends its path to each worker waiting on it, in one SendMessage (`family.ts check <pane> message` first): `file ready: <path> (from <piece>)`. It then writes `handed <file> to <piece> at <IST>` in `index.md` under that worker's row.
4. A file that exists when the worker opens is named in Inputs, not in `waits on:`.
5. Time is read from the system clock at the moment of the write, never a worker's own words (pilot-log 08:54).

## The cards

| Card | Piece (stage) | Model | Waits on |
|---|---|---|---|
| `dossier.md` | company research (W1 S2) | Sonnet | none |
| `people.md` | people search, plus plain connect and follow on the same visit (W1 S2, #1287 D8) | Sonnet | none |
| `fit-check.md` | Fit check and tailored Resume (W1 S3) | Opus | `../dossier.md` |
| `form-read.md` | read the form's questions (W1 S4 input) | Sonnet | none |
| `form-answers.md` | answers, typed into the real form, and Submit in one chat (W1 S4 and S5, #1287 D3, D9) | Opus | `form.md`, `../dossier.md`, `people.md`, `fit-check.md` |
| `messages.md` | S6 messages after Submit | Opus | `people.md`, `first-touch.md`, `answers.md`, `../dossier.md` |

The people card holds the plain requests and follows (the pilot's separate `first-touch` card): `people.md` is written first in its visit, then `first-touch.md` is its second output. Its Output names both files.
