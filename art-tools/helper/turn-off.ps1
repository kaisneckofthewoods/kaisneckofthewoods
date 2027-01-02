$task = Get-ScheduledTask -TaskName 'Kais site helper' -ErrorAction SilentlyContinue
if ($task) { Stop-ScheduledTask -TaskName 'Kais site helper'; Unregister-ScheduledTask -TaskName 'Kais site helper' -Confirm:$false }
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*KaisSiteHelper*helper.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Write-Host "`n  The helper is off. Nothing goes to the site until you turn it on again.`n" -ForegroundColor Yellow
Read-Host '  Press Enter to close'
