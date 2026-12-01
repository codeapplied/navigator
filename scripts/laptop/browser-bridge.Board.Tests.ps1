# The Navigator browser window's board (#794). Each real failure is caused on
# purpose through mocks (Chrome, ssh and the clock are fakes), the board the
# bridge draws is read back from its log, and compared with the saved screen
# in screens/<state>.txt. To rewrite the saved screens after a wording change:
# UPDATE_SCREENS=1 bun test scripts/laptop, then read every diff.
# Run: `bun test scripts/laptop` (pester.test.ts, #159).
BeforeAll {
  . $PSScriptRoot/browser-bridge.ps1
  $LogPath = Join-Path $TestDrive 'bridge.log'
  $SshLogPath = Join-Path $TestDrive 'ssh.log'
  $ScreenDir = Join-Path $PSScriptRoot 'screens'
  Mock Write-Host {}
  Mock Clear-Host {}
  Mock Start-NavigatorChrome {}
  Mock Initialize-PwChrome { Set-Row 'Claude Chrome' 'OK' 'Claude''s own Chrome is open.'; $true }
  # The VM has a real Chrome on 9222 through the bridge: never ask it for tabs.
  Mock Get-ForwardedTabs { @() }
  Mock Get-Date { $d = [datetime]'2026-11-06 00:49:00'; if ($Format) { $d.ToString($Format) } else { $d } }

  # Fresh rows, footer and log for each state.
  function Reset-Board {
    $script:Rows = [ordered]@{
      'Chrome'     = @{ Mark = '..'; Text = 'Checking Chrome.'; Hint = '' }
      'Claude Chrome' = @{ Mark = '..'; Text = 'Checking Claude''s own Chrome.'; Hint = '' }
      'Link to VM' = @{ Mark = '..'; Text = 'Not connected yet.'; Hint = '' }
      'Pages'      = @{ Mark = 'OK'; Text = 'No problems.'; Hint = '' }
    }
    $script:Footer = 'Keep this window open. Closing it stops Claude using Chrome; Chrome stays open.'
    $script:LastBoard = ''
    $script:NoWake = $false
    $script:UseLogFile = $null
    Set-Content -LiteralPath $LogPath -Value @() -Encoding ASCII
    Set-Content -LiteralPath $SshLogPath -Value @() -Encoding ASCII
  }

  # Every board the bridge drew, oldest first, from its log.
  function Get-Boards {
    $text = Get-Content -LiteralPath $LogPath -Raw
    @([regex]::Matches($text, '(?ms)^--- board \S+\r?\n(.*?)\r?\n--- end of board') | ForEach-Object { $_.Groups[1].Value })
  }

  # Compares a board with its saved screen, or saves it under UPDATE_SCREENS.
  function Assert-Screen([string]$Name, [string]$Board) {
    $path = Join-Path $ScreenDir "$Name.txt"
    $Board = $Board -replace "`r`n", "`n"
    if ($env:UPDATE_SCREENS) {
      New-Item -ItemType Directory -Path $ScreenDir -Force | Out-Null
      [System.IO.File]::WriteAllText($path, "$Board`n")
    }
    $Board | Should -Be ([System.IO.File]::ReadAllText($path).TrimEnd("`n"))
  }

  # A fake ssh: $Answers are what each WaitForExit call returns, in turn.
  function New-FakeSsh([bool[]]$Answers, [int]$ExitCode = 255) {
    $state = @{ i = 0; answers = $Answers }
    $ssh = [pscustomobject]@{ Handle = 1; ExitCode = $ExitCode }
    $ssh | Add-Member ScriptMethod WaitForExit ({ param($ms) $a = $state.answers[[math]::Min($state.i, $state.answers.Count - 1)]; $state.i++; $a }.GetNewClosure())
    $ssh
  }

  # Runs one pass of the tunnel loop: the loop's first Start-Sleep ends it.
  Mock Start-Sleep { if ($script:EndOnSleep) { throw 'end of pass' } }
  function Invoke-OneTunnelPass {
    $script:EndOnSleep = $true
    try { Start-Tunnel $null } catch { if ("$_" -ne 'end of pass') { throw } } finally { $script:EndOnSleep = $false }
  }
}

Describe 'Chrome row' {
  BeforeEach { Reset-Board }

  It 'starting: Chrome is being opened' {
    Mock Get-ChromeVersion { $null }
    Mock Get-PortOwner { $null }
    Mock Wait-ChromeVersion { 'Chrome/156.0.8078.80' }
    [void](Initialize-Chrome)
    Assert-Screen 'starting' (@(Get-Boards)[0])
  }
  It 'working: Chrome open, connected, no page problems' {
    Mock Get-ChromeVersion { 'Chrome/156.0.8078.80' }
    Mock Start-Process { New-FakeSsh @($false, $false, $true) }
    [void](Initialize-Chrome)
    Invoke-OneTunnelPass
    $boards = Get-Boards
    Assert-Screen 'working' ($boards | Where-Object { $_ -like '*Connected since*' } | Select-Object -Last 1)
  }
  It 'blocked: VS Code holds the port, with what to do' {
    Mock Get-ChromeVersion { $null }
    Mock Get-PortOwner { 'Code' }
    Mock Read-Host {}
    Start-Bridge
    Assert-Screen 'chrome-blocked' (@(Get-Boards)[-1])
  }
  It "didn't start: names what to close" {
    Mock Get-ChromeVersion { $null }
    Mock Get-PortOwner { $null }
    Mock Wait-ChromeVersion { $null }
    Mock Read-Host {}
    Start-Bridge
    Assert-Screen 'chrome-did-not-start' (@(Get-Boards)[-1])
  }
  It 'no wake: says Claude cannot reopen a closed Chrome' {
    Mock Get-ChromeVersion { 'Chrome/156.0.8078.80' }
    [void](Initialize-Chrome)
    $taken = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
    $taken.Start()
    try { [void](Start-WakeListener $taken.LocalEndpoint.Port) } finally { $taken.Stop() }
    Assert-Screen 'no-wake' (@(Get-Boards)[-1])
  }
}

Describe 'Link to VM row' {
  BeforeEach {
    Reset-Board
    Mock Get-ChromeVersion { 'Chrome/156.0.8078.80' }
    [void](Initialize-Chrome)
  }

  It 'lost: says nothing to do, it comes back' {
    Mock Start-Process { New-FakeSsh @($false, $true) }
    Invoke-OneTunnelPass
    Assert-Screen 'link-lost' (@(Get-Boards)[-1])
  }
  It "can't connect, VM still holds the last connection" {
    Mock Start-Process { Add-Content -LiteralPath $SshLogPath -Value 'Error: remote port forwarding failed for listen port 9222'; New-FakeSsh @($true) }
    Invoke-OneTunnelPass
    Assert-Screen 'link-port-held' (@(Get-Boards)[-1])
  }
  It "can't connect, the VM can't be reached" {
    Mock Start-Process { Add-Content -LiteralPath $SshLogPath -Value 'ssh: connect to host 98.70.60.8 port 22: Connection timed out'; New-FakeSsh @($true) }
    Invoke-OneTunnelPass
    Assert-Screen 'link-unreachable' (@(Get-Boards)[-1])
  }
  It "can't connect, login key turned down" {
    Mock Start-Process { Add-Content -LiteralPath $SshLogPath -Value 'joy@98.70.60.8: Permission denied (publickey).'; New-FakeSsh @($true) }
    Invoke-OneTunnelPass
    Assert-Screen 'link-key-refused' (@(Get-Boards)[-1])
  }
  It "can't connect, a laptop port is taken" {
    Mock Start-Process { Add-Content -LiteralPath $SshLogPath -Value 'bind [127.0.0.1]:4900: Address already in use'; Add-Content -LiteralPath $SshLogPath -Value 'channel_setup_fwd_listener_tcpip: cannot listen to port: 4900'; New-FakeSsh @($true) }
    Invoke-OneTunnelPass
    Assert-Screen 'link-laptop-port-taken' (@(Get-Boards)[-1])
  }
  It "can't connect, reason unknown: points at the log" {
    Mock Start-Process { Add-Content -LiteralPath $SshLogPath -Value 'kex_exchange_identification: read: Connection reset'; New-FakeSsh @($true) }
    Invoke-OneTunnelPass
    Assert-Screen 'link-unknown' (@(Get-Boards)[-1])
  }
  It 'a stale tab''s refused pages are not taken for the reason' {
    Mock Start-Process {
      1..5 | ForEach-Object { Add-Content -LiteralPath $SshLogPath -Value 'channel 10: open failed: connect failed: Connection refused' }
      Add-Content -LiteralPath $SshLogPath -Value 'Error: remote port forwarding failed for listen port 9222'
      New-FakeSsh @($true)
    }
    Invoke-OneTunnelPass
    (@(Get-Boards)[-1]) | Should -BeLike '*still holds the last connection*'
  }
  It 'stops passing -E when ssh wrote nothing to the log' {
    Mock Start-Process { New-FakeSsh @($true) }
    Invoke-OneTunnelPass
    Get-SshArgs | Should -Not -Contain '-E'
  }
  It 'passes -E to send ssh''s own lines to ssh.log, not bridge.log' {
    Get-SshArgs | Should -Contain '-E'
    (Get-SshArgs)[[array]::IndexOf((Get-SshArgs), '-E') + 1] | Should -Be "`"$SshLogPath`""
  }
  It 'a write that fails never reaches the window' {
    $saved = $LogPath
    $LogPath = $TestDrive  # a folder: Add-Content fails on it
    try { Write-Log 'x' 2>&1 | Should -BeNullOrEmpty } finally { $LogPath = $saved }
  }
  It 'the last connection''s ssh lines move into bridge.log and ssh.log starts empty' {
    Add-Content -LiteralPath $SshLogPath -Value 'debug: an old line'
    Reset-SshLog
    Get-Content -LiteralPath $LogPath -Raw | Should -BeLike "*ssh's own lines from the last connection*debug: an old line*"
    @(Read-SharedLines $SshLogPath).Count | Should -Be 0
  }
  It 'Chrome closed while connected: the row says so, and comes back' {
    Mock Get-ChromeVersion { $null }
    Update-Chrome
    Assert-Screen 'chrome-closed' (@(Get-Boards)[-1])
    Mock Get-ChromeVersion { 'Chrome/156.0.8078.80' }
    Update-Chrome
    (@(Get-Boards)[-1]) | Should -BeLike '*Chrome        OK  Chrome is open.*'
  }
}

Describe 'Pages row' {
  BeforeEach {
    Reset-Board
    Mock Get-ChromeVersion { 'Chrome/156.0.8078.80' }
    [void](Initialize-Chrome)
  }

  It 'stale tab: one row naming the tab' {
    Mock Get-ForwardedTabs { @([pscustomobject]@{ title = 'Resume review - Lavish'; url = 'http://127.0.0.1:4900/session/9f56' }) }
    Mock Test-PageAnswers { $false }
    Update-Pages
    Assert-Screen 'stale-tab' (@(Get-Boards)[-1])
  }
  It 'a tab whose page answers raises nothing' {
    Mock Get-ForwardedTabs { @([pscustomobject]@{ title = 'Resume review - Lavish'; url = 'http://127.0.0.1:4900/session/9f56' }) }
    Mock Test-PageAnswers { $true }
    Update-Pages
    $script:Rows['Pages'].Mark | Should -Be 'OK'
  }
  It 'repeated checks draw the board once' {
    Mock Get-ForwardedTabs { @([pscustomobject]@{ title = 'Resume review - Lavish'; url = 'http://127.0.0.1:4900/session/9f56' }) }
    Mock Test-PageAnswers { $false }
    1..3 | ForEach-Object { Update-Pages }
    @(Get-Boards | Where-Object { $_ -like '*Pages*!!*' }).Count | Should -Be 1
  }
  It 'clears once the tab is closed' {
    Mock Get-ForwardedTabs { @([pscustomobject]@{ title = 'Resume review - Lavish'; url = 'http://127.0.0.1:4900/session/9f56' }) }
    Mock Test-PageAnswers { $false }
    Update-Pages
    Mock Get-ForwardedTabs { @() }
    Update-Pages
    (@(Get-Boards)[-1]) | Should -BeLike '*Pages         OK  No problems.*'
  }
  It 'is checked right after connecting' {
    Mock Get-ForwardedTabs { @([pscustomobject]@{ title = 'Resume review - Lavish'; url = 'http://127.0.0.1:4900/session/9f56' }) }
    Mock Test-PageAnswers { $false }
    Mock Start-Process { New-FakeSsh @($false, $true) }
    Invoke-OneTunnelPass
    @(Get-Boards | Where-Object { $_ -like '*Connected since*' -and $_ -like '*Pages*!!*' }).Count | Should -Be 1
  }
}

Describe 'Start-Bridge endings' {
  BeforeEach { Reset-Board; Mock Read-Host {} }

  It 'another window already runs it: nothing to do' {
    Mock Get-ChromeVersion { 'Chrome/156.0.8078.80' }
    Mock Lock-Bridge { $false }
    Start-Bridge
    Assert-Screen 'already-running' (@(Get-Boards)[-1])
  }
}

Describe 'every saved screen' {
  It 'shows no raw ssh line' {
    foreach ($f in Get-ChildItem (Join-Path $PSScriptRoot 'screens') -Filter *.txt) {
      $text = Get-Content -LiteralPath $f.FullName -Raw
      $text | Should -Not -Match 'channel \d+|open failed|ssh:|debug\d|client_loop|kex_|exit \d+|FAIL|bind \[' -Because $f.Name
    }
  }
}
