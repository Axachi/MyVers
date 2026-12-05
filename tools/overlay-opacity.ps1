# Make the MyVers overlay window see-through, and with -Top keep it on top of the game.
#   powershell -ExecutionPolicy Bypass -File tools\overlay-opacity.ps1 -Percent 75 -Top
# -NoTitle hides the window's title bar (drag the window first; Alt+Space, M moves it later).
# Works on any browser window or installed app (Edge, Chrome, Vivaldi) showing MyVers at #overlay.
# 100 is solid, 30 is the lowest allowed so the window never disappears.
# Waits up to 15 seconds for a window whose title starts with "MyVers overlay".
param([int]$Percent = 85, [int]$WaitSeconds = 15, [switch]$Top, [switch]$NoTitle)

$Percent = [Math]::Max(30, [Math]::Min(100, $Percent))

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class MvWin {
  delegate bool EnumProc(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc f, IntPtr p);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern int SetWindowLong(IntPtr h, int i, int v);
  [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr h, uint key, byte alpha, uint flags);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  // always on top (HWND_TOPMOST), without moving, resizing or focusing the window
  // remove the caption (title bar) but keep the resize border
  public static void NoTitle(IntPtr h) { const int GWL_STYLE = -16, WS_CAPTION = 0x00C00000; SetWindowLong(h, GWL_STYLE, GetWindowLong(h, GWL_STYLE) & ~WS_CAPTION); SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0004 | 0x0010 | 0x0020); }
  public static void OnTop(IntPtr h) { SetWindowPos(h, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); }
  public static List<IntPtr> Find(string prefix) {
    var hits = new List<IntPtr>();
    EnumWindows((h, p) => {
      if (!IsWindowVisible(h)) return true;
      var sb = new StringBuilder(256); GetWindowText(h, sb, 256);
      if (sb.ToString().StartsWith(prefix)) hits.Add(h);
      return true; }, IntPtr.Zero);
    return hits;
  }
  public static void SetAlpha(IntPtr h, byte alpha) {
    const int GWL_EXSTYLE = -20, WS_EX_LAYERED = 0x80000;
    SetWindowLong(h, GWL_EXSTYLE, GetWindowLong(h, GWL_EXSTYLE) | WS_EX_LAYERED);
    SetLayeredWindowAttributes(h, 0, alpha, 0x2);
  }
}
"@

$alpha = [byte][Math]::Round(255 * $Percent / 100)
$until = (Get-Date).AddSeconds($WaitSeconds)
do {
  $wins = [MvWin]::Find("MyVers overlay")
  if ($wins.Count) { foreach ($w in $wins) { if ($Percent -lt 100) { [MvWin]::SetAlpha($w, $alpha) }; if ($NoTitle) { [MvWin]::NoTitle($w) }; if ($Top) { [MvWin]::OnTop($w) } }; "Overlay opacity set to $Percent%" + $(if ($Top) { ", pinned on top." } else { "." }); exit 0 }
  Start-Sleep -Milliseconds 500
} while ((Get-Date) -lt $until)
"No MyVers overlay window found. Open it first (start-overlay.cmd)."
exit 1
