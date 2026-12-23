# Does the phone reach this PC at all? Watches TCP port 47801 (MyVers phone access) for a short while with Windows' own Packet Monitor, which
# also sees what the firewall then stops, and writes who knocked to tools/telemetry/phone-watch.txt. Needs administrator: Windows asks you.
# It changes no setting and opens nothing. Tap Connect on the phone while it runs.
param([int]$Seconds = 75, [switch]$Go)
$out = Join-Path $PSScriptRoot "telemetry\phone-watch.txt"
if (-not $Go) {
  Remove-Item -LiteralPath $out -ErrorAction SilentlyContinue
  try { Start-Process powershell.exe -Verb RunAs -Wait -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Go -Seconds $Seconds" } catch { "Windows did not get your Yes, so nothing was watched."; return }
  if (Test-Path -LiteralPath $out) { Get-Content -LiteralPath $out -TotalCount 25 }; return
}
$Seconds = [Math]::Max(10, [Math]::Min(300, $Seconds)); $dir = Join-Path $env:TEMP ("myvers-watch-" + [guid]::NewGuid().ToString("N")); [void](New-Item -ItemType Directory $dir); $r = @()
try {
  if ((pktmon filter list | Out-String) -match "(?m)^\s*\d+\s") { throw "Packet Monitor already has filters of yours. Remove them first with: pktmon filter remove" }
  $r += pktmon filter add MyVers -t TCP -p 47801 | Out-String; $r += pktmon start --capture --pkt-size 80 --file-size 32 --file-name "$dir\w.etl" | Out-String; $started = $LASTEXITCODE -eq 0
  if (-not $started) { throw "Packet Monitor did not start: $($r -join ' ')" }
  for ($i = $Seconds; $i -gt 0; $i--) { Write-Host -NoNewline "`rTap Connect in MyVers on your phone now. Watching for $i more seconds.  "; Start-Sleep 1 }
  [void](pktmon stop); $started = $false; [void](pktmon etl2txt "$dir\w.etl" -o "$dir\w.txt")
  $raw = @(Get-Content -LiteralPath "$dir\w.txt" -ErrorAction Stop); $me = @(Get-NetIPAddress -AddressFamily IPv4 | ForEach-Object IPAddress)
  $who = @{}; foreach ($l in $raw) { if ($l -match "(\d+\.\d+\.\d+\.\d+)\.(\d+) > (\d+\.\d+\.\d+\.\d+)\.47801: Flags \[(\S+?)\]" -and $me -notcontains $Matches[1]) { $k = "$($Matches[1]) to $($Matches[3])  flags $($Matches[4])"; $who[$k] = 1 + $who[$k] } }
  $sum = @("Watched port 47801 for $Seconds seconds, until $(Get-Date -Format s)."); if ($who.Count) { $sum += "Seen (S = a first knock; each packet can be counted at several points in Windows):"; $sum += $who.Keys | Sort-Object | ForEach-Object { "  $_  x$($who[$_])" } } else { $sum += "Nothing arrived from another device." }
  $sum += "Drop lines: " + @($raw -match "Drop").Count; $sum += ""; $sum += "First packets:"; $sum += $raw | Where-Object { $_ -match "47801|Drop" } | Select-Object -First 200
  $sum | Set-Content -LiteralPath $out -Encoding utf8
} catch { "Could not watch: $($_.Exception.Message)" | Set-Content -LiteralPath $out -Encoding utf8 } finally {
  if ($started) { [void](pktmon stop) }; if ($r) { [void](pktmon filter remove) }; Remove-Item -LiteralPath $dir -Recurse -Force -ErrorAction SilentlyContinue
}
