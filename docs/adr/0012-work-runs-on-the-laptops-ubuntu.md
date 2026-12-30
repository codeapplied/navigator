# Work runs on the laptop's own Ubuntu; the VM is retired

Since 2026-12-30 all Claude Code work runs in Ubuntu inside Windows (WSL) on the job seeker's laptop. The Azure VM `navigator-vm` is stopped, not deleted, by the job seeker's choice, until the credit runs out. This reverses ADR 0007 (#91) and #273's "instructions cover one machine, the VM" (#1423).

**Why**: the Azure for Students credit is nearly gone (₹355 of ₹9,291 left on 2026-12-30), and ADR 0007 said the next step had to be settled before then. The subscription is never upgraded, so there is no paid VM to stay on.

## Consequences

- **The memory limit is back.** ADR 0007 left the laptop because its 8 GB ended long runs. Ubuntu gets 3.7 GB of it; the VM had 8 GB. So heavy jobs (a Resume check, a full `bun test`, a long fetch) run one at a time. A parse check peaked at 1.3 GB and passed here (2026-12-30).
- **No tunnel.** WSL's mirrored networking gives Ubuntu Windows' own `127.0.0.1`, so Playwright reaches Chrome directly. `scripts/browser-doctor.ts` opens Claude's Chrome itself; the launcher (`scripts/laptop/browser-bridge.ps1`) and its shortcut serve only the VM.
- **Nothing runs while the laptop is off or asleep.** The timers and chats stop with it; the weekly report catches up at the next start.
- **The keys account guards against slips only.** Any Windows program can open Ubuntu as root (`wsl.exe -u root`), left so by the job seeker's choice (2026-12-30).
- **Names stay.** `scripts/vm`, `docs/vm-setup.md` and `docs/vm-anatomy.md` keep their names, since many commands and docs use those paths. In rules written before this date, "the VM" means the machine Claude runs on: now this Ubuntu.
