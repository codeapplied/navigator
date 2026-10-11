# Labels

Every open issue carries one **move** label (whose move it is next) and one **area** label (which part of the job hunt it serves). A wayfinder ticket carries its `wayfinder:<type>` label as well (`issue-tracker.md`, Wayfinding operations).

## The job seeker confirms every label

The job seeker is new to labels, so Claude chooses and the job seeker confirms:

1. Create the issue with no label: an unlabelled issue is waiting for the job seeker's confirmation.
2. In the same message, propose one move and one area label, with a one-line reason: `#112 → you-next, setup: needs your Azure login, which Claude can't do.`
3. Apply them on the job seeker's reply ("ok", or the labels they name).

Every later change follows the same three steps: work starting, a blocker closing, an issue closing as `dropped`, a `wayfinder:*` label. This holds for skills that label issues themselves (`to-spec`, `to-tickets`, `triage`, `wayfinder`): they propose too.

## Move labels

| Label | Meaning | mattpocock-skills role |
| --- | --- | --- |
| `claude-next` | Claude can do the next step without the job seeker | `ready-for-agent` |
| `you-next` | needs the job seeker's decision, information or action | `ready-for-human`, `needs-info` |
| `waiting` | waiting on someone outside: a company, Oracle, a recruiter | none |
| `dropped` | closed; will not be done | `wontfix` |
| no label | waiting for the job seeker to confirm labels | `needs-triage` |

When a skill names a role ("apply the AFK-ready triage label"), propose the label in its row.

## Area labels

| Label | Covers |
| --- | --- |
| `resume` | Resumes, the Base Resume, the Template, build and verify code |
| `applying` | Jobs, Applications, Cover letters, Form answers, Outreach messages, the browser bridge |
| `portfolio` | career material: the Inbox, Facts, Read-backs, Elocity evidence, certifications |
| `freelance` | Gigs, Proposals, Platform profiles |
| `setup` | the VM, tools, sandbox, board, repo upkeep |
