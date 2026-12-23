# Head tracking with OpenTrack (free, github.com/opentrack/opentrack): start, stop, recenter and pick the tracker from MyVers.
# Loaded by shard-watch.ps1. OpenTrack has no remote control of its own, so MyVers keeps one OpenTrack profile per tracker
# ("MyVers ....ini", copied from your own profile the first time) that also listens to three keys the game does not use:
# Scroll Lock recenters, right Ctrl+Insert starts and right Ctrl+Delete stops. (OpenTrack does not see F13 to F15.)
# Your own profiles are never changed. No game file is touched.
$OTMODES = [ordered]@{
  webcam = @{ Name = "Webcam (AI face tracking)"; Dll = "neuralnet" }
  tobii  = @{ Name = "Tobii Eye Tracker"; Dll = "tobii" }
  beam   = @{ Name = "Eyeware Beam"; Dll = "eyeware-beam" }
  phone  = @{ Name = "Phone app or other program (UDP)"; Dll = "udp" }
  points = @{ Name = "Infrared clip or LEDs (PointTracker)"; Dll = "pt" }
}
$OTPROTO = "freetrack"   # how OpenTrack hands the position to the game
Add-Type -TypeDefinition @"
using System; using System.IO.MemoryMappedFiles; using System.Runtime.InteropServices; using System.Threading;
public static class MvTrack {
  [StructLayout(LayoutKind.Sequential)] struct KEY { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit, Size = 40)] struct INPUT { [FieldOffset(0)] public uint type; [FieldOffset(8)] public KEY key; }
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] p, int size);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  static void One(int scan, bool up) { var i = new INPUT[1]; i[0].type = 1; i[0].key.scan = (ushort)(scan & 0xff); i[0].key.flags = 8u | (scan > 0xff ? 1u : 0u) | (up ? 2u : 0u); SendInput(1, i, Marshal.SizeOf(typeof(INPUT))); }
  public static void Press(int[] scans) { foreach (var s in scans) { One(s, false); Thread.Sleep(30); } Thread.Sleep(90); for (int i = scans.Length - 1; i >= 0; i--) One(scans[i], true); }
  // put OpenTrack's window away and give the game its focus back
  public static void Tuck(IntPtr h, IntPtr back) { ShowWindow(h, 7); if (back != IntPtr.Zero && GetForegroundWindow() != back) SetForegroundWindow(back); }
  // OpenTrack counts every position it hands to the game in shared memory: a counter that moves means it is tracking
  public static bool Moving() {
    try { using (var m = MemoryMappedFile.OpenExisting("FT_SharedMem", MemoryMappedFileRights.Read)) using (var v = m.CreateViewAccessor(0, 4, MemoryMappedFileAccess.Read)) {
      uint a = v.ReadUInt32(0); for (int i = 0; i < 6; i++) { Thread.Sleep(20); if (v.ReadUInt32(0) != a) return true; } } } catch { }
    return false;
  }
}
"@
# scan codes for the keys people use for centering; 0x1xx is an extended key
$OTSCAN = @{ "-" = 0x0C; "=" = 0x0D; "``" = 0x29; "[" = 0x1A; "]" = 0x1B; ";" = 0x27; "'" = 0x28; "\" = 0x2B; "," = 0x33; "." = 0x34; "/" = 0x35; "0" = 0x0B
  Home = 0x147; End = 0x14F; Ins = 0x152; Del = 0x153; PgUp = 0x149; PgDown = 0x151; Up = 0x148; Down = 0x150; Left = 0x14B; Right = 0x14D
  Space = 0x39; Tab = 0x0F; Backspace = 0x0E; Return = 0x1C; Pause = 0; ScrollLock = 0x46; F11 = 0x57; F12 = 0x58 }
$OTSTART = @(0x11D, 0x152); $OTSTOP = @(0x11D, 0x153); $OTCENTER = @(0x46)
1..9 | ForEach-Object { $OTSCAN["$_"] = 1 + $_ }; 1..10 | ForEach-Object { $OTSCAN["F$_"] = 0x3A + $_ }
$i = 0; foreach ($r in @(@(0x10, "QWERTYUIOP"), @(0x1E, "ASDFGHJKL"), @(0x2C, "ZXCVBNM"))) { $i = 0; foreach ($c in $r[1].ToCharArray()) { $OTSCAN["$c"] = $r[0] + $i; $i++ } }
function ConvertTo-Scans([string]$k) {   # "Ctrl+1" -> 0x1D, 0x02; nothing when we do not know the key
  $k = $k.Trim().Trim('"'); if (-not $k) { return }
  $mods = @(); while ($k -match '^(Ctrl|Alt|Shift)\+(.+)$') { $mods += @{ Ctrl = 0x1D; Alt = 0x38; Shift = 0x2A }[$Matches[1]]; $k = $Matches[2] }
  if ($OTSCAN[$k]) { [int[]]($mods + $OTSCAN[$k]) }
}

function Test-Tracking { [MvTrack]::Moving() }

# OpenTrack's own Start and Stop buttons, pressed through Windows' accessibility: works with every profile, needs no key and
# leaves the focus with the game
function Get-OtButton([string]$id) {
  $p = Get-OtProcess; if (-not $p) { return }
  Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
  $A = [Windows.Automation.AutomationElement]
  $w = New-Object Windows.Automation.PropertyCondition($A::ProcessIdProperty, $p.Id); $c = New-Object Windows.Automation.PropertyCondition($A::ControlTypeProperty, [Windows.Automation.ControlType]::Button)
  foreach ($win in $A::RootElement.FindAll('Children', $w)) { foreach ($b in $win.FindAll('Descendants', $c)) { if ($b.Current.AutomationId -like "*.$id") { return $b } } }
}
function Test-OtOn { if (Test-Tracking) { return $true }; try { $b = Get-OtButton "btnStopTracker"; [bool]($b -and $b.Current.IsEnabled) } catch { $false } }
function Wait-OtOn([bool]$on, [int]$ms) { $end = (Get-Date).AddMilliseconds($ms); do { if ((Test-OtOn) -eq $on) { return $true }; Start-Sleep -Milliseconds 150 } while ((Get-Date) -lt $end); $false }
function Invoke-OtButton([string]$id) { try { $b = Get-OtButton $id; if ($b -and $b.Current.IsEnabled) { $b.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke(); return $true } } catch {}; $false }

# ---- where OpenTrack is, and its profile files (plain text; read and written byte for byte)
$otDir = $null
function Find-OpenTrack([string]$Dir = "") {
  if (-not $Dir) {
    $keys = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*", "HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*", "HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*"
    $tries = @(Get-ItemProperty $keys -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -like "opentrack*" -and $_.InstallLocation } | ForEach-Object { $_.InstallLocation }) + "${env:ProgramFiles(x86)}\opentrack", "$env:ProgramFiles\opentrack"
    $Dir = $tries | Where-Object { Test-Path (Join-Path $_ "opentrack.exe") } | Select-Object -First 1
  }
  if ($Dir) { $script:otDir = $Dir.TrimEnd('\') }
}
$LATIN = [Text.Encoding]::GetEncoding(28591)
function Read-Ini([string]$p) { if (Test-Path -LiteralPath $p) { [IO.File]::ReadAllText($p, $LATIN) } else { "" } }
function Get-IniValue([string]$t, [string]$sec, [string]$key) {
  $in = $false
  foreach ($l in $t -split "`r?`n") { if ($l -match '^\[(.+)\]\s*$') { $in = $Matches[1] -eq $sec } elseif ($in -and $l.StartsWith("$key=")) { return $l.Substring($key.Length + 1).Trim('"') } }
}
function Set-IniValue([string]$t, [string]$sec, [string]$key, [string]$val) {
  $out = New-Object System.Collections.Generic.List[string]; $in = $false; $done = $false
  foreach ($l in $t.TrimEnd() -split "`r?`n") {
    if ($l -match '^\[(.+)\]\s*$') { if ($in -and -not $done) { $at = $out.Count; while ($at -and -not $out[$at - 1].Trim()) { $at-- }; $out.Insert($at, "$key=$val"); $done = $true }; $in = $Matches[1] -eq $sec }
    elseif ($in -and $l.StartsWith("$key=")) { if (-not $done) { $out.Add("$key=$val"); $done = $true }; continue }
    $out.Add($l)
  }
  if (-not $done) { if (-not $in) { $out.Add(""); $out.Add("[$sec]") }; $out.Add("$key=$val") }
  ($out -join "`r`n").TrimStart() + "`r`n"
}
# a "portable" OpenTrack keeps everything in its own folder, a normal one in Documents and the registry
function Test-OtPortable { Test-Path (Join-Path $otDir "portable.txt") }
function Get-OtIniDir { if (Test-OtPortable) { Join-Path $otDir "ini" } else { Join-Path ([Environment]::GetFolderPath('MyDocuments')) "opentrack-2.3" } }
$OTREG = "HKCU:\Software\opentrack-2.3\OrganizationDefaults"
function Get-OtProfile {
  $p = if (Test-OtPortable) { Get-IniValue (Read-Ini (Join-Path $otDir "globals.ini")) "General" "settings-filename" } else { (Get-ItemProperty $OTREG -ErrorAction SilentlyContinue).'settings-filename' }
  if ($p) { $p } else { "default.ini" }
}
function Set-OtProfile([string]$p) {
  if (Test-OtPortable) { $g = Join-Path $otDir "globals.ini"; [IO.File]::WriteAllText($g, (Set-IniValue (Read-Ini $g) "General" "settings-filename" $p), $LATIN) }
  else { if (-not (Test-Path $OTREG)) { [void](New-Item $OTREG -Force) }; Set-ItemProperty $OTREG "settings-filename" $p }
}
function Get-OtProcess { Get-Process opentrack -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq (Join-Path $otDir "opentrack.exe") } | Select-Object -First 1 }

# ---- what the page shows
function Get-HeadTracking {
  if (-not $otDir) { return @{ ok = $true; installed = $false } }
  $dir = Get-OtIniDir; $cur = Get-OtProfile; $t = Read-Ini (Join-Path $dir $cur); $run = [bool](Get-OtProcess)
  $mode = "own:$cur"; foreach ($m in $OTMODES.Keys) { if ($cur -eq "MyVers $m.ini") { $mode = $m } }
  $ours = $OTMODES.Contains($mode)
  $modes = @(foreach ($m in $OTMODES.Keys) { if (Test-Path (Join-Path $otDir "modules\opentrack-tracker-$($OTMODES[$m].Dll).dll")) { @{ id = $m; name = $OTMODES[$m].Name } } })
  $own = @(Get-ChildItem $dir -Filter *.ini -ErrorAction SilentlyContinue | Where-Object { $_.Name -notlike "MyVers *" } | ForEach-Object { @{ id = "own:$($_.Name)"; name = $_.BaseName } })
  @{ ok = $true; installed = $true; running = $run; tracking = ($run -and $(if ($ours) { Test-Tracking } else { Test-OtOn })); mode = $mode; ours = $ours; modes = $modes; own = $own
    center = [bool]($ours -or (ConvertTo-Scans (Get-IniValue $t "opentrack-ui" "keycode-center"))); toggle = $true }
}
function Wait-Tracking([bool]$on, [int]$ms) { $end = (Get-Date).AddMilliseconds($ms); while ((Get-Date) -lt $end) { if ((Test-Tracking) -eq $on) { return $true }; Start-Sleep -Milliseconds 100 }; $false }
# Asks OpenTrack to close, like the X on its window; never forced. It crashes when it is closed while tracking, so tracking is
# stopped first. Gives back "" when it is closed
function Close-OpenTrack {
  $p = Get-OtProcess; if (-not $p) { return "" }
  if (Test-OtOn) {
    if (-not (Invoke-OtButton "btnStopTracker")) { if ((Get-OtProfile) -notlike "MyVers *") { return "stopfirst" }; [MvTrack]::Press($OTSTOP) }
    if (-not (Wait-OtOn $false 3000)) { return "stopfirst" }; Start-Sleep -Milliseconds 300
  }
  $p.Refresh(); [void]$p.CloseMainWindow(); if ($p.WaitForExit(6000)) { "" } else { "busy" }
}
function Start-OpenTrack([bool]$ours) {
  $back = [MvTrack]::GetForegroundWindow(); $p = Get-OtProcess
  if (-not $p) {
    $p = Start-Process (Join-Path $otDir "opentrack.exe") -WorkingDirectory $otDir -WindowStyle Minimized -PassThru
    $end = (Get-Date).AddSeconds(12); while ((Get-Date) -lt $end) { $p.Refresh(); if ($p.HasExited) { return "failed" }; if ($p.MainWindowHandle -ne [IntPtr]::Zero) { break }; Start-Sleep -Milliseconds 150 }
    if ($p.MainWindowHandle -eq [IntPtr]::Zero) { return "failed" }
    Start-Sleep -Milliseconds 500; [MvTrack]::Tuck($p.MainWindowHandle, $back)
  }
  if (Test-OtOn) { return "" }
  if ((Invoke-OtButton "btnStartTracker") -and (Wait-OtOn $true 5000)) { return "" }
  if (-not $ours) { return "nostart" }   # only our own profiles have a start key
  foreach ($n in 1..3) { if (Test-Tracking) { return "" }; [MvTrack]::Press($OTSTART); if (Wait-Tracking $true 2500) { return "" } }
  "nostart"
}
function Set-OtMode([string]$mode) {
  $dir = Get-OtIniDir; $cur = Get-OtProfile
  if ($mode -like "own:*") {
    $file = $mode.Substring(4); if (@(Get-ChildItem $dir -Filter *.ini -ErrorAction SilentlyContinue | ForEach-Object Name) -notcontains $file) { return "unknown" }
  } else {
    if (-not $OTMODES.Contains($mode)) { return "unknown" }
    $file = "MyVers $mode.ini"
  }
  $err = Close-OpenTrack; if ($err) { return $err }
  if ($mode -notlike "own:*") {   # after closing, so a change you just made in OpenTrack is in the copy
    $path = Join-Path $dir $file; $t = Read-Ini $path
    if (-not $t) {   # first time: your own profile (curves, camera, filter) is the starting point
      $base = if ($cur -notlike "MyVers *") { $cur } else { (Get-ChildItem $dir -Filter *.ini | Where-Object { $_.Name -notlike "MyVers *" } | Sort-Object LastWriteTime -Descending | Select-Object -First 1).Name }
      if ($base) { $t = Read-Ini (Join-Path $dir $base) }
    }
    $t = Set-IniValue $t "modules" "tracker-dll" $OTMODES[$mode].Dll; $t = Set-IniValue $t "modules" "protocol-dll" $OTPROTO
    foreach ($k in @(@("start-tracking-alt", "Ctrl+Ins"), @("stop-tracking-alt", "Ctrl+Del"), @("center-alt", "ScrollLock"))) { $t = Set-IniValue $t "opentrack-ui" "keycode-$($k[0])" $k[1]; $t = Set-IniValue $t "opentrack-ui" "guid-$($k[0])" "" }
    [void][IO.Directory]::CreateDirectory($dir); [IO.File]::WriteAllText($path, $t, $LATIN)
  }
  Set-OtProfile $file
  Start-OpenTrack ($mode -notlike "own:*")
}
# do: mode, start, stop, toggle, center or close. Gives back "" or what went wrong
function Invoke-HeadTracking([string]$do, [string]$mode) {
  if (-not $otDir) { return "noapp" }
  if ($do -eq "mode") { return Set-OtMode $mode }
  $file = Get-OtProfile; $ours = $file -like "MyVers *"; $t = Read-Ini (Join-Path (Get-OtIniDir) $file)
  if ($do -eq "start") { return Start-OpenTrack $ours }
  if (-not (Get-OtProcess)) { return "notrunning" }
  if ($do -eq "close") { return Close-OpenTrack }
  if ($do -eq "toggle") { $do = if (Test-OtOn) { "stop" } else { return Start-OpenTrack $ours } }
  if ($do -eq "stop") { if (-not (Invoke-OtButton "btnStopTracker") -and $ours) { [MvTrack]::Press($OTSTOP) }; if (Wait-OtOn $false 3000) { return "" } else { return "failed" } }
  if ($do -eq "center") {
    $s = if ($ours) { $OTCENTER } else { ConvertTo-Scans (Get-IniValue $t "opentrack-ui" "keycode-$do") }
    if (-not $s) { return "nokey" }
    [MvTrack]::Press([int[]]$s); return ""
  }
  "unknown"
}
