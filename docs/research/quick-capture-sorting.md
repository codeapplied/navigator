# Research: one capture box, sorted into cards, confirmed, then routed

Sources were read on 2026-10-27, for #238. Context: the job seeker wants a Lavish page with one big box (text plus screenshots). Claude sorts the text into cards by kind (career story, idea for Navigator, pain point, question for Claude, critique), shows them for a one-click OK, then routes each (story to the Portfolio, idea or pain point to the catch tray, question answered in chat).

Confidence tags, as in `docs/research/pr-review-reporting.md`: **Verified** (fetched; the claim is on the page), **Search-only** (seen only in a search excerpt), **Judgement** (synthesis for this project), **Unverified** (no primary source found).

## Bottom line

1. **The established pattern is capture first, sort later, as two separate steps.** GTD's five steps are Capture, Clarify, Organize, Reflect, Engage; capture is "any and everything that has your attention into a collection tool", clarify asks "is it actionable?" and files it (Verified, gettingthingsdone.com/what-is-gtd, 2026-10-27). Your page is a capture box with the clarify step done by Claude.
2. **AI sorting tools mostly show a preview and apply nothing until you confirm.** Todoist "Extract tasks" (text, pasted or attached files and images): "Nothing is added to Todoist until you confirm", with edit or remove per task in the preview (Verified, todoist.com/help/todoist/todoist-and-ai/capture-tasks-from-text-images-and-documents-cAflh0WKe). Tana: "AI in Tana never changes your content ... without your approval. Every change arrives as a proposal", each with Accept / Discard, editable while pending, plus Accept All (Verified, tana.inc/learn/features/proposals).
3. **Silent apply exists only as an opt-in, per property.** Linear Triage Intelligence suggests team, project, assignee, label; each property type can be set to show, hide or auto-apply, and a suggestion can be accepted, declined or inspected for why it was made (Verified, linear.app/docs/triage-intelligence).
4. **The standard name for the box is "inbox" (the place) fed by "capture" (the act); the items are "items".** Details in the terms table.

## Tools compared (questions 1 and 2)

| Tool | One box or fields | Sort at capture or later | AI sort: confirm or silent | Kinds | Screenshots / attachments | Source |
|---|---|---|---|---|---|---|
| GTD | One collection tool per place; "ubiquitous collection tools" | Later: Clarify is a separate step run on the in-tray | No AI; the person decides per item | Actionable (next action, project) vs not (trash, reference, hold) | Not specified in the pages read | Verified, gettingthingsdone.com/what-is-gtd; GTD and iPad guide (2021) PDF on gettingthingsdone.com |
| Todoist Quick Add / Ramble / Extract tasks | One box; Quick Add parses dates, labels, priority from words | At capture, but into the Inbox by default; moved later | Preview shown; nothing added until confirmed; per-task edit and remove; voice edits by "Actually, I meant..." and "Remove that" | Only tasks (kinds are your projects and labels) | Extract tasks accepts text, files, images; if none found, add an instruction beside it | Verified, todoist.com/help/todoist/todoist-and-ai/dictate-to-add-tasks-with-ramble-P1Raq7vVF and the Extract tasks page |
| Things Quick Entry | One small window (title, notes); Autofill grabs a link to the page, email or file you are in | At capture you may file it with keyboard shortcuts, else it lands in the Inbox | No AI | To-do only | A file becomes a link to where it lives on your Mac, not a copy | Verified, culturedcode.com/things/support/articles/2803569 and /2249437 (2025-12-01) |
| Tana | One capture tab; destination Today / Tomorrow / Inbox; optional supertag | AI autofills the tag's fields at capture (voice memos, paid plans) | AI changes arrive as proposals; Accept, Discard, Accept All, "Ask for changes..." | Supertags you define | Photos and text on mobile; meeting screenshots ride along into the created record | Verified, outliner.tana.inc/docs/tana-mobile; tana.inc/learn/features/proposals; tana.inc/learn/features/meetings.md |
| Linear Triage and Asks | Asks: Slack, email or web form; forms may add fields | Later: Triage is "a special inbox"; accept (1), decline (2), duplicate (3), snooze (H) | Triage Intelligence: suggest, with reasons; auto-apply optional | Issue properties (team, label, priority) | Duplicate action moves attachments to the surviving issue | Verified, linear.app/docs/triage; /docs/linear-asks; /docs/triage-intelligence |
| Notion AI Autofill | Fills database properties | Later, on a database | Preview of what it will fill; "always check the accuracy" | Your properties | Not checked | Search-only, notion.com/help/autofill |
| Mem, Reflect, Apple/Google feedback capture | not read | | | | | Unverified (no primary page on auto-sorting found; Reflect's site lists only web clips and audio memos, reflect.app, Search-only) |

## Confirming and correcting (question 2)

| Mode | Where a primary source shows it | Gains / gives up (Judgement) |
|---|---|---|
| Per-item confirm | Todoist preview (edit or remove each task); Tana Accept / Discard; Linear accept / decline | Catches wrong kinds; slower with many items |
| Batch confirm | Tana "Accept All"; Todoist "Add task(s)" after the preview | One click, but the user must have seen the list; Tana still keeps edit-before-accept |
| Silent apply with undo | Linear auto-apply, opt-in per property; NN/g advises Undo, but warns a few-second snackbar is easy to miss (Verified, nngroup.com/articles/user-control-and-freedom, 2020-11-29) | Fastest; wrong routing goes unseen. Weak fit for writes into the Portfolio |

- **Wrong-kind correction.** No source documents a "change this card's kind" control by name. Closest: Tana lets you edit a proposal in place or type "Ask for changes..." and the AI revises it; Todoist lets you edit or remove each task. Linear lets a rule be refined after "persistent suggestion themes that are incorrect" (Verified, same pages). A re-label control is Unverified as a published pattern.
- **Splitting and merging.** Todoist's Extract tasks turns one pasted text into several tasks (the split is the AI's); manual add is allowed in the preview. Linear merges at triage: marking a duplicate lets you choose the issue to merge into, moves attachments, and cancels the duplicate (Verified, linear.app/docs/triage). Tana: re-running extraction "updates existing outcomes rather than creating duplicates" (Verified, tana.inc/learn/features/meetings.md). Manual split of one card into two is Unverified.
- Tana goes further for writes into other services: they are always a drafted action you approve, and "Sending is never something a chat can do by itself" (Verified, tana.inc/learn/features/proposals).

## Names (question 3)

| Term | Used by | Meaning there |
|---|---|---|
| Capture | GTD (step 1), Todoist ("Quick Add", "Capture tasks"), Tana ("Capture tab"), Things (Quick Entry) | The act of getting a thing out of your head |
| Inbox / in-tray | GTD ("clarify your in-tray"), Todoist Inbox, Things Inbox, Tana Inbox | The place captured items wait. A GTD forum thread distinguishes the capture tool from the inbox (Search-only, forum.gettingthingsdone.com thread 17192, 2021-11-24; a user post, not Allen) |
| Triage | Linear | Sorting incoming items by accept / decline / duplicate / snooze, in a "special inbox" |
| Brain dump | Not in the primary pages read; GTD calls the one-time full sweep a "Mind Sweep" (Verified, GTD and iPad guide PDF) | |
| Items / tasks / issues | GTD "items"; Todoist "tasks"; Linear "issues"; Tana "proposals" and "outcomes" for AI output | The sorted pieces |

## Always-on versus on demand (question 4)

- GTD says the collection tools must be "ubiquitous" and be set up in the first step of implementation (Verified, GTD and iPad guide PDF and GTD paper organizers guide, gettingthingsdone.com, read 2026-10-27). A GTD forum post paraphrases Allen on carrying capture devices wherever you go (Search-only, forum thread 18149, 2023-10-21).
- Todoist, Things and Tana all put capture one shortcut or tap away (Quick Add `q`, Things `Ctrl Space`, Tana home-screen widgets) (Verified, pages above).
- The cost of a capture point that is not always available: no primary page found that measures it. A GTD forum poster says capturing with extra detail "is more likely to make your mind switch gears" (Search-only, forum thread 17197, 2021-11-27). Treat the cost as Unverified.
- Todoist caps AI capture at 10 sessions a month on the free plan, counted only when a task is found (Verified, Ramble page); a reminder that AI sorting has a per-use cost.

## What it means for #238 (Judgement)

| Choice | Recommendation | Why |
|---|---|---|
| Box | One big box, text plus pasted screenshots, no required fields | Matches GTD and Todoist Extract tasks; sorting is Claude's job |
| Sort | Claude proposes cards, nothing is written until the OK | Every AI tool above that writes to your data previews first (Todoist, Tana) |
| Confirm | Per-card edit of the kind, plus one batch "OK all" | Tana and Todoist both offer both; a wrong kind sends a story to the wrong store |
| Silent apply | Not for the Portfolio; maybe later for catch-tray items, as Linear makes it opt-in per property | A wrong Portfolio write is harder to undo than a catch-tray row |
| Kinds | Five fixed kinds, plus an "unsure" card the user labels | GTD's clarify also has trash / reference / hold buckets |
| Fix-ups | Cards need edit, change kind, delete, split and merge; copy Linear's pick-the-target merge | Split and re-label are not documented patterns; test them with the job seeker |
| Screenshots | Keep them attached to the card they belong to (Tana carries screenshots into the created record; Things stores a link, not a copy) | Evidence stays with the idea |
| Availability | Aim for always-on (a stable page or shortcut); an on-demand page loses the thought | GTD "ubiquitous"; the cost itself is Unverified |
| Name | "Inbox" for the place, "capture" for the act, "cards" for the pieces | Primary sources use these; avoid "brain dump" |

Open for the grill: is "question for Claude" captured here or just asked in chat; whether the catch tray and this inbox stay two lists (Linear keeps Triage separate from the team's normal views).
