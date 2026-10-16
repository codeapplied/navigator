# navigator-vm setup

How the Azure VM `navigator-vm` is set up, in the order it was done, so it can be rebuilt or changed. Why it exists and the decisions behind it: issue #91. Azure terms and account facts: `docs/azure-vm-guide.html`.

Every step is a Write: it needs the job seeker's yes first (`~/.claude/rules/safe-execution.md`). Add each step here as it is done, with how it was checked and how to undo it.

## Machine

`Standard_B2as_v2` (2 vCPU, 8 GB), Ubuntu 24.04 LTS x86_64, resource group `navigator-rg`, Central India, zone 3. User `joy`, key-only SSH:

```
ssh -i ~/.ssh/azure_navigator joy@98.70.60.8
```

## 1. Starting and stopping

The job seeker starts and stops the VM by hand, from the laptop, and checks each time that it stopped:

```
az vm start -g navigator-rg -n navigator-vm
az vm deallocate -g navigator-rg -n navigator-vm
az vm show -d -g navigator-rg -n navigator-vm --query powerState -o tsv
```

The last line prints `VM deallocated` once the VM is off. Shutting down from inside Ubuntu leaves the VM billed; deallocate is what stops the charge.

No automatic shutdown: the nightly 01:00 IST auto-shutdown was removed on 2026-10-11 at the job seeker's choice, so long jobs run through the night (checked: no `Microsoft.DevTestLab/schedules` resource left in `navigator-rg`). A VM left running costs about USD 1.30 a day (VM plus public IP); the budget emails at 80% and 100% of USD 16 and the statusline's uptime-and-cost row are the reminders. Set it again with `az vm auto-shutdown -g navigator-rg -n navigator-vm --time 1930` (19:30 UTC = 01:00 IST). Azure commands run from the laptop for now; Azure CLI on the VM is installed but can't sign in (#103).

Claude Code runs inside tmux, so work keeps going when VS Code disconnects or the laptop sleeps. Each VS Code terminal tab opens its own numbered tmux session with `claude` already running in its first window (seen 2026-10-13: sessions `0`, `10` to `14`, one per tab). What starts it is set on the laptop, not on the VM, and isn't recorded here yet. Detach with `Ctrl-b d`. Claude can add windows and panes inside a tab, but it can't open a VS Code tab: when a test needs a fresh tab, the job seeker opens one with `+` in the terminal panel and Claude opens its own window in that tab's session.

Claude opens its own terminal panes beside its session, started as `CLAUDE_PANE=1 bash -l` (`~/.claude/rules/safe-execution.md`, "Claude's pane"). The job seeker closes one with right-click → Kill, or with `Ctrl-b Q`, which asks y/n and then closes every Claude helper pane in the current window, leaving Claude sessions and the job seeker's own panes alone. Both checked 2026-10-11. Set up with:

- `cp scripts/vm/tmux.conf ~/.tmux.conf` (mouse on, the `Ctrl-b Q` binding, the waiting alert's bottom bar and `Ctrl-b a`) and `install -D -m 755 scripts/vm/close-claude-panes.sh ~/.config/tmux/close-claude-panes.sh` (`<window_id> --dry-run` lists what it would close). Load with `tmux source-file ~/.tmux.conf`; `~/.claude/hooks/tmux-guard.sh` allows Claude that one reload.
- **Waiting alert** (#253, 2026-10-15): when a chat shows a permission box (after about 6 s) or has waited 60 s for a reply, every attached tmux client flashes `⏳ Claude is waiting: <chat>` for 4 s, and the bottom bar lists `⏳ waiting: <chats>`, oldest first, until the chat gets a message, an approved step runs, or it ends. `Ctrl-b a` jumps to the oldest one; nothing else moves a pane. `~/.claude/hooks/claude-waiting.sh` (`set`, `clear`, `status`, `jump`), on the `Notification` (`permission_prompt|idle_prompt`), `UserPromptSubmit`, `PostToolUse` and `SessionEnd` hooks in `~/.claude/settings.json`; marks in `~/.cache/claude-waiting/`, one file per pane. Tests: `bash ~/.claude/hooks/claude-waiting.test.sh` (fake tmux). Checked live with a hidden test chat. Phones get Remote Control's own pushes (`inputNeededNotifEnabled`, `agentPushNotifEnabled`).
- Laptop VS Code User Settings: `"terminal.integrated.rightClickBehavior": "nothing"`. Its Windows default pastes the clipboard on right-click, so tmux's menu never opens. Paste with `Ctrl+Shift+V`.

`az vm start` can fail with `ZonalAllocationFailed` when zone 3 has no free `B2as_v2`; on 2026-10-09 the next try, minutes later, worked.

## 2. Updates and tools

Each install is logged in `~/.claude/installs.md` on the VM, with how to remove it. Already on the image: git 2.43, tmux 3.4, Python 3.12, curl, tar, xz.

```
sudo apt-get update && sudo apt-get upgrade -y && sudo systemctl reboot
curl -fsSL https://claude.ai/install.sh | bash
sudo mkdir -p -m 755 /etc/apt/keyrings
curl -fsSL https://cli.github.com/packages/githubcli-archive-keyring.gpg | sudo tee /etc/apt/keyrings/githubcli-archive-keyring.gpg >/dev/null
sudo chmod go+r /etc/apt/keyrings/githubcli-archive-keyring.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/githubcli-archive-keyring.gpg] https://cli.github.com/packages stable main" | sudo tee /etc/apt/sources.list.d/github-cli.list >/dev/null
sudo apt-get update && sudo apt-get install -y gh
curl -LsSf https://astral.sh/uv/install.sh | env UV_NO_MODIFY_PATH=1 sh
sudo apt-get install -y trash-cli
sudo apt-get install -y unzip
curl -fsSL https://bun.sh/install | bash -s bun-v1.4.2
ln -s ~/.bun/bin/bun ~/.local/bin/bun
sudo apt-get install -y libgraphite2-3
gh release download tectonic@0.17.0 -R tectonic-typesetting/tectonic -p 'tectonic-0.17.0-x86_64-unknown-linux-gnu.tar.gz'
tar -xzf tectonic-0.17.0-x86_64-unknown-linux-gnu.tar.gz && mv tectonic ~/.local/bin/
sudo apt-get install -y poppler-utils
(cd ~/navigator/tools/parse-check && uv sync --locked)
(cd ~/navigator/tools/parse-check && uv run docling-tools models download layout -o ~/.cache/docling/models)
(cd ~/navigator && bun install)
sudo apt-get install -y fonts-crosextra-carlito
sudo apt-get install -y sqlite3
wget https://packages.microsoft.com/config/ubuntu/24.04/packages-microsoft-prod.deb && sudo dpkg -i packages-microsoft-prod.deb
sudo apt-get update && sudo apt-get install -y powershell
pwsh -c 'Install-Module Pester -Scope CurrentUser -Force'
sudo apt install libgomp1
curl -L --fail -o ~/llama-b11554-bin-ubuntu-x64.tar.gz https://github.com/ggml-org/llama.cpp/releases/download/b11554/llama-b11554-bin-ubuntu-x64.tar.gz
mkdir ~/llama.cpp && tar -xzf ~/llama-b11554-bin-ubuntu-x64.tar.gz -C ~/llama.cpp --strip-components=1
mkdir -p ~/models && curl -L --fail -o ~/models/gemma-4-E2B-it-Q3_K_M.gguf https://huggingface.co/unsloth/gemma-4-E2B-it-GGUF/resolve/main/gemma-4-E2B-it-Q3_K_M.gguf
```

`~/.profile` puts `~/.local/bin` (claude, uv, bun, tectonic) on PATH for login shells; a plain `ssh host 'cmd'` doesn't read it, so use `bash -lc 'cmd'` there. Checked: `bash -lc 'bun --version'` prints 1.4.2, `bash -lc 'tectonic --version'` prints 0.17.0. `resume/build.ts` finds Tectonic on PATH.

`bun install` fetches the repo's one dev dependency, `@types/bun` (Bun's type definitions, 6.8 MB in `node_modules/`, git-ignored). Without it the typescript-lsp plugin flags every `Bun` and `node:*` use as an error. It doesn't change how code runs.

The parse-check `.venv` is installed as locked: torch with NVIDIA CUDA libraries, unused on this GPU-less VM (about 6 GB in uv's cache; about 7 GB of disk with Python 3.14). GPU or CPU-only torch: #95. `pyproject.toml` sets uv's `link-mode = "symlink"`, so each worktree's `.venv` is about 130 MB of links into `~/.cache/uv` (#195): inside the sandbox a hard link into the cache fails (`Invalid cross-device link`), and uv's fallback copied the full 6 GB into every worktree until the disk filled and torch came out half-written. `uv cache clean` breaks every such `.venv`; rebuild with `uv sync --reinstall` in `tools/parse-check`.

Speed, checked 2026-10-10: `bun test` 242/242 in 97 s; one docling parse of `data/resumes/current/gtm-engineering-india.pdf` 9 s, 1.3 GB peak RAM. Not compared with the laptop (dropped as unneeded).

Local LLM (#119): llama.cpp runs Gemma 4 E2B on the CPU, for simple chores (fields from a Job posting, short summaries); research and writing stay with Claude. Start it in Claude's pane, stop it with Ctrl-C when done, since it holds about 1.5 GB of RAM:

```
~/llama.cpp/llama-server -m ~/models/gemma-4-E2B-it-Q3_K_M.gguf -c 4096 --threads 2 --host 127.0.0.1 --port 4901
```

It serves an OpenAI-style API and a chat page at `http://127.0.0.1:4901`; the browser bridge (step 3) brings that port to the laptop, so Chrome opens the chat page at `http://localhost:4901`. Send `"chat_template_kwargs":{"enable_thinking":false}` with each request: with thinking on, a 300-token answer was all thinking and came back empty. Checked 2026-10-11: a Job posting's fields came back correct as JSON in 27 s (5.4 tokens/s written, 18 tokens/s read).

Gotchas:
- bun's installer needs `unzip`, which the image lacks.
- bun's installer adds `~/.bun/bin` to PATH at the end of `~/.bashrc`, which returns early in non-interactive shells; the `~/.local/bin/bun` link covers those.
- Tectonic's `x86_64-unknown-linux-gnu` build needs `libgraphite2.so.3`, which the image lacks (the `musl` build is static; gnu was chosen).
- Resume builds and PDF extraction call `pdftotext` and `pdftoppm` (`poppler-utils`, 24.02.0), which the image lacks.
- Resume and Cover letter builds use Carlito (`fonts-crosextra-carlito`), not Calibri (#93).
- `build.ts` compiles cache-only (`-C`), so a fresh VM fails with `failed to open input file "tectonic-format-latex.tex"` until `template.tex` and `letter.tex` are each compiled once without `-C` (the CLAUDE.md "Tectonic File ... not found" recipe). The cache lands in `~/.cache/tectonic` (45 MB).
- llama.cpp's CPU build needs `libgomp.so.1` (`libgomp1`), which the image lacks.
- In a `tmux send-keys` command, write llama.cpp's thread count as `--threads 2`: the tmux guard reads `-t 2` as a tmux target and blocks it.
- docling's layout model is read offline from `~/.cache/docling/models`; without it the docling parse check fails with `artifacts_path ... is not valid`. `download layout` fetches both the PyTorch and ONNX copies (328 MB).

### Disk space

The disk is 61 GB. On 2026-10-14 it filled to 41 MB free (#214): inside the sandbox a hard link from a tool's cache into a worktree fails (`Invalid cross-device link`, separate bind mounts on one disk), so uv copied a 6 GB env into every worktree, and old copies moved to the trash held 30 GB. A full disk breaks every session at once: database writes, Resume builds, tests.

- **Warning**: `bun scripts/disk-space.ts` prints a `Disk:` line under 10 GB free and a `Trash:` line over 5 GB of trash; the start-of-chat hook and whats-waiting run it. To find what grew: `du -xsh ~/* ~/.[!.]* 2>/dev/null | sort -h | tail`, then the same inside the biggest folder.
- **New tools**: a tool that fills a worktree from a shared cache (a package manager, a model download) gets checked for the copy: build it in a fresh worktree and compare its folder's size with `du -sh`. A full-size copy needs a symlink or shared-folder setting, as uv's `link-mode = "symlink"` (#195).
- **Rebuildable folders** (`.venv`, `node_modules`) are deleted for good, not trashed (`~/.claude/rules/safe-execution.md`, Deletions).

## 3. Browser bridge

Playwright MCP on the VM drives the laptop's Chrome through an SSH reverse tunnel (#98). Two ends:

- **Laptop: `scripts/laptop/browser-bridge.ps1`**, started by the desktop shortcut "Navigator browser". It starts Chrome (port 9222, profile `%LOCALAPPDATA%\navigator-chrome`) unless Chrome already answers, refuses and names the program when something else holds the port, and keeps the tunnel open, reconnecting after sleep or a network drop. The same tunnel forwards laptop port 4900 to the VM's Lavish server (`~/.claude/lavish.md` on the VM) and laptop port 4901 to the local model's chat page (step 2), so Chrome opens both. Closing its window stops the tunnel; Chrome stays open.
- **Wake port 4902** (#141): the tunnel also carries VM port 4902 to a listener in the launcher on laptop port 4902. A `POST /wake` there starts Chrome, so Chrome closed while the launcher runs stays closed until the next browser step needs it. The doctor sends it.
- **VS Code leaves 4900-4901 to the bridge**: `~/.vscode-server/data/Machine/settings.json` on the VM sets `"remote.portsAttributes": {"4900-4901": {"onAutoForward": "ignore"}}` (2026-10-11). VS Code auto-forwards any port a VM program opens; holding laptop 4900 or 4901 first, it would make the bridge's ssh exit (`ExitOnForwardFailure`), taking Chrome control down too. Seen 2026-10-11: the chat page opened on laptop 4901 before the bridge carried that port.
- **VM: `bun scripts/browser-doctor.ts`** checks each hop (MCP config, VM port, Chrome, DevTools websocket, no second Claude session) and prints the fix for the first broken one. When the tunnel is up but nothing answers at the laptop end, it posts the wake request, waits for the launcher's reply (up to 30 s) and checks again. It runs outside the sandbox: inside, the VM's ports are hidden, so it stops with a `sandbox` FAIL instead of reading a false "tunnel down" (it reads `SANDBOX_RUNTIME=1`, set inside the sandbox only; checked 2026-10-11, #101).

Laptop setup, once:

1. Copy `scripts/laptop/browser-bridge.ps1` to `%USERPROFILE%\navigator-bridge\` (VS Code Explorer: right-click → Download).
2. Add the alias to `~\.ssh\config`. The forward itself is in the launcher, so the alias holds only the host:
   ```
   Host navigator-bridge
     HostName 98.70.60.8
     User joy
     IdentityFile ~/.ssh/azure_navigator
   ```
3. Remove the `RemoteForward` line from the `navigator-vm` entry: one owner for the tunnel. Two owners made sshd refuse the second (`bind [127.0.0.1]:9222: Address already in use`).
4. Desktop shortcut named "Navigator browser", target: `powershell.exe -ExecutionPolicy Bypass -NoExit -File "%USERPROFILE%\navigator-bridge\browser-bridge.ps1"`.
5. In laptop VS Code's User Settings (JSON), `"remote.autoForwardPorts": false` and `"remote.restoreForwardedPorts": false`, then stop any forward listed in the Ports tab and reconnect. Otherwise VS Code forwards the tunnel's VM port back to the laptop (seen as `9223 Code`), and takes 9222 itself when Chrome isn't running yet: a loop. Checked 2026-10-10. Not enough: `remote.portsAttributes` 9222 `onAutoForward: ignore` in the VM's `~/.vscode-server/data/Machine/settings.json`; the same setting alone on the laptop was not tested. Ports you want on the laptop are now added by hand (Ports tab, Forward a Port).

Playwright MCP is `claude mcp add playwright --scope user -- bunx @playwright/mcp@0.0.83 --cdp-endpoint http://localhost:9222`. It uploads only files under `/home/joy/navigator`; Resume upload through the bridge checked 2026-10-10 (216895 bytes arrived intact).

Checked 2026-10-10 (#98): Chrome closed, tunnel down, VM port taken, laptop port taken and VS Code forwarding each get a named diagnosis; the launcher reconnects on its own once the VM port frees; a short laptop sleep keeps the tunnel. Not yet checked: a sleep long enough to drop the connection, and a cold start after a laptop reboot.

Checked 2026-10-13 05:56 IST (#141): with the launcher running and Chrome closed, the doctor sent the wake request, the launcher opened Chrome, and the doctor reported `bridge ok`.

Gotchas:
- The forward target must be `127.0.0.1`: `localhost` on Windows resolved to `::1`, where Chrome doesn't listen, and every request got an empty reply.
- After the laptop sleeps, the old connection holds VM ports 9222 and 4902 until sshd drops it (`ClientAliveInterval 120`, `ClientAliveCountMax 3`: up to 6 min); the launcher retries every 10 s meanwhile.
- Chrome opens the debug port only when it starts. A navigator-chrome window already open without it makes a new launch join that window, port still closed: close every navigator-chrome window first.

## 4. Claude settings

The VM's Claude Code behaves like the laptop's, adapted to Linux (#91, 2026-10-10). `~/.claude` is backed up to the private repo `codeapplied/claude-config` (allowlist `.gitignore`, no credentials; push by hand); each file below is there. The laptop's files came over by `scp` into a holding folder, were compared key by key, then trashed.

- **`~/.claude/settings.json`**: the laptop's settings (effort high, Opus 5.5 at medium since 2026-10-13, focus view, vim, fullscreen, no auto-compact, artifacts and feedback drafts off, and the rest), minus `outputStyle: Proactive` (source not yet found on the laptop) and kitty notifications. Added on the VM:
  - `timeFormat: 24-hour`, with the VM clock on `Asia/Kolkata` (`sudo timedatectl set-timezone Asia/Kolkata`; undo with `Etc/UTC`). Code that writes UTC timestamps is unaffected.
  - Deny reads of `~/.claude/.credentials.json`, `~/.config/gh/hosts.yml`, `~/.ssh/**`.
  - Ask-first: the laptop's Linux-relevant rules plus `sudo`, `trash-put`, `git reset --hard`, `git clean`, `git checkout --`, `gh repo delete`, `gh pr merge`, `az * delete`, `az vm deallocate`, `apt`, `apt-get`.
  - Sandbox (below).
- **Statusline**: `~/.claude/statusline.js`, the laptop's script run with bun, plus a VM row (uptime with compute cost since boot, browser bridge up or down).
- **Plugins** (claude-plugins-official): commit-commands, security-guidance, claude-md-management, typescript-lsp. typescript-lsp needs Node 24 and `typescript-language-server` with `typescript@5.9.3` (TypeScript 7 has no tsserver); security-guidance needs `python3-venv`. Left off: duplicates of what the VM already has (skill-creator, playwright, ralph-loop, superpowers) and unused ones (greptile, agent-sdk-dev, pal MCP, omniroute). From their own GitHub marketplaces, user scope, auto-update on (2026-10-13, #182): `mattpocock-skills@mattpocock` and `parallel@parallel-agent-skills`, so they don't depend on which claude.ai account is signed in.
- **GitHub commands**: plain `gh` and `git fetch` fail for `navigator` (checked 2026-10-11: "Could not resolve to a Repository", 403), because the everyday `navigator-vm` key lost `navigator` when the repo moved back to the personal account (step 5). GitHub for `navigator` goes through `gh-app` (step 5), which `sandbox.excludedCommands` runs outside the sandbox. `gh api` writes (#187), `gh repo delete` and `gh repo edit` ask.
- **Auto mode's environment** (`autoMode.environment`): written by `/auto-mode-setup`, then corrected: the VM and its sandbox, the three private repos (`navigator`, `claude-config`, `learn-vm`), and the sensitive data (`data/navigator.db`, `portfolio/portfolio.db`, `freelance/freelance.db`, `inbox/`, `data/documents/`, `data/resumes/`). It names the exceptions to the fence (excluded commands, approved unsandboxed runs), so the reviewer doesn't over-trust it. Auto mode refuses Claude's own edits to `settings.json` ("Self-Modification"): the job seeker edits it, or leaves auto mode so the edit prompts.
- **Permission mode and reads** (#229, 2026-10-15): `defaultMode: auto` in `~/.claude/settings.json`, so new chats start in auto mode and the reviewer, not a box, checks commands; the job seeker approved boxes without reading them, so they protected nothing. Global allow: `Read`, `WebFetch`, `WebSearch`, Parallel `web_search` and `web_fetch`, and `gh-app gh api` (its write forms still ask, #187). In auto mode an allow rule skips the reviewer, and the first read outside the project otherwise shows a box. Bash rules match the command's words, so every `gh-app` / `gh-project` allow, ask and deny rule has a short-name twin (`gh-app ...` beside `/home/joy/.local/bin/gh-app ...`): a short-name read raised a box. The deny rules on the key folders hold in every mode.
- **Navigator permissions**: `.claude/settings.local.json` (git-ignored), read-only forms only since #229 (123 rules to 43): `sqlite3 -readonly -safe *` (read-only open; `-safe` blocks `.shell`), `gh-app gh issue comment *`, git, `bun test`, Lavish, browser navigate/snapshot/screenshot/tabs. Removed: `sqlite3 *`, `gh-app gh *`, code runners, installs, browser clicks, form fills and uploads, plain `gh`, and lines the global rules or the built-in read-only list already cover.
  - **History** (#249, 2026-10-15): the end-of-turn hook `~/.claude/hooks/settings-history.sh` copies the file, and a project `.claude/settings.json` if Claude Code ever writes one (anthropics/claude-code#77530), to `~/.claude/project-settings/navigator/` when it changed, commits the copy naming the chat and the issue (from an `issue-<n>` worktree name), and pushes it to claude-config. A copy, not a symlink: Claude Code replaces a symlinked settings file with a plain one when it saves a rule (anthropics/claude-code#40857). A rule that looks like it holds a key blocks the copy, and Claude asks the job seeker to remove it. Versions: `git -C ~/.claude log -- project-settings/navigator`. Bring one back, as a protected change in Claude's pane: `git -C ~/.claude show <commit>:project-settings/navigator/settings.local.json > /home/joy/navigator/.claude/settings.local.json`; the next turn's copy records it. Tests: `bash ~/.claude/hooks/settings-history.test.sh`.
- **Lavish**: the skill plus `~/.claude/lavish.md` (fixed port 4900, reached through the browser bridge, step 3). Started inside the sandbox, `lavish-axi` opens the page and prints its URL, but the server dies with the command and nothing listens on 4900 (checked 2026-10-11, #101); a run outside the sandbox is not yet checked.
- **Fence hook, an extra layer on the sandbox** (2026-10-11). The job seeker turned the sandbox off for an afternoon, then back on ("1. yes") once a review showed text checks alone are easy to get past. What stayed:
  - Deny rules in `~/.claude/settings.json`: `Read` and `Edit` on `~/.ssh/**`, `~/.config/gh/**`, `~/.config/gh-app/**`, `~/.config/gh-public/**`, `~/.config/gh-project/**`, `~/.azure/**`, `~/.claude/.credentials.json`. Since #309 (2026-10-16), `Edit` on `~/.local/bin/**`, `~/.claude/hooks/**`, `~/.claude/settings.json` and navigator's `.claude/settings.json` and `settings.local.json` are ask rules instead: the job seeker approves each in the Yes/No box, seeing the diff (in auto mode too).
  - The fence hook `~/.claude/hooks/fence.ts`, a PreToolUse hook on Bash run by bun: it denies a command whose text names a secret; asks (the Yes/No box, #309) before one that writes to Claude's settings, the hooks folder or `~/.local/bin`, or a git command that rewrites the live `~/.claude` (since #320 also a `-c` setting, a config change, a ref moved by hand, a reflog cleanup); and asks before a network tool reaches a host outside the sandbox's list. A hook's ask shows the box in auto mode too (Claude Code 2.1.211+), but the auto mode reviewer may refuse first: it refused a test write to the hooks folder as "Self-Modification" (2026-10-16), and refused Claude even reading its own `autoMode` settings ("Auto-Mode Bypass"). The job seeker then added an `autoMode.allow` line through `/permissions`, Auto mode tab (only they can: "Protected changes may go to the user's permission prompt ... The fence hook forces a Yes/No box for each"), and the retried write showed the box. Which file holds that line is not known: neither `~/.claude/settings.json` nor navigator's `settings.local.json` changed. The Edit tool route showed the box too (a test file in the hooks folder, 2026-10-16). Typed into Claude's pane behind the job seeker's `y`, a protected change still passes, as a fallback. Tests: `bun test ~/.claude/hooks/fence.test.ts`. Only the job seeker edits it. Since #186 (2026-10-14) it reads the text a `gh-app` call posts (body, title, comment, `--jq`) and a `git commit -m` message as words, when single-quoted or double-quoted without `$` or a backtick, and counts a write verb only in the step that names the protected path; `cp`/`install` out of the hooks folder is a read. `tmux-guard.sh` masks the same text through `fence.ts --mask`. Anything else that merely mentions a secret path, a heredoc included, is still blocked.
  - The gh guard `~/.claude/hooks/gh-guard.ts` (#221), a PreToolUse hook on Bash run by bun: it denies plain `gh` in command position, in every repo, and names the `gh-app gh` command meant, so Claude's GitHub work shows as the bot (#162). Quoted text and heredoc bodies pass. Since #320 it asks (the Yes/No box) before a `gh-app gh api` call that may write: a graphql `mutation`, a query from a file or `--input`, `-X`/`--method` other than GET, or fields (`-f`, `-F`) without `-X GET`; reads pass. Tests: `bun test ~/.claude/hooks/gh-guard.test.ts`. `gh-app` itself answers a gh subcommand typed without `gh` (`gh-app issue ...`) with the corrected command.
  - The box log `~/.claude/hooks/box-log.ts` (#321), run by bun on three events: PermissionRequest logs each Yes/No box (time, chat, kind, what it asked) to `~/.claude/box-log.jsonl`, which `.gitignore` keeps on the VM; PostToolUse marks a box Yes when its tool then ran (no mark is No); UserPromptSubmit logs "box: ..." or "too many boxes" said in chat. A note typed in a box (Tab) reaches Claude, not the hooks. `bun ~/.claude/hooks/box-log.ts report` feeds the weekly slips review (`docs/agents/slips.md`), which proposes a rule change for a kind answered Yes 10+ times and never No; nothing changes without the job seeker's yes. It never blocks or prints. Tests: `bun test ~/.claude/hooks/box-log.test.ts`.
  - The worktree guard `~/.claude/hooks/worktree-guard.ts` (#225), a PreToolUse hook on Bash run by bun: it denies `git worktree remove` run inside the sandbox ("contains modified or untracked files", 13 chats in a week) or from inside the worktree it removes ("getcwd" on every later command, 7 chats), naming the `yaarjoy-git` Repo access steps. A `cd` earlier in the same command counts; quoted text and heredoc bodies pass. Tests: `bun test ~/.claude/hooks/worktree-guard.test.ts`.
  - The work guard `~/.claude/hooks/work-guard.ts`, run by bun, keeps parallel chats off each other's work in navigator (`yaarjoy-git`, One session, one worktree). PreToolUse on Edit, Write and NotebookEdit: it denies edits in the main navigator folder. PreToolUse on those and Bash inside a worktree: the chat claims that worktree, and is denied while another chat holds it, so Claude stops and asks. Claims live in `~/.claude/state/claims.json`; one older than a day is still denied, so the job seeker decides whether it is abandoned. A chat moved to the background (`/bg`, or ← into agent view) keeps its claim under its new session id (#142). SessionStart takes over claims handed on, and since #340 claims the worktree the chat starts in (an issue's own window), then lists other chats' claims. SessionEnd drops the chat's claims and sets each claimed `issue-<n>-<slug>` worktree's issue back from In progress to Open on the board (#168), unless the chat moved to the background. `bun ~/.claude/hooks/work-guard.ts list` shows claims; `bun ~/.claude/hooks/work-guard.ts release <worktree>` drops one, only on the job seeker's yes (a hand-over). Tests: `bun test ~/.claude/hooks/work-guard.test.ts`.
  - The issue window `scripts/vm/issue-window.sh` (#340), not a hook: `open <n> <slug>` makes `.claude/worktrees/issue-<n>-<slug>` on its own branch from `origin/main` with plain git (or reuses it), opens tmux window `issue-<n>` in the job seeker's session and brings it on screen. Claude runs `open` from the main folder with the sandbox off, since the sandbox masks `.git/worktrees` and blocks tmux. The window runs `run <n> <slug>`: Claude started inside the worktree, told `issue <n>`, so it gets none of Claude Code's worktree refusals (#334). When that chat ends, the script removes the worktree if nothing is left unsaved (the branch stays in git) and closes the window; otherwise it keeps both and lists what is unsaved. Tests: `bun test scripts/vm/issue-window.test.ts`.
  - Limits, checked 2026-10-11 against a security review: 10 of 14 bypass attempts passed the hook alone (a `cd` into the folder before writing, a full program path such as `/usr/bin/curl`, a proxy, `/dev/tcp`, a public gist, wildcard spellings of key folders). The sandbox is the real fence; the hook is a backstop.
  - Guards fail closed (#306): the fence, tmux, gh and worktree guards deny a command when they can't read their input, pointing to "A guard is broken" below. A guard that can't start, or times out, still lets commands through until Claude Code reaches 2.1.295 on the `stable` channel (2.1.292 on 2026-10-15), which adds `onFailure: "block"`.
  - `Bash(git -C /home/joy/.claude *)` moved from allow to ask (2026-10-11): unprompted, git there could restore an older settings file or hook. Removed in #320 (2026-10-16), with the `gh-app gh api` write-form ask rules (#187) and `gh-project set`: ask rules match text only, so reads asked too, about 500 boxes in 3 days. The fence and gh guard now ask for the changes; reads, `add`, `commit`, `push` and board moves pass to the auto mode reviewer.
- **Sandbox**: Bash commands run in bubblewrap (`bubblewrap`, `socat`, and the AppArmor profile `/etc/apparmor.d/bwrap`, because Ubuntu 24.04 sets `kernel.apparmor_restrict_unprivileged_userns = 1`). Writes: the project, temp, and `~/.cache`, `~/.bun/install/cache`, `~/.npm`, `~/.lavish-axi-chats`, `~/forks`, and `~/.local/share/Trash` since 2026-10-11, so `trash-put` works inside it (checked). `~/.local/share/uv` (uv-managed Pythons and uv tools such as Azure CLI) is read-only to the sandbox since 2026-10-11, so a sandboxed command can't rewrite a tool that runs outside it; installing a Python or a uv tool goes through a prompt. Network: GitHub, npm, PyPI, nodejs.org, huggingface.co; another host prompts. `~/.claude` is outside the fence: git there runs unsandboxed after a prompt. Sandbox settings load at Claude startup. Inside the sandbox, `git status` lists `.bashrc`, `.mcp.json`, `.claude/settings.json` and others as untracked: they are `/dev/null` masks the sandbox mounts over protected paths, absent on disk. Stage files by name; `git status` outside the sandbox shows the real tree. Claude Code's built-in list masks git's own files the same way (`.git/config`, `.git/config.lock`, `.git/hooks`, `.git/worktrees` and others; seen in 2.1.287, 2026-10-14, #194), so a sandboxed command can't plant git settings or hooks that later run outside the fence. Inside the sandbox, git prints "could not lock config file .git/config" and skips any settings write, and `git worktree remove` from the main folder reports modified files. Run those commands outside the sandbox: `git branch --set-upstream-to`, `git branch -dr`, `git worktree remove`, `git config --local`. Outside, they can still meet the mask: to mount over a path that doesn't exist (`.git/config.lock`, `.git/worktrees/<name>/commondir`), bubblewrap first creates an empty read-only file there on the real disk, and it stands for as long as any chat's sandboxed command runs (seen 2026-10-14 against a live `bwrap`, #212). A settings write in that window fails with "could not lock config file: File exists"; `git branch -d` still exits 0, deleting the branch and keeping its section. `yaarjoy-git` waits the file out first and checks the output after. The file is never deleted by hand: it guards the running command. The mask list also names worktrees removed since the chat started, so empty `.git/worktrees/<name>` folders come and go with it.

Checked 2026-10-10: statusline output against `/proc/uptime` and port 9222; `bun test` 255/255 inside the sandbox; a write to `~` refused; a Lavish note round trip through port 4900. In a new session: `example.com` refused (timeout) while `github.com` and `registry.npmjs.org` answer 200; typescript-lsp lists symbols and, after `bun install`, resolves `Bun`; security-guidance built `~/.claude/security/agent-sdk-venv` (claude_agent_sdk 0.2.165 on Python 3.12.3); `gh issue view` and `git fetch` run without a prompt.

### A guard is broken

A broken guard blocks every Bash command, Claude's pane included, so Claude can't fix it. This is the one case where the job seeker types a command Claude names (#306, agreed 2026-10-15). The block reads `<guard> guard: the hook failed (...)`, or `Fence: the hook failed (...)`; once `onFailure` is on, also `failed; blocking because onFailure is "block"` or `timed out`.

1. Claude stops, quotes the message, and finds the cause with Read, which still works: the guard's file in `~/.claude/hooks`, and its latest commits in `~/.claude/.git/logs/HEAD`.
2. Claude names one fix, and the job seeker types it in a terminal of their own:
   - The last hook commit broke it: `git -C ~/.claude revert --no-edit <commit>`
   - Anything else: `code ~/.claude/settings.json`, then delete that guard's entry under `hooks.PreToolUse`, the `matcher: "Bash"` group, and save. The guard is off until it is put back.
3. Claude runs the guard's tests, fixes the cause through its pane as usual, and puts the entry back.

### Claude accounts

The VM rotates two claude.ai Pro accounts, A and B, switching when one's usage limit runs out (#182, 2026-10-13; the job seeker accepted that Anthropic's terms are silent on one person rotating two accounts). Both use the one config folder `~/.claude`, so settings, hooks, rules, skills, local plugins, user MCP servers and chat history stay the same. The sign-in is one file for the whole VM: switching moves every running session.

**Switch** when the statusline's `5h` or `7d` bar nears full:

1. In Claude's pane: `claude auth login --claudeai`. It prints a link.
2. The job seeker opens the link in the laptop browser, signed in as the other account, and pastes the whole code (with the part after any `#`) into the pane. A partial code gives `Invalid code` and leaves the old account signed in.
3. `claude auth status --text` shows the new email and `Claude Pro account`.
4. The next new session's start shows `account switch: ... now signed in as <new>` (`~/.claude/hooks/account-switch-check.sh`, state in `~/.claude/state/last-account`, tests in `account-switch-check.test.sh`). Its first run only records the account, silently: the A to B switch of 2026-10-13 went unannounced that way.

Never `/logout`: it resets first-run setup. A sign-in over a sign-in kept it (checked).

**What follows the VM, what follows the account** (audited after the switch to B, 2026-10-13). A broken VM row is fixed on the VM; a broken account row in claude.ai (Settings, Connectors or Privacy), signed in as that account.

| Layer | Lives in | Follows | Check after a switch |
|---|---|---|---|
| Sign-in | `~/.claude/.credentials.json`, one for the VM | account | `claude auth status --text`, outside the sandbox (inside, the file is masked and it reads "Not logged in") |
| Instruction files: `~/.claude/CLAUDE.md`, `~/.claude/rules/*.md`, `navigator/CLAUDE.md`, `AGENTS.md` (imported by CLAUDE.md's `@AGENTS.md` since #190; before that it never loaded) | `~/.claude`, the repo | VM | their text is in a new session's context |
| Settings, permission rules (allow, ask, deny), sandbox | `~/.claude/settings.json` | VM | a denied read is refused |
| Hooks | `~/.claude/hooks` | VM | SessionStart messages; the `*.test.sh` and `bun test` suites (141 pass, 2026-10-13) |
| Personal and project skills, agents, local plugins, MCP servers on the VM (playwright, parallel-search) | `~/.claude`, `navigator/.claude` | VM | the session's skill and tool lists |
| Chat history, `/resume` | `~/.claude/projects` | VM | |
| Synced skills (`anthropic-skills:*`) and synced plugins (`<name>@synced`; a same-named local plugin wins, so the two in use were moved local) | claude.ai, cached in `~/.claude/{skills,plugins}/synced/<org>_<account>` | account | the session's skill list |
| Connectors: Claude Docs on A and B; Gmail on A only (unused by Claude Code, left so on the job seeker's call) | claude.ai | account | the session's tool list |
| Claude Docs, cloud routines, claude.ai chats | claude.ai | account | none existed under A |
| GitHub link for cloud sessions | claude.ai | account | `githubWebConnectionStatusCache` in `~/.claude.json` |
| Usage limits, Remote Control (open the signed-in account in the phone app), privacy choice | claude.ai | account | statusline bars; phone app; claude.ai, Settings, Privacy |

**A new account, before first use**: a Pro plan on it (Claude Code takes no free plan; App Store INR 1,999/mo, Sep 2026); its privacy (model-training) choice set in claude.ai; then the switch above, and check plugins (`claude plugin list`), MCP servers (`claude mcp list`) and the reminder in a new session.

Not set up on the laptop: its login token sits in its settings `env` block; if that is `CLAUDE_CODE_OAUTH_TOKEN`, it outranks a `/login` (Claude Code's authentication docs, precedence list). Not checked yet.

## 5. Git and GitHub

- **Commit identity** (`~/.gitconfig`): `codeapplied (vm)` <joypal.careers@outlook.in>. GitHub links commits by email, so they still count as the job seeker's; the name shows which machine made them. Commits made here before 2026-10-10 evening show `Ubuntu <joy@navigator-vm…>`. Also set: `push.autoSetupRemote`, `fetch.prune`, `init.defaultBranch main`. Undo: `git config --global --unset <key>`.
  - The repos Claude commits to override it, each in its own `.git/config` (#162, 2026-10-13, the job seeker's choice): `navigator` (shared by every worktree), `navigator-data` and `~/.claude` (`claude-config`). Each sets `codeapplied-navigator[bot]` <340750152+codeapplied-navigator[bot]@users.noreply.github.com>, the GitHub App's bot (below), so Claude's commits show as the bot, like its PRs and merges, not as the job seeker. The sandbox blocks writes to `.git/config`, so set it outside the sandbox. Undo: `git config --local --unset user.name` and `--unset user.email`.
- **GitHub key**: a fine-grained personal access token `navigator-vm`, created 2026-10-10, **expires 2027-04-10**. It reaches only `navigator`, `claude-config` and `learn-vm`, with Contents, Issues and Pull requests read and write (Metadata read). Stored by `gh` in `~/.config/gh/hosts.yml` (plain text, mode 600; no keyring on a headless VM); git uses it through `gh auth git-credential`. The earlier broad OAuth token (`gist read:org repo workflow`) was revoked on github.com the same day.
  - Checked: GitHub reports the expiry; private repos visible are only the three; an empty `POST /issues` to `talkingclock` got 403 "Resource not accessible by personal access token", the same to `navigator` got 422 (allowed, nothing created).
  - Renew or replace: github.com/settings/personal-access-tokens/new with the same settings, then in a VS Code terminal `gh auth login` → GitHub.com → HTTPS → Yes → "Paste an authentication token". Never paste it into a Claude chat. GitHub shows a token once; it isn't saved anywhere else. Then write the new date into this key's **expires** above: whats-waiting reads it there and warns from 30 days before (`scripts/keys-expiring.ts`, #206).
  - Creating a repo needs more than this token: do a one-off `gh auth login` in the browser for that task, then paste a fresh narrow token back. Forks and anything posted to other people's public projects go through the public key below; fine-grained tokens can't contribute to public repos the user isn't a member of (GitHub Docs).
- **Public key and `gh-public`**: a classic token `navigator-vm public repos`, scope `public_repo` only, created 2026-10-10, **no expiry** (GitHub's token page, checked 2026-10-14; this line said it expired 2027-04-10 until then, and the job seeker chose to keep it without one, #206). The same page reads "Never used", against the 2026-10-10 check below; not explained. It can't see the private repos (checked: `codeapplied/navigator` doesn't resolve) and can't delete repos (`delete_repo` is a separate scope). Stored in `~/.config/gh-public/token` (mode 600, folder 700), saved with `read -rs` so it never shows on screen. Claude can't read it (`Read(~/.config/gh-public/**)` deny, which the sandbox applies too).
  - `scripts/vm/gh-public` runs `gh` with that key. The copy that runs is **`~/.local/bin/gh-public`, installed, not linked** (`install -m 755 scripts/vm/gh-public ~/.local/bin/gh-public`; reinstall after changing the script). The sandbox can write the repo, so a link would let a sandboxed command change what runs outside it. Claude calls it by full path, `/home/joy/.local/bin/gh-public`; the bare name stays in the sandbox, where it can't read the key and fails.
  - It allows `repo fork|view|clone`, `issue`, `pr`, `search`, and `push <clone> <remote> [--dry-run] [+]<branch>[:<branch>]...`. It refuses anything that could print the key (`auth`), read a local file into a post (`-F`, `--body-file`, `--recover`, `-T`/`--template`, also bundled as in `-wF`), or run a program (`api`, aliases, extensions, `--`, `fork --clone`, any push option but `--dry-run`).
  - It trusts nothing a sandboxed command can write. The shebang (`env -S -i`) starts bash with an empty environment, so `BASH_ENV`, proxies and `GH_*`/`GIT_*` variables never reach it; it sets `PATH=/usr/bin:/bin` and `HOME` from the user database. `gh` gets its own config folder (`~/.config/gh-public/gh`) and an empty working folder (`~/.config/gh-public/cwd`); git gets no global or system config, runs no hooks or fsmonitor, and uses only HTTPS.
  - `~/forks` is writable from the sandbox at any moment, so git never runs there with the key. `repo clone <owner>/<repo>` clones into a private folder in `~/.config/gh-public` and moves it to `~/forks/<repo>` in one rename (a link planted there makes the rename fail). Push reads the remote's URL from the clone's config as plain data, requires `https://github.com/codeapplied/<repo>` with no `pushurl`, checks on GitHub that the repo is a fork (a push publishes, so only forks), copies the named branches into a private bare repo, and pushes from there with a config the helper writes; its credential helper answers only `github.com` over HTTPS.
  - Tests: `scripts/vm/gh-public.test.ts`. Hardened after eleven security-guidance findings on 2026-10-10. What stays: anything pushed or posted is public by design, and the prompt shows the command, not the commits' content.
  - Settings: `/home/joy/.local/bin/gh-public *` in `sandbox.excludedCommands` (it needs the key, which the sandbox can't read) and in the ask list, so every run prompts; `Edit` denied on `~/.local/bin/**` and `~/.config/gh-public/**`, so Claude's file tools can't replace the helper or touch the key; `~/forks` in `sandbox.filesystem.allowWrite`, so fork clones can be edited and committed in the sandbox. Claude's shell returns to the project after each command, so push takes the clone's name rather than relying on the working directory.
  - Checked 2026-10-10: `repo view cli/cli` works; `repo clone codeapplied/lavish-axi` landed in `~/forks`; `push lavish-axi origin --dry-run main` (through the private copy, after the fork check) authenticated ("Everything up-to-date"); `auth token` refused; the bare name `gh-public` fails in the sandbox. Not yet checked: forking and filing on another owner's project (first real use).
  - Renew: github.com/settings/tokens/new, Note `navigator-vm public repos`, only `public_repo`, then in a VS Code terminal `mkdir -p -m 700 ~/.config/gh-public && (umask 077 && read -rsp "Paste key, then Enter: " k && printf '%s' "$k" > ~/.config/gh-public/token && echo && echo saved)`. A new key with an expiry gets it written into the line above as **expires** and the date, so whats-waiting warns before it.
  - The installed copy keeps working on any branch; the source lives on `worktree-azure-guide` until it's merged into `main`.
- **GitHub App and `gh-app`** (#104): Claude makes its own short-lived keys instead of the job seeker making personal access tokens. GitHub has no API for creating personal access tokens, and creating one needs the job seeker's identity check (sudo mode).
  - App `codeapplied-navigator`, created 2026-10-11 (App ID 5267191, Client ID `Iv23liiOMZCKr6l2IXPe`), installed on **all** repos of the personal account `codeapplied` (installation 170077555), and earlier on the organization `codeapplied-hq` (installation 170093389), which the job seeker deleted on 2026-10-11 (#104; the API answers 404). Public since 2026-10-11, because GitHub installs a private app only on its owner's account; anyone can install it on their own account, which reaches nothing of ours. Organization permission Projects: read and write. Every repository and account permission at its highest level, except Single file and the two Copilot Chat permissions (the form won't save with them set). Webhook off; Device Flow on; user keys expire. Settings page: github.com/settings/apps/codeapplied-navigator.
  - Private key: `~/.config/gh-app/app.pem` (mode 600, folder 700), fenced by `Read`/`Edit(~/.config/gh-app/**)` denies, which the sandbox applies too. Save a new one with `code ~/.config/gh-app/app.pem` (paste, save, `chmod 600`): a terminal paste into `cat >` lost every line break and openssl refused the key.
  - `scripts/vm/gh-app`, installed at `~/.local/bin/gh-app` like `gh-public`, with the same empty-environment shebang, own gh config, empty working folder, git pins and private-copy push. `gh-app gh [--only <perm>=<level>,...] <args>` gets a 1-hour app key (as `codeapplied-navigator[bot]`) from the personal account's install; `gh-app me gh <args>` uses the 8-hour user key (as the job seeker) and renews it; `gh-app login` is the device sign-in (done 2026-10-11; again only after 6 months unused). gh gets `GH_REPO=codeapplied/navigator` and no stdin; paths outside its empty folder, file-input flags and `gh api` endpoints with a leading `/` are refused. `gh api -F key=value` (or `--field`) sends a number or true/false, which rulesets and some repo settings require; its `@file` form stays refused (#170). Tests: `scripts/vm/gh-app.test.ts`.
  - Git: `gh-app git clone <owner>/<repo>` clones into `~/forks`. `gh-app git push <clone> <remote> <branch>...` pushes a clone in `~/forks`, or `navigator` for the project checkout `~/navigator`, through a private copy, only to `https://github.com/codeapplied/<repo>` remotes. `gh-app git fetch <clone> <remote>` fetches every branch into the mirror `~/.local/share/gh-app/<clone>.git` (the sandbox reads it, can't write it); then, in the clone, `git fetch ~/.local/share/gh-app/<clone>.git '+refs/heads/*:refs/remotes/origin/*'` runs in the sandbox with no key. The helper never runs git with a key inside a folder the sandbox can write.
  - Settings: `gh-app` in `sandbox.excludedCommands`; issue, PR, repo and project reads allowed; `me`, `git`, `gh api`, repo create/delete and PR merge ask.
  - Checked 2026-10-11: `repo view codeapplied/navigator` and a GraphQL schema query work; sign-in works. GitHub refuses projects owned by a personal account to both key kinds (no app permission exists for them), so the board goes to an organization (#104). The organization's key then made a board but couldn't add an issue from `codeapplied/navigator` ("resource not found"), so `navigator` moved to `codeapplied-hq/navigator` the same day. A Free organization lacks Pro's private-repo features (wiki, protected branches), so the job seeker moved it back to `codeapplied/navigator` the same day and chose a hand-made board key (below) over the organization. The move back dropped `navigator` from the fine-grained `navigator-vm` key (`git ls-remote` 403), so git for navigator goes through `gh-app git push|fetch navigator`.
- **Board key and `gh-project`** (#104): a classic token `navigator-vm projects`, created 2026-10-11, **expires 2027-10-04** (GitHub's token page, checked 2026-10-14), in `~/.config/gh-project/token`, used by `scripts/vm/gh-project` (installed at `~/.local/bin/gh-project`; reads, `start`, `release` and, since #320, `set` allowed; `init` asks). Neither app keys nor fine-grained keys can reach a project owned by a personal account (GitHub Docs, fine-grained key limits); the board needs `project`, `repo`, `read:org` and `read:discussion`. The job seeker gave it **every scope** (2026-10-11, their choice after the risk was put to them: a leaked key could delete or rewrite any of their repos); `gh-project` runs only board commands. Board edits show as the job seeker. The board is the job seeker's own [#6](https://github.com/users/codeapplied/projects/6), made from a GitHub template with an auto-add rule; `gh-project init` names it `Navigator`, adds the Track field and trims Status to Open / In progress / Done (#168); `gh-project set <issue> <track|->...` places issues; `start`/`release <issue>` set and clear In progress, and `start` refuses an issue already In progress (#213). `items` reads the board with a lean query (#282): `gh project item-list` costs about 100 GraphQL points per 100 items, and the codeapplied account gets 5,000 an hour across all its keys (GitHub Docs, rate limits, read 2026-10-15), so a few reads an hour used it up. `rate` shows that budget; a spent one stops every command with exit 3, the line `GitHub's hourly limit ... used up` and the reset time in IST. Tests: `scripts/vm/gh-project.test.ts`.
  - Renew: github.com/settings/tokens, `navigator-vm projects`, Regenerate token (same scopes, a new value; the old one stops working), then in a VS Code terminal `(umask 077 && read -rsp "Paste key, then Enter: " k && printf '%s' "$k" > ~/.config/gh-project/token && echo && echo saved)`. Then write the new date into **expires** above: whats-waiting reads it there and warns from 30 days before (`scripts/keys-expiring.ts`, #206).
  - Rechecked 2026-10-13 (#163), whether board edits could show as the bot: the app key can't read board #6 (GraphQL `NOT_FOUND`) and a no-change `updateProjectV2` on it got `FORBIDDEN` "Resource not accessible by integration". GitHub's app permission list has Projects only as an organization permission (docs.github.com, permissions required for GitHub Apps, API version 2026-03-10). Only an organization-owned board can take bot edits.

## 6. Live databases

`navigator.db`, `portfolio.db` and `freelance.db` live in `/home/joy/navigator-data`, outside the repo, one copy for every session (ADR 0009). That folder is the private repo `codeapplied/navigator-data`: git tracks only `history/<name>.sql`, a text copy of each database; the `.db` files and `backups/` stay out of it. The end-of-turn hook `~/.claude/hooks/data-snapshot.sh` runs `bun scripts/data-snapshot.ts` from the main navigator folder, which commits and pushes `history/` when a database changed.

Rebuild on a new machine:

```
git clone https://github.com/codeapplied/navigator-data.git ~/navigator-data
cd ~/navigator-data && for n in navigator portfolio freelance; do sqlite3 "$n.db" < "history/$n.sql"; done
```

Undo a bad write: `bun scripts/data-snapshot.ts restore <name>` rebuilds `<name>.restored.db` beside the live one from the last pushed history; the newest-20 backups in `backups/` hold the moments before each write.

## Earlier: self-stop

A self-stop script (deallocate after 30 idle minutes, through the VM's managed identity) was installed and removed on 2026-10-09: the job seeker chose to stop the VM by hand. It is in git history (`scripts/vm/`, commit `5bc61ca`). The VM's system-assigned managed identity remains, with no role.
