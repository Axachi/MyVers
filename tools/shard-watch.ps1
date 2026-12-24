# MyVers helper. Lists the Star Citizen shards you joined today, watches Game.log every few seconds,
# and serves MyVers plus the live shard data on http://localhost:47800/ (no Python needed).
# Usually started by start-myvers.cmd or start-shard-watch.cmd; you do not need to run this by hand.
#   -Site <folder>   also serve the MyVers app from this folder (start-myvers.cmd passes myvers\)
#   -Open <path>     open this page in its own app window once the helper runs, e.g. /#overlay; with / it asks what to open
#   -Live <folder>   Star Citizen LIVE folder, if it is not found by itself
#   -NoWatch         only list today's shards
#   -Days <n>        how many days of shard history to read from the game's log backups (default 14)
#   -Tray            run without a window: an icon by the clock with Open, Overlay and Quit
#   -OpenTrack <dir> folder of opentrack.exe, if it is not found by itself
#   -GameProcess <n> the game's process name, only changed for testing
#   -NoTelemetry     do not start the live game data helper (tools\telemetry\bridge.mjs, needs Node.js)
param(
  [string]$Live = "",
  [string]$Site = "",
  [string]$Open = "",
  [int]$Every = 3,
  [int]$Port = 47800,
  [string]$OpenTrack = "",
  [string]$GameProcess = "StarCitizen",
  [int]$Days = 14,
  [switch]$NoWatch,
  [switch]$Tray,
  [switch]$NoTelemetry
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

# the text of a log file; keeps the last one, because joins and work orders are read from the same file
$script:logPath = ""; $script:logText = ""
function Get-LogText([string]$path) {
  if ($script:logPath -ne $path) { $script:logPath = ""; $fs = [IO.File]::Open($path, 'Open', 'Read', 'ReadWrite,Delete'); try { $script:logText = (New-Object IO.StreamReader($fs)).ReadToEnd() } finally { $fs.Dispose() }; $script:logPath = $path }
  $script:logText
}

# only the join and disconnect lines of a log file; reading the raw text is much faster than Get-Content
function Get-JoinLines([string]$path) {
  try { $t = Get-LogText $path } catch { return @() }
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
# refinery work orders: the game announces every finished, uncollected order at login
# ("A Refinery Work Order has been Completed at CRU-L1 Ambitious Dream Station"), but it can stop announcing an order you never
# collected, so every order seen in the last -Days of logs is sent with when it was first and last announced; the page keeps it until ticked
$rxOrder = '^<(?<t>[^>]+)> \[Notice\] <SHUDEvent_OnNotification> Added notification "A Refinery Work Order has been Completed at (?<at>[^"]+?):? *"'
$orders = [ordered]@{}
function Read-Orders([string[]]$lines) { foreach ($l in $lines) { if ($l -match $rxOrder) { $at = $Matches.at.Trim(); $t = Get-LocalTime $Matches.t
  if ($script:orders.Contains($at)) { if ($t -gt $script:orders[$at].Last) { $script:orders[$at].Last = $t } } else { $script:orders[$at] = [pscustomobject]@{ First = $t; Last = $t } } } } }
function Get-OrderLines([string]$path) {
  try { $t = Get-LogText $path } catch { return @() }
  @([regex]::Matches($t, '(?m)^<[^>]+> \[Notice\] <SHUDEvent_OnNotification> Added notification "A Refinery Work Order[^\r\n]*') | ForEach-Object { $_.Value })
}
# a join with no disconnect line ended when the game closed: use the time the log was last written
function Close-Open($list, [DateTime]$at) { if ($list.Count -and -not $list[$list.Count - 1].Left) { $list[$list.Count - 1].Left = $at } }

# ---- MyVers opens as an app: its own window without tabs or address bar. It uses your default browser when that
# can do it (Vivaldi, Chrome, Edge, Brave), so your saved settings stay the same; otherwise Edge, otherwise a normal page.
function Open-App([string]$Path = "/") {
  Add-Type -ErrorAction SilentlyContinue -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public static class MvApp {
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string cls, string title);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  public static bool Front() { var h = FindWindow("Chrome_WidgetWin_1", "MyVers"); if (h == IntPtr.Zero) return false; if (IsIconic(h)) ShowWindow(h, 9); SetForegroundWindow(h); return true; }
}
"@
  if ($Path -eq "/" -and [MvApp]::Front()) { return }   # already open: bring that window to the front
  $exe = $null
  try {
    $id = (Get-ItemProperty "HKCU:\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\http\UserChoice" -ErrorAction Stop).ProgId
    $cmd = (Get-ItemProperty "Registry::HKEY_CLASSES_ROOT\$id\shell\open\command" -ErrorAction Stop).'(default)'
    if ($cmd -match '^"?(?<e>.+?\\(vivaldi|chrome|msedge|brave)\.exe)' -and (Test-Path $Matches.e)) { $exe = $Matches.e }
  } catch {}
  if (-not $exe) { $exe = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe" | Where-Object { Test-Path $_ } | Select-Object -First 1 }
  if ($exe) { Start-Process $exe -ArgumentList "--app=$base$Path" } else { Start-Process "$base$Path" }
}

# ---- the question at startup: second screen, overlay, the full app or phone only
. (Join-Path $PSScriptRoot "start-choice.ps1")
function Open-Overlay { $c = Join-Path (Split-Path $PSScriptRoot -Parent) "start-overlay.cmd"; if (Test-Path $c) { Start-Process cmd.exe -ArgumentList "/c", "`"$c`"" -WindowStyle Hidden } else { Start-Process "$base/#overlay" } }
function Open-Second { Start-Process powershell.exe -ArgumentList "-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", "`"$PSScriptRoot\second-screen.ps1`"", "-Port", $Port -WindowStyle Hidden }
function Open-Pick([string]$w) { if ($w -eq "second") { Open-Second } elseif ($w -eq "overlay") { Open-Overlay } elseif ($w -eq "app") { Open-App } elseif ($w -eq "server") { $script:serverTip = 5 } }   # server: no window; Step-Phone tells how to connect
$startForm = $null
function Show-StartForm { if ($script:startForm -and -not $script:startForm.IsDisposed) { $script:startForm.Activate(); return }; $script:startForm = New-StartForm; $script:startForm.Show(); $script:startForm.Activate() }

if (-not $NoWatch) {
# ---- start the helper; if it already runs (MyVers opened twice), just open the page
$http = New-Object Net.HttpListener; $http.Prefixes.Add("$base/")
try { $http.Start() } catch {
  Write-Host "MyVers is already running on $base." -ForegroundColor Cyan
  if ($Open -eq "/") { $w = Get-StartChoice; if (-not $w) { [void](New-StartForm).ShowDialog(); $w = $script:startPick }
    if ($w -eq "server") { Add-Type -AssemblyName System.Windows.Forms; [void][Windows.Forms.MessageBox]::Show("MyVers is already running in the background, so your phone can connect. You can close its windows.", "MyVers", 'OK', 'Information') } else { Open-Pick $w } }
  elseif ($Open) { Open-App $Open }
  return
}
# open or ask right away: pages wait for the few seconds the logs take
if ($Open -eq "/" -and $Tray) { $w = Get-StartChoice; if ($w) { Open-Pick $w } else { Show-StartForm } }   # Step-Start opens the answer
elseif ($Open) { Open-App $Open }
}
function Step-Start { if ($script:startForm) { [Windows.Forms.Application]::DoEvents() }; if ($script:startPick) { $w = $script:startPick; $script:startPick = ""; Open-Pick $w } }

# ---- the last days' shards from the log backups and Game.log
$all = New-Object System.Collections.ArrayList
if ($Live) {
  $since = Get-Since
  $files = @(Get-ChildItem (Join-Path $Live "logbackups\*.log") -ErrorAction SilentlyContinue | Where-Object LastWriteTime -ge $since | Sort-Object LastWriteTime)
  foreach ($f in $files) { Step-Start; Read-Orders (Get-OrderLines $f.FullName); Read-Joins (Get-JoinLines $f.FullName) $all; Close-Open $all $f.LastWriteTime }
  $gl = Get-Item (Join-Path $Live "Game.log") -ErrorAction SilentlyContinue
  if ($gl) { Read-Orders (Get-OrderLines $gl.FullName); Read-Joins (Get-JoinLines $gl.FullName) $all; if (-not (Get-Process StarCitizen -ErrorAction SilentlyContinue)) { Close-Open $all $gl.LastWriteTime } }
  $script:logPath = ""; $script:logText = ""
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
  @{ ok = $true; found = [bool]$Live; updated = (Get-Date).ToString('o'); game = [bool]$gp; gameStart = $gs; days = $Days; joins = @($rows); orders = @($orders.Keys | ForEach-Object { @{ at = $_; first = $orders[$_].First.ToString('o'); t = $orders[$_].Last.ToString('o') } }) } | ConvertTo-Json -Depth 4 -Compress
}
# ---- pin the overlay window on top of the game: /pin?on=1, /pin?on=0, /pin?on=t (toggle), /pin (just report)
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class MvPin {
  delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  public static List<IntPtr> Find() { return Find("MyVers overlay"); }
  public static List<IntPtr> Find(string prefix) {
    var hits = new List<IntPtr>();
    EnumWindows((h, p) => { if (!IsWindowVisible(h)) return true; var sb = new StringBuilder(256); GetWindowText(h, sb, 256); if (sb.ToString().StartsWith(prefix)) hits.Add(h); return true; }, IntPtr.Zero);
    return hits;
  }
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct MON { public int Size; public RECT All, Work; public uint Flags; }
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref MON i);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  // the ping window: top right on the screen of "on" (the game), on top; WM_CLOSE closes it
  public static void Corner(IntPtr h, IntPtr on, int w, int ht) { var i = new MON(); i.Size = Marshal.SizeOf(typeof(MON)); GetMonitorInfo(MonitorFromWindow(on, 1), ref i); SetWindowPos(h, new IntPtr(-1), i.Work.R - w - 24, i.Work.T + 60, w, ht, 0x0010); }
  public static void Close(IntPtr h) { PostMessage(h, 0x0010, IntPtr.Zero, IntPtr.Zero); }
  public static bool IsTop(IntPtr h) { return (GetWindowLong(h, -20) & 0x8) != 0; }
  // HWND_TOPMOST / HWND_NOTOPMOST, without moving, resizing or focusing the window
  public static void SetTop(IntPtr h, bool on) { SetWindowPos(h, new IntPtr(on ? -1 : -2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); }
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  // tuck the overlay away (minimized) or bring it back, without taking focus from the game
  public static void SetShown(IntPtr h, bool on) { ShowWindow(h, on ? 4 : 7); }
}
"@
function Set-Pin([string]$on, [string]$show = "") {
  $wins = [MvPin]::Find(); $top = $wins.Count -gt 0 -and [MvPin]::IsTop($wins[0])   # all overlay windows follow the first one
  if ($on -eq "1") { $top = $true } elseif ($on -eq "0") { $top = $false } elseif ($on -eq "t") { $top = -not $top }
  if ($on) { foreach ($w in $wins) { [MvPin]::SetTop($w, $top) } }
  $shown = $wins.Count -gt 0 -and -not [MvPin]::IsIconic($wins[0])
  if ($show -eq "1") { $shown = $true } elseif ($show -eq "0") { $shown = $false } elseif ($show -eq "t") { $shown = -not $shown }
  if ($show) { foreach ($w in $wins) { [MvPin]::SetShown($w, $shown); if ($shown -and $top) { [MvPin]::SetTop($w, $true) } } }
  @{ ok = $true; found = $wins.Count; pinned = $top; shown = $shown; hotkey = $script:hotkeyText; hidekey = $script:hidekeyText } | ConvertTo-Json -Compress
}
$hotkeyText = $null; $hidekeyText = $null
# ---- head tracking: /headtrack gives the state, POST /headtrack?do=...&mode=... does something. Only for the MyVers page itself:
# another site cannot send the X-MyVers header without asking first, and that is refused
. (Join-Path $PSScriptRoot "head-tracking.ps1")
Find-OpenTrack $OpenTrack
function Test-FromPage($q) { $from = $q.Headers["Origin"]; $q.Headers["X-MyVers"] -eq "1" -and $q.UserHostName -eq "localhost:$Port" -and (-not $from -or $from -eq $base) -and ($q.HttpMethod -ne "POST" -or $from) }
function Get-HeadReply($q, $r) {
  if (-not (Test-FromPage $q)) { $r.StatusCode = 403; return '{"ok":false,"error":"refused"}' }
  $err = ""; if ($q.HttpMethod -eq "POST") { try { $err = [string](Invoke-HeadTracking $q.QueryString["do"] $q.QueryString["mode"]) } catch { $err = "failed" } }
  $s = Get-HeadTracking; if ($err) { $s.ok = $false; $s.error = $err }
  $s | ConvertTo-Json -Compress -Depth 4
}
# ---- ship power levels, chat and invites, the same way: /power lists what has a key, POST /power?do=shields-up presses it once
. (Join-Path $PSScriptRoot "ship-power.ps1")
function Get-PowerReply($q, $r) {
  if (-not (Test-FromPage $q)) { $r.StatusCode = 403; return '{"ok":false,"error":"refused"}' }
  $err = ""; if ($q.HttpMethod -eq "POST") { try { $err = [string](Send-Power $q.QueryString["do"] $Live $GameProcess) } catch { $err = "failed" } }
  @{ ok = -not $err; error = $err; can = @((Get-PowerKeys $Live).Keys) } | ConvertTo-Json -Compress
}
# ---- the ping window, the same way: /ping gives the numbers seen where you aim, POST /ping?do=open|close|start|stop
. (Join-Path $PSScriptRoot "ping-reader.ps1")
function Get-PingReply($q, $r) {
  if (-not (Test-FromPage $q)) { $r.StatusCode = 403; return '{"ok":false,"error":"refused"}' }
  $pingBox.Asked = Get-Date
  if ($q.HttpMethod -eq "POST") { switch ($q.QueryString["do"]) {
    "start" { Start-PingRead $GameProcess } "stop" { Stop-PingRead }
    "open" { Start-PingRead $GameProcess; Open-PingWindow "$base/?v=$(Get-Random)#ping" $GameProcess } "close" { Stop-PingRead; Close-PingWindow } } }
  $bad = $pingBox.State -in "noreader", "failed"
  @{ ok = -not $bad; error = $(if ($bad) { $pingBox.State } else { "" }); on = $pingBox.On; state = $pingBox.State; at = $pingBox.At; nums = @($pingBox.Nums); ms = $pingBox.Ms; win = [bool]($pingWait -or [MvPin]::Find("MyVers ping").Count) } | ConvertTo-Json -Compress
}
# ---- the armor scan, the same way: /suitscan tells how far it is, POST /suitscan?do=start|stop|remove
. (Join-Path $PSScriptRoot "suit-scan.ps1")
function Get-SuitReply($q, $r) {
  if (-not (Test-FromPage $q)) { $r.StatusCode = 403; return '{"ok":false,"error":"refused"}' }
  $err = ""; if ($q.HttpMethod -eq "POST") { try { $err = [string](Invoke-SuitScan $q.QueryString) } catch { $err = "error" } }
  $s = Get-SuitScan; if ($err) { $s.state = "failed"; $s.why = $err }
  $s | ConvertTo-Json -Compress
}
# ---- phone access, the same way: /firewall tells whether Windows Firewall lets the phone in, POST /firewall?do=fix repairs it and ?do=close shuts it again (Windows asks you first)
. (Join-Path $PSScriptRoot "phone-firewall.ps1")
$fwExe = Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
function Get-FirewallReply($q, $r) {
  if (-not (Test-FromPage $q)) { $r.StatusCode = 403; return '{"ok":false,"error":"refused"}' }
  if (-not $fwExe) { return '{"ok":true,"state":""}' }
  if ($q.QueryString["do"] -eq "find") { return (@{ ok = $true; near = @(Find-Phones) } | ConvertTo-Json -Compress -Depth 4) }
  $err = ""; $ip = [string]$q.QueryString["ip"]
  if ($q.HttpMethod -eq "POST" -and $q.QueryString["do"] -in "fix", "close") {
    if ($ip -cne "zerotier" -and -not (Test-HomeIp $ip)) { $err = "address" } elseif ($q.QueryString["do"] -eq "fix" -and @([Net.Dns]::GetHostAddresses("") | ForEach-Object { [string]$_ }) -contains $ip) { $err = "own" }   # it goes on an administrator's command line: nothing but a plain home address or the word zerotier
    else { try { Start-Process powershell.exe -Verb RunAs -WindowStyle Hidden -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$(Join-Path $PSScriptRoot 'phone-firewall.ps1')`" $(if ($q.QueryString["do"] -eq "close") { "-FwClose" } else { "-FwFix" }) -FwNode `"$($fwExe.Source)`" -FwPhone $ip" } catch { $err = "declined" } }
  }
  @{ ok = -not $err; error = $err; state = ($f = Get-PhoneFirewall $fwExe.Source 47801).state; ip = $f.ip; zt = $f.zt; ztpc = $f.ztpc; ztrule = $f.ztrule } | ConvertTo-Json -Compress
}
$TYPES = @{ ".html" = "text/html; charset=utf-8"; ".json" = "application/json"; ".js" = "text/javascript"; ".css" = "text/css"; ".png" = "image/png"; ".jpg" = "image/jpeg"; ".svg" = "image/svg+xml"; ".ico" = "image/x-icon"; ".webp" = "image/webp"; ".webmanifest" = "application/manifest+json" }
if ($Site) { $Site = (Resolve-Path $Site).Path.TrimEnd('\') }
function Send-Reply($ctx) {
  $r = $ctx.Response
  $r.Headers.Add("Access-Control-Allow-Origin", "*"); $r.Headers.Add("Access-Control-Allow-Private-Network", "true"); $r.Headers.Add("Cache-Control", "no-store")
  if ($ctx.Request.HttpMethod -eq "OPTIONS") { $r.Headers.Add("Access-Control-Allow-Methods", "GET"); $r.StatusCode = 204; $r.Close(); return }
  $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
  if ($path -like "/models/*") { $r.Headers.Remove("Access-Control-Allow-Origin") }   # your own models and scans: not for other sites
  if ($path -eq "/pin") { $on = $ctx.Request.QueryString["on"]; if ($on -notin @("1", "0", "t")) { $on = "" }; $sh = $ctx.Request.QueryString["show"]; if ($sh -notin @("1", "0", "t")) { $sh = "" }; $b = [Text.Encoding]::UTF8.GetBytes((Set-Pin $on $sh)); $r.ContentType = "application/json" }
  elseif ($path -eq "/headtrack") { $b = [Text.Encoding]::UTF8.GetBytes((Get-HeadReply $ctx.Request $r)); $r.ContentType = "application/json" }
  elseif ($path -eq "/power") { $b = [Text.Encoding]::UTF8.GetBytes((Get-PowerReply $ctx.Request $r)); $r.ContentType = "application/json" }
  elseif ($path -eq "/ping") { $b = [Text.Encoding]::UTF8.GetBytes((Get-PingReply $ctx.Request $r)); $r.ContentType = "application/json" }
  elseif ($path -eq "/firewall") { $b = [Text.Encoding]::UTF8.GetBytes((Get-FirewallReply $ctx.Request $r)); $r.ContentType = "application/json" }
  elseif ($path -eq "/suitscan") { $b = [Text.Encoding]::UTF8.GetBytes((Get-SuitReply $ctx.Request $r)); $r.ContentType = "application/json" }
  elseif ($path -eq "/shards.json" -or (-not $Site -and $path -eq "/")) { $b = [Text.Encoding]::UTF8.GetBytes((Get-Json)); $r.ContentType = "application/json" }
  elseif ($Site) {
    $rel = if ($path -eq "/") { "index.html" } else { $path.TrimStart('/') -replace '/', '\' }
    $full = [IO.Path]::GetFullPath((Join-Path $Site $rel))
    if (-not $full.StartsWith($Site + "\", [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $full -PathType Leaf)) { $r.StatusCode = 404; $r.Close(); return }
    $b = [IO.File]::ReadAllBytes($full); $t = $TYPES[[IO.Path]::GetExtension($full).ToLower()]; $r.ContentType = if ($t) { $t } else { "application/octet-stream" }
  } else { $r.StatusCode = 404; $r.Close(); return }
  try { $r.OutputStream.Write($b, 0, $b.Length) } catch {} finally { $r.Close() }
}

$pending = $http.GetContextAsync()
# ---- live game data: start the telemetry helper next to us when Node.js is installed, and stop it when we stop
$bridge = $null
if (-not $NoTelemetry) {
  $node = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1
  $tdir = Join-Path $PSScriptRoot "telemetry"
  if (-not $node) { Write-Host "Node.js not found, so live game data is off. Install the LTS version from nodejs.org to turn it on." -ForegroundColor DarkGray }
  elseif (Test-Path (Join-Path $tdir "bridge.mjs")) {
    if (-not (Test-Path (Join-Path $tdir "node_modules\@grpc\grpc-js"))) {   # first start: fetch its two packages
      Write-Host "Setting up live game data (first start only)..." -ForegroundColor Cyan
      $npm = Join-Path (Split-Path $node.Source) "npm.cmd"
      if (Test-Path $npm) { Start-Process $npm -ArgumentList "install", "--omit=dev", "--no-audit", "--no-fund" -WorkingDirectory $tdir -WindowStyle Hidden -Wait }
    }
    if ($Live) { $env:MYVERS_LIVE = $Live }   # the helper reads what you wear from the same Game.log
    $bridge = Start-Process $node.Source -ArgumentList "bridge.mjs" -WorkingDirectory $tdir -WindowStyle Hidden -PassThru
    Write-Host "Live game data helper started on http://localhost:47801." -ForegroundColor Green
  }
}
Write-Host "MyVers helper running on $base. Leave this window open while you play; close it to stop." -ForegroundColor Green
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
  [void]$menu.Items.Add("Open MyVers", $null, { Open-App })
  [void]$menu.Items.Add("Open overlay", $null, { Open-Overlay })      # small window pinned on top of the game
  [void]$menu.Items.Add("Open second screen", $null, { Open-Second })  # big live cards, full size on the other monitor
  # Win+Alt+P pins or unpins and Win+Alt+O hides or shows the overlay window from anywhere, even in the game (no Ctrl, so you don't crouch)
  Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @"
public class MvHot : System.Windows.Forms.NativeWindow {
  [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool RegisterHotKey(System.IntPtr h, int id, uint mods, uint key);
  public static int Hits, HideHits;
  public bool Ok, HideOk;
  public MvHot() { CreateHandle(new System.Windows.Forms.CreateParams());
    Ok = RegisterHotKey(Handle, 1, 0x0001 | 0x0008 | 0x4000, 0x50);       // Win + Alt + P: pin or unpin
    HideOk = RegisterHotKey(Handle, 2, 0x0001 | 0x0008 | 0x4000, 0x4F); } // Win + Alt + O: hide or show the overlay
  protected override void WndProc(ref System.Windows.Forms.Message m) { if (m.Msg == 0x0312) { if (m.WParam.ToInt32() == 2) HideHits++; else Hits++; } base.WndProc(ref m); }
}
"@
  $hot = New-Object MvHot
  if ($hot.Ok) { $hotkeyText = "Win+Alt+P" }; if ($hot.HideOk) { $hidekeyText = "Win+Alt+O" }
  [void]$menu.Items.Add("Hide or show overlay" + $(if ($hidekeyText) { " ($hidekeyText)" } else { "" }), $null, { [void](Set-Pin "" "t") })
  [void]$menu.Items.Add("Pin or unpin overlay" + $(if ($hotkeyText) { " ($hotkeyText)" } else { "" }), $null, { [void](Set-Pin "t") })
  [void]$menu.Items.Add("Shard watch", $null, { Open-App "/#tools" })
  [void]$menu.Items.Add("Startup choice", $null, { Show-StartForm })
  [void]$menu.Items.Add("-")
  [void]$menu.Items.Add("Quit MyVers", $null, { $script:quit = $true })
  $ni.ContextMenuStrip = $menu
  $ni.add_DoubleClick({ Open-App })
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
# ---- phone only (server mode): a message by the clock says what to type in the app, or what is missing. In every mode it also says
# when a phone waits for its number and no MyVers page is open to type it in. A click on the message opens Tools
$tipOpen = ""; $asked = 0; $phonesOn = ""; $trayText = "MyVers"; $icoOn = $null; $phonePort = if ($env:MYVERS_TELEMETRY_PORT) { $env:MYVERS_TELEMETRY_PORT } else { 47801 }
function Show-Tip([string]$title, [string]$text, [string]$page = "", [int]$ms = 6000) { $script:tipOpen = $page; Write-Host "$title. $text"; if ($ni) { $ni.ShowBalloonTip($ms, $title, $text, 'Info') } }
if ($ni) { $ni.add_BalloonTipClicked({ if ($script:tipOpen) { Open-App $script:tipOpen } }) }
function Step-Phone {
  if (-not $script:serverTip -and -not $bridge) { return }
  $c = $null
  try { $q = [Net.WebRequest]::Create("http://127.0.0.1:$phonePort/telemetry/config"); $q.Proxy = $null; $q.Timeout = 1000; $a = $q.GetResponse(); try { $c = (New-Object IO.StreamReader($a.GetResponseStream())).ReadToEnd() | ConvertFrom-Json } finally { $a.Close() } } catch {}
  if ($script:serverTip) {
    if ($c) { $script:serverTip = 0
      if (-not $c.hasPassphrase) { Show-Tip "Phone only: one thing missing" "MyVers needs your Game Telemetry passphrase. Click here to add it." "/#tools" 10000 }
      elseif (-not $c.lan) { Show-Tip "Phone only: phone access is off" "Click here to turn it on under Live game data." "/#tools" 10000 }
      else { $ips = @($c.urls | ForEach-Object { ([Uri]$_).Host }) -join " or "; Show-Tip "MyVers is ready for your phone" $(if ($ips) { "PC address for the app: $ips" } else { "This PC has no home network right now." }) "" 10000 } }
    elseif (-not $bridge) { $script:serverTip = 0; Show-Tip "Phone only needs Node.js" "Install the LTS version from nodejs.org, then start MyVers again." "" 10000 }
    elseif (($script:serverTip -= 1) -le 0) { Show-Tip "The live data helper does not answer" "Quit MyVers and start it again." "" 10000 }
  }
  if ($c) { if ($c.asks -gt $script:asked -and $c.pages -le 0) { Show-Tip "A phone wants to connect" "Click here and type the number the phone shows." "/#tools" 10000 }; $script:asked = [int]$c.asks }
  # a green dot on the tray icon and the names in its text, while a phone is connected
  $names = if ($c) { @($c.phones | Where-Object { $_ } | ForEach-Object { [string]$_.name }) -join ", " } else { "" }
  if ($names -ne $script:phonesOn) {
    if ($names -and -not $script:phonesOn) { Show-Tip "Phone connected" "$names is connected to MyVers on this PC." "/#tools" 4000 }
    $script:phonesOn = $names; Set-TrayText $script:trayText
    if ($ni) { if ($names) { if (-not $script:icoOn) { $script:icoOn = New-DotIcon $ico }; $ni.Icon = $script:icoOn } else { $ni.Icon = $script:icoOff } }
  }
}
function New-DotIcon([string]$file) {
  $b = (New-Object Drawing.Icon $file, 32, 32).ToBitmap(); $g = [Drawing.Graphics]::FromImage($b); $g.SmoothingMode = 'AntiAlias'
  $g.FillEllipse([Drawing.Brushes]::Black, 17, 17, 15, 15); $g.FillEllipse((New-Object Drawing.SolidBrush ([Drawing.Color]::FromArgb(63, 214, 120))), 19, 19, 11, 11); $g.Dispose()
  [Drawing.Icon]::FromHandle($b.GetHicon())
}
$icoOff = if ($ni) { $ni.Icon } else { $null }
function Set-TrayText([string]$t) { $script:trayText = $t; if ($script:phonesOn) { $t = "MyVers - phone: $($script:phonesOn)" }; if ($ni) { $ni.Text = if ($t.Length -gt 63) { $t.Substring(0, 63) } else { $t } } }
if ($all.Count) { $j = $all[$all.Count - 1]; Set-TrayText "MyVers - last shard $($j.Number) ($($j.Time.ToString('HH:mm')))" }

$log = if ($Live) { Join-Path $Live "Game.log" } else { "" }
$pos = if ($log -and (Test-Path $log)) { (Get-Item $log).Length } else { 0 }
$rest = ""; $lastWrite = if ($pos) { (Get-Item $log).LastWriteTime } else { Get-Date }
$next = (Get-Date).AddSeconds($Every)
try {
  while (-not $quit) {
    while ($pending.Wait(150)) { $ctx = $pending.Result; $pending = $http.GetContextAsync(); try { Send-Reply $ctx } catch {} }
    Step-PingWindow $GameProcess
    if ($ni) { [Windows.Forms.Application]::DoEvents(); Step-Start; if ([MvHot]::Hits) { [MvHot]::Hits = 0; [void](Set-Pin "t") }; if ([MvHot]::HideHits) { [MvHot]::HideHits = 0; [void](Set-Pin "" "t") } }
    if ((Get-Date) -lt $next) { continue }
    $next = (Get-Date).AddSeconds($Every)
    Step-Phone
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
    Read-Joins $lines $all; $was = @{}; foreach ($k in $orders.Keys) { $was[$k] = $orders[$k].Last }; Read-Orders $lines
    $new = @($orders.Keys | Where-Object { -not $was.ContainsKey($_) -or $orders[$_].Last -gt $was[$_] })
    if ($ni -and $new.Count) { $script:tipOpen = ""; $ni.ShowBalloonTip(6000, "Refinery work order ready", ($new -join ", "), 'Info') }
    for ($i = $before; $i -lt $all.Count; $i++) { $j = $all[$i]
      Write-Host ("{0}  JOINED  {1}   (region {2}, shard {3}, {4})" -f $j.Time.ToString('HH:mm:ss'), $j.Shard, $j.Region, $j.Number, $j.Server) -ForegroundColor Green
      Set-TrayText "MyVers - on shard $($j.Number) since $($j.Time.ToString('HH:mm'))"
      if ($ni) { $script:tipOpen = ""; $ni.ShowBalloonTip(5000, "Joined shard $($j.Number)", "$($j.Shard)  $($j.Server)", 'Info') } }
    if ($before -and $before -eq $all.Count -and -not $wasLeft -and $all[$all.Count - 1].Left) { $j = $all[$all.Count - 1]
      Write-Host ("{0}  LEFT    {1}" -f $j.Left.ToString('HH:mm:ss'), $j.Shard) -ForegroundColor DarkYellow
      Set-TrayText "MyVers - left shard $($j.Number) at $($j.Left.ToString('HH:mm'))" }
  }
} finally { Stop-PingRead; $http.Stop(); if ($bridge -and -not $bridge.HasExited) { try { $bridge.Kill() } catch {} }; if ($ni) { $ni.Visible = $false; $ni.Dispose() } }
