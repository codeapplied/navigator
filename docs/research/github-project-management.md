# Research: plugins and GitHub features for project management (navigator #365)

Read 2026-10-26 (IST). The job seeker asked (#362 start check, 2026-10-17): "you can advice from marketplace skills, plugins, hooks whatever which can improve my project management". This file compares what the 4 marketplaces known here, community marketplaces and GitHub's own docs offer against the current setup. It is a menu: nothing here is installed or switched on until the job seeker picks it (Install hygiene).

**Tags.** `[Read]` = I opened the file or page this session (date in the Source column). `[Unverified]` = a search snippet or a page that did not state it; not safe to build on. Judgement = reasoning about this setup, not a sourced claim.

Scope: tools that sit on top of GitHub Issues. Out: Linear, Jira and the like; the permission rules (#362); the Resume pipeline (#254). Earlier research on branches, PRs and worktrees: `docs/research/git-and-pm-with-claude.md`.

---

## What the setup does today

From `docs/issue-anatomy.md`, `.github/workflows/`, and the repo settings read 2026-10-26.

| Part | What it does |
|---|---|
| Navigator board (GitHub Project) | Status, Track, Size, Priority fields; WIP cap of 5 In progress (`gh-project`) |
| Blocked-by links + sub-issues | order within and across Tracks; `--add-blocked-by` |
| 4 workflows | `assignee-follows-you-next`, `choices-timer`, `choices` (flip to `claude-next` when a choice is met), `test` |
| 1 ruleset `main` | active; rules: `deletion`, `non_fast_forward`, `pull_request`, `required_status_checks`; no bypass actors `[Read]` via `gh api repos/codeapplied/navigator/rulesets` |
| Repo | private, owned by a user account (`codeapplied`), not an org `[Read]` |
| Skills / scripts | `yaarjoy-navi-issue-start`, `-issue-file`, `change-map.ts`, `issue-window.sh`, catch tray, parking band, `whats-waiting` agent |
| Bots | builder, reviewer (`codeapplied-reviewer[bot]`), `gh-app` identity |

---

## A. Plugins and skills

Marketplace counts read from each `marketplace.json` under `~/.claude/plugins/marketplaces/`, 2026-10-26: `claude-plugins-official` 315 plugins, `anthropic-agent-skills` 5, `mattpocock` 1 (`mattpocock-skills`, installed), `parallel-agent-skills` 1. The official list was filtered by keyword for project-management fit; the 5 anthropic-agent-skills plugins (document-skills, example-skills, claude-api, academy-guide, discernment-nudge) and `parallel-agent-skills` do no project management.

### Already installed that overlap

| Skill (mattpocock-skills) | Description (SKILL.md, read 2026-10-26) | Setup equivalent |
|---|---|---|
| `triage` | moves issues through a state machine of triage roles, writes agent-ready briefs | labels + `triage-labels.md`, `claude-next` |
| `to-tickets` | breaks a plan into tracer-bullet tickets with blocking edges, native blocking links on a real tracker | `yaarjoy-navi-issue-file` |
| `wayfinder` | maps work too big for one session as decision tickets, resolved one at a time | start check + sub-issues |
| `retro` | retrospective on a coding session | weekly slips review (`docs/agents/slips.md`) |
| `chief-of-staff` (in-progress folder) | long goal in one session, coordinating subagents | issue panes + `whats-waiting` |

Judgement: every one is a rival to a skill already built here. Nothing to gain by adopting; useful only as a source of wording to compare (see "Ideas" 9).

### Official marketplace: candidates

| Plugin | What it offers | Overlap / gap | Cost, licence, risk | Source |
|---|---|---|---|---|
| `project-artifact` | a living project status page (overview, workstream order, next steps) as a private claude.ai artifact; refresh re-gathers PR/CI state via `gh` and redeploys the same URL | the setup has no shareable status page; `whats-waiting` is terminal text | needs Claude Code's built-in `Artifact` tool, which needs a claude.ai login; README says "available in beta on Team and Enterprise plans". Whether the job seeker's plan has it: **[Unverified]** | `plugins/project-artifact/README.md`, read 2026-10-26 |
| `github` | official GitHub MCP server: issues, PRs, search | duplicates `gh-app` (bot identities, project fields via `gh-project`) | would add a second GitHub identity path; token handling differs | marketplace.json, read 2026-10-26 |
| `gitkraken` | commits, branches, PRs, issues across repos and trackers | duplicates `gh`; mostly for many-repo, many-tracker users | third-party (GitKraken) service | marketplace.json, read 2026-10-26 |
| `mergify` | CLI skills for merge queues, stacked PRs, flaky-test quarantine | the setup merges one PR at a time with auto-merge; no queue needed at 1 user | third-party service; paid tiers [Unverified] | marketplace.json, read 2026-10-26 |
| `claude-md-management` | audits CLAUDE.md quality, captures session learnings | CLAUDE.md / AGENTS.md are large and rule-heavy here; the `writing-for-agents` skill already guides edits | Anthropic; low risk | marketplace.json, read 2026-10-26 |
| `session-report`, `receipts` | HTML usage report from `~/.claude/projects` transcripts; a "what I shipped" report | usage, not project management; reads local transcripts only | Anthropic; `receipts` sends counts and project names to write the report up | marketplace.json, read 2026-10-26 |
| `code-review`, `pr-review-toolkit`, `commit-commands`, `feature-dev`, `ralph-loop`, `superpowers` | review, commit, feature workflows | each rival to `yaarjoy-navi-pr-review`, `yaarjoy-git`, the issue-start flow | not PM tools; listed so the filter is visible | marketplace.json, read 2026-10-26 |
| `linear`, `atlassian`, `asana`, `notion` | trackers | out of scope (replace GitHub Issues) | — | marketplace.json, read 2026-10-26 |

### Community marketplaces (all **unvetted**: nothing here has been read beyond its repo card)

| Repo | What it says it is | Stars, licence, last push (gh api, 2026-10-26) |
|---|---|---|
| `deanpeters/Product-Manager-Skills` | product-management methods for Claude Code and other agents | 7,664 · NOASSERTION · 2026-10-16 |
| `product-on-purpose/pm-skills` | 68 product-management skills, 6 sub-agents, workflows | 760 · Apache-2.0 · 2026-10-25 |
| `netresearch/claude-code-marketplace` | curated agent skills for AI-assisted development | 76 · MIT · 2026-10-25 |
| `JanSzewczyk/claude-plugins` | 10 agents and 25 skills (Next.js, product management, Git on GitHub) | 2 · MIT · 2026-10-13 |
| `znorris/claude-marketplace` | define-plan-implement-review-release skills, issue documents | 0 · MIT · 2026-07-14 |

Source for the descriptions: web search 2026-10-26 (snippets, not the repos' files). Judgement: the two large ones are product-management frameworks (roadmaps, discovery) written for teams shipping a product, not for one person running a job search through issues; no result covers GitHub Projects boards. None recommended.

---

## B. GitHub's own features

| Feature | What it offers | In use here? | Plan, price | Source |
|---|---|---|---|---|
| Rulesets | rules on branches and tags: block force push, require PRs and checks; push rulesets block paths, extensions, file size; bypass for roles, teams, GitHub Apps | yes, 1 ruleset (4 rules) | docs: available on "GitHub Team and GitHub Enterprise plans"; org-wide rulesets on Enterprise. The repo is private, user-owned and has an active ruleset, so the job seeker's plan evidently allows it; which plan is **[Unverified]** (billing API returned 403) | docs.github.com about-rulesets, 2026-10-26 |
| Push rulesets | block pushes by path, extension, size | no | private or internal repos | same page |
| Merge queue | serialises merges, re-tests each PR on the latest base | no | the docs page does not state plans **[Unverified]**; needs `merge_group` trigger in `test.yml` | docs.github.com managing-a-merge-queue, 2026-10-26 |
| Sub-issues | child issues, up to 100 per parent, 8 levels deep, across repos; progress via `gh issue view` and `--json parent,subIssues,subIssuesSummary` | yes | plan not stated on the page | docs.github.com adding-sub-issues, browsing-sub-issues, 2026-10-26 |
| Issue dependencies | blocked-by / blocking, "Blocked" icon on boards, `gh issue edit --add-blocked-by` | yes | plan not stated | docs.github.com creating-issue-dependencies, 2026-10-26 |
| Issue types | classify issues (Task, Bug, Feature by default), up to 25 per org; managed in **organization** settings | no; types query returns null here | docs describe it as an organization feature; user-owned repos **[Unverified]** | docs.github.com managing-issue-types-in-an-organization, 2026-10-26 |
| Projects layouts | table, board, roadmap; up to 50 fields incl. iteration (weekly planning) | table/board yes; roadmap and iterations: **[Unverified]** whether the board uses them | no plan limit stated | docs.github.com about-projects, 2026-10-26 |
| Projects built-in workflows | item closed → Done; PR merged → Done; item added → Todo; status changed → issue closed; auto-archive; auto-add by filter | the first two are on by default; others not checked | no plan limit stated | docs.github.com using-the-built-in-automations, 2026-10-26 |
| Project insights (charts) | current charts (items per assignee or iteration), historical charts (burn-up over time) | **yes** (found 2026-10-26 in the board's Insights: default Burn up, custom "Issues by label" and "Status chart"; the Burn up draws a 2-week history, so historical charts work on this account) | docs (Enterprise Server 3.11 page, older): Free can save 2 charts in private projects; Pro and Team unlimited; historical charts on Team and Enterprise Cloud. **Dated**, may have changed | search snippet of docs.github.com ES 3.11, 2026-10-26 **[Unverified]** for today |
| Actions: `actions/add-to-project` | adds new issues/PRs to a project; `GITHUB_TOKEN` cannot reach projects, so needs a GitHub App token or a PAT | board uses auto-add; mechanism not checked | free minutes: 2,000/month (Free), 3,000 (Pro, Team) for private repos; public repos' standard runners free; Linux 2-core $0.006/min beyond quota | docs.github.com automating-projects-using-actions and billing/github-actions, 2026-10-26 |
| GitHub Agentic Workflows (`gh aw`) | describe a workflow in plain language; compiles to a pinned Actions workflow; engines include Claude Code; writes only through declared "safe outputs"; per-run and per-day credit caps (1 AIC = $0.01; defaults 1,000 per run, 5,000 per day) | no | status not labelled (links a "technical preview deck"); how AIC bill to an account is **not stated** | github.github.com/gh-aw, 2026-10-26 |
| Advanced issue search | `AND`, `OR`, parentheses; `type:` filter | partly | GA 2025-04-09 | github.blog changelog 2025-04-09, 2026-10-26 |
| Plan prices | Free $0; Team $4/user/month for the first 12 months (footnote terms not shown); Enterprise $21/user/month for the first 12 months. No Pro (personal) row on the pricing page | — | — | github.com/pricing, 2026-10-26 |

---

## Ideas, with trade-offs (for the job seeker to pick)

"Reversible" = can be undone in one step with no leftover.

| # | Idea | Gains | Gives up / cost | Reversible | Recommend |
|---|---|---|---|---|---|
| 1 | `project-artifact` status page | one shareable page of the board and PR state; refresh in one line | needs claude.ai login Artifact tool, beta on Team/Enterprise (plan fit unverified); a second place the board state lives | yes: uninstall plugin | Check plan fit first; otherwise drop. Alternative with no install: a `lavish` page from `whats-waiting` output |
| 2 | Project insights chart: items by Status over time | see throughput and WIP cap hit rate | historical charts may need a paid plan (dated source) | yes | Try the free current chart first; no install |
| 3 | Project iterations (weekly) + roadmap view | the board shows what a week holds, not only what is next | one more field to keep right; Milestones already cover goal dates (`AGENTS.md`) | yes | Drop unless a weekly rhythm is wanted |
| 4 | Built-in "status changed → close issue" and auto-archive Done | fewer manual closes and a tidier board | two paths close issues (PR `Closes #n` today); archive hides history from the default view | yes | Auto-archive Done after N days only |
| 5 | Merge queue | safe merges when many PRs race | single user, PRs merged one at a time with auto-merge; `test.yml` change; plan support unverified | yes | Drop |
| 6 | Issue types | filter Bug / Feature / Task | org feature per docs; labels already do this | yes | Drop |
| 7 | `gh aw` agentic workflows (e.g. a daily triage or stale-issue note) | scheduled Claude work without a terminal open, under write-only-declared-outputs | technical preview, billing unclear, a new bot role (needs its own GitHub App, `docs/vm-setup.md`) | yes: delete workflow | Not now; revisit when it leaves preview |
| 8 | Community PM skill packs | method vocabulary | unvetted, unrelated to issues-and-board work, can inject instructions into every chat | yes | Drop |
| 9 | Compare `triage` / `to-tickets` / `wayfinder` wording with the setup's own skills | may sharpen `yaarjoy-navi-issue-file` | reading time; no install | n/a | Optional, one skill at a time |
| 10 | `claude-md-management` audit of `CLAUDE.md` / `AGENTS.md` | finds drift and bloat | a plugin that edits agent files, already guided by `writing-for-agents` | yes | Drop |

---

## What the setup does that the tools don't

- Work guard, WIP cap of 5, issue panes and worktrees per issue, and the start check before the first change: none of the plugins above offers these.
- Bot identities per role (builder, reviewer): `github` and `gitkraken` would add a second identity path.
- Choices flow (`choices.yml`, `you-next` / `claude-next`): no marketplace tool read does this.

## Not checked (honest gaps)

- The job seeker's GitHub plan (billing endpoint returned 403 for the app token).
- Whether the board uses iterations or the roadmap view (its Insights and Workflows pages were read on 2026-10-26, see Result; its views were not).
- Third-party plugins' contents beyond their marketplace entries (`gitkraken`, `mergify` and all community repos were not cloned or read).
- Merge queue plan support; issue types on user-owned repos.

---

## Result: the job seeker's picks (2026-10-26)

Pick given in chat: `1 check plan, 2 try, 4 yes, rest drop`.

| # | Pick | What was done | Checked |
|---|---|---|---|
| 1 | check plan | The Claude account is `claude_pro` (`~/.claude.json`, billing type and org type only). The plugin's README says its Artifact tool is "available in beta on Team and Enterprise plans"; this session's tool list has no `Artifact` tool. Dropped: not installed | 2026-10-26 |
| 2 | try | Nothing to add: the board's Insights already holds a Burn up chart (historical, 2 weeks drawn), "Issues by label" and "Status chart". Idea 2 was already in use; the table row "Project insights" above was corrected | 2026-10-26 |
| 4 | yes | Board Workflows page: **Auto-archive items** turned on, filter `is:issue is:closed updated:<@today-2w` (closed issues untouched for 2 weeks); the confirm box said it would archive the 17 matching items at once (not re-counted afterwards); it runs every 12 hours. Undo: Workflows, Auto-archive items, toggle off; archived items come back from the project's Archived items menu **[Unverified]** | 2026-10-26 |
| 3, 5, 6, 8, 10 | drop | nothing done | |
| 7 | not now | revisit when `gh aw` leaves preview | |
| 9 | optional | not started | |

Also seen on the Workflows page: 8 of 11 workflows on now; **Item reopened** shows a red mark and **Code changes requested** and **Code review approved** are off. Not touched.
