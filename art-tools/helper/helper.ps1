# Watches the "Ready for site" folder and sends changed art to the website.
# Runs by itself in the background. "Turn on.bat" starts it, "Turn off.bat" stops it.
# It only ever sends files listed in the site's art-tools/files.json (doorways) and locked.json (everything else).
# Doorways go to the site's art-src folder as they are, because that page is open to everyone.
# Everything else is for pages with a password, so it is encrypted here first and goes to the site's art folder.
param([switch]$Once)
$ErrorActionPreference = 'Stop'
$env:Path += ";$env:ProgramFiles\Git\cmd;$env:LOCALAPPDATA\Programs\Git\cmd"
$Base = Split-Path -Parent $MyInvocation.MyCommand.Path
$Ready = (Get-Content -LiteralPath (Join-Path $Base 'folder.txt') -Raw -Encoding UTF8).Trim()
$Site = Join-Path $Base 'site'
$StateFile = Join-Path $Base 'sent.json'
$Sent = Join-Path $Base 'sent'
$Log = Join-Path $Ready 'Site update log.txt'
$Utf8 = New-Object System.Text.UTF8Encoding($false)

function Note($text) {
  $line = (Get-Date -Format 'yyyy-MM-dd h:mm tt') + '  ' + $text
  try {
    $old = @(); if (Test-Path -LiteralPath $Log) { $old = @(Get-Content -LiteralPath $Log -Encoding UTF8 | Select-Object -First 200) }
    [IO.File]::WriteAllLines($Log, [string[]](@($line) + $old), $Utf8)
  } catch { }   # A briefly locked log (OneDrive, an open editor) must not stop the helper.
}
function SiteGit {
  # Git writes its progress to the error stream, which is not a failure here. The exit code says how it went.
  $ErrorActionPreference = 'Continue'
  $out = & git.exe -C $Site @args 2>&1 | ForEach-Object { "$_" }
  if ($LASTEXITCODE -ne 0) { throw ('git ' + $args[0] + ': ' + ($out -join ' ')) }
  return $out
}
function Hash($path) { (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLower() }
function ReadState { $h = @{}; if (Test-Path -LiteralPath $StateFile) { (Get-Content -LiteralPath $StateFile -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $h[$_.Name] = $_.Value } }; return $h }
function SaveState($h) { [IO.File]::WriteAllText($StateFile, ($h | ConvertTo-Json), $Utf8) }
# ---- Encrypting. art/open.js on the site is the other half of this.
Add-Type -AssemblyName System.Security
function Hmac([byte[]]$key, [byte[]]$data) { $h = New-Object System.Security.Cryptography.HMACSHA256; $h.Key = $key; return ,$h.ComputeHash($data) }
function PageKey {
  $file = Join-Path $Base 'key.bin'
  if (-not (Test-Path -LiteralPath $file)) { throw 'NEEDPASSWORD' }
  $key = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file), $null, 'CurrentUser')
  $check = [Convert]::ToBase64String((Hmac $key $Utf8.GetBytes('art-check')))
  if ($check -ne (Get-Content -LiteralPath (Join-Path $Site 'art-tools\check.txt') -Raw).Trim()) { throw 'NEEDPASSWORD' }
  return ,$key
}
function Lock([byte[]]$plain, $name, [byte[]]$key) {
  $m = New-Object IO.MemoryStream; $z = New-Object IO.Compression.GZipStream($m, [IO.Compression.CompressionMode]::Compress); $z.Write($plain, 0, $plain.Length); $z.Dispose(); $zip = $m.ToArray()
  $aes = New-Object System.Security.Cryptography.AesCryptoServiceProvider; $aes.KeySize = 256; $aes.Mode = 'CBC'; $aes.Padding = 'PKCS7'
  $aes.Key = Hmac $key $Utf8.GetBytes('art-enc'); $aes.GenerateIV()
  $body = [byte[]]($aes.IV + $aes.CreateEncryptor().TransformFinalBlock($zip, 0, $zip.Length))
  $mac = Hmac (Hmac $key $Utf8.GetBytes('art-mac')) ([byte[]]($Utf8.GetBytes($name) + $body))
  return ,([byte[]]($body + $mac))
}
# Says what is wrong with a drawing, or nothing if it is fine.
function Trouble($file, $spec) {
  if ((Get-Item -LiteralPath $file).Length -gt 4000000) { return 'The file is over 4 MB. Try exporting without large photos in it.' }
  $set = New-Object System.Xml.XmlReaderSettings; $set.DtdProcessing = 'Ignore'; $set.XmlResolver = $null
  $doc = New-Object System.Xml.XmlDocument; $doc.XmlResolver = $null
  try { $r = [System.Xml.XmlReader]::Create($file, $set); try { $doc.Load($r) } finally { $r.Dispose() } } catch { return 'This is not a complete SVG file. Try exporting it again.' }
  $root = $doc.DocumentElement
  if ($root.LocalName -ne 'svg') { return 'This is not an SVG file.' }
  if ($doc.SelectNodes("//*[local-name()='script' or local-name()='foreignObject' or local-name()='iframe']").Count) { return 'This file has a script or a web page in it, which the site does not allow.' }
  if ($doc.SelectNodes("//@*[starts-with(local-name(), 'on')]").Count) { return 'This file has a script in it, which the site does not allow.' }
  foreach ($a in $doc.SelectNodes("//@*[local-name()='href']")) { if ($a.Value.Trim() -notmatch '^(#|data:image/)') { return 'This file links to something outside itself. Embed pictures when you export.' } }
  try { $v = @($root.GetAttribute('viewBox') -split '[\s,]+' | Where-Object { $_ } | ForEach-Object { [double]::Parse($_, [Globalization.CultureInfo]::InvariantCulture) }) } catch { $v = @() }
  if ($v.Count -ne 4 -or $v[2] -le 0 -or $v[3] -le 0) { return 'The file has no page size (viewBox). Export it as SVG from Affinity again.' }
  $cw = [double]$spec.canvas[0]; $ch = [double]$spec.canvas[1]
  if ([Math]::Abs(($v[2] / $v[3]) / ($cw / $ch) - 1) -gt 0.03) { return "The page is a different shape than the original ($($v[2]) x $($v[3]), should be like $cw x $ch). Keep the page size from the starter file." }
  foreach ($layer in @($spec.layers | Where-Object { $_ })) { if (-not $doc.SelectNodes("//*[@id='$layer']").Count) { return "The layer $layer is missing. The page needs it, so keep the layer names from the starter file." } }
  return ''
}
function Hint($file, $spec) {
  $t = [IO.File]::ReadAllText($file); $say = @()
  if ($t -match '<text[\s>]') { $say += 'It has text in it. Convert text to curves, or it may show in another font.' }
  if ($spec.kind -eq 'frame' -and $t -notmatch 'id="Painting-goes-here') { $say += 'No layer named Painting-goes-here, so the painting sits on top, where it was before.' }
  if ($spec.kind -eq 'spots' -and $t -notmatch 'id="Spots') { $say += 'No layer named Spots, so the spots on the big mushrooms will not glow.' }
  return ($say -join ' ')
}
function SiteJson($name) { return ((SiteGit show "origin/main:$name") -join "`n") | ConvertFrom-Json }
function Latest { SiteGit fetch -q --depth 1 origin main | Out-Null; SiteGit reset -q --hard origin/main | Out-Null }

function Changed($state) {
  $found = @()
  foreach ($list in 'files.json', 'locked.json') {
  $files = Get-Content -LiteralPath (Join-Path $Site "art-tools\$list") -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($name in $files.PSObject.Properties.Name) {
    $spec = $files.$name
    $file = Join-Path $Ready $name.Replace('/', '\')
    if (-not (Test-Path -LiteralPath $file)) { continue }
    $info = Get-Item -LiteralPath $file
    # Wait until a file has been left alone for a minute, so a half-finished export never goes out.
    if ($info.Length -eq 0 -or ((Get-Date) - $info.LastWriteTime).TotalSeconds -lt 60) { continue }
    $hash = Hash $file
    if ($state[$name] -ne $hash) { 
      if ($spec.kind -ne 'portal') {
        $bad = Trouble $file $spec
        if ($bad) { Note "NOT USED: $(Split-Path -Leaf $name). $bad The site still shows the version it had."; $state[$name] = $hash; SaveState $state; continue }
      }
      $found += [pscustomobject]@{ Name = $name; File = $file; Hash = $hash; Spec = $spec }
    }
  }
  }
  return ,$found
}

function Send($items, $state) {
  for ($try = 1; ; $try++) {
    Latest
    $listFile = Join-Path $Site 'art\art.json'; $list = @{}
    (Get-Content -LiteralPath $listFile -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $list[$_.Name] = $_.Value }
    $starters = Get-Content -LiteralPath (Join-Path $Site 'art-tools\starters.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($i in $items | Where-Object { $_.Spec.kind -ne 'portal' }) {
      $raw = [IO.File]::ReadAllBytes($i.File); $sha = New-Object System.Security.Cryptography.SHA256Managed
      $i.Hash = [BitConverter]::ToString($sha.ComputeHash($raw)).Replace('-', '').ToLower()
      $k = $i.Spec.key; $to = Join-Path $Site "art\$k.locked"
      if ($starters.($i.Name) -eq $i.Hash) { $list.Remove($k); if (Test-Path -LiteralPath $to) { Remove-Item -LiteralPath $to }; continue }   # The original placeholder: the page draws its own again.
      $out = Lock $raw $k (PageKey)
      [IO.File]::WriteAllBytes($to, $out)
      $list[$k] = [ordered]@{ v = [BitConverter]::ToString($out, $out.Length - 32, 6).Replace('-', '').ToLower(); kind = $i.Spec.kind }
    }
    [IO.File]::WriteAllText($listFile, ((New-Object psobject -Property $list | ConvertTo-Json -Depth 5) + "`n"), $Utf8)
    if (-not $list.Count) { [IO.File]::WriteAllText($listFile, "{}`n", $Utf8) }
    foreach ($i in $items | Where-Object { $_.Spec.kind -eq 'portal' }) {
      $to = Join-Path $Site ('art-src\' + $i.Name.Replace('/', '\'))
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to) | Out-Null
      Copy-Item -LiteralPath $i.File -Destination $to -Force
      $i.Hash = Hash $to   # What is really being sent, in case the file changed a moment ago.
    }
    SiteGit add -A art-src art | Out-Null
    if (-not (SiteGit status --porcelain)) { foreach ($i in $items) { $state[$i.Name] = $i.Hash }; SaveState $state; return }
    SiteGit commit -q -m "Update art" | Out-Null
    try { SiteGit push -q origin HEAD:main | Out-Null; break } catch { if ($try -ge 3) { throw } }
  }
  foreach ($i in $items) {
    # Keep the version that was on the site before.
    $mine = Join-Path $Sent $i.Name.Replace('/', '\')
    if (Test-Path -LiteralPath $mine) {
      $leaf = [IO.Path]::GetFileNameWithoutExtension($mine)
      $keep = Join-Path $Ready ('Older versions\' + $leaf + ', until ' + (Get-Date -Format 'yyyy-MM-dd HH.mm') + '.svg')
      New-Item -ItemType Directory -Force -Path (Split-Path -Parent $keep) | Out-Null
      Copy-Item -LiteralPath $mine -Destination $keep -Force
    }
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $mine) | Out-Null
    Copy-Item -LiteralPath $i.File -Destination $mine -Force
    $state[$i.Name] = $i.Hash
  }
  SaveState $state
  foreach ($i in $items | Where-Object { $_.Spec.kind -ne 'portal' }) { Note ("Sent, locked: $(Split-Path -Leaf $i.Name). It shows on the page in a few minutes. " + (Hint $i.File $i.Spec)).Trim() }
  # The site checks each doorway. Wait for its answer and write it down.
  $waiting = @($items | Where-Object { $_.Spec.kind -eq 'portal' }); if (-not $waiting.Count) { return }
  Note ("Sent: " + (($waiting | ForEach-Object { Split-Path -Leaf $_.Name }) -join ', '))
   $until = (Get-Date).AddMinutes(8)
  while ($waiting.Count -and (Get-Date) -lt $until) {
    Start-Sleep -Seconds 15
    try { SiteGit fetch -q --depth 1 origin main | Out-Null; $status = SiteJson 'art/status.json' } catch { continue }
    $still = @()
    foreach ($i in $waiting) {
      $r = $status.PSObject.Properties[$i.Name]
      if (-not $r -or $r.Value.sha -ne $i.Hash) { $still += $i; continue }
      $leaf = Split-Path -Leaf $i.Name
      if ($r.Value.ok) { Note ("On the site: $leaf. It can take a few minutes to show. " + $r.Value.note).Trim() }
      else { Note "NOT USED: $leaf. $($r.Value.note) The site still shows the version it had." }
    }
    $waiting = $still
  }
  foreach ($i in $waiting) { Note "No answer from the site yet about $(Split-Path -Leaf $i.Name). If it doesn't change, tell Claude." }
}

$lock = New-Object System.Threading.Mutex($false, 'Local\KaisSiteHelper')
if (-not $lock.WaitOne(0)) { exit }
$env:GIT_TERMINAL_PROMPT = '0'; $env:GCM_INTERACTIVE = 'never'   # Never pop up a sign-in from the background.
$told = ''; $checked = Get-Date 0
while ($true) {
  try {
    # Every half hour, look for newly added kinds of art.
    if (((Get-Date) - $checked).TotalMinutes -gt 30) { Latest; $checked = Get-Date }
    $state = ReadState; $items = Changed $state
    if ($items.Count) { Send $items $state }
    $told = ''
  } catch {
    $why = "$_"
    if ($why -match 'NEEDPASSWORD') { $why = 'The blog password is needed again. Double-click "Turn on.bat" in the Helper folder.' }
    elseif ($why -match 'Authentication|could not read Username|403|Permission|denied') { $why = 'GitHub needs you to sign in again. Double-click "Turn on.bat" in the Helper folder.' }
    elseif ($why -match 'resolve host|Failed to connect|timed out|unable to access') { $why = 'No internet connection to the site. It will keep trying.' }
    if ($why -ne $told) { Note "PROBLEM: $why"; $told = $why }
    Start-Sleep -Seconds 60
  }
  if ($Once) { break }
  Start-Sleep -Seconds 20
}
