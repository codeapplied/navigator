# navigator-vm setup

How the Azure VM `navigator-vm` is set up, in the order it was done, so it can be rebuilt or changed. Why it exists and the decisions behind it: issue #91. Azure terms and account facts: `docs/azure-vm-guide.html`.

Every step is a Write: it needs the job seeker's yes first (`~/.claude/rules/safe-execution.md`). Add each step here as it is done, with how it was checked and how to undo it.

## Machine

`Standard_B2as_v2` (2 vCPU, 8 GB), Ubuntu 24.04 LTS x86_64, resource group `navigator-rg`, Central India, zone 3. User `joy`, key-only SSH:

```
ssh -i ~/.ssh/azure_navigator joy@98.70.60.8
```

Start and stop it from the laptop:

```
az vm start -g navigator-rg -n navigator-vm
az vm deallocate -g navigator-rg -n navigator-vm
```

## 1. Self-stop

Deallocates the VM after 30 minutes with no SSH connection (VS Code included) and no `claude`, `bun`, `uv` or `docling` process. An open `claude` counts as busy, even when idle. Uses the VM's system-assigned managed identity, which holds Virtual Machine Contributor on `navigator-vm` only. Nothing installed: curl, python3, `ss`, `pgrep`.

Files: `scripts/vm/self-stop`, `self-stop.service`, `self-stop.timer`. Install, from the repo root on the laptop:

```
scp -i ~/.ssh/azure_navigator scripts/vm/self-stop scripts/vm/self-stop.service scripts/vm/self-stop.timer joy@98.70.60.8:
ssh -i ~/.ssh/azure_navigator joy@98.70.60.8
sudo install -m 755 self-stop /usr/local/bin/self-stop
sudo install -m 644 self-stop.service self-stop.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now self-stop.timer
rm self-stop self-stop.service self-stop.timer
```

The files must have LF line endings; `file /usr/local/bin/self-stop` must not say "CRLF".

Check: `sudo systemctl start self-stop; journalctl -u self-stop -n 5` shows `busy: 1 ssh, ...` while connected. Then disconnect and, after about 35 minutes, `az vm get-instance-view -g navigator-rg -n navigator-vm --query "instanceView.statuses[?starts_with(code,'PowerState')].displayStatus" -o tsv` on the laptop shows `VM deallocated`.

Change the idle time: add `Environment=IDLE_MIN=<minutes>` under `[Service]`, then `sudo systemctl daemon-reload`.

Undo: `sudo systemctl disable --now self-stop.timer`, then delete the three installed files.
