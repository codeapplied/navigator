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

Backstop: Azure's auto-shutdown deallocates the VM daily at 01:00 IST (19:30 UTC), also stopping any job still running. Turn it off with `az vm auto-shutdown -g navigator-rg -n navigator-vm --off`; set it again with `--time 1930`.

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
```

`~/.profile` puts `~/.local/bin` (claude, uv) on PATH for login shells; a plain `ssh host 'cmd'` doesn't read it, so use `bash -lc 'cmd'` there.

Gotchas:
- bun's installer needs `unzip`, which the image lacks.
- Tectonic's `x86_64-unknown-linux-gnu` build needs `libgraphite2.so.3`, which the image lacks; the `musl` build is static.
- Resume builds call `pdftotext` and `pdftoppm` (`poppler-utils`), not on the image.

## Earlier: self-stop

A self-stop script (deallocate after 30 idle minutes, through the VM's managed identity) was installed and removed on 2026-10-09: the job seeker chose to stop the VM by hand. It is in git history (`scripts/vm/`, commit `5bc61ca`). The VM's system-assigned managed identity remains, with no role.
