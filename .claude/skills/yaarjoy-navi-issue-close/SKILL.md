---
name: yaarjoy-navi-issue-close
description: Steps for closing a navigator GitHub issue - the change map comment, what it unblocked, the next issue's line. Use when an issue's PR has merged and the chat is about to write its final reply, or when a PR landed by hand closes an issue.
---

# Closing it: the change map

The last step before the chat's final reply, once the PR that closes the issue has merged: a change map comment on the issue, so the job seeker and a later chat can see what the work changed, and undo any part (#446).

**`ship land` does steps 1 to 4 for a PR that closes the issue** (#1326, D31): it writes the map into the PR description before the merge and posts one `## Change map` comment on the issue linking to it, which the watch reads as done. Do steps 1 to 4 yourself only for a PR landed by hand. Step 5 still applies: post `Next: ...` as its own comment on the issue.

1. `bun scripts/change-map.ts <n>` prints the facts: the PRs, the `~/.claude` commits (by `navigator #n` in their message, and by commit id in the issue's comments), every changed file sorted by kind with its record and undo, the sub-issues, the issues opened after it that name it, and the layout. An empty output or an error: stop and ask.
2. Read the PRs it lists as only mentioning the issue; add the files of any that were part of the work. Drop the opened-after issues this work didn't file. For each open issue it lists as naming a changed file, read it: if the work may have settled it, comment on it "may be settled by #<n>: <file, one line>"; never close it (#669).
3. Word it: one plain line per change, files merged into rows by purpose (a test goes with what it tests). **Small** layout: the table only. **Big**: the #413 sample (`issuecomment-6259856124`): Mermaid diagram by kind, the table, What changed from the plan, Filed along the way.
4. Post it with `gh-app gh issue comment <n>` under `## Change map (<date IST>)`, laid out by the Formatting code. Done when the comment is on the issue and every file the script listed sits in a row. Proof: `gh-app gh issue view <n> --comments` lists the `## Change map` comment, and each file `change-map.ts` printed appears in it (`grep -F`); a file missing, or an error: stop and ask.
5. Name the next issue, opening nothing (#873): run `bun scripts/vm/next-issue.ts <parent> --after <n>`, `<parent>` from `gh-app gh api repos/codeapplied/navigator/issues/<n>/parent --jq .number`, and end the change map with its line, `Next: #C <title> · <reason>` or `Next: none: <reason>`. The parent chat opens it (`yaarjoy-navi-issue-watch`, The parent's moves); when the parent's chat has closed, the next chat on the parent issue reads this line. No parent issue: `Next: none: no parent issue`. Any other `next-issue.ts` output, or an empty one: stop and ask.
6. The final reply ends with the `/exit` box (`yaarjoy-navi-issue-start`, Building, #520, #526); the parent opens the next pane before the job seeker types it.

