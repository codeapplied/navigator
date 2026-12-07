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
#
# The window shows a board of three rows, Chrome, Link to VM and Pages, in plain
# words, redrawn only when it changes (#794). The hop-by-hop status lines and
# each board drawn go to bridge.log beside this file; ssh's own lines go to
# ssh.log (-E), which ssh holds locked while connected, and move into bridge.log
# before the next connection. So the window stays calm and the detail stays
# for diagnosis (network-report.ps1 copies both logs' tails to the VM). The wake listener's reply to the VM keeps
# the hop-by-hop wording, which scripts/browser-doctor.ts shows.
# Tests: pwsh -c 'Invoke-Pester scripts/laptop'
param(
  [int]$Port = 9222,
  [int]$PwPort = 9224,
  [string]$PwProfileDir = "$env:LOCALAPPDATA\navigator-chrome-pw",
  [int[]]$LavishPorts = @(4900, 4903, 4904, 4905),
  [int]$LlmPort = 4901,
  [int]$WakePort = 4902,
  [string]$SshHost = 'navigator-bridge',
  [string]$ChromePath = 'C:\Program Files\Google\Chrome\Application\chrome.exe',
  [string]$ProfileDir = "$env:LOCALAPPDATA\navigator-chrome",
  [string]$LogPath = (Join-Path $PSScriptRoot 'bridge.log'),
  [string]$SshLogPath = (Join-Path $PSScriptRoot 'ssh.log')
)

# The hop-by-hop record, for the log only; the window shows the board.
function Write-Status([string]$Hop, [string]$Message) {
  Write-Log ('{0} {1,-7}{2}' -f (Get-Date -Format 'HH:mm:ss'), $Hop, $Message)
}

# Never writes to the window: a failed write is dropped (Add-Content's errors
# don't stop it, so try alone would let them through).
function Write-Log([string]$Text) {
  try { Add-Content -LiteralPath $LogPath -Value $Text -Encoding ASCII -ErrorAction Stop } catch {}
}

# Keeps bridge.log to its last 500 lines once it passes 1 MB. Only this window
# writes bridge.log; ssh writes its own lines to ssh.log, which it holds open
# while connected (on Windows other programs can't write it then).
function Limit-Log {
  try {
    if ((Test-Path -LiteralPath $LogPath) -and (Get-Item -LiteralPath $LogPath).Length -gt 1MB) {
      $tail = Get-Content -LiteralPath $LogPath -Tail 500 -ErrorAction Stop
      Set-Content -LiteralPath $LogPath -Value $tail -Encoding ASCII -ErrorAction Stop
    }
  } catch {}
}

# The lines of a file another program may hold open, or none when it can't be
# read. Opens it to read while sharing it, as Get-Content can't.
function Read-SharedLines([string]$Path) {
  try {
    $stream = [System.IO.File]::Open($Path, 'Open', 'Read', 'ReadWrite')
    try { $reader = [System.IO.StreamReader]::new($stream); @($reader.ReadToEnd() -split "\r?\n" | Where-Object { $_ }) }
    finally { $stream.Dispose() }
  } catch { @() }
}

# Before each connection: the last connection's ssh lines move into bridge.log
# (so the network report carries them), and ssh.log starts empty.
function Reset-SshLog {
  $lines = @(Read-SharedLines $SshLogPath)
  if ($lines.Count -gt 0) {
    Write-Log "--- ssh's own lines from the last connection ($($lines.Count), last 200 kept)"
    Write-Log (($lines | Select-Object -Last 200) -join "`r`n")
  }
  # An ssh left from an earlier window may still hold it; then it stays as is.
  try { Set-Content -LiteralPath $SshLogPath -Value @() -Encoding ASCII -ErrorAction Stop } catch {}
}

# --- The board (#794) ---
# Each row: Mark (OK, !!, or .. while something is under way), Text (what is
# so), Hint (what to do, or empty). Rows answer: can Claude use Chrome, do I
# need to do anything, is it safe to close this window.
$script:Rows = [ordered]@{
  'Chrome'     = @{ Mark = '..'; Text = 'Checking Chrome.'; Hint = '' }
  'Claude Chrome' = @{ Mark = '..'; Text = 'Checking Claude''s own Chrome.'; Hint = '' }
  'Link to VM' = @{ Mark = '..'; Text = 'Not connected yet.'; Hint = '' }
  'Pages'      = @{ Mark = 'OK'; Text = 'No problems.'; Hint = '' }
}
$script:Footer = 'Keep this window open. Closing it stops Claude using Chrome; Chrome stays open.'
$script:LastBoard = ''

# Splits text into lines of at most $Width characters, at spaces.
function Split-Words([string]$Text, [int]$Width) {
  $lines = @(); $line = ''
  foreach ($word in ($Text -split ' ')) {
    if ($line -and ($line.Length + 1 + $word.Length) -gt $Width) { $lines += $line; $line = $word }
    elseif ($line) { $line += " $word" } else { $line = $word }
  }
  if ($line) { $lines += $line }
  $lines
}

# The board as text: a title with the time, a line per row (its hint below,
# indented), and the footer.
function Format-Board($Rows, [string]$Time, [string]$Footer) {
  $out = @(('Navigator browser' + (' ' * 30) + "updated $Time"), '')
  foreach ($name in $Rows.Keys) {
    $row = $Rows[$name]
    $first = $true
    foreach ($part in @(Split-Words $row.Text 56) + @(if ($row.Hint) { Split-Words $row.Hint 56 })) {
      if ($first) { $out += ('  {0,-14}{1,-4}{2}' -f $name, $row.Mark, $part); $first = $false }
      else { $out += (' ' * 20) + $part }
    }
  }
  $out += ''
  $out += @(Split-Words $Footer 76)
  $out -join "`r`n"
}

# Changes one row; redraws the window and logs the board when the board changed.
function Set-Row([string]$Name, [string]$Mark, [string]$Text, [string]$Hint = '') {
  $script:Rows[$Name] = @{ Mark = $Mark; Text = $Text; Hint = $Hint }
  Show-Board
}

function Show-Board {
  $body = Format-Board $script:Rows '' $script:Footer
  if ($body -eq $script:LastBoard) { return }
  $script:LastBoard = $body
  $board = Format-Board $script:Rows (Get-Date -Format 'HH:mm') $script:Footer
  try { Clear-Host } catch {}
  Write-Host $board
  Write-Log "--- board $(Get-Date -Format 'HH:mm:ss')"
  Write-Log $board
  Write-Log '--- end of board'
}

# Plain words for why ssh couldn't connect, from the last lines it logged.
# A stale tab's "open failed ... Connection refused" lines are left out: they
# are about a page, not the connection.
function Get-ConnectReason([string[]]$LogLines) {
  $text = @($LogLines | Where-Object { $_ -notmatch 'open failed' }) -join "`n"
  if ($text -match 'Permission denied') { return @('The VM turned down this laptop''s login key.', 'Tell Claude; nothing to do here.') }
  if ($text -match 'HOST IDENTIFICATION HAS CHANGED|Host key verification failed') { return @('The VM''s identity changed since the last connection.', 'Tell Claude before anything else.') }
  if ($text -match 'remote port forwarding failed|forwarding failed for listen port') { return @('The VM still holds the last connection.', 'Nothing to do: it clears in about 2 min.') }
  if ($text -match 'cannot listen to port|bind .*Address already in use|Could not request local forwarding') { return @('Another program on this laptop is using a port the browser needs (4900-4905).', 'Close that program, or restart the laptop.') }
  if ($text -match 'timed out|Network is unreachable|Could not resolve|No route to host|Connection refused') { return @('The VM can''t be reached.', 'Check the internet. If it works, the VM may be off: tell Claude.') }
  return @('The reason is unclear.', 'Tell Claude; the details are in bridge.log.')
}

# --- Pages: a tab pointing at a page no longer running on the VM ---
# Every 30 s while connected, each Chrome tab on a forwarded port (a Lavish or
# local-model page on the VM) is tried once; those that don't answer are named.
# Windows ssh holds ssh.log locked while connected (checked 2026-11-06, "The
# process cannot access the file"), so its "open failed" lines can't be the
# signal. A try that fails adds one hidden line to ssh.log.

function Get-ForwardedTabs {
  $ports = @($LavishPorts) + $LlmPort
  try { $tabs = Invoke-RestMethod "http://127.0.0.1:$Port/json/list" -TimeoutSec 2 } catch { return @() }
  @($tabs | Where-Object { $_.type -eq 'page' -and $_.url -match '^http://(127\.0\.0\.1|localhost):(\d+)' -and $ports -contains [int]$Matches[2] })
}

function Test-PageAnswers([string]$Url) {
  try { [void](Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3); $true }
  catch { [bool]$_.Exception.Response }
}

function Update-Pages {
  $dead = @(Get-ForwardedTabs | Where-Object { -not (Test-PageAnswers $_.url) })
  if ($dead.Count -gt 0) {
    $names = ($dead | ForEach-Object { '"' + $_.title + '"' }) -join ', '
    $what = if ($dead.Count -eq 1) { 'A tab points at a page that is no longer open' } else { "$($dead.Count) tabs point at pages that are no longer open" }
    $close = if ($dead.Count -eq 1) { 'Close it in Chrome. Nothing is broken.' } else { 'Close them in Chrome. Nothing is broken.' }
    Set-Row 'Pages' '!!' "${what}: $names." $close
  } elseif ($script:Rows['Pages'].Mark -eq '!!') {
    Set-Row 'Pages' 'OK' 'No problems.'
  }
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

function Start-NavigatorChrome([int]$OnPort = $Port, [string]$Dir = $ProfileDir, [string[]]$Extra = @()) {
  Start-Process -FilePath $ChromePath -ArgumentList (@("--remote-debugging-port=$OnPort", "--user-data-dir=`"$Dir`"") + $Extra)
}

# Flags for Claude's own Chrome (#1050): a background tab of the first Chrome stopped
# answering Page.enable while Playwright attached (two tabs in one run, none in
# another), so browser_tabs never finished. These keep tabs of this Chrome awake.
$script:PwChromeFlags = @('--no-first-run', '--no-default-browser-check', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling')

# The second Chrome (#1050): its own port and profile, no human tabs, driven only
# by Playwright. The first Chrome keeps the job seeker's tabs; a tab of it that
# Playwright never finishes attaching to stalled every call (#1050), so Playwright
# no longer attaches there. Opens it when it doesn't answer, never touches the
# first. Returns $true when it answers; a failure is a board row, not a stop.
function Initialize-PwChrome {
  if (Get-ChromeVersion $PwPort) { Set-Row 'Claude Chrome' 'OK' 'Claude''s own Chrome is open.'; return $true }
  $owner = Get-PortOwner $PwPort
  if ($owner -and $owner -ne 'chrome') {
    Write-Status chrome "FAIL: laptop port $PwPort is held by $owner, not Chrome."
    Set-Row 'Claude Chrome' '!!' "Another program ($owner) is using the spot Claude's Chrome needs." (Get-BlockedHint $owner $PwPort)
    return $false
  }
  if (-not $owner) {
    Write-Status chrome "starting Claude's Chrome (profile $PwProfileDir, port $PwPort)"
    Set-Row 'Claude Chrome' '..' 'Opening Claude''s own Chrome.'
    Start-NavigatorChrome $PwPort $PwProfileDir $script:PwChromeFlags
  }
  if (Wait-ChromeVersion $PwPort) { Set-Row 'Claude Chrome' 'OK' 'Claude''s own Chrome is open.'; return $true }
  Write-Status chrome "FAIL: Claude's Chrome didn't open port $PwPort within 20 s."
  Set-Row 'Claude Chrome' '!!' 'Claude''s own Chrome did not start.' 'Nothing to do: it tries again on the next connection.'
  return $false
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

# While connected: the Chrome row turns to "closed" when Chrome stops
# answering, and back to open when it answers again.
function Update-Chrome {
  $open = [bool](Get-ChromeVersion $Port)
  $mark = $script:Rows['Chrome'].Mark
  if (-not $open -and $mark -eq 'OK') {
    $hint = if ($script:NoWake) { 'Double-click Navigator browser to open it again.' } else { 'Nothing to do: Claude opens it again when needed.' }
    Set-Row 'Chrome' '!!' 'Chrome is closed.' $hint
  } elseif ($open -and $mark -eq '!!') {
    Set-ChromeOpen
  }
}

# The Chrome row once Chrome answers; notes when the VM can't reopen Chrome.
function Set-ChromeOpen {
  $hint = if ($script:NoWake) { "If you close Chrome, Claude can't reopen it: double-click Navigator browser again." } else { '' }
  Set-Row 'Chrome' 'OK' 'Chrome is open.' $hint
}

# Makes sure Chrome answers on the port; $true when it does.
function Initialize-Chrome {
  $browser = Get-ChromeVersion $Port
  $owner = if ($browser) { $null } else { Get-PortOwner $Port }
  switch (Get-ChromeAction $browser $owner) {
    'ready' { Set-ChromeStatus "ok: $browser on port $Port"; Set-ChromeOpen; return $true }
    'blocked' {
      Set-ChromeStatus "FAIL: laptop port $Port is held by $owner, not Chrome. $(Get-BlockedHint $owner $Port)"
      Set-Row 'Chrome' '!!' "Another program ($owner) is using the spot Chrome needs, so Claude can't use Chrome." (Get-BlockedHint $owner $Port)
      return $false
    }
    'start' { Set-ChromeStatus "starting Chrome (profile $ProfileDir)"; Set-Row 'Chrome' '..' 'Opening Chrome.'; Start-NavigatorChrome }
    'wait' { Set-ChromeStatus 'Chrome holds the port, waiting for it to answer'; Set-Row 'Chrome' '..' 'Chrome is starting.' }
  }
  $browser = Wait-ChromeVersion $Port
  if ($browser) { Set-ChromeStatus "ok: $browser on port $Port"; Set-ChromeOpen; return $true }
  Set-ChromeStatus "FAIL: Chrome didn't open port $Port within 20 s. A navigator-chrome window may be open without it: close every navigator-chrome window, then run this again."
  Set-Row 'Chrome' '!!' "Chrome didn't start." 'Close every Navigator Chrome window, then double-click Navigator browser again.'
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
    $script:NoWake = $true
    if ($script:Rows['Chrome'].Mark -eq 'OK') { Set-ChromeOpen }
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
      Set-Row 'Chrome' '..' 'Claude asked for Chrome; opening it.'
      $status = if (Initialize-Chrome) { '200 OK' } else { '503 Service Unavailable' }
      $body = $script:chromeStatus
      $body += if (Initialize-PwChrome) { "; claude chrome ok on port $PwPort" } else { "; claude chrome FAIL on port $PwPort" }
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

# Waits for ssh to exit, answering wake requests and looking at Pages meanwhile.
function Wait-Tunnel($Ssh, $Listener) {
  $ticks = 0
  while (-not $Ssh.WaitForExit(500)) {
    if ($Listener -and $Listener.Pending()) { Receive-WakeRequest $Listener }
    $ticks++
    if (($ticks % 10) -eq 0) { Update-Chrome }
    if (($ticks % 60) -eq 0) { Update-Pages }
  }
}

# The forward goes to 127.0.0.1, not localhost, which can resolve to IPv6 ::1
# where Chrome doesn't listen. ExitOnForwardFailure makes ssh quit instead of
# running without the forward; ServerAlive notices a dead connection in 45 s.
function Get-SshArgs {
  $a = @('-N')
  # Quoted: Windows PowerShell 5.1's Start-Process joins arguments with spaces,
  # so a folder name with a space would split the path.
  if ($script:UseLogFile -ne $false) { $a += '-E', "`"$SshLogPath`"" }
  $a += @('-R', "${Port}:127.0.0.1:${Port}", '-R', "${PwPort}:127.0.0.1:${PwPort}", '-R', "${WakePort}:127.0.0.1:${WakePort}")
  foreach ($p in $LavishPorts) { $a += '-L', "${p}:127.0.0.1:${p}" }
  $a += '-L', "${LlmPort}:127.0.0.1:${LlmPort}",
    '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=15', '-o', 'ServerAliveCountMax=3',
    '-o', 'ConnectTimeout=10', $SshHost
  $a
}

# ssh writes its own lines to ssh.log (-E). A build that rejects -E exits at
# once without writing it; the next try then runs without it.
function Start-Tunnel($Listener) {
  $failingSince = $null
  while ($true) {
    if (-not (Get-ChromeVersion $Port)) { [void](Initialize-Chrome) }
    if (-not (Get-ChromeVersion $PwPort)) { [void](Initialize-PwChrome) }
    Limit-Log
    Reset-SshLog
    Write-Status tunnel "connecting to $SshHost"
    if (-not $failingSince) { Set-Row 'Link to VM' '..' 'Connecting to the VM.' }
    $ssh = Start-Process ssh -ArgumentList (Get-SshArgs) -NoNewWindow -PassThru
    [void]$ssh.Handle  # Windows PowerShell 5.1 reports no ExitCode unless the handle is read first
    if (-not $ssh.WaitForExit(5000)) {
      $failingSince = $null
      Write-Status tunnel "ok: VM port $Port reaches Chrome. Keep this window open; close it to stop the tunnel."
      Set-Row 'Link to VM' 'OK' "Connected since $(Get-Date -Format 'HH:mm'). Claude can use Chrome."
      Update-Pages
      Wait-Tunnel $ssh $Listener
      Write-Status tunnel "dropped (sleep or network); reconnecting in 10 s"
      Set-Row 'Link to VM' '!!' "Lost the connection at $(Get-Date -Format 'HH:mm'). Trying again." 'Nothing to do: it is usually back within 2 min.'
    } else {
      $sshLines = @(Read-SharedLines $SshLogPath)
      Write-Status tunnel "FAIL (ssh exit $($ssh.ExitCode)): the VM is off, the network is down, laptop port $($LavishPorts -join ', ') or $LlmPort is taken, or VM port $Port or $WakePort is still held by an old connection (after sleep or a network drop, about 2 min). Retrying in 10 s."
      if ($script:UseLogFile -ne $false -and $sshLines.Count -eq 0) {
        $script:UseLogFile = $false
        Write-Status tunnel 'ssh wrote nothing to ssh.log; trying without -E'
      }
      if (-not $failingSince) { $failingSince = Get-Date }
      $reason = Get-ConnectReason @($sshLines | Select-Object -Last 15)
      Set-Row 'Link to VM' '!!' "Can't connect since $($failingSince.ToString('HH:mm')), trying every 10 s. $($reason[0])" $reason[1]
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
  if (-not (Initialize-Chrome)) {
    $script:Footer = "Claude can't use Chrome yet. Do what the Chrome row says, press Enter, then double-click Navigator browser again."
    Show-Board
    Read-Host 'Press Enter to close'
    return
  }
  [void](Initialize-PwChrome)  # sets its board row before any early return below
  if (-not (Lock-Bridge)) {
    Write-Status tunnel 'already running in another Navigator browser window'
    Set-Row 'Link to VM' 'OK' 'Already connected from another Navigator browser window.'
    $script:Footer = 'Nothing to do: you can close this window. The other one keeps Claude connected.'
    Show-Board
    Read-Host 'Press Enter to close'
    return
  }
  Start-Tunnel (Start-WakeListener $WakePort)
}

if ($MyInvocation.InvocationName -ne '.') { Start-Bridge }
