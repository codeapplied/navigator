# Run: `bun test scripts/laptop` from a worktree (pester.test.ts, #159).
# The Windows event log and adapter commands don't exist on the VM, which is
# what the report must survive: each section says it could not read, and the
# rest still run. The real run is the job seeker's, on the laptop (#789).
BeforeAll {
  . $PSScriptRoot/network-report.ps1
  if (-not (Get-Command Get-WinEvent -ErrorAction SilentlyContinue)) { function global:Get-WinEvent {} }
}

Describe 'Get-Section' {
  It 'names the error when the source fails' {
    Get-Section 'Wi-Fi' { throw 'boom' } | Should -BeLike "== Wi-Fi ==*(could not read: boom)*"
  }
  It 'says so when the source is empty' {
    Get-Section 'VPN' { } | Should -BeLike '*(nothing found)*'
  }
}

Describe 'Get-EventLines' {
  It 'keeps the matching providers, oldest first, one line each' {
    Mock Get-WinEvent {
      [pscustomobject]@{ TimeCreated = [datetime]'2026-11-05 23:20:00'; Id = 8003; ProviderName = 'Microsoft-Windows-WLAN-AutoConfig'; Message = "WLAN AutoConfig service has successfully disconnected`r`nNetwork Adapter: Wi-Fi`r`n`tReason: The network is disconnected by the driver." }
      [pscustomobject]@{ TimeCreated = [datetime]'2026-11-05 23:19:00'; Id = 107; ProviderName = 'Microsoft-Windows-Kernel-Power'; Message = 'The system has resumed from sleep.' }
      [pscustomobject]@{ TimeCreated = [datetime]'2026-11-05 23:21:00'; Id = 7036; ProviderName = 'Service Control Manager'; Message = 'unrelated' }
    }
    $lines = @(Get-EventLines 'System' 'WLAN|Kernel-Power')
    $lines.Count | Should -Be 2
    $lines[0] | Should -Be '2026-11-05 23:19:00 | 107 | Microsoft-Windows-Kernel-Power | The system has resumed from sleep.'
    $lines[1] | Should -BeLike '*| 8003 |*successfully disconnected / Reason: The network is disconnected by the driver.'
  }
}

Describe 'Get-RemoteSshLines' {
  It 'keeps only the connection lines from recent Remote-SSH logs' {
    $dir = Join-Path $TestDrive 'logs/window1/exthost'
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
    Set-Content -LiteralPath (Join-Path $dir '1-Remote - SSH.log') -Value @(
      '[23:20:01] Starting forwarding server'
      '[23:20:05] client_loop: send disconnect: Connection reset'
      '[23:20:06] Running script with connection command'
    )
    $lines = @(Get-RemoteSshLines (Join-Path $TestDrive 'logs'))
    $lines[0] | Should -BeLike '-- *Remote - SSH.log'
    $lines[1..2] | Should -Be @('[23:20:05] client_loop: send disconnect: Connection reset', '[23:20:06] Running script with connection command')
  }
}

Describe 'New-NetworkReport' {
  It 'writes every section even when no Windows source exists' {
    $report = New-NetworkReport
    ([regex]::Matches($report, '(?m)^== ')).Count | Should -Be 12
    $report | Should -BeLike 'Network report from *'
  }
}
