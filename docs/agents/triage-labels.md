# Labels

Every open issue carries one **move** label (whose move is next) and one **area** label: a **layer** label for a change to the environment (`CONTEXT.md`, Environment), or a job-hunt label for the career and job issues still open (#1325 D39); a wayfinder ticket adds its `wayfinder:<type>` (`issue-tracker.md`, Wayfinding operations). Who applies them, how they're listed, and the assignee: `github.md`, Labels and assignee.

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

**Layer labels** (#1333, #1325 D7 and D8): which part of Claude's setup an issue changes. Exactly one per issue, plus `safety` beside it when it applies; an issue that seems to need two layers usually needs splitting.

| Label | Covers |
| --- | --- |
| `behaviour` | how Claude thinks, writes, decides, learns and remembers: rules, skills, the thinking model, the expert path |
| `data` | database tables and the Portfolio's structure |
| `tools` | scripts, `ship`, `gh-app`, tests, the issue system, connections (browser, mail, Calendar) |
| `chat` | hooks, settings, permissions, mods, tmux panes and VS Code tabs, parent and child chats |
| `vm` | disk, installs, accounts, keys, cost and limits, backups and recovery |
| `safety` | secrets, security findings, what needs the job seeker's yes; beside a layer label |

**Job-hunt labels**, for the career and job issues that stay open until their own design talk (#1325 D39), and for a Source intake (job material): `resume`, `applying`, `portfolio`, `freelance`, as before. `setup` is retired: kept only for closed issues.
