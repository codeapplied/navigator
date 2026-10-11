# Browser bridge launcher (#98). Runs on the laptop from the "Navigator browser"
# desktop shortcut: starts Chrome with its debug port and the navigator-chrome
# profile, then keeps an SSH reverse tunnel open so Playwright MCP on
# navigator-vm can drive it, and forwards of the VM's Lavish port (4900, outside
# the laptop's own 4400-4899) and local model port (4901, llama-server's chat
# page) so that Chrome can open them. Reconnects after sleep or a network drop. Closing
# the window stops the tunnel; Chrome stays open. A second double-click while
# the window is open only restarts Chrome if it was closed.
#
# The source lives in the repo (scripts/laptop/browser-bridge.ps1, on the VM);
# the laptop runs a copy in %USERPROFILE%\navigator-bridge\. Setup and the
# ssh alias: docs/vm-setup.md, step 3. The VM-side check: scripts/browser-doctor.ts.
# Tests: pwsh -c 'Invoke-Pester scripts/laptop'
param(
  [int]$Port = 9222,
  [int]$LavishPort = 4900,
  [int]$LlmPort = 4901,
  [string]$SshHost = 'navigator-bridge',
  [string]$ChromePath = 'C:\Program Files\Google\Chrome\Application\chrome.exe',
  [string]$ProfileDir = "$env:LOCALAPPDATA\navigator-chrome"
)

function Write-Status([string]$Hop, [string]$Message) {
  Write-Host ('{0} {1,-7}{2}' -f (Get-Date -Format 'HH:mm'), $Hop, $Message)
}

# The Browser field of Chrome's /json/version, or $null when nothing answers.
function Get-ChromeVersion([int]$Port) {
  try { (Invoke-RestMethod "http://127.0.0.1:$Port/json/version" -TimeoutSec 2).Browser } catch { $null }
}

# Name of the process listening on the laptop port, or $null.
function Get-PortOwner([int]$Port) {
  $listen = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($listen) { (Get-Process -Id $listen.OwningProcess -ErrorAction SilentlyContinue).ProcessName }
}

# ready: Chrome answers. wait: Chrome holds the port but isn't answering yet.
# start: the port is free. blocked: another program holds it.
function Get-ChromeAction([string]$Browser, [string]$Owner) {
  if ($Browser -match '^(Chrome|HeadlessChrome|Edg)/') { return 'ready' }
  if (-not $Owner) { return 'start' }
  if ($Owner -eq 'chrome') { return 'wait' }
  return 'blocked'
}

function Get-BlockedHint([string]$Owner, [int]$Port) {
  if ($Owner -eq 'Code') { return "VS Code is forwarding port ${Port}: in its Ports panel, Stop Forwarding Port $Port, then run this again." }
  return "Close $Owner (or end it in Task Manager), then run this again."
}

function Start-NavigatorChrome {
  Start-Process -FilePath $ChromePath -ArgumentList "--remote-debugging-port=$Port", "--user-data-dir=`"$ProfileDir`""
}

function Wait-ChromeVersion([int]$Port, [int]$Seconds = 20) {
  for ($i = 0; $i -lt $Seconds; $i++) {
    $browser = Get-ChromeVersion $Port
    if ($browser) { return $browser }
    Start-Sleep -Seconds 1
  }
}

# Makes sure Chrome answers on the port; $true when it does.
function Initialize-Chrome {
  $browser = Get-ChromeVersion $Port
  $owner = if ($browser) { $null } else { Get-PortOwner $Port }
  switch (Get-ChromeAction $browser $owner) {
    'ready' { Write-Status chrome "ok: $browser on port $Port"; return $true }
    'blocked' { Write-Status chrome "FAIL: laptop port $Port is held by $owner, not Chrome. $(Get-BlockedHint $owner $Port)"; return $false }
    'start' { Write-Status chrome "starting Chrome (profile $ProfileDir)"; Start-NavigatorChrome }
    'wait' { Write-Status chrome 'Chrome holds the port, waiting for it to answer' }
  }
  $browser = Wait-ChromeVersion $Port
  if ($browser) { Write-Status chrome "ok: $browser on port $Port"; return $true }
  Write-Status chrome "FAIL: Chrome didn't open port $Port within 20 s. A navigator-chrome window may be open without it: close every navigator-chrome window, then run this again."
  return $false
}

# The forward goes to 127.0.0.1, not localhost, which can resolve to IPv6 ::1
# where Chrome doesn't listen. ExitOnForwardFailure makes ssh quit instead of
# running without the forward; ServerAlive notices a dead connection in 45 s.
function Get-SshArgs {
  '-N', '-R', "${Port}:127.0.0.1:${Port}", '-L', "${LavishPort}:127.0.0.1:${LavishPort}",
  '-L', "${LlmPort}:127.0.0.1:${LlmPort}",
  '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=3',
  '-o', 'ConnectTimeout=10', $SshHost
}

function Start-Tunnel {
  while ($true) {
    if (-not (Get-ChromeVersion $Port)) { [void](Initialize-Chrome) }
    Write-Status tunnel "connecting to $SshHost"
    $ssh = Start-Process ssh -ArgumentList (Get-SshArgs) -NoNewWindow -PassThru
    [void]$ssh.Handle  # Windows PowerShell 5.1 reports no ExitCode unless the handle is read first
    if (-not $ssh.WaitForExit(5000)) {
      Write-Status tunnel "ok: VM port $Port reaches Chrome. Keep this window open; close it to stop the tunnel."
      $ssh.WaitForExit()
      Write-Status tunnel "dropped (sleep or network); reconnecting in 10 s"
    } else {
      Write-Status tunnel "FAIL (ssh exit $($ssh.ExitCode)): the VM is off, the network is down, laptop port $LavishPort or $LlmPort is taken, or VM port $Port is still held by an old connection (after sleep, up to 6 min). Retrying in 10 s."
    }
    Start-Sleep -Seconds 10
  }
}

# $true when this window may own the tunnel. A launcher window closed with its
# X leaves the mutex abandoned; the next WaitOne then throws, yet still takes it.
function Lock-Bridge([string]$Name = 'navigator-bridge') {
  $script:bridgeMutex = [System.Threading.Mutex]::new($false, $Name)
  try { return $script:bridgeMutex.WaitOne(0) } catch [System.Threading.AbandonedMutexException] { return $true }
}

function Start-Bridge {
  # A window that fails here never takes the lock, so it can't block the next try.
  if (-not (Initialize-Chrome)) { Read-Host 'Press Enter to close'; return }
  if (-not (Lock-Bridge)) {
    Write-Status tunnel 'already running in another Navigator browser window'
    Read-Host 'Press Enter to close'
    return
  }
  Start-Tunnel
}

if ($MyInvocation.InvocationName -ne '.') { Start-Bridge }
