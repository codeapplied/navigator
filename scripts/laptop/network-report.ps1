# Network report (#789). Runs on the laptop, by hand: right-click the file in
# File Explorer, Run with PowerShell. Reads the last few hours of the laptop's
# own records of its network (Wi-Fi drops, sleep and wake, adapter and driver
# events, VS Code's Remote-SSH log, the Navigator browser window's bridge.log,
# VPN adapters, the Wi-Fi power setting), so their times can be lined up with
# the VM's SSH log. Reads only, changes nothing on the laptop. Writes one text
# file next to itself and copies it to the VM's navigator/scratch/ over the
# bridge's ssh alias (docs/vm-setup.md, step 3).
# Keep this file ASCII: Windows PowerShell 5.1 reads a file without a BOM as ANSI.
# Tests: `bun test scripts/laptop` (pester.test.ts).
param(
  [int]$Hours = 12,
  [string]$SshHost = 'navigator-bridge',
  [string]$RemoteDir = 'navigator/scratch'
)

$script:Since = (Get-Date).AddHours(-$Hours)

# One section of the report: a heading, then the block's output as text, or the
# error it threw, so one failing source never stops the rest.
function Get-Section([string]$Title, [scriptblock]$Block) {
  $body = try { (& $Block | Out-String -Width 250).TrimEnd() } catch { "(could not read: $($_.Exception.Message))" }
  if (-not $body) { $body = '(nothing found)' }
  "== $Title ==`r`n$body`r`n"
}

# Events from one log since $Since, oldest first, as time | id | provider | first
# line, plus any Reason line (a Wi-Fi drop's 8003 names its cause there).
# Providers are matched here, not in the filter: a provider the laptop doesn't
# have makes Get-WinEvent fail the whole query.
function Get-EventLines([string]$LogName, [string]$ProviderPattern = '.') {
  $events = try {
    Get-WinEvent -FilterHashtable @{ LogName = $LogName; StartTime = $script:Since } -ErrorAction Stop
  } catch {
    if ($_.FullyQualifiedErrorId -like 'NoMatchingEventsFound*') { @() } else { throw }
  }
  $events | Where-Object { $_.ProviderName -match $ProviderPattern } | Sort-Object TimeCreated | ForEach-Object {
    $lines = "$($_.Message)" -split "`r?`n"
    $text = (@($lines[0]) + @($lines | Where-Object { $_ -match '^\s*(Failure )?Reason\s*:' } | ForEach-Object { $_.Trim() })) -join ' / '
    '{0:yyyy-MM-dd HH:mm:ss} | {1} | {2} | {3}' -f $_.TimeCreated, $_.Id, $_.ProviderName, $text
  }
}

# The lines of VS Code's Remote-SSH logs, written since $Since, that tell of a
# connection starting, dropping or failing.
function Get-RemoteSshLines([string]$LogRoot) {
  $pattern = 'disconnect|reconnect|timeout|timed out|client_loop|connection (reset|closed|lost|refused)|broken pipe|keepalive|not responding|error|exit code|resolver|Running script|Spawned'
  Get-ChildItem -Path $LogRoot -Recurse -Filter '*Remote - SSH*.log' -ErrorAction Stop |
    Where-Object { $_.LastWriteTime -ge $script:Since } |
    Sort-Object LastWriteTime |
    ForEach-Object {
      "-- $($_.FullName)"
      Get-Content -LiteralPath $_.FullName | Select-String -Pattern $pattern | Select-Object -Last 300 | ForEach-Object { $_.Line }
    }
}

function New-NetworkReport {
  $now = Get-Date
  $sections = @(
    "Network report from $env:COMPUTERNAME, $($now.ToString('yyyy-MM-dd HH:mm:ss')) (UTC offset $($now.ToString('zzz'))), covering $Hours h`r`n"
    Get-Section 'Wi-Fi connects and drops (WLAN-AutoConfig)' {
      Get-EventLines 'Microsoft-Windows-WLAN-AutoConfig/Operational'
    }
    Get-Section 'Sleep, wake and network drivers (System log)' {
      Get-EventLines 'System' 'Kernel-Power|Power-Troubleshooter|NDIS|Tcpip|Dhcp|Netwtw|Netwbw|rtw|Rtl|wlan|e1d|e2f|mrvl|ath|Qualcomm|MediaTek'
    }
    Get-Section 'Network status changes (NetworkProfile)' {
      Get-EventLines 'Microsoft-Windows-NetworkProfile/Operational'
    }
    Get-Section "VS Code's Remote-SSH log" { Get-RemoteSshLines "$env:APPDATA\Code\logs" }
    Get-Section "Navigator browser window's log, last 300 lines (bridge.log, #794)" {
      Get-Content -LiteralPath (Join-Path $PSScriptRoot 'bridge.log') -Tail 300 -ErrorAction Stop
    }
    Get-Section "ssh's own lines for the current connection, last 100 (ssh.log, #794)" {
      # ssh holds the file open while connected: read it while sharing it.
      $stream = [System.IO.File]::Open((Join-Path $PSScriptRoot 'ssh.log'), 'Open', 'Read', 'ReadWrite')
      try { [System.IO.StreamReader]::new($stream).ReadToEnd() -split "\r?\n" | Select-Object -Last 100 } finally { $stream.Dispose() }
    }
    Get-Section 'ssh and VS Code processes running now' {
      Get-Process -Name ssh, Code -ErrorAction SilentlyContinue | Sort-Object StartTime |
        Select-Object Name, Id, StartTime | Format-Table -AutoSize
    }
    Get-Section 'Network adapters' {
      Get-NetAdapter -IncludeHidden -ErrorAction Stop | Sort-Object Status |
        Select-Object Name, InterfaceDescription, Status, LinkSpeed | Format-Table -AutoSize
    }
    Get-Section 'Adapter power saving' {
      Get-NetAdapterPowerManagement -ErrorAction Stop | Select-Object Name, AllowComputerToTurnOffDevice | Format-Table -AutoSize
    }
    Get-Section 'Power source now (BatteryStatus 1 = on battery, 2 = on the charger)' {
      Get-CimInstance -ClassName Win32_Battery -ErrorAction Stop | Select-Object Name, BatteryStatus, EstimatedChargeRemaining | Format-Table -AutoSize
    }
    Get-Section 'Wireless power saving in the power plan' {
      powercfg /query SCHEME_CURRENT 19cbb8fa-5279-450e-9fac-8a3d5fedd0c1
    }
    Get-Section 'VPN connections' { Get-VpnConnection -ErrorAction Stop | Select-Object Name, ConnectionStatus, ServerAddress }
    Get-Section 'Wi-Fi link now (signal, band, channel)' {
      netsh wlan show interfaces | Where-Object { $_ -match 'State|Radio type|Band|Channel|Receive rate|Transmit rate|Signal' }
    }
  )
  $sections -join "`r`n"
}

function Send-Report([string]$Path) {
  & scp -q -o ConnectTimeout=10 $Path "${SshHost}:$RemoteDir/"
  $LASTEXITCODE -eq 0
}

function Start-Report {
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $path = Join-Path $PSScriptRoot "network-report-$stamp.txt"
  Write-Host "Reading the last $Hours h of network records..."
  New-NetworkReport | Set-Content -LiteralPath $path -Encoding ASCII
  Write-Host "Saved: $path"
  if (Send-Report $path) { Write-Host "Copied to the VM: ~/$RemoteDir/network-report-$stamp.txt. Tell Claude it is done." }
  else { Write-Host "Could not copy it to the VM. Tell Claude; the file is saved here." }
  Read-Host 'Press Enter to close'
}

if ($MyInvocation.InvocationName -ne '.') { Start-Report }
