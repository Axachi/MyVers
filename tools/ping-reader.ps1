# Reads the signature number you aim at after a ping, for the Ping window. Loaded by shard-watch.ps1.
# While it is on, it takes a picture of the middle of the game's window about once a second and lets Windows' own text
# reader (OCR) find the numbers in it. The picture stays in memory and is thrown away; nothing is saved or sent, and the
# game is not touched. It stops by itself when no MyVers page has asked for a number for 20 seconds.
# $pingBox is shared with the reading thread: On, Nums (nearest to the middle first), At, State ("", nogame, covered (another window lies over the game), noreader, failed), Asked.
$pingBox = [hashtable]::Synchronized(@{ On = $false; Nums = @(); At = ""; State = ""; Asked = Get-Date; Game = "StarCitizen"; Image = "" })
$pingJob = $null
$PINGREAD = {
  param($box)
  Add-Type -AssemblyName System.Drawing, System.Runtime.WindowsRuntime
  Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public class MvSpot { public double D; public int Top, Bottom; }
public static class MvGrab {
  // Windows' reader misses a number that stands alone over a busy scene. So: find rows of 4 to 6 bright shapes as tall as digits, and
  // put each on a white sheet, black on white, behind the word "No". Nearest to the middle first
  public static Bitmap Sheet(Bitmap src, double scale, List<MvSpot> spots) {
    int W = src.Width, H = src.Height, n = W * H, i, x, y; var v = new int[n];
    var bd = src.LockBits(new Rectangle(0, 0, W, H), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb); var px = new int[n]; Marshal.Copy(bd.Scan0, px, 0, n); src.UnlockBits(bd);
    for (i = 0; i < n; i++) { int c = px[i]; v[i] = Math.Max((c >> 16) & 255, Math.Max((c >> 8) & 255, c & 255)); }
    // how much brighter than its surroundings
    var sum = new long[(W + 1) * (H + 1)]; for (y = 0; y < H; y++) { long row = 0; for (x = 0; x < W; x++) { row += v[y * W + x]; sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row; } }
    int R = (int)Math.Round(14 * scale); var d = new int[n];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) { int a = Math.Max(0, x - R), b = Math.Min(W, x + R + 1), c = Math.Max(0, y - R), e = Math.Min(H, y + R + 1); long s = sum[e * (W + 1) + b] - sum[c * (W + 1) + b] - sum[e * (W + 1) + a] + sum[c * (W + 1) + a]; d[y * W + x] = v[y * W + x] - (int)(s / ((b - a) * (e - c))); }
    var got = new List<Rectangle>(); double min = 7 * scale, max = 34 * scale; var stack = new int[n];
    foreach (int cut in new[] { 38, 70, 22 }) {
      var seen = new bool[n]; var parts = new List<Rectangle>();
      for (i = 0; i < n; i++) { if (seen[i] || d[i] < cut) continue; int top = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; stack[top++] = i; seen[i] = true;
        while (top > 0) { int q = stack[--top], qx = q % W, qy = q / W; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
          for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) { int nx = qx + dx, ny = qy + dy, k = ny * W + nx; if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[k] || d[k] < cut) continue; seen[k] = true; stack[top++] = k; } }
        int w = x1 - x0 + 1, h = y1 - y0 + 1; if (h >= min && h <= max && w <= h * 1.15) parts.Add(new Rectangle(x0, y0, w, h)); }
      parts.Sort((p, q) => p.X.CompareTo(q.X)); var used = new bool[parts.Count];
      for (i = 0; i < parts.Count; i++) { if (used[i]) continue; var g = parts[i]; int last = i, cnt = 1; used[i] = true;
        for (int j = i + 1; j < parts.Count; j++) { var a = parts[last]; var b = parts[j]; if (b.X - a.Right > a.Height * 1.1) break; if (used[j] || Math.Abs(b.Y - a.Y) > a.Height * .22 || Math.Abs(b.Bottom - a.Bottom) > a.Height * .22) continue; used[j] = true; last = j; cnt++; g = Rectangle.Union(g, b); }
        if (cnt < 4 || cnt > 7) continue; bool dup = false; foreach (var o in got) if (Rectangle.Intersect(o, g).Width > g.Width * .6 && Rectangle.Intersect(o, g).Height > g.Height * .6) dup = true; if (!dup) got.Add(g); }
    }
    Func<Rectangle, double> far = g => Math.Sqrt(Math.Pow(g.X + g.Width / 2.0 - W / 2.0, 2) + Math.Pow(g.Y + g.Height / 2.0 - H / 2.0, 2)); got.Sort((a, b) => far(a).CompareTo(far(b))); if (got.Count > 8) got.RemoveRange(8, got.Count - 8);
    if (got.Count == 0) return null;
    var outp = new Bitmap(620, 84 * got.Count + 20, PixelFormat.Format32bppRgb);
    using (var gr = Graphics.FromImage(outp)) using (var f = new Font("Segoe UI", 44, GraphicsUnit.Pixel)) { gr.Clear(Color.White); gr.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; int at = 14;
      foreach (var g in got) { int m = (int)Math.Ceiling(g.Height * .3); var r = Rectangle.Intersect(new Rectangle(g.X - m, g.Y - m, g.Width + 2 * m, g.Height + 2 * m), new Rectangle(0, 0, W, H)); int peak = 1; for (y = g.Y; y < g.Bottom; y++) for (x = g.X; x < g.Right; x++) peak = Math.Max(peak, d[y * W + x]);
        using (var cell = new Bitmap(r.Width, r.Height, PixelFormat.Format32bppRgb)) { for (y = 0; y < r.Height; y++) for (x = 0; x < r.Width; x++) { double t = (d[(y + r.Y) * W + x + r.X] - peak * .18) / (peak * .55); int c = 255 - (int)(255 * Math.Max(0, Math.Min(1, t))); cell.SetPixel(x, y, Color.FromArgb(c, c, c)); }
          double z = 34.0 / g.Height; gr.DrawString("No", f, Brushes.Black, 10, at - 2); gr.DrawImage(cell, new RectangleF(96, (float)(at + 14 - (g.Y - r.Y) * z), (float)(r.Width * z), (float)(r.Height * z)), new RectangleF(0, 0, r.Width, r.Height), GraphicsUnit.Pixel); }
        spots.Add(new MvSpot { D = far(g), Top = at - 6, Bottom = at + 70 }); at += 84; } }
    return outp;
  }
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct PT { public int X, Y; }
  [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr h, ref PT p);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(PT p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  // true when nothing lies over that part of the game: a browser page on top is never read
  public static bool Clear(IntPtr h, int x, int y, int w, int q) { for (int i = 0; i < 5; i++) for (int j = 0; j < 5; j++) { var p = new PT(); p.X = x + 2 + (w - 4) * i / 4; p.Y = y + 2 + (q - 4) * j / 4; if (GetAncestor(WindowFromPoint(p), 2) != h) return false; } return true; }
  [DllImport("user32.dll")] static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  public static void Sharp() { try { SetThreadDpiAwarenessContext(new IntPtr(-4)); } catch {} }   // real pixels, also with Windows scaling on
  public static int[] Where(IntPtr h) { RECT r; var p = new PT(); if (h == IntPtr.Zero || IsIconic(h) || !GetClientRect(h, out r) || !ClientToScreen(h, ref p) || r.R < 300 || r.B < 300) return null; return new[] { p.X, p.Y, r.R, r.B }; }
}
"@
  [MvGrab]::Sharp()
  $asTask = [WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
  function Wait-For($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); if (-not $t.Wait(5000)) { throw "slow" }; $t.Result }
  $eng = $null
  try {
    [void][Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]; [void][Windows.Globalization.Language, Windows.Foundation, ContentType = WindowsRuntime]
    [void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]; [void][Windows.Graphics.Imaging.SoftwareBitmap, Windows.Foundation, ContentType = WindowsRuntime]
    $lang = [Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | Sort-Object { $_.LanguageTag -notlike "en*" } | Select-Object -First 1
    if ($lang) { $eng = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage($lang) }
  } catch {}
  if (-not $eng) { $box.State = "noreader"; $box.On = $false; return }
  while ($box.On) {
    $t0 = Get-Date
    if (($t0 - $box.Asked).TotalSeconds -gt 20) { $box.On = $false; break }
    try {
      $src = $null; $at = $null
      if ($box.Image) { $src = New-Object Drawing.Bitmap $box.Image; $at = 0, 0, $src.Width, $src.Height }   # a picture instead of the game, for testing
      else { $g = Get-Process $box.Game -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1; if ($g) { $at = [MvGrab]::Where($g.MainWindowHandle) } }
      if (-not $at) { $box.State = "nogame"; $box.Nums = @(); $box.At = $t0.ToString("o"); Start-Sleep -Milliseconds 1500; continue }
      $k = $at[3] / 1440; $w = [int][Math]::Min($at[2], 760 * $k); $h = [int](520 * $k); $x = $at[0] + [int](($at[2] - $w) / 2); $y = $at[1] + [int](($at[3] - $h) / 2)
      $up = if ($k -lt 1.2) { 2 } else { 1 }   # small digits are easier to tell apart when they are larger
      $shot = New-Object Drawing.Bitmap $w, $h; $big = New-Object Drawing.Bitmap ($w * $up), ($h * $up); $sheet = $null; $ms = New-Object IO.MemoryStream; $nums = @(); $spots = New-Object 'System.Collections.Generic.List[MvSpot]'
      try {
        if (-not $src -and -not [MvGrab]::Clear($g.MainWindowHandle, $x, $y, $w, $h)) { $shot.Dispose(); $box.State = "covered"; $box.Nums = @(); $box.At = $t0.ToString("o"); Start-Sleep -Milliseconds 700; continue }
        $gr = [Drawing.Graphics]::FromImage($shot); if ($src) { $gr.DrawImage($src, (New-Object Drawing.Rectangle 0, 0, $w, $h), $x, $y, $w, $h, 'Pixel') } else { $gr.CopyFromScreen($x, $y, 0, 0, $shot.Size) }; $gr.Dispose()
        if ($box.Keep) { $shot.Save($box.Keep) }   # only set by a test
        $gr = [Drawing.Graphics]::FromImage($big); $gr.InterpolationMode = 'HighQualityBicubic'; $gr.DrawImage($shot, 0, 0, $w * $up, $h * $up); $gr.Dispose()
        $sheet = [MvGrab]::Sheet($big, $k * $up, $spots)
        if ($sheet) {
          if ($box.Save) { $sheet.Save($box.Save) }   # only set by a test
          $sheet.Save($ms, [Drawing.Imaging.ImageFormat]::Bmp); $ms.Position = 0
          $dec = Wait-For ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync([IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($ms))) ([Windows.Graphics.Imaging.BitmapDecoder])
          $sb = Wait-For ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap]); $res = Wait-For ($eng.RecognizeAsync($sb)) ([Windows.Media.Ocr.OcrResult]); $sb.Dispose()
          $rows = @{}; foreach ($l in $res.Lines) { foreach ($q in $l.Words) { $c = $q.BoundingRect.Y + $q.BoundingRect.Height / 2; if ($q.BoundingRect.X -lt 85) { continue }; for ($i = 0; $i -lt $spots.Count; $i++) { if ($c -ge $spots[$i].Top -and $c -le $spots[$i].Bottom) { $rows[$i] += $q.Text } } } }
          $box.Raw = @($rows.Values); # not a signature: a distance (17.7Gm comes out as 17.761), an angle (159.35') or another decimal number
          $nums = foreach ($i in ($rows.Keys | Sort-Object)) { if ($rows[$i] -match "[.,]\d(6[1lI!|]|4[36])$|[.,]\d{1,2}\D*$|\d['\u00b0]$") { continue }; $t = $rows[$i] -replace '[oOQD]', '0' -replace '[lI|i!]', '1' -replace 'S', '5' -replace 'B', '8' -replace 'Z', '2' -replace "[.,'\u2019 ]", ''; if ($t -match '^\d{4,6}$' -and [int]$t -ge 3000) { [int]$t } }
        }
      } finally { $shot.Dispose(); $big.Dispose(); $ms.Dispose(); if ($sheet) { $sheet.Dispose() }; if ($src) { $src.Dispose() } }
      $box.Nums = @($nums | Select-Object -Unique); $box.State = ""; $box.Ms = [int]((Get-Date) - $t0).TotalMilliseconds
    } catch { $box.Nums = @(); $box.State = "failed"; $box.Why = [string]$_ }
    $box.At = (Get-Date).ToString("o")
    Start-Sleep -Milliseconds ([Math]::Max(150, 800 - ((Get-Date) - $t0).TotalMilliseconds))
  }
}
function Start-PingRead([string]$game) {
  $pingBox.Asked = Get-Date; $pingBox.Game = $game; if ($pingBox.On) { return }
  if ($script:pingJob) { try { $script:pingJob.Stop(); $script:pingJob.Runspace.Dispose(); $script:pingJob.Dispose() } catch {} }
  $pingBox.On = $true; $pingBox.Nums = @(); $pingBox.State = ""; $pingBox.At = ""
  $rs = [runspacefactory]::CreateRunspace(); $rs.ApartmentState = 'MTA'; $rs.ThreadOptions = 'ReuseThread'; $rs.Open()
  $script:pingJob = [powershell]::Create(); $script:pingJob.Runspace = $rs; [void]$script:pingJob.AddScript($PINGREAD.ToString()).AddArgument($pingBox).BeginInvoke()
}
function Stop-PingRead { $pingBox.On = $false }
# the small window over the game, at the top right of the game's screen; $pingWait is watched by the main loop until the window is there
$pingWait = $null
function Open-PingWindow([string]$url, [string]$game) {
  if ([MvPin]::Find("MyVers ping").Count) { return }
  $edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe" | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($edge) { Start-Process $edge -ArgumentList "--app=$url", "--window-size=340,300" } else { Start-Process $url }
  $script:pingWait = (Get-Date).AddSeconds(20)
}
function Close-PingWindow { $script:pingWait = $null; foreach ($w in [MvPin]::Find("MyVers ping")) { [MvPin]::Close($w) } }
function Step-PingWindow([string]$game) {   # called by the main loop: put the new window in its place, on top of the game
  if (-not $script:pingWait) { return }; if ((Get-Date) -gt $script:pingWait) { $script:pingWait = $null; return }
  $w = [MvPin]::Find("MyVers ping"); if (-not $w.Count) { return }; $script:pingWait = $null
  $p = Get-Process $game -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1
  [MvPin]::Corner($w[0], $(if ($p) { $p.MainWindowHandle } else { [IntPtr]::Zero }), 340, 300)
}
