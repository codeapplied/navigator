## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues via the `gh` CLI, run through `gh-app` on navigator-vm. See `docs/agents/issue-tracker.md`.

### Issue order

Every open issue sits on the `Navigator` board in a Track, a line of work that moves in parallel with the others; blocked-by links on the issues give the order within and across Tracks. The board is how the job seeker cross-checks the work and how each session avoids starting something out of order.

- **Starting an issue**: read its blockers (`gh issue view <n> --json blockedBy`). An open blocker: name it and stop. Otherwise assign the issue to `codeapplied` first, so other sessions skip it; unassign it if the session ends with the issue still open.
- **Filing an issue**: one change per issue. First list the changes the request holds. The test: if the other parts were dropped, would the job seeker still want this one? Yes: it is its own change, with its own issue. No: it serves another change and goes in that change's issue. When the test is unclear, ask the job seeker one question with your recommendation before filing. Then place each issue in a Track (`gh-project set <n> <track>`) and add the links it needs (Finding an order).
- **A new ask while an issue is open**: same test. Needed to finish that issue: it goes in. Otherwise: a new issue, linked to it.
- **Shipping**: several issues may ship in one PR, which closes each of them.
- **Finding an order**: when one issue must come before another, add the link (`gh issue edit <n> --add-blocked-by <m>`) and comment the one-line reason on the blocked issue.
- **Closing an issue**: name in chat what it unblocked.
- **Choosing what's next**: among open, unblocked, unassigned issues, the one that unblocks the most others.
- Every change to Tracks or links is listed in chat, one line each.

### Labels

Labelling, creating or closing an issue: Claude proposes each label with a reason and applies it only on the job seeker's confirmation. Move and area labels, and the mattpocock-skills roles they replace: `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
