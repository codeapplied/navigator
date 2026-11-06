# Working through a Work export

A Work export (`CONTEXT.md`) is pulled once, while access lasts, and worked
from the local copy after that. Elocity (Microsoft 365, pulled 2026-09-29;
Pipedrive, 2026-10-09 to 2026-11-06, #88) is the only one so far: its
copies and its own notes, `work-export.md`, sit in
`inbox/elocity/workFiles/` (git-ignored). Its code was one-off and is gone;
these steps are what carries over to the next one. Code for a step that
needs several runs goes in `scratch/`.

## 1. Pull

Before pulling anything, prove the access is read-only and narrowed to what
the pull needs. Where the access can be narrowed (Microsoft Graph), show
that a request outside it is refused: Elocity's mail dry run logged another
user's mailbox, the user list, every site and every group each as
`Lock: <request> -> refused`. Where it can't (a CRM token carries its
user's full rights), the pull's code sends GET requests only and logs each
one in `call_log`, so the log shows nothing was changed: one request
function, an allow-list of read paths, the token in a header and never
logged.

A CRM's API spends a daily budget the employer's own tools share, so the
pull is metered (Pipedrive, #88):

- Read the budget from each response's headers (Pipedrive:
  `x-daily-ratelimit-token-remaining`, not in its docs). Before the first
  batch, measure what one call costs in tokens on about 20 calls.
- Cap your own spend over a rolling 24 hours. The vendor's day resets at
  its server's midnight, not IST: a cap counted by date let two runs fall
  in one Pipedrive day at twice the cap.
- Pause below a company floor that leaves the employer room, on two low
  readings in a row: the first call after a quiet day read 99,999 left,
  the next 359,980.
- One batch per run, ending on a REPORT line (done, refused, rows, the job
  seeker's share, cost), so each run is one "resume" from the job seeker.
- Store contact details (emails, phones, any value shaped like an email)
  as a hash: equal codes still match, and the values never land.

Store the copy verbatim: one SQLite file, `work-export.db`, beside an
`export/` folder of downloaded files. One table per kind of record
(messages, attachments, calendar events, files), each file row with its
`local_path` and `sha256`, and a `call_log` of every request (url, status,
UTC time). Write `work-export.md` beside it: what each table holds, what was
left out and why (the job seeker's decision, or out of reach), and the
confidentiality rule from `CONTEXT.md`.

Done when every in-scope folder's stored count matches the source's own
count, or `work-export.md` explains the difference.

## 2. Filter

Give every message a named keep or drop rule, saved as message id, thread
id, rule. Rules that held for Elocity:

- keep: sent by the job seeker, their drafts, mail from a person
- keep: task-tool notifications that carry task names the export can't reach
- drop: meeting replies (Accepted, Declined, Tentative, Canceled), newsletters
  and no-reply senders
- drop: notifications from a tool that gets its own session (Elocity's
  Pipedrive mail, flagged for the Pipedrive session)

A thread is kept when any of its messages is kept.

Done when the rule counts add up to the total message count.

## 3. Thread map

One line per thread: date, tier, workstream, signal, latest sender, folder,
subject. Tier by the job seeker's part in it: wrote it, copied or named,
task or invite, a person but no sign of the job seeker, automated only.
Group every thread the job seeker wrote, or was copied or named on, into
workstreams (Elocity's included outreach and demos, supplier sourcing,
tenders, CRM). Show the counts per workstream.

Done when every such thread sits in exactly one workstream and the job
seeker has picked which workstreams to read in full.

## 4. Read and draft

Read the chosen threads and files. Draft candidate Facts with their
numbers, each citing its message or file id. Mark anything the Portfolio
already holds, and anything that contradicts it.

Done when every chosen thread is drafted, a duplicate, or not career
content.

## 5. Read-back

Hand the drafts to `/yaarjoy-navi-ingest`. Nothing becomes a Fact before the
job seeker confirms it.
