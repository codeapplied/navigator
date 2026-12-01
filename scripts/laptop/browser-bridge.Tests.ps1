# Run: pwsh -c 'Invoke-Pester scripts/laptop', or `bun test scripts/laptop`
# from a worktree (pester.test.ts, #159).
# Windows-only commands (chrome.exe, Get-NetTCPConnection, ssh) are mocked, so
# this runs on the VM; the real thing is checked by the acceptance run in #98.
BeforeAll {
  . $PSScriptRoot/browser-bridge.ps1
  $LogPath = Join-Path $TestDrive 'bridge.log'
  Mock Write-Host {}
  Mock Clear-Host {}
  Mock Start-Sleep {}
}

Describe 'Get-ChromeAction' {
  It 'is ready when Chrome or Edge answers' {
    Get-ChromeAction 'Chrome/155.0.8059.40' $null | Should -Be 'ready'
    Get-ChromeAction 'Edg/140.0' 'msedge' | Should -Be 'ready'
  }
  It 'starts Chrome when the port is free' {
    Get-ChromeAction $null $null | Should -Be 'start'
  }
  It 'waits when Chrome holds the port but is still starting' {
    Get-ChromeAction $null 'chrome' | Should -Be 'wait'
  }
  It 'is blocked when another program holds the port' {
    Get-ChromeAction $null 'Code' | Should -Be 'blocked'
    Get-ChromeAction 'nginx' 'nginx' | Should -Be 'blocked'
  }
}

Describe 'Get-BlockedHint' {
  It 'names the VS Code forwarding loop' {
    Get-BlockedHint 'Code' 9222 | Should -BeLike '*Stop Forwarding Port 9222*'
  }
  It 'names any other program' {
    Get-BlockedHint 'msedge' 9222 | Should -BeLike 'Close msedge*'
  }
}

Describe 'Get-SshArgs' {
  It 'forwards to 127.0.0.1 and fails loudly on a lost forward or a dead connection' {
    $sshArgs = Get-SshArgs
    $sshArgs | Should -Contain '9222:127.0.0.1:9222'
    $sshArgs | Should -Contain 'ExitOnForwardFailure=yes'
    $sshArgs | Should -Contain 'ServerAliveInterval=15'
    $sshArgs[-1] | Should -Be 'navigator-bridge'
  }

  It 'brings each VM Lavish port back to the laptop browser, one per chat (#693)' {
    $sshArgs = Get-SshArgs
    foreach ($p in 4900, 4903, 4904, 4905) {
      $i = [array]::IndexOf($sshArgs, "${p}:127.0.0.1:${p}")
      $i | Should -BeGreaterThan 0
      $sshArgs[$i - 1] | Should -Be '-L'
    }
  }

  It 'returns a flat list of strings for Start-Process' {
    Get-SshArgs | ForEach-Object { $_ | Should -BeOfType [string] }
  }

  It 'carries the VM wake port to the laptop listener' {
    $sshArgs = Get-SshArgs
    $i = [array]::IndexOf($sshArgs, '4902:127.0.0.1:4902')
    $i | Should -BeGreaterThan 0
    $sshArgs[$i - 1] | Should -Be '-R'
  }

  It 'brings the VM local model port back to the laptop browser' {
    $sshArgs = Get-SshArgs
    $i = [array]::IndexOf($sshArgs, '4901:127.0.0.1:4901')
    $i | Should -BeGreaterThan 0
    $sshArgs[$i - 1] | Should -Be '-L'
  }
}

Describe 'Initialize-Chrome' {
  BeforeEach { Mock Start-NavigatorChrome {} }

  It 'leaves a running Chrome alone' {
    Mock Get-ChromeVersion { 'Chrome/155.0.8059.40' }
    Initialize-Chrome | Should -BeTrue
    Should -Invoke Start-NavigatorChrome -Times 0
  }
  It 'starts Chrome on a free port and waits until it answers' {
    $script:calls = 0
    Mock Get-ChromeVersion { $script:calls++; if ($script:calls -ge 3) { 'Chrome/155.0.8059.40' } }
    Mock Get-PortOwner { $null }
    Initialize-Chrome | Should -BeTrue
    Should -Invoke Start-NavigatorChrome -Times 1
  }
  It 'refuses, without starting Chrome, when another program holds the port' {
    Mock Get-ChromeVersion { $null }
    Mock Get-PortOwner { 'Code' }
    Initialize-Chrome | Should -BeFalse
    Should -Invoke Start-NavigatorChrome -Times 0
    $script:chromeStatus | Should -BeLike '*held by Code*Stop Forwarding*'
  }
  It 'fails with the profile-in-use hint when Chrome never opens the port' {
    Mock Get-ChromeVersion { $null }
    Mock Get-PortOwner { $null }
    Initialize-Chrome | Should -BeFalse
    $script:chromeStatus | Should -BeLike '*close every navigator-chrome window*'
  }
}

Describe 'wake listener' {
  # A real listener on a free port; the request is written before
  # Receive-WakeRequest accepts it, so one thread plays both ends.
  BeforeAll {
    function Send-Request($Listener, [string]$Request) {
      $client = [System.Net.Sockets.TcpClient]::new('127.0.0.1', $Listener.LocalEndpoint.Port)
      $bytes = [System.Text.Encoding]::ASCII.GetBytes($Request)
      $client.GetStream().Write($bytes, 0, $bytes.Length)
      $client
    }
    function Read-Reply($Client) {
      $Client.GetStream().ReadTimeout = 2000
      [System.IO.StreamReader]::new($Client.GetStream()).ReadToEnd()
    }
  }
  BeforeEach {
    Mock Initialize-PwChrome { $true }
    $listener = Start-WakeListener 0
    $script:chromeStatus = $null
  }
  AfterEach { $listener.Stop() }

  It 'opens Chrome on POST /wake and replies 200 with its chrome line' {
    Mock Initialize-Chrome { Set-ChromeStatus 'ok: Chrome/155.0.8059.40 on port 9222'; $true }
    $client = Send-Request $listener "POST /wake HTTP/1.1`r`nHost: 127.0.0.1:4902`r`nContent-Length: 0`r`n`r`n"
    Receive-WakeRequest $listener
    $reply = Read-Reply $client
    $reply | Should -BeLike 'HTTP/1.1 200 OK*'
    $reply | Should -BeLike '*ok: Chrome/155.0.8059.40 on port 9222; claude chrome ok on port 9224'
    Should -Invoke Initialize-Chrome -Times 1
  }
  It 'replies 503 with the reason when Chrome does not open' {
    Mock Initialize-Chrome { Set-ChromeStatus 'FAIL: laptop port 9222 is held by Code, not Chrome.'; $false }
    $client = Send-Request $listener "POST /wake HTTP/1.1`r`n`r`n"
    Receive-WakeRequest $listener
    $reply = Read-Reply $client
    $reply | Should -BeLike 'HTTP/1.1 503*'
    $reply | Should -BeLike '*held by Code*'
  }
  It 'leaves Chrome alone on any other request' {
    Mock Initialize-Chrome { $true }
    $client = Send-Request $listener "GET / HTTP/1.1`r`n`r`n"
    Receive-WakeRequest $listener
    Read-Reply $client | Should -BeLike 'HTTP/1.1 404*'
    Should -Invoke Initialize-Chrome -Times 0
  }
  It 'answers a waiting request while the tunnel runs, and returns when ssh exits' {
    Mock Initialize-Chrome { Set-ChromeStatus 'ok: Chrome/155.0.8059.40 on port 9222'; $true }
    $client = Send-Request $listener "POST /wake HTTP/1.1`r`n`r`n"
    $waits = @{ n = 0 }
    $ssh = [pscustomobject]@{}
    $ssh | Add-Member ScriptMethod WaitForExit ({ param($ms) $waits.n++; $waits.n -ge 3 }.GetNewClosure())
    Wait-Tunnel $ssh $listener
    Read-Reply $client | Should -BeLike 'HTTP/1.1 200 OK*'
  }
  It 'reports a taken port and lets the tunnel run without wake' {
    Start-WakeListener $listener.LocalEndpoint.Port | Should -BeNullOrEmpty
    Get-Content -LiteralPath $LogPath -Raw | Should -BeLike '*FAIL: laptop port*is taken*double-click Navigator browser*'
    $script:NoWake = $false
  }
}

Describe 'Lock-Bridge' -Tag 'NamedLock' {
  # Another pwsh process stands in for a second launcher window.
  It 'takes a free lock' {
    Lock-Bridge "nav-test-free-$PID" | Should -BeTrue
  }
  It 'refuses while another window holds it' {
    $name = "nav-test-held-$PID"
    $holder = Start-Process pwsh -ArgumentList '-NoProfile', '-Command', "`$m = [System.Threading.Mutex]::new(`$true, '$name'); Start-Sleep 5" -PassThru
    [System.Threading.Thread]::Sleep(2500)
    Lock-Bridge $name | Should -BeFalse
    $holder.Kill()
  }
  # Linux .NET doesn't report the abandonment (WaitOne returns $true), so the
  # AbandonedMutexException catch is only exercised on Windows (#98 acceptance run).
  It 'takes a lock left by a window closed with its X' {
    $name = "nav-test-abandoned-$PID"
    Start-Process pwsh -ArgumentList '-NoProfile', '-Command', "`$m = [System.Threading.Mutex]::new(`$true, '$name')" -Wait
    Lock-Bridge $name | Should -BeTrue
  }
}

Describe 'Claude''s own Chrome (#1050)' {
  It 'reverses its own port to the VM, apart from the job seeker''s Chrome' {
    $sshArgs = Get-SshArgs
    $sshArgs | Should -Contain '9224:127.0.0.1:9224'
    $sshArgs | Should -Contain '9222:127.0.0.1:9222'
  }

  It 'starts nothing when it already answers' {
    Mock Start-NavigatorChrome {}
    Mock Get-ChromeVersion { 'Chrome/158.0.0.0' }
    Initialize-PwChrome | Should -BeTrue
    Should -Invoke Start-NavigatorChrome -Times 0
  }

  It 'opens it on its own port and profile, never the first Chrome''s' {
    Mock Start-NavigatorChrome {}
    Mock Get-PortOwner { $null }
    Mock Wait-ChromeVersion { 'Chrome/158.0.0.0' }
    Mock Get-ChromeVersion { $null }
    Initialize-PwChrome | Should -BeTrue
    Should -Invoke Start-NavigatorChrome -Times 1 -ParameterFilter { $OnPort -eq 9224 -and $Dir -like '*navigator-chrome-pw' }
  }

  It 'names the program when another one holds its port' {
    Mock Start-NavigatorChrome {}
    Mock Get-ChromeVersion { $null }
    Mock Get-PortOwner { 'Code' }
    Initialize-PwChrome | Should -BeFalse
    Should -Invoke Start-NavigatorChrome -Times 0
  }
}
