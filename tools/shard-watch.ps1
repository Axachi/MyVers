# MyVers helper. Lists the Star Citizen shards you joined today, watches Game.log every few seconds,
# and serves MyVers plus the live shard data on http://localhost:47800/ (no Python needed).
# Usually started by start-myvers.cmd or start-shard-watch.cmd; you do not need to run this by hand.
#   -Site <folder>   also serve the MyVers app from this folder (start-myvers.cmd passes myvers\)
#   -Open <path>     open this page in the browser once the helper runs, e.g. / or /#overlay
#   -Live <folder>   Star Citizen LIVE folder, if it is not found by itself
#   -NoWatch         only list today's shards
#   -Days <n>        how many days of shard history to read from the game's log backups (default 14)
#   -Tray            run without a window: an icon by the clock with Open, Overlay and Quit
param(
  [string]$Live = "",
  [string]$Site = "",
  [string]$Open = "",
  [int]$Every = 3,
  [int]$Port = 47800,
  [int]$Days = 14,
  [switch]$NoWatch,
  [switch]$Tray
)
$base = "http://localhost:$Port"

# ---- find the game: the usual install folders on every drive
if (-not $Live) {
  $tries = foreach ($d in (Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Free -ne $null }).Root) {
    "${d}Program Files\Roberts Space Industries\StarCitizen\LIVE", "${d}Roberts Space Industries\StarCitizen\LIVE", "${d}StarCitizen\LIVE", "${d}Games\Roberts Space Industries\StarCitizen\LIVE", "${d}Games\StarCitizen\LIVE"
  }
  $Live = $tries | Where-Object { Test-Path (Join-Path $_ "Game.log") } | Select-Object -First 1
}
if ($Live) { Write-Host "Star Citizen found: $Live" -ForegroundColor Cyan }
else { Write-Host "Could not find Star Citizen's Game.log. Start the game once, or run with -Live ""D:\...\StarCitizen\LIVE""." -ForegroundColor Yellow }

$rxJoin = '^<(?<t>[^>]+)>.*<Join PU> address\[(?<ip>[^\]]*)\] port\[(?<port>\d+)\] shard\[(?<shard>[^\]]+)\]'
$rxDrop = '^<(?<t>[^>]+)>.*<Channel Disconnected>.*gamerules="SC_Default"'
$today = (Get-Date).Date
function Get-Since { (Get-Date).Date.AddDays(1 - [Math]::Max(1, $Days)) }
$inv = [Globalization.CultureInfo]::InvariantCulture
function Get-LocalTime([string]$s) { [DateTime]::Parse($s, $inv, [Globalization.DateTimeStyles]::AdjustToUniversal).ToLocalTime() }
# adds join objects to $list; a disconnect closes the last join
function Read-Joins([string[]]$lines, $list) {
  foreach ($l in $lines) {
    if ($l -match $rxJoin) {
      $p = $Matches.shard -split '_'   # pub_euw1b_13165946_410 -> region euw1b, build, shard number
      [void]$list.Add([pscustomobject]@{ Time = Get-LocalTime $Matches.t; Shard = $Matches.shard; Region = $p[1]; Number = $p[-1]; Server = "$($Matches.ip):$($Matches.port)"; Left = $null })
    } elseif ($l -match $rxDrop -and $list.Count -and -not $list[$list.Count - 1].Left) {
      $list[$list.Count - 1].Left = Get-LocalTime $Matches.t
    }
  }
}

# only the join and disconnect lines of a log file; reading the raw text is much faster than Get-Content
function Get-JoinLines([string]$path) {
  try { $fs = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite,Delete'); try { $t = (New-Object IO.StreamReader($fs)).ReadToEnd() } finally { $fs.Dispose() } } catch { return @() }
  if ($t.IndexOf('<Join PU>', [StringComparison]::Ordinal) -lt 0) { return @() }
  $hits = New-Object 'System.Collections.Generic.SortedDictionary[int,string]'
  foreach ($m in '<Join PU>', '<Channel Disconnected>') {
    $i = 0
    while (($i = $t.IndexOf($m, $i, [StringComparison]::Ordinal)) -ge 0) {
      $a = $t.LastIndexOf([char]10, $i) + 1; $b = $t.IndexOf([char]10, $i); if ($b -lt 0) { $b = $t.Length }
      $hits[$a] = $t.Substring($a, $b - $a).TrimEnd("`r"); $i = $b
    }
  }
  @($hits.Values)
}
# a join with no disconnect line ended when the game closed: use the time the log was last written
function Close-Open($list, [DateTime]$at) { if ($list.Count -and -not $list[$list.Count - 1].Left) { $list[$list.Count - 1].Left = $at } }

# ---- the last days' shards from the log backups and Game.log
$all = New-Object System.Collections.ArrayList
if ($Live) {
  $since = Get-Since
  $files = @(Get-ChildItem (Join-Path $Live "logbackups\*.log") -ErrorAction SilentlyContinue | Where-Object LastWriteTime -ge $since | Sort-Object LastWriteTime)
  foreach ($f in $files) { Read-Joins (Get-JoinLines $f.FullName) $all; Close-Open $all $f.LastWriteTime }
  $gl = Get-Item (Join-Path $Live "Game.log") -ErrorAction SilentlyContinue
  if ($gl) { Read-Joins (Get-JoinLines $gl.FullName) $all; if (-not (Get-Process StarCitizen -ErrorAction SilentlyContinue)) { Close-Open $all $gl.LastWriteTime } }
  $keep = @($all | Where-Object { $_.Time -ge $since } | Sort-Object Time); $all.Clear(); foreach ($j in $keep) { [void]$all.Add($j) }
  $tj = @($all | Where-Object { $_.Time -ge $today })
  Write-Host "Shards joined today ($($today.ToString('yyyy-MM-dd'))): $($tj.Count) joins ($($all.Count) in the last $Days days)" -ForegroundColor Cyan
  $tj | Format-Table @{n='Time';e={$_.Time.ToString('HH:mm:ss')}}, Region, Number, Shard, Server -AutoSize | Out-String -Width 200 | Write-Host
}
if ($NoWatch) { return }

function Get-Json {
  $rows = foreach ($j in $all) { @{ t = $j.Time.ToString('o'); shard = $j.Shard; region = $j.Region; num = $j.Number; server = $j.Server; left = if ($j.Left) { $j.Left.ToString('o') } else { $null } } }
  $gp = Get-Process StarCitizen -ErrorAction SilentlyContinue | Select-Object -First 1
  $gs = $null; if ($gp) { try { $gs = $gp.StartTime.ToString('o') } catch {} }
  @{ ok = $true; found = [bool]$Live; updated = (Get-Date).ToString('o'); game = [bool]$gp; gameStart = $gs; days = $Days; joins = @($rows) } | ConvertTo-Json -Depth 4 -Compress
}
$TYPES = @{ ".html" = "text/html; charset=utf-8"; ".json" = "application/json"; ".js" = "text/javascript"; ".css" = "text/css"; ".png" = "image/png"; ".jpg" = "image/jpeg"; ".svg" = "image/svg+xml"; ".ico" = "image/x-icon"; ".webp" = "image/webp"; ".webmanifest" = "application/manifest+json" }
if ($Site) { $Site = (Resolve-Path $Site).Path.TrimEnd('\') }
function Send-Reply($ctx) {
  $r = $ctx.Response
  $r.Headers.Add("Access-Control-Allow-Origin", "*"); $r.Headers.Add("Access-Control-Allow-Private-Network", "true"); $r.Headers.Add("Cache-Control", "no-store")
  if ($ctx.Request.HttpMethod -eq "OPTIONS") { $r.Headers.Add("Access-Control-Allow-Methods", "GET"); $r.StatusCode = 204; $r.Close(); return }
  $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
  if ($path -eq "/shards.json" -or (-not $Site -and $path -eq "/")) { $b = [Text.Encoding]::UTF8.GetBytes((Get-Json)); $r.ContentType = "application/json" }
  elseif ($Site) {
    $rel = if ($path -eq "/") { "index.html" } else { $path.TrimStart('/') -replace '/', '\' }
    $full = [IO.Path]::GetFullPath((Join-Path $Site $rel))
    if (-not $full.StartsWith($Site + "\", [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) { $r.StatusCode = 404; $r.Close(); return }
    $b = [IO.File]::ReadAllBytes($full); $t = $TYPES[[IO.Path]::GetExtension($full).ToLower()]; $r.ContentType = if ($t) { $t } else { "application/octet-stream" }
  } else { $r.StatusCode = 404; $r.Close(); return }
  try { $r.OutputStream.Write($b, 0, $b.Length) } catch {} finally { $r.Close() }
}

# ---- start the helper; if it already runs (MyVers opened twice), just open the page
$http = New-Object Net.HttpListener; $http.Prefixes.Add("$base/")
try { $http.Start() } catch {
  Write-Host "MyVers is already running on $base." -ForegroundColor Cyan
  if ($Open) { Start-Process "$base$Open" }
  return
}
$pending = $http.GetContextAsync()
Write-Host "MyVers helper running on $base. Leave this window open while you play; close it to stop." -ForegroundColor Green
if ($Open) { Start-Process "$base$Open" }

# ---- tray icon: no window, just an icon by the clock with Open, Overlay and Quit
$ni = $null; $quit = $false
if ($Tray) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $ico = Join-Path $PSScriptRoot "myvers.ico"
  if (-not (Test-Path $ico)) {   # draw a small round "M" icon once
    $bmp = New-Object Drawing.Bitmap 32, 32; $g = [Drawing.Graphics]::FromImage($bmp); $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
    $g.FillEllipse((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(11, 110, 127))), 0, 0, 31, 31)
    $f = New-Object Drawing.Font("Segoe UI", 15, [Drawing.FontStyle]::Bold, [Drawing.GraphicsUnit]::Pixel)
    $sf = New-Object Drawing.StringFormat; $sf.Alignment = 'Center'; $sf.LineAlignment = 'Center'
    $g.DrawString("M", $f, [Drawing.Brushes]::White, (New-Object Drawing.RectangleF(0, 1, 32, 32)), $sf); $g.Dispose()
    $fs2 = [IO.File]::Create($ico); [Drawing.Icon]::FromHandle($bmp.GetHicon()).Save($fs2); $fs2.Close()
  }
  $ni = New-Object Windows.Forms.NotifyIcon
  $ni.Icon = New-Object Drawing.Icon $ico; $ni.Text = "MyVers"; $ni.Visible = $true
  $menu = New-Object Windows.Forms.ContextMenuStrip
  [void]$menu.Items.Add("Open MyVers", $null, { Start-Process "$base/" })
  $ovcmd = Join-Path (Split-Path $PSScriptRoot -Parent) "start-overlay.cmd"   # small window pinned on top of the game
  [void]$menu.Items.Add("Open overlay", $null, { if (Test-Path $ovcmd) { Start-Process cmd.exe -ArgumentList "/c", "`"$ovcmd`"" -WindowStyle Hidden } else { Start-Process "$base/#overlay" } })
  [void]$menu.Items.Add("Shard watch", $null, { Start-Process "$base/#tools" })
  [void]$menu.Items.Add("-")
  [void]$menu.Items.Add("Quit MyVers", $null, { $script:quit = $true })
  $ni.ContextMenuStrip = $menu
  $ni.add_DoubleClick({ Start-Process "$base/" })
  $ni.ShowBalloonTip(4000, "MyVers is running", "Right-click the MyVers icon by the clock to open it or quit.", 'Info')
}
# ---- first run in tray mode: add "MyVers" to the Start menu and the desktop, started without a window
if ($Tray) {
  $start = Join-Path ([Environment]::GetFolderPath('Programs')) "MyVers.lnk"
  if (-not (Test-Path $start)) {
    $wsh = New-Object -ComObject WScript.Shell; $root = Split-Path $PSScriptRoot -Parent
    foreach ($lnk in @($start, (Join-Path ([Environment]::GetFolderPath('Desktop')) "MyVers.lnk"))) {
      if (Test-Path $lnk) { continue }
      $s = $wsh.CreateShortcut($lnk); $s.TargetPath = "$env:SystemRoot\System32\conhost.exe"
      $s.Arguments = "--headless powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$PSScriptRoot\shard-watch.ps1`" -Site `"$root\myvers`" -Open / -Tray"
      $s.WorkingDirectory = $root; $s.IconLocation = (Join-Path $PSScriptRoot "myvers.ico"); $s.Description = "MyVers: Star Citizen companion"; $s.Save()
    }
  }
}
function Set-TrayText([string]$t) { if ($ni) { $ni.Text = if ($t.Length -gt 63) { $t.Substring(0, 63) } else { $t } } }
if ($all.Count) { $j = $all[$all.Count - 1]; Set-TrayText "MyVers - last shard $($j.Number) ($($j.Time.ToString('HH:mm')))" }

$log = if ($Live) { Join-Path $Live "Game.log" } else { "" }
$pos = if ($log -and (Test-Path $log)) { (Get-Item $log).Length } else { 0 }
$rest = ""; $lastWrite = if ($pos) { (Get-Item $log).LastWriteTime } else { Get-Date }
$next = (Get-Date).AddSeconds($Every)
try {
  while (-not $quit) {
    while ($pending.Wait(150)) { $ctx = $pending.Result; $pending = $http.GetContextAsync(); try { Send-Reply $ctx } catch {} }
    if ($ni) { [Windows.Forms.Application]::DoEvents() }
    if ((Get-Date) -lt $next) { continue }
    $next = (Get-Date).AddSeconds($Every)
    if ((Get-Date).Date -ne $today) { $today = (Get-Date).Date; $since = Get-Since; $keep = @($all | Where-Object { $_.Time -ge $since }); $all.Clear(); foreach ($j in $keep) { [void]$all.Add($j) } }   # drop days older than -Days
    if (-not $log -or -not (Test-Path $log)) { continue }
    $gi = Get-Item $log; $len = $gi.Length
    if (-not (Get-Process StarCitizen -ErrorAction SilentlyContinue)) { Close-Open $all $gi.LastWriteTime }   # game closed without a disconnect line
    if ($len -lt $pos) { Close-Open $all $lastWrite; $pos = 0; $rest = ""; Write-Host "$(Get-Date -f HH:mm:ss)  Game restarted, new Game.log" -ForegroundColor DarkGray }
    if ($len -eq $pos) { continue }
    $lastWrite = $gi.LastWriteTime
    $fs = [IO.File]::Open($log, 'Open', 'Read', 'ReadWrite,Delete')
    try { [void]$fs.Seek($pos, 'Begin'); $sr = New-Object IO.StreamReader($fs); $chunk = $rest + $sr.ReadToEnd(); $pos = $fs.Position } finally { $fs.Dispose() }
    $lines = $chunk -split "`r?`n"; $rest = $lines[-1]; $lines = if ($lines.Count -gt 1) { $lines[0..($lines.Count - 2)] } else { @() }   # keep a half-written last line for next time
    $before = $all.Count; $wasLeft = if ($all.Count) { $all[$all.Count - 1].Left } else { 1 }
    Read-Joins $lines $all
    for ($i = $before; $i -lt $all.Count; $i++) { $j = $all[$i]
      Write-Host ("{0}  JOINED  {1}   (region {2}, shard {3}, {4})" -f $j.Time.ToString('HH:mm:ss'), $j.Shard, $j.Region, $j.Number, $j.Server) -ForegroundColor Green
      Set-TrayText "MyVers - on shard $($j.Number) since $($j.Time.ToString('HH:mm'))"
      if ($ni) { $ni.ShowBalloonTip(5000, "Joined shard $($j.Number)", "$($j.Shard)  $($j.Server)", 'Info') } }
    if ($before -and $before -eq $all.Count -and -not $wasLeft -and $all[$all.Count - 1].Left) { $j = $all[$all.Count - 1]
      Write-Host ("{0}  LEFT    {1}" -f $j.Left.ToString('HH:mm:ss'), $j.Shard) -ForegroundColor DarkYellow
      Set-TrayText "MyVers - left shard $($j.Number) at $($j.Left.ToString('HH:mm'))" }
  }
} finally { $http.Stop(); if ($ni) { $ni.Visible = $false; $ni.Dispose() } }
