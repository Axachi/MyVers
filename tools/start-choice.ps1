# The question MyVers asks when it starts: second screen, overlay, the full app or phone only (server mode). Loaded by shard-watch.ps1.
# A remembered answer is one word (second, overlay, app or server) in tools\startup.txt; delete that file to be asked again.
$startFile = Join-Path $PSScriptRoot "startup.txt"
$script:startPick = ""   # set when a button is clicked; shard-watch.ps1 then opens it
function Get-StartChoice { $w = ""; try { $w = ([IO.File]::ReadAllText($startFile)).Trim() } catch {}; if ($w -in "second", "overlay", "app", "server") { $w } else { "" } }

function New-StartForm {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $bg = [Drawing.Color]::FromArgb(8, 14, 20); $line = [Drawing.Color]::FromArgb(38, 74, 84); $ink = [Drawing.Color]::FromArgb(236, 244, 247); $soft = [Drawing.Color]::FromArgb(150, 176, 186)
  $f = New-Object Windows.Forms.Form
  $f.Text = "MyVers start"; $f.ClientSize = New-Object Drawing.Size(440, 468); $f.BackColor = $bg; $f.ForeColor = $ink
  $f.FormBorderStyle = 'FixedDialog'; $f.MaximizeBox = $false; $f.MinimizeBox = $false; $f.StartPosition = 'CenterScreen'; $f.TopMost = $true; $f.KeyPreview = $true
  $ico = Join-Path $PSScriptRoot "myvers.ico"; if (Test-Path $ico) { $f.Icon = New-Object Drawing.Icon $ico }
  $h = New-Object Windows.Forms.Label
  $h.Text = "Where do you want MyVers?"; $h.Font = New-Object Drawing.Font("Segoe UI", 15, [Drawing.FontStyle]::Bold); $h.SetBounds(20, 16, 400, 34); $f.Controls.Add($h)
  $two = [Windows.Forms.Screen]::AllScreens.Count -gt 1
  $rows = @(
    @("second", "Second screen", $(if ($two) { "Full size on your other monitor" } else { "No other monitor found: opens on this one" })),
    @("overlay", "Overlay", "Small window on top of the game"),
    @("app", "Full app", "Guides, ships, mining and all tools in a normal window"),
    @("server", "Phone only (server mode)", "No window here, just live data for the phone app"))
  $y = 62; $saved = Get-StartChoice
  foreach ($r in $rows) {
    $b = New-Object Windows.Forms.Button
    $b.Tag = $r[0]; $b.Text = "$($r[1])`n$($r[2])"; $b.AccessibleName = $r[1]; $b.TextAlign = 'MiddleLeft'; $b.Padding = New-Object Windows.Forms.Padding(12, 0, 0, 0)
    $b.Font = New-Object Drawing.Font("Segoe UI", 11); $b.FlatStyle = 'Flat'; $b.ForeColor = $ink; $b.BackColor = [Drawing.Color]::FromArgb(15, 30, 38)
    $b.FlatAppearance.BorderColor = $line; $b.FlatAppearance.MouseOverBackColor = [Drawing.Color]::FromArgb(20, 62, 72)
    $b.SetBounds(20, $y, 400, 74); $y += 84
    $b.add_Click({ $form = $this.FindForm()
      try { if ($form.Controls["keep"].Checked) { [IO.File]::WriteAllText($startFile, [string]$this.Tag) } elseif (Test-Path $startFile) { Remove-Item -LiteralPath $startFile } } catch {}
      $script:startPick = [string]$this.Tag; $form.Close() })
    $f.Controls.Add($b)
    if ($r[0] -eq $saved) { $f.ActiveControl = $b }
  }
  $c = New-Object Windows.Forms.CheckBox
  $c.Name = "keep"; $c.Text = "Remember this, do not ask again"; $c.Checked = [bool]$saved; $c.ForeColor = $soft; $c.Font = New-Object Drawing.Font("Segoe UI", 10); $c.SetBounds(22, 402, 398, 26); $f.Controls.Add($c)
  $n = New-Object Windows.Forms.Label
  $n.Text = "Change it later: M icon by the clock, Startup choice."; $n.ForeColor = $soft; $n.Font = New-Object Drawing.Font("Segoe UI", 9); $n.SetBounds(20, 432, 400, 22); $f.Controls.Add($n)
  $f.add_KeyDown({ if ($_.KeyCode -eq 'Escape') { $this.Close() } })
  return $f
}
