# Labels

Every open issue carries one **move** label (whose move it is next) and one **area** label (which part of the job hunt it serves). A wayfinder ticket carries its `wayfinder:<type>` label as well (`issue-tracker.md`, Wayfinding operations).

## Claude labels, the job seeker corrects

Claude chooses and applies every label itself (the job seeker's choice, 2026-10-13: confirming each one was tiring):

1. Apply one move and one area label when creating the issue.
2. In the same message, list each issue's labels with a one-line reason: `#112 → you-next, setup: needs your Azure login, which Claude can't do.`
3. When the job seeker names a different label, swap it and list the change the same way.

Every later change follows the same steps: work starting, a blocker closing, an issue closing as `dropped`, a `wayfinder:*` label. This holds for skills that label issues themselves (`to-spec`, `to-tickets`, `triage`, `wayfinder`).

## Assignee

`codeapplied` is assigned exactly when an issue is open and `you-next`, so the job seeker's "assigned to me" list is their to-do list (#168). `.github/workflows/assignee-follows-you-next.yml` keeps it in step on every label change, the job seeker's own edits included; Claude changes the label and leaves the assignee to it. Whether a Claude chat is on an issue is the board's Status, In progress (`AGENTS.md`, Starting an issue).

## Move labels

| Label | Meaning | mattpocock-skills role |
| --- | --- | --- |
| `claude-next` | Claude's turn: it moves next, starting with the start check (`AGENTS.md`) | `ready-for-agent` |
| `you-next` | needs the job seeker's decision, information or action | `ready-for-human`, `needs-info` |
| `waiting` | waiting on someone outside: a company, Oracle, a recruiter | none |
| `dropped` | closed; will not be done | `wontfix` |
| no label | not sorted yet | `needs-triage` |

When a skill names a role ("apply the AFK-ready triage label"), apply the label in its row.

## Kept by a script

| Label | Meaning | Set by |
| --- | --- | --- |
| `answer-waiting` | a Question on the issue is answered and not yet spent, or its answer came too late or was refused and is not dismissed: Claude's turn, never the job seeker's (#870, reverses #860 Q2 for answered Questions) | `scripts/relay/reconcile.ts`, every 5 min; nobody sets it by hand |

## Area labels

| Label | Covers |
| --- | --- |
| `resume` | Resumes, the Base Resume, the Template, build and verify code |
| `applying` | Jobs, Applications, Cover letters, Form answers, Outreach messages, the browser bridge |
| `portfolio` | career material: the Inbox, Facts, Read-backs, Elocity evidence, certifications |
| `freelance` | Gigs, Proposals, Platform profiles |
| `setup` | the VM, tools, sandbox, board, repo upkeep |
