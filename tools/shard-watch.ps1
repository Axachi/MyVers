# Lists the Star Citizen shards you joined today, then watches Game.log every few seconds.
# While it runs, MyVers (Tools > Shard watch, and the header) reads the live shard from http://localhost:47800/.
#   .\tools\shard-watch.ps1              list today, then watch and serve MyVers
#   .\tools\shard-watch.ps1 -NoWatch     list today only
#   .\tools\shard-watch.ps1 -NoServe     watch without the MyVers helper
param(
  [string]$Live = "C:\Program Files\Roberts Space Industries\StarCitizen\LIVE",
  [int]$Every = 3,
  [int]$Port = 47800,
  [switch]$NoWatch,
  [switch]$NoServe
)
$rxJoin = '^<(?<t>[^>]+)>.*<Join PU> address\[(?<ip>[^\]]*)\] port\[(?<port>\d+)\] shard\[(?<shard>[^\]]+)\]'
$rxDrop = '^<(?<t>[^>]+)>.*<Channel Disconnected>.*gamerules="SC_Default"'
$today = (Get-Date).Date
$inv = [Globalization.CultureInfo]::InvariantCulture

function Get-LocalTime([string]$s) { [DateTime]::Parse($s, $inv, [Globalization.DateTimeStyles]::AdjustToUniversal).ToLocalTime() }
# returns join objects; a disconnect closes the last join
function Read-Joins([string[]]$lines, $list) {
  foreach ($l in $lines) {
    if ($l -match $rxJoin) {
      $p = $Matches.shard -split '_'   # pub_euw1b_13165946_410 -> region euw1b, build, shard number
      $list.Add([pscustomobject]@{ Time = Get-LocalTime $Matches.t; Shard = $Matches.shard; Region = $p[1]; Number = $p[-1]; Server = "$($Matches.ip):$($Matches.port)"; Left = $null })
    } elseif ($l -match $rxDrop -and $list.Count -and -not $list[$list.Count - 1].Left) {
      $list[$list.Count - 1].Left = Get-LocalTime $Matches.t
    }
  }
}

$all = New-Object System.Collections.ArrayList
$files = @(Get-ChildItem "$Live\logbackups\*.log" -ErrorAction SilentlyContinue | Where-Object LastWriteTime -ge $today | Sort-Object LastWriteTime)
$files += Get-Item "$Live\Game.log" -ErrorAction SilentlyContinue
foreach ($f in $files) { Read-Joins (Get-Content -LiteralPath $f.FullName -ErrorAction SilentlyContinue) $all }
$keep = @($all | Where-Object { $_.Time -ge $today } | Sort-Object Time); $all.Clear(); foreach ($j in $keep) { [void]$all.Add($j) }

Write-Host "Shards joined today ($($today.ToString('yyyy-MM-dd'))): $($all.Count) joins" -ForegroundColor Cyan
$all | Format-Table @{n='Time';e={$_.Time.ToString('HH:mm:ss')}}, Region, Number, Shard, Server -AutoSize | Out-String -Width 200 | Write-Host
$all | Group-Object Shard | Sort-Object Count -Descending | Format-Table @{n='Times';e={$_.Count}}, @{n='Shard';e={$_.Name}}, @{n='Last';e={($_.Group | Select-Object -Last 1).Time.ToString('HH:mm')}} -AutoSize | Out-String | Write-Host
if ($NoWatch) { return }

function Get-Json {
  $rows = foreach ($j in $all) { @{ t = $j.Time.ToString('o'); shard = $j.Shard; region = $j.Region; num = $j.Number; server = $j.Server; left = if ($j.Left) { $j.Left.ToString('o') } else { $null } } }
  @{ ok = $true; updated = (Get-Date).ToString('o'); game = [bool](Get-Process StarCitizen -ErrorAction SilentlyContinue); joins = @($rows) } | ConvertTo-Json -Depth 4 -Compress
}
$http = $null
if (-not $NoServe) {
  try { $http = New-Object Net.HttpListener; $http.Prefixes.Add("http://localhost:$Port/"); $http.Start(); $pending = $http.GetContextAsync()
        Write-Host "MyVers helper on http://localhost:$Port/ (Tools > Shard watch reads it)" -ForegroundColor Cyan }
  catch { Write-Host "Could not start the MyVers helper on port $Port : $($_.Exception.Message)" -ForegroundColor Yellow; $http = $null }
}

$log = "$Live\Game.log"
$pos = if (Test-Path $log) { (Get-Item $log).Length } else { 0 }
$rest = ""
$next = (Get-Date).AddSeconds($Every)
Write-Host "Watching $log every $Every s. Ctrl+C to stop." -ForegroundColor Cyan
try {
  while ($true) {
    # answer MyVers while waiting for the next log check
    if ($http) {
      while ($pending.Wait(200)) {
        $ctx = $pending.Result; $pending = $http.GetContextAsync()
        $r = $ctx.Response
        $r.Headers.Add("Access-Control-Allow-Origin", "*"); $r.Headers.Add("Access-Control-Allow-Private-Network", "true"); $r.Headers.Add("Cache-Control", "no-store")
        if ($ctx.Request.HttpMethod -eq "OPTIONS") { $r.Headers.Add("Access-Control-Allow-Methods", "GET"); $r.StatusCode = 204; $r.Close(); continue }
        $b = [Text.Encoding]::UTF8.GetBytes((Get-Json)); $r.ContentType = "application/json"; $r.OutputStream.Write($b, 0, $b.Length); $r.Close()
      }
    } else { Start-Sleep -Milliseconds 200 }
    if ((Get-Date) -lt $next) { continue }
    $next = (Get-Date).AddSeconds($Every)
    if ((Get-Date).Date -ne $today) { $today = (Get-Date).Date; $all.Clear() }   # a new day starts a new list
    if (-not (Test-Path $log)) { continue }
    $len = (Get-Item $log).Length
    if ($len -lt $pos) { $pos = 0; $rest = ""; Write-Host "$(Get-Date -f HH:mm:ss)  Game restarted, new Game.log" -ForegroundColor DarkGray }
    if ($len -eq $pos) { continue }
    $fs = [IO.File]::Open($log, 'Open', 'Read', 'ReadWrite,Delete')
    try { [void]$fs.Seek($pos, 'Begin'); $sr = New-Object IO.StreamReader($fs); $chunk = $rest + $sr.ReadToEnd(); $pos = $fs.Position } finally { $fs.Dispose() }
    $lines = $chunk -split "`r?`n"; $rest = $lines[-1]; $lines = if ($lines.Count -gt 1) { $lines[0..($lines.Count - 2)] } else { @() }   # keep a half-written last line for next time
    $before = $all.Count; $open = if ($all.Count) { $all[$all.Count - 1].Left } else { 1 }
    Read-Joins $lines $all
    for ($i = $before; $i -lt $all.Count; $i++) { $j = $all[$i]
      Write-Host ("{0}  JOINED  {1}   (region {2}, shard {3}, {4})" -f $j.Time.ToString('HH:mm:ss'), $j.Shard, $j.Region, $j.Number, $j.Server) -ForegroundColor Green }
    if ($before -and $before -eq $all.Count -and -not $open -and $all[$all.Count - 1].Left) {
      Write-Host ("{0}  LEFT    {1}" -f $all[$all.Count - 1].Left.ToString('HH:mm:ss'), $all[$all.Count - 1].Shard) -ForegroundColor DarkYellow }
  }
} finally { if ($http) { $http.Stop() } }
