# Research: how a PR review should report to the job seeker

Sources were read on 2026-10-21, for #535. Context: since #528 a second Claude reviews every navigator and claude-config PR before it merges, and since #531 it posts as `codeapplied-reviewer[bot]`. Its first finding (PR #534) was one terse line the job seeker "can't find and understand". The ask: a report that says at a glance whether the job seeker must decide, in plain words, with visuals, a firm check that the visuals work, and a record readable "even after months of work and fixing things".

Confidence tags, as in `docs/research/resume-institution-rankings.md`: **Verified** (fetched, the claim is on the page), **Search-only** (seen only in a search excerpt), **Judgement** (synthesis for this project, not a sourced claim).

## Bottom line

1. **Mark each finding's severity with a fixed set of marks**: 🔴 a bug to fix before merging · 🟡 minor, worth fixing, not blocking · 🟣 a bug that was there before this PR (Verified, Anthropic Help Center, "Set up Code Review for Claude Code"; code.claude.com/docs/en/code-review). Each finding carries its reasoning: why it was flagged and how it was checked (Verified, same page).
2. **One summary comment, plus the detail per finding**; a short note when nothing is found (Verified, claude.com/blog/code-review, 2026-03-09; code.claude.com/docs/en/code-review).
3. **The review never approves or blocks: merging stays a human call** (Verified, both Anthropic pages). Here that means the job seeker decides every finding; the reviewer's mark only says how strongly Claude recommends a fix.
4. **Flag only what affects correctness or the stated plan.** "A reviewer prompted to find gaps will usually report some, even when the work is sound … Tell the reviewer to flag only gaps that affect correctness or the stated requirements, and treat the rest as optional" (Verified, code.claude.com/docs/en/best-practices, "Add an adversarial review step"). Matches the #528 agent's "report only bugs".
5. **Verify a finding before posting it**; Anthropic's plugin posts only findings scored 80 or more out of 100 for confidence (Search-only, claude.com/marketplace/plugins/code-review). Anthropic reports under 1% of its Code Review findings marked incorrect by engineers (Verified, claude.com/blog/code-review).
6. **A comment is useful when it finds a real defect and is easy to understand**: comprehensibility and politeness predict usefulness alongside the defect itself (Verified, Turzo & Bosu, "What makes a code review useful to OpenDev developers?", Empirical Software Engineering 2023, arXiv 2302.11686). About a third of review comments were not useful to their readers at Microsoft (34.5%, Bosu, Greiler & Bird, MSR 2015, as cited by arXiv 2307.00692; Search-only for the figure), and usefulness falls as a change touches more files (Verified, Microsoft Research abstract).
7. **Label every comment with its kind and whether it blocks**: `<label> [decorations]: <subject>` then the why and next steps; `(blocking)` / `(non-blocking)` (Verified, conventionalcomments.org). Here the mark (point 1) plus "Blocks merge?" and "Needs you?" columns carry the same information.

## What this project does with it (Judgement)

| Source point | Here |
|---|---|
| Severity marks (1) | 🔴 🟡 🟣 per finding, in the folded details Claude reads |
| Reasoning per finding (1), easy to understand (6) | plain words first, then why it matters, where, and a before → after `diff` box; a "New to this?" fold glosses terms the job seeker hasn't used |
| One summary comment (2) | one comment per review: one line when nothing needs the job seeker (✅ all clear, or ✅ found N mistakes, Claude is fixing them), else a 🟪 box with everyday questions; code details in a fold, Details (for Claude) |
| Merging stays human (3) | the job seeker decides only what changes what they get, pay or risk (their rule, `~/.claude/rules/plain-language.md`): a **choice** (`docs/agents/issue-tracker.md`, Asking the job seeker to choose), 🟪 box, `@codeapplied`, one tick per question (rule `each:N`), `you-next` on the PR. A plain bug is Claude's to fix, then stamped on the PR |
| A record months later (the ask) | once answered, a double line-drawn box stamps each decision with date and commit; the PR body's `## Review` keeps each keep's reason |
| Visuals that work (the ask) | a shape check script refuses a comment missing a part; Claude screenshots the posted comment to confirm it shows as built; the job seeker's 5-second test (does it need me? what's the problem?) on the first 3 reviews and each layout change, logged below. Passing means the job seeker gets both answers right |

**The 5-second test changed the design.** The first real review (PR #536, 2026-10-21) put a banner, a diagram, a table, two code fixes and four fix/keep boxes in front of the job seeker. Their answer: "i opened and i didnt understand anything". The findings were plain bugs, with nothing for them to weigh, so asking was the fault, not only the layout. Bugs now go to Claude; the diagram and table are gone.

The first sample used 🟥 for "needs your decision" and new labels; the Formatting code (#469) already gives 🟥 to "can't be undone" and 🟪 to "your turn", and `you-next` already puts a PR on the job seeker's to-do list. The layout reuses them.

## 5-second test log

| Date | Review | Needs me? (right/wrong) | What's the problem? (right/wrong) | Change made |
|---|---|---|---|---|
| 2026-10-21 | PR #536, first layout: banner, diagram, table, 2 bug findings with fix/keep boxes | wrong: "didnt understand anything" | wrong | bugs go to Claude; one line or an everyday question; code details folded for Claude |
| 2026-10-21 | PR #534, new layout: one ✅ line "found 1 mistake; Claude is fixing it", details folded | right: understood | right | none: layout kept |
| 2026-10-24 | PR #599 (test, closed unmerged), the 🟪 question box: one practice question, two boxes | right: "yes" | right: "pick one of two" | none: layout kept. The tick ran the Choices workflow (`issue_comment`, success), which swapped `you-next` for `claude-next` and unassigned the job seeker |
