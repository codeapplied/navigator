# All work runs on a rented VM; the laptop is the screen and browser

**Superseded by ADR 0012 (2026-12-30, #1423)**: the credit ran out and work moved to the laptop's own Ubuntu.

All Claude Code work runs on `navigator-vm`, an Azure VM (`Standard_B2as_v2`, 2 vCPU / 8 GB) on the Azure for Students credit. The laptop opens it over VS Code Remote-SSH and keeps only the browser. The laptop's single 8 GB of RAM was the limit: Windows ended long runs, such as the #88 Pipedrive fetch, for low memory. The project lives only on the VM; how it is built and run is `docs/vm-setup.md`, and the history of the decision is issue #91.

## Considered options

- **A Windows Scheduled Task on the laptop** for long runs: dropped in the first design session.
- **A RAM upgrade, a second machine the job seeker owns, or running less on the laptop**: rejected by the job seeker.
- **Only heavy jobs on the VM, daily work on the laptop**: rejected by the job seeker after reading the Azure reference guide.
- **An Oracle Cloud Always Free VM**: chosen first over Azure, but sign-up was blocked (#92). Revisit if Oracle allows an account.
- **Claude Code cloud sessions, GitHub Actions, Codespaces**: rejected by the job seeker.

## Consequences

- It costs about USD 15.60/month at 8 h/day, so the credit lasts to about April 2027; what comes after (student renewal, Oracle, paid) is decided before then. The subscription is never upgraded and its spending limit stays on.
- The VM is billed while it runs: the job seeker deallocates it by hand. Amended 2026-10-11: the 01:00 IST auto-shutdown backstop was removed so long jobs can run overnight; a forgotten VM costs about USD 1.30 a day, and the budget alerts are what remains to catch it. Amended 2026-12-21: the job seeker set the 01:00 IST auto-shutdown again (off 01:00 to 05:30, started by hand); since 2026-12-26 a warning at 00:50 and `reopen chats` after the boot soften it (`docs/vm-setup.md`, Starting and stopping).
- Browser work stays on the laptop's Chrome, driven from the VM through an SSH reverse tunnel (the Browser bridge, `docs/vm-setup.md` step 3). Files a page uploads must sit on the VM.
- The VM has its own `~/.claude`, edited for Linux, backed up to the private repo `codeapplied/claude-config` and not synced with the laptop's. The two drift apart by design. Amended 2026-10-15: the laptop's `~/.claude` is no longer kept up; Claude runs only on the VM, and the global instructions cover the VM alone (#273).
- The laptop copy `F:\navigator` is frozen, not edited, until the gate in #91 passes; then it is removed except `inbox/` and `data/backups`, kept as an archive.
