# Registers a Windows scheduled task that runs the nightly tests at 00:00 on THIS computer.
#   Register:    powershell -ExecutionPolicy Bypass -File scripts\schedule-nightly-windows.ps1
#   Remove:      powershell -ExecutionPolicy Bypass -File scripts\schedule-nightly-windows.ps1 -Remove
# What it does and does not cover:
#   - PC asleep at midnight      -> wakes it (WakeToRun) and runs.
#   - PC off or hibernating-off  -> cannot run. StartWhenAvailable runs it as soon as the PC is next switched on.
#   - For runs with every computer off, use the GitHub workflow .github/workflows/nightly.yml.
param([switch]$Remove, [string]$Time = '00:00')
$name = 'TPS Nightly Module Tests'
if ($Remove) { Unregister-ScheduledTask -TaskName $name -Confirm:$false; Write-Host "Removed $name"; exit 0 }
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$node = (Get-Command node).Source
$action   = New-ScheduledTaskAction -Execute $node -Argument 'scripts\nightly.js' -WorkingDirectory $repo
$trigger  = New-ScheduledTaskTrigger -Daily -At $Time
$settings = New-ScheduledTaskSettingsSet -WakeToRun -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 5)
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings -Description 'TPS nightly module tests (scripts/nightly.js)' -Force | Out-Null
Write-Host "Registered '$name' daily at $Time. Output: $repo\reports\nightly\<date>\summary.md"
