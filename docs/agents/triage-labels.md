# Labels

Every open issue carries one **move** label (whose move is next) and one **area** label (which part of the job hunt it serves); a wayfinder ticket adds its `wayfinder:<type>` (`issue-tracker.md`, Wayfinding operations). Who applies them, how they're listed, and the assignee: `github.md`, Labels and assignee.

## Move labels

| Label | Meaning | mattpocock-skills role |
| --- | --- | --- |
| `claude-next` | Claude's turn: it moves next, starting with the start check (`AGENTS.md`) | `ready-for-agent` |
| `you-next` | needs the job seeker's decision, information or action; `codeapplied` assigned with it (#168) | `ready-for-human`, `needs-info` |
| `waiting` | waiting on someone outside: a company, Oracle, a recruiter | none |
| `dropped` | closed; will not be done | `wontfix` |
| no label | not sorted yet | `needs-triage` |

When a skill names a role ("apply the AFK-ready triage label"), apply the label in its row.

## Kept by a script

| Label | Meaning | Set by |
| --- | --- | --- |
| `answer-waiting` | a Question is answered and not yet spent, or its answer came too late or was refused and is not dismissed: Claude's turn (#870, reverses #860 Q2 for answered Questions) | `scripts/relay/reconcile.ts`, every 5 min; never by hand |

## Area labels

| Label | Covers |
| --- | --- |
| `resume` | Resumes, the Base Resume, the Template, build and verify code |
| `applying` | Jobs, Applications, Cover letters, Form answers, Outreach messages, the browser bridge |
| `portfolio` | career material: the Inbox, Facts, Read-backs, Elocity evidence, certifications |
| `freelance` | Gigs, Proposals, Platform profiles |
| `setup` | the VM, tools, sandbox, board, repo upkeep |
