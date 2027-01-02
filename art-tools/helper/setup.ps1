# Run by "Turn on.bat". Safe to run again at any time, for example to sign in again.
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Ready = Split-Path -Parent $Here
$Base = Join-Path $env:LOCALAPPDATA 'KaisSiteHelper'
$Site = Join-Path $Base 'site'
$Repo = 'https://github.com/kaisneckofthewoods/kaisneckofthewoods.git'
$Utf8 = New-Object System.Text.UTF8Encoding($false)
function Run { $ErrorActionPreference = 'Continue'; & git.exe @args 2>&1 | ForEach-Object { Write-Host "  $_" }; if ($LASTEXITCODE -ne 0) { throw "Git could not do this step ($($args -join ' '))." } }
try {
  Write-Host "`n  Setting up your website art helper`n" -ForegroundColor Yellow
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host '  Installing Git, the free tool that sends files to GitHub. Windows may ask you to allow it...'
    winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
    $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
    if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git did not install. Get it from https://git-scm.com/download/win, then run this again.' }
  }
  New-Item -ItemType Directory -Force -Path $Base | Out-Null
  $task = Get-ScheduledTask -TaskName 'Kais site helper' -ErrorAction SilentlyContinue
  if ($task) { Stop-ScheduledTask -TaskName 'Kais site helper'; Start-Sleep -Seconds 1 }
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*KaisSiteHelper*helper.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Copy-Item -LiteralPath (Join-Path $Here 'helper.ps1') -Destination $Base -Force
  [IO.File]::WriteAllText((Join-Path $Base 'folder.txt'), $Ready, $Utf8)
  if (-not (Test-Path -LiteralPath (Join-Path $Site '.git'))) { Write-Host '  Getting a copy of the site...'; Run clone -q --depth 1 -c core.autocrlf=false $Repo $Site }
  Run -C $Site config user.name 'KaiGuy01'
  Run -C $Site config user.email '63075494+KaiGuy01@users.noreply.github.com'
  Run -C $Site config credential.helper manager
  # What is in the folder when it is first set up counts as already on the site.
  $state = Join-Path $Base 'sent.json'
  if (-not (Test-Path -LiteralPath $state)) {
    $start = Get-Content -LiteralPath (Join-Path $Site 'art-tools\starters.json') -Raw -Encoding UTF8
    [IO.File]::WriteAllText($state, $start, $Utf8)
    foreach ($name in ($start | ConvertFrom-Json).PSObject.Properties.Name) {
      $from = Join-Path $Ready $name.Replace('/', '\'); $to = Join-Path $Base ('sent\' + $name.Replace('/', '\'))
      if (Test-Path -LiteralPath $from) { New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to) | Out-Null; Copy-Item -LiteralPath $from -Destination $to -Force }
    }
  }
  Run -C $Site fetch -q --depth 1 origin main
  Run -C $Site reset -q --hard origin/main
  # Art for the locked pages is encrypted with the blog password. Only a key made from it is kept, and only this Windows account can read it.
  Add-Type -AssemblyName System.Security
  $check = (Get-Content -LiteralPath (Join-Path $Site 'art-tools\check.txt') -Raw).Trim(); $keyFile = Join-Path $Base 'key.bin'
  function Right([byte[]]$key) { $h = New-Object System.Security.Cryptography.HMACSHA256; $h.Key = $key; return [Convert]::ToBase64String($h.ComputeHash($Utf8.GetBytes('art-check'))) -eq $check }
  $good = $false
  if (Test-Path -LiteralPath $keyFile) { try { $good = Right ([Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($keyFile), $null, 'CurrentUser')) } catch { } }
  if (-not $good) {
    $f = Get-Content -LiteralPath (Join-Path $Site 'blog.locked') -Raw | ConvertFrom-Json
    Write-Host "`n  Type the password that opens your blogs, then press Enter. It keeps your art hidden until they open." -ForegroundColor Yellow
  }
  while (-not $good) {
    $word = (Read-Host '  Blog password').ToLowerInvariant() -replace '[^a-z0-9]', ''
    if (-not $word) { continue }
    Write-Host '  Checking...'
    $d = New-Object System.Security.Cryptography.Rfc2898DeriveBytes($Utf8.GetBytes($word), [Convert]::FromBase64String($f.salt), [int]$f.rounds, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
    $key = $d.GetBytes(32); $good = Right $key
    if ($good) { [IO.File]::WriteAllBytes($keyFile, [Security.Cryptography.ProtectedData]::Protect($key, $null, 'CurrentUser')) } else { Write-Host "  That password didn't match. Try again." -ForegroundColor Red }
  }
  Write-Host '  Checking your GitHub sign-in. If a window opens, choose "Sign in with your browser" and use KaiGuy01...'
  Run -C $Site push --dry-run origin HEAD:main
  # Starts by itself whenever you are signed in to Windows, with no window. Checks every 5 minutes that it is still running.
  $run = New-ScheduledTaskAction -Execute 'conhost.exe' -Argument ('--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -File "' + (Join-Path $Base 'helper.ps1') + '"')
  $when = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(-1) -RepetitionInterval (New-TimeSpan -Minutes 5)
  $how = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
  Register-ScheduledTask -TaskName 'Kais site helper' -Action $run -Trigger $when -Settings $how -Description 'Sends changed art from the Ready for site folder to the website.' -Force | Out-Null
  Start-ScheduledTask -TaskName 'Kais site helper'
  $log = Join-Path $Ready 'Site update log.txt'; $old = ''; if (Test-Path -LiteralPath $log) { $old = [IO.File]::ReadAllText($log) }
  [IO.File]::WriteAllText($log, (Get-Date -Format 'yyyy-MM-dd h:mm tt') + "  The helper is on and watching this folder.`r`n" + $old, $Utf8)
  Write-Host "`n  All done! The helper is on. Export art into this folder and the site updates by itself.`n" -ForegroundColor Green
} catch {
  Write-Host "`n  Something went wrong: $_`n  Nothing on the site has changed. Send Claude a picture of this window.`n" -ForegroundColor Red
}
Read-Host '  Press Enter to close'
