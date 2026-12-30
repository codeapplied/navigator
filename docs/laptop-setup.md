# Laptop setup

How the laptop's Ubuntu is set up since the move off the Azure VM on 2026-12-30 (#1423). Why: ADR 0012. Each install, with how to remove it: `~/.claude/installs.md`, the 2026-12-30 rows.

Most of the setup is the same as on the VM, so `docs/vm-setup.md` still holds the steps for the parts under **Same as on the VM**. This file holds only what differs.

## Machine

Dell Inspiron 5502, 8 GB RAM, Windows, with Ubuntu 26.04 in WSL (user `joy`). Ubuntu sees 3.7 GB of memory, a 1 GB swap and 8 processors. **Run one heavy job at a time**: a Resume check (1.3 GB, about 2 minutes), a full `bun test`, a long fetch.

- **Networking**: `C:\Users\<you>\.wslconfig` holds `networkingMode=mirrored` under `[wsl2]`, so Ubuntu and Windows share `127.0.0.1`. A closed Windows port then gives Ubuntu **no answer at all**, not a refusal: every connection needs a time limit (checked 2026-12-30: 12 s with no reply on a closed port, 1 ms on an open one).
- **Restart**: `wsl --shutdown` in PowerShell closes every chat, so it needs the job seeker's yes. Then `bun scripts/vm/shutdown-chats.ts reopen` brings the chats back.
- **Clock**: `Asia/Kolkata`.
- **Windows programs from Ubuntu**: start them from `/mnt/c/Windows` (`cmd.exe` refuses a folder inside Ubuntu). The Azure CLI is Windows' own copy: `cd /mnt/c/Windows; ./System32/cmd.exe /c "az ..."`.

## Browser

Claude drives a Chrome of its own on Windows: port 9224, profile `%LOCALAPPDATA%\navigator-chrome-pw`, none of the job seeker's tabs. The job seeker's Chrome is a separate one on port 9222.

- `bun scripts/browser-doctor.ts` checks each hop, opens Claude's Chrome when it is closed, and prints the fix for the first broken hop.
- Playwright MCP: `claude mcp add playwright --scope user -- /home/joy/.bun/bin/bun x @playwright/mcp@0.0.83 --cdp-endpoint http://127.0.0.1:9224`.
- Lavish pages open at `http://localhost:<port>` straight away, with nothing to forward.
- The "Navigator browser" desktop shortcut starts the VM's tunnel. Don't use it.

## VS Code

Microsoft's WSL add-on (`ms-vscode-remote.remote-wsl`) opens `~/navigator` inside Ubuntu. `~/.vscode-server/data/Machine/settings.json` makes the `+` button run `~/.config/tmux/navi-tab.sh` and shows the tmux title on each VS Code tab (checked 2026-12-30: `+` opened `shell·180010` in `~/navigator`).

## Same as on the VM

| Part | Steps in `docs/vm-setup.md` |
|---|---|
| Tools for Resumes, databases and tests | 2. Updates and tools |
| Timers: answers check, weekly report, open-chats record | Relay reconciler; Weekly report; Shutdown chats |
| Work guard and its rules | Guards in a root-owned folder |
| Keys account, `gh-app`, `gh-public`, job mail | 5. Git and GitHub; 7. Job mail |
| Databases | 6. Live databases |
| Calendar | 8. Calendar MCP |

## Not here

| Part | Why |
|---|---|
| SSH tunnel, launcher, wake port | no VM to reach |
| Nightly 01:00 shutdown and its warning | it belonged to Azure |
| Saved Claude accounts for `/account` | the job seeker's choice, 2026-12-30; `/account save` still works |
| The signer (`navi-signer`) | not installed: answer a child chat in its own pane, or tick on GitHub |
| Local AI model, `yt-dlp`, `lychee`, PowerShell | no current use; each needs the job seeker's yes to install. Without PowerShell, `scripts/laptop/pester.test.ts` fails in a full `bun test` |
