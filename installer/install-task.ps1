# Registers SKPPOS to start at boot (hidden, as SYSTEM, no time limit, auto-restart) and starts it now.
param([string]$AppDir)
$ErrorActionPreference = 'Stop'
$action   = New-ScheduledTaskAction -Execute (Join-Path $AppDir 'run.cmd')
$trigger  = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 99 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -RunLevel Highest
Register-ScheduledTask -TaskName 'SKPPOS' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null
Start-ScheduledTask -TaskName 'SKPPOS'
