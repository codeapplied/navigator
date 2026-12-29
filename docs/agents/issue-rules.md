# Issue rules

Moved out of `AGENTS.md` (#1362 D2): the always-read file keeps a pointer table, this file holds the rules. The bullet names are kept, so a reference to one still finds it.

## Issue order

Every open issue sits on the `Navigator` board; inside a family, the order of sub-issues on the parent's GitHub page is the one order, its reasons in the parent's Decisions (`scripts/vm/issue-order.ts` sets it); blocked-by links mark what can't start before another closes; an issue with no parent is the job seeker's pick, with no Priority (#940). The board is how the job seeker cross-checks the work and how each session avoids starting something out of order.

## Rules

- **No cap on issues In progress** (#899). When an issue is done, its parent chat (the one the job seeker asked to work on it) opens the next issue's pane from the parent's family, and the done chat ends (`/exit`); a build opens no pane (#873); a sub-issue gets its own worktree and pane (#839).
- **Small changes skip the issue** (#1207): a **Small change** (`CONTEXT.md`) passes all of: target named; no earlier decision changed (`trace.ts` first); nothing sent or spent outside the repo; no choice needed from the job seeker; expected to finish in one chat. Any no or unsure means an issue. Size is never counted in lines. Claim it with `scripts/vm/ship open --no-issue --title <t> [--slug <s>]` from the main folder (draft PR on `small-<slug>`), build, then `ship land <pr>`. Why in the commit body, change map in the PR description under `## Change map` (`ship land` refuses without it, #1326), no boxes. If a test above flips mid-work, file the issue and run `ship open <n>` on the same branch: the PR gains `Closes #n`.
- **Fast lane** (job seeker, 2026-12-21): a direct ask to change how Claude works (rule, skill, hook, tool) is done in that chat: no issue, no start check, no question about a reversal, which the report names. A PR keeps the undo (`ship open --no-issue`; `~/.claude` files go by claude-config's PR; the ask names protected ones). Still asked: a send, delete, spend, install, a root install, and `yaarjoy-git`'s "Still the user's call".
- **Filing an issue** (#1325 D11): an issue is filed only when the work won't finish in this chat or waits on the job seeker's decision; a Small change (above) and a Fast-lane change need none. Nothing is filed from a **design talk** (`CONTEXT.md`) until the job seeker and Claude reach a shared understanding (D15); an issue filed from that agreed plan carries `Agreed: <date>, <where>` in its body, and its start check runs only still-needed and the look-back trace, then starts (D13, `yaarjoy-navi-issue-start`). Before filing, load the `yaarjoy-navi-issue-file` skill: one change per issue, search all issues first and link close-by ones, then the labels and links (#251, #293).
- **A new ask while an issue is open**: same test. Needed to finish that issue: it goes in. Otherwise: done in this chat, or a new issue linked to it.
- **A security review finding** (the security-guidance commit review, or any review that names a hole): filed in the same turn by `yaarjoy-navi-issue-file`, as its own issue, named `Follow-up of #A` when the hole is in open issue `#A`'s work (blocked-by allowed), never as its sub-issue: a sub-issue is only a piece of its parent, and a parent can't close over an open child (#918). The fix goes inside the open issue when that issue's change isn't safe without it, and the finding closes naming the fix; otherwise it waits its turn on the board.
- **Shipping**: several issues may ship in one PR, which closes each of them.
- **Finding an order**: inside a family, set the sub-issue order (`bun scripts/vm/issue-order.ts <parent> <n>...`) and write each place's reason in the parent's Decisions. When one issue can't start before another closes, also add the link (`gh-app gh issue edit <n> --add-blocked-by <m>`) and comment the one-line reason on the blocked issue.
- **Ticking**: tick each box Claude wrote (body, an older issue's rewrite comment, any list) the moment its step finishes; a step not done is struck through with its reason, box left empty: `- [ ] ~~step~~ dropped: why`. Every box is ticked or struck through before a close, and before merging a PR that closes the issue (#313, #316). `bun scripts/open-boxes.ts` lists closes that left a box open with no comment near the close; what's-waiting and the slips review run it (#838).
- **Closing an issue**: name in chat what it unblocked, check its milestone (`docs/agents/issue-tracker.md`, Milestones, Watching), and post its change map as the last step (`ship land` writes it into the PR and links it from the issue, #1326; `yaarjoy-navi-issue-close`, #446).
- **Choosing what's next**: `yaarjoy-navi-issue-watch`, Choosing what's next.
- Every change to labels or links is listed in chat, one line each.
- **The issue map**: a PR that changes any part of the issue system (a rule, skill, script, hook, workflow or board field `docs/issue-anatomy.md` lists) updates that map too (#497).
- **The VM map**: a change that adds, removes or renames a VM part (a skill, agent, rule, hook, script, helper, plugin, MCP server or repo `docs/vm-anatomy.md` lists) runs `bun scripts/vm-anatomy.ts --write` and updates the map's drawings in the same PR; a `~/.claude` change, in a navigator PR the same day. `stop-check.sh` shows a notice once per chat while the map is behind (#501).

(Milestones, Labels and Domain docs stay in `AGENTS.md`.)

## Review tiers

Each PR's review fits its risk (#1391 D1, #1392): `bun scripts/review-model.ts` gives each changed file a tier, and the PR takes the highest one, so a mixed PR gets the fuller review. The script holds the lists, each entry tested; the Review steps are in `docs/agents/github.md`, Review.

| Verdict | When every file is… | Review |
|---|---|---|
| `skip:` | a note (`docs/research`, `docs/slips`, `references`, `docs/audits`; markdown, text, PDF and image files only: a script or a data file a script reads is not a note), the generated `docs/README.md` (a test checks it on every CI run), or `docs/pet-projects.md` | tests only; `ship land` needs no review comment (#1391 D2) |
| `spec:` | edits to existing markdown in navigator's `.claude/` skills and rules (claude-config's at its root), `CLAUDE.md`, `AGENTS.md`, `CONTEXT.md` (agents act on its words, #1396 D1) or `docs/agents/` (not the piece cards, which a script reads), plus any `skip:` files | the spec finder and the checker, on Sonnet: tests can't read meaning (#1391 D4) |
| `sonnet:` | anything else: code, any other doc, a new skill, rule or agent file (#1392 D1), any agent file, and a skill whose frontmatter sets `allowed-tools`, `tools` or `hooks` at the PR's head or on `main` (#1396 D2: frontmatter is power, which only the code finder reads) | both finders and the checker, on Sonnet |
| `opus:` | any one file in a protected place (the script's `RISKY` list, the review and its gate included) | both finders and the checker, on Opus |

**A note ships in one step** (#1393, #1391 D3): when every file is `skip:`, edit it in the main folder and run `scripts/vm/ship note --title <t> [--slug <s>] [--why <text>] <file>...` there; no issue, no worktree, no claim. It refuses a file `review-model.ts` doesn't skip, a path with `..` or a link, and a file changed on `origin/main` since the folder's copy, then commits on `origin/main` with no checkout, runs the touched tests, pushes `note-<slug>`, opens the PR with its `## Change map`, runs `ship land`'s gates and turns on auto-merge. Then `scripts/vm/ship wait <pr>` runs as a background job (it only reads) and ends with merged, or `FAILED at checks` and the check's output: then `ship land <pr>` cleans up, staging the main folder's copies that match `main` so it fast-forwards.
