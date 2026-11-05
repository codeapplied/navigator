# Browser bridge launcher (#98). Runs on the laptop from the "Navigator browser"
# desktop shortcut: starts Chrome with its debug port and the navigator-chrome
# profile, then keeps an SSH reverse tunnel open so Playwright MCP on
# navigator-vm can drive it, and forwards of the VM's Lavish ports (4900, 4903-4905,
# one per chat showing a page, #693; outside
# the laptop's own 4400-4899) and local model port (4901, llama-server's chat
# page) so that Chrome can open them. Reconnects after sleep or a network drop. Closing
# the window stops the tunnel; Chrome stays open. A second double-click while
# the window is open only restarts Chrome if it was closed.
#
# Chrome closed while the window is open stays closed until the VM asks for it
# (#141): the tunnel also carries the VM's wake port (4902) to a listener here,
# and scripts/browser-doctor.ts posts /wake to it when Chrome doesn't answer.
# Keep this file ASCII: Windows PowerShell 5.1 reads a file without a BOM as ANSI.
#
# The source lives in the repo (scripts/laptop/browser-bridge.ps1, on the VM);
# the laptop runs a copy in %USERPROFILE%\navigator-bridge\. Setup and the
# ssh alias: docs/vm-setup.md, step 3. The VM-side check: scripts/browser-doctor.ts.
# Tests: pwsh -c 'Invoke-Pester scripts/laptop'
param(
  [int]$Port = 9222,
  [int[]]$LavishPorts = @(4900, 4903, 4904, 4905),
  [int]$LlmPort = 4901,
  [int]$WakePort = 4902,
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

# Shows a chrome line and keeps it, so a wake request can send it to the VM.
function Set-ChromeStatus([string]$Message) {
  $script:chromeStatus = $Message
  Write-Status chrome $Message
}

# Makes sure Chrome answers on the port; $true when it does.
function Initialize-Chrome {
  $browser = Get-ChromeVersion $Port
  $owner = if ($browser) { $null } else { Get-PortOwner $Port }
  switch (Get-ChromeAction $browser $owner) {
    'ready' { Set-ChromeStatus "ok: $browser on port $Port"; return $true }
    'blocked' { Set-ChromeStatus "FAIL: laptop port $Port is held by $owner, not Chrome. $(Get-BlockedHint $owner $Port)"; return $false }
    'start' { Set-ChromeStatus "starting Chrome (profile $ProfileDir)"; Start-NavigatorChrome }
    'wait' { Set-ChromeStatus 'Chrome holds the port, waiting for it to answer' }
  }
  $browser = Wait-ChromeVersion $Port
  if ($browser) { Set-ChromeStatus "ok: $browser on port $Port"; return $true }
  Set-ChromeStatus "FAIL: Chrome didn't open port $Port within 20 s. A navigator-chrome window may be open without it: close every navigator-chrome window, then run this again."
  return $false
}

# Listens on the laptop end of the wake forward; $null when another program
# holds the port, so the tunnel still runs, only without wake.
function Start-WakeListener([int]$WakePort) {
  try {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $WakePort)
    $listener.Start()
    Write-Status wake "ok: the VM can reopen Chrome through port $WakePort"
    return $listener
  } catch {
    Write-Status wake "FAIL: laptop port $WakePort is taken, so the VM can't reopen Chrome: if Chrome closes, double-click Navigator browser. Free the port, then close this window and run this again."
    return $null
  }
}

# Answers one request on the wake listener. POST /wake runs Initialize-Chrome
# (up to 20 s) and replies once Chrome answers: 200, or 503 with the chrome
# line that says why not. Anything else gets 404 and leaves Chrome alone.
function Receive-WakeRequest($Listener) {
  $client = $Listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $stream.ReadTimeout = 2000
    $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII)
    $request = $reader.ReadLine()
    while ($reader.ReadLine()) {}  # the headers, up to the blank line
    if ($request -match '^POST /wake ') {
      Write-Status wake 'the VM asked for Chrome'
      $status = if (Initialize-Chrome) { '200 OK' } else { '503 Service Unavailable' }
      $body = $script:chromeStatus
    } else {
      $status = '404 Not Found'
      $body = 'POST /wake to open Chrome'
    }
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
    $head = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 $status`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`n`r`n")
    $stream.Write($head, 0, $head.Length)
    $stream.Write($bytes, 0, $bytes.Length)
  } catch {
    Write-Status wake "a wake request broke off: $($_.Exception.Message)"
  } finally {
    $client.Close()
  }
}

# Waits for ssh to exit, answering wake requests meanwhile.
function Wait-Tunnel($Ssh, $Listener) {
  while (-not $Ssh.WaitForExit(500)) {
    if ($Listener -and $Listener.Pending()) { Receive-WakeRequest $Listener }
  }
}

# The forward goes to 127.0.0.1, not localhost, which can resolve to IPv6 ::1
# where Chrome doesn't listen. ExitOnForwardFailure makes ssh quit instead of
# running without the forward; ServerAlive notices a dead connection in 45 s.
function Get-SshArgs {
  $a = @('-N', '-R', "${Port}:127.0.0.1:${Port}", '-R', "${WakePort}:127.0.0.1:${WakePort}")
  foreach ($p in $LavishPorts) { $a += '-L', "${p}:127.0.0.1:${p}" }
  $a += '-L', "${LlmPort}:127.0.0.1:${LlmPort}",
    '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=3',
    '-o', 'ConnectTimeout=10', $SshHost
  $a
}

function Start-Tunnel($Listener) {
  while ($true) {
    if (-not (Get-ChromeVersion $Port)) { [void](Initialize-Chrome) }
    Write-Status tunnel "connecting to $SshHost"
    $ssh = Start-Process ssh -ArgumentList (Get-SshArgs) -NoNewWindow -PassThru
    [void]$ssh.Handle  # Windows PowerShell 5.1 reports no ExitCode unless the handle is read first
    if (-not $ssh.WaitForExit(5000)) {
      Write-Status tunnel "ok: VM port $Port reaches Chrome. Keep this window open; close it to stop the tunnel."
      Wait-Tunnel $ssh $Listener
      Write-Status tunnel "dropped (sleep or network); reconnecting in 10 s"
    } else {
      Write-Status tunnel "FAIL (ssh exit $($ssh.ExitCode)): the VM is off, the network is down, laptop port $($LavishPorts -join ', ') or $LlmPort is taken, or VM port $Port or $WakePort is still held by an old connection (after sleep or a network drop, about 2 min). Retrying in 10 s."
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
  Start-Tunnel (Start-WakeListener $WakePort)
}

if ($MyInvocation.InvocationName -ne '.') { Start-Bridge }
