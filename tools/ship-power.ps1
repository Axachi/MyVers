# Ship power levels for the second screen: Min, -, +, Max for weapons, engines and shields, and Reset, plus chat, CommLink and invites on the Social page. Loaded by shard-watch.ps1.
# The game's Telemetry has no action for these, so it is done the way you do it yourself: MyVers brings the game to
# the front and presses its key once for each tap (F5 to F8, F11, F12, [ and ], or the keyboard keys you chose in the game). Nothing is pressed
# unless the game is in front, and only the actions below can be pressed.
$POWER = @{}
foreach ($x in @(@("weapons", "f5"), @("engine", "f6"), @("shields", "f7"))) {
  $POWER["$($x[0])-up"] = @{ Act = "v_engineering_assignment_$($x[0])_increase"; Key = $x[1]; Ms = 70 }
  $POWER["$($x[0])-down"] = @{ Act = "v_engineering_assignment_$($x[0])_decrease"; Key = "lalt+$($x[1])"; Ms = 70 }
  $POWER["$($x[0])-max"] = @{ Act = "v_engineering_assignment_$($x[0])_max"; Key = $x[1]; Ms = 700 }
  $POWER["$($x[0])-min"] = @{ Act = "v_engineering_assignment_$($x[0])_min"; Key = "lalt+$($x[1])"; Ms = 700 }
}
$POWER["reset"] = @{ Act = "v_engineering_assignment_reset"; Key = "f8"; Ms = 70 }
# the Social page: Telemetry has no action for these either
$POWER["chat"] = @{ Act = "toggle_chat"; Key = "f12"; Ms = 70 }
$POWER["commlink"] = @{ Act = "toggle_contact"; Key = "f11"; Ms = 70 }
$POWER["accept"] = @{ Act = "ui_notification_accept"; Key = "lbracket"; Ms = 70 }
# the helmet: Telemetry can do it on foot only, the key works in a seat too
$POWER["helmet"] = @{ Act = "toggleAttachHelmet"; Key = "lalt+h"; Ms = 70 }
# opens and closes the ship's ports (weapons, components); Telemetry has no action for it
$POWER["ports"] = @{ Act = "v_toggle_all_portlocks"; Key = "rctrl+k"; Ms = 70 }
$POWER["reject"] = @{ Act = "ui_notification_decline"; Key = "rbracket"; Ms = 70 }
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Threading;
public static class MvKeys {
  [StructLayout(LayoutKind.Sequential)] struct KEY { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Explicit, Size = 40)] struct INPUT { [FieldOffset(0)] public uint type; [FieldOffset(8)] public KEY key; }
  [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] p, int size);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  public static int Size() { return Marshal.SizeOf(typeof(INPUT)); }
  static bool One(int scan, bool up) { var i = new INPUT[1]; i[0].type = 1; i[0].key.scan = (ushort)(scan & 0xff); i[0].key.flags = 8u | (scan > 0xff ? 1u : 0u) | (up ? 2u : 0u); return SendInput(1, i, Size()) == 1; }
  public static bool Front(IntPtr h) {
    if (GetForegroundWindow() == h) return true; if (IsIconic(h)) return false;   // a minimized game stays minimized
    uint me = GetCurrentThreadId(), fg = GetWindowThreadProcessId(GetForegroundWindow(), IntPtr.Zero); bool on = fg != 0 && fg != me && AttachThreadInput(me, fg, true);
    try { SetForegroundWindow(h); } finally { if (on) AttachThreadInput(me, fg, false); }
    for (int i = 0; i < 25; i++) { if (GetForegroundWindow() == h) { Thread.Sleep(80); return true; } Thread.Sleep(20); }
    return false;
  }
  public static bool Press(IntPtr h, int[] scans, int ms) {
    if (GetForegroundWindow() != h) return false; int n = 0; bool ok = true;
    try { foreach (var s in scans) { ok &= One(s, false); n++; Thread.Sleep(25); } Thread.Sleep(ms); } finally { for (int i = n - 1; i >= 0; i--) One(scans[i], true); }
    return ok;
  }
}
"@
$GAMEMODS = @{ lalt = 0x38; ralt = 0x138; lctrl = 0x1D; rctrl = 0x11D; lshift = 0x2A; rshift = 0x36 }
$GAMESCAN = @{ minus = 0x0C; equals = 0x0D; lbracket = 0x1A; rbracket = 0x1B; semicolon = 0x27; apostrophe = 0x28; tilde = 0x29; backslash = 0x2B; comma = 0x33; period = 0x34; slash = 0x35; space = 0x39; tab = 0x0F; insert = 0x152; delete = 0x153; home = 0x147; end = 0x14F; pgup = 0x149; pgdn = 0x151; up = 0x148; down = 0x150; left = 0x14B; right = 0x14D
  np_7 = 0x47; np_8 = 0x48; np_9 = 0x49; np_subtract = 0x4A; np_4 = 0x4B; np_5 = 0x4C; np_6 = 0x4D; np_add = 0x4E; np_1 = 0x4F; np_2 = 0x50; np_3 = 0x51; np_0 = 0x52; np_period = 0x53; np_multiply = 0x37; np_divide = 0x135; f11 = 0x57; f12 = 0x58 }
1..10 | ForEach-Object { $GAMESCAN["f$_"] = 0x3A + $_ }; 1..9 | ForEach-Object { $GAMESCAN["$_"] = 1 + $_ }; $GAMESCAN["0"] = 0x0B
foreach ($r in @(@(0x10, "qwertyuiop"), @(0x1E, "asdfghjkl"), @(0x2C, "zxcvbnm"))) { $n = 0; foreach ($c in $r[1].ToCharArray()) { $GAMESCAN["$c"] = $r[0] + $n; $n++ } }
function ConvertTo-GameScans([string]$k) {   # "lalt+f5" or "f5+lalt" -> the modifier first; nothing when a part is unknown or a mouse button
  $m = @(); $s = @(); foreach ($p in $k.Trim() -split '\+') { $p = $p.Trim(); if ($GAMEMODS.ContainsKey($p)) { $m += $GAMEMODS[$p] } elseif ($GAMESCAN.ContainsKey($p)) { $s += $GAMESCAN[$p] } else { return } }
  if ($s.Count -eq 1) { [int[]]($m + $s) }
}
# the keyboard key of every power action: the game's own, unless you changed or cleared it (read again when the file changes)
$powerKeys = $null; $powerStamp = $null
function Get-PowerKeys([string]$live) {
  $f = if ($live) { Join-Path $live "user\client\0\Profiles\default\actionmaps.xml" } else { "" }
  $has = $f -and (Test-Path -LiteralPath $f); $stamp = if ($has) { (Get-Item -LiteralPath $f).LastWriteTimeUtc.Ticks } else { 0 }
  if ($null -eq $script:powerKeys -or $stamp -ne $script:powerStamp) {
    $t = if ($has) { [IO.File]::ReadAllText($f) } else { "" }; $k = @{}
    foreach ($n in $POWER.Keys) {
      $c = $POWER[$n].Key; $m = [regex]::Match($t, '<action name="' + $POWER[$n].Act + '">(.*?)</action>', 'Singleline')
      if ($m.Success) { $kb = [regex]::Match($m.Groups[1].Value, 'input="kb\d+_([^"]*)"'); if ($kb.Success) { $c = $kb.Groups[1].Value } }
      $s = ConvertTo-GameScans $c; if ($s) { $k[$n] = $s }
    }
    $script:powerKeys = $k; $script:powerStamp = $stamp
  }
  $script:powerKeys
}
function Get-GameWindow([string]$name) { $p = Get-Process $name -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1; if ($p) { $p.MainWindowHandle } else { [IntPtr]::Zero } }
# gives back "" or what went wrong
function Send-Power([string]$do, [string]$live, [string]$game = "StarCitizen") {
  if (-not $POWER.ContainsKey($do)) { return "unknown" }
  $s = (Get-PowerKeys $live)[$do]; if (-not $s) { return "nokey" }
  $h = Get-GameWindow $game; if ($h -eq [IntPtr]::Zero) { return "nogame" }
  if (-not [MvKeys]::Front($h)) { return "focus" }
  if (-not [MvKeys]::Press($h, $s, $POWER[$do].Ms)) { return "blocked" }
  ""
}
