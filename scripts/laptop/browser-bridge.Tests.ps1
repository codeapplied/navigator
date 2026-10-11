# Run: pwsh -c 'Invoke-Pester scripts/laptop'
# Windows-only commands (chrome.exe, Get-NetTCPConnection, ssh) are mocked, so
# this runs on the VM; the real thing is checked by the acceptance run in #98.
BeforeAll {
  . $PSScriptRoot/browser-bridge.ps1
  Mock Write-Host {}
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

  It 'brings the VM Lavish port back to the laptop browser' {
    $sshArgs = Get-SshArgs
    $i = [array]::IndexOf($sshArgs, '4900:127.0.0.1:4900')
    $i | Should -BeGreaterThan 0
    $sshArgs[$i - 1] | Should -Be '-L'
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
    Should -Invoke Write-Host -ParameterFilter { "$Object" -like '*held by Code*Stop Forwarding*' }
  }
  It 'fails with the profile-in-use hint when Chrome never opens the port' {
    Mock Get-ChromeVersion { $null }
    Mock Get-PortOwner { $null }
    Initialize-Chrome | Should -BeFalse
    Should -Invoke Write-Host -ParameterFilter { "$Object" -like '*close every navigator-chrome window*' }
  }
}

Describe 'Lock-Bridge' {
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
