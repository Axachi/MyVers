# Opens the MyVers second screen (#dash) in its own Edge app window on another monitor, maximized.
#   powershell -ExecutionPolicy Bypass -File tools\second-screen.ps1            first monitor that is not the main one
#   powershell -ExecutionPolicy Bypass -File tools\second-screen.ps1 -Screen 2  monitor 2 (as Windows numbers them, from 1)
#   -List shows your monitors and their numbers.
# Usually started by start-second-screen.cmd or "Open second screen" on the MyVers icon by the clock.
param([int]$Screen = 0, [int]$Port = 47800, [switch]$List, [int]$WaitSeconds = 20)

Add-Type -AssemblyName System.Windows.Forms
$all = [Windows.Forms.Screen]::AllScreens
if ($List) { $i = 0; foreach ($s in $all) { $i++; "{0}: {1}x{2} at {3},{4}{5}" -f $i, $s.Bounds.Width, $s.Bounds.Height, $s.Bounds.X, $s.Bounds.Y, $(if ($s.Primary) { " (main)" } else { "" }) }; exit 0 }
$target = if ($Screen -ge 1 -and $Screen -le $all.Count) { $all[$Screen - 1] } else { $all | Where-Object { -not $_.Primary } | Select-Object -First 1 }
if (-not $target) { $target = [Windows.Forms.Screen]::PrimaryScreen; Write-Host "Only one monitor found; opening it there." -ForegroundColor Yellow }

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class MvDash {
  delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  public static List<IntPtr> Find(string prefix) {
    var hits = new List<IntPtr>();
    EnumWindows((h, p) => { if (!IsWindowVisible(h)) return true; var sb = new StringBuilder(256); GetWindowText(h, sb, 256); if (sb.ToString().StartsWith(prefix)) hits.Add(h); return true; }, IntPtr.Zero);
    return hits;
  }
  // restore, move onto the monitor, then maximize there
  public static void Place(IntPtr h, int x, int y, int w, int ht) { ShowWindow(h, 9); SetWindowPos(h, IntPtr.Zero, x, y, w, ht, 0x0004 | 0x0040); ShowWindow(h, 3); }
}
"@

$url = "http://localhost:$Port/?v=$(Get-Random)#dash"
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$before = [MvDash]::Find("MyVers second screen")
if ($before.Count) { $win = $before[0] }
else {
  if ($edge) { Start-Process $edge -ArgumentList "--app=$url" } else { Start-Process $url }
  $until = (Get-Date).AddSeconds($WaitSeconds); $win = $null
  do { Start-Sleep -Milliseconds 400; $w = [MvDash]::Find("MyVers second screen"); if ($w.Count) { $win = $w[0] } } while (-not $win -and (Get-Date) -lt $until)
}
if (-not $win) { "No MyVers second screen window appeared. Is MyVers running (start-myvers.cmd)?"; exit 1 }
$a = $target.WorkingArea
[MvDash]::Place($win, $a.X, $a.Y, $a.Width, $a.Height)
"MyVers second screen on the monitor at $($a.X),$($a.Y) ($($a.Width)x$($a.Height)). Tap Full screen on it to hide the window frame."
