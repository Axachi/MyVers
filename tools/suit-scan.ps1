# The "Scan my armor" button on the On foot page: starts tools/suit-scan.py and tells the page how far it is.
# Loaded by shard-watch.ps1. Needs Python and the cutout model in tools/cutout (see suit-scan.py); without them the button stays away.
$suitDir = Join-Path $PSScriptRoot "..\myvers\models\suits"
$suitRun = $null
$suitPy = Get-Command python -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
function Get-SuitScan {
  $s = @{ ok = $true; can = [bool]($suitPy -and (Test-Path (Join-Path $PSScriptRoot "cutout\isnet-general-use.onnx"))); state = ""; why = ""; left = 0; done = 0 }
  if (-not $script:suitRun) { return $s }
  $over = $script:suitRun.HasExited; $f = Join-Path $suitDir "status.json"; $j = $null
  try { $j = [IO.File]::ReadAllText($f) | ConvertFrom-Json } catch {}
  if ($j -and $j.pid -eq $script:suitRun.Id) { $s.state = $j.state; if ($j.why) { $s.why = $j.why }; if ($j.left) { $s.left = $j.left }; if ($j.done) { $s.done = $j.done } } elseif (-not $over) { $s.state = "start" }
  if ($over -and $s.state -notin "done", "failed") { $s.state = "failed"; $s.why = "error" }
  $s
}
function Invoke-SuitScan($q) {
  $busy = $script:suitRun -and -not $script:suitRun.HasExited
  switch ($q["do"]) {
    "start" {
      if ($busy) { return "" }
      if (-not (Get-SuitScan).can) { return "nomodel" }
      $wear = [string]$q["wear"]; if ($wear -notmatch '^[A-Za-z0-9_~-]{4,500}$') { return "error" }
      $script:suitRun = Start-Process $suitPy.Source -ArgumentList "`"$(Join-Path $PSScriptRoot 'suit-scan.py')`" --wear `"$wear`" --helmet $([int]($q['helmet'] -eq '1'))" -WindowStyle Hidden -PassThru; [void]$script:suitRun.Handle
    }
    "stop" { if ($busy) { $script:suitRun.Kill(); [void]$script:suitRun.WaitForExit(2000) }; $script:suitRun = $null }
    "remove" {
      $id = [string]$q["id"]; if ($busy -or $id -notmatch '^[a-z0-9-]{3,80}$') { return "error" }
      $f = Join-Path $suitDir "index.json"; $l = @(([IO.File]::ReadAllText($f) | ConvertFrom-Json) | Where-Object { $_.id -ne $id })
      [IO.File]::WriteAllText($f, $(if ($l.Count) { ConvertTo-Json $l -Depth 5 } else { "[]" }))
      foreach ($n in "$id.webp", "$id-move.webp") { $p = Join-Path $suitDir $n; if (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Confirm:$false } }
      $script:suitRun = $null
    }
  }
  ""
}
