# Can the phone reach the live data (Node.js, TCP port 47801), or does Windows Firewall stop it?
# shard-watch.ps1 loads this for the check on Tools. "Let only this phone in" there runs it again with -FwFix and the phone's address, as
# administrator: Windows asks you first. The fix lets in that one address on that one port, on private networks, and takes the private
# network out of the rules that block Node.js (a block always beats an allow). Everything else stays closed.
param([switch]$FwFix, [string]$FwNode = "", [int]$FwPort = 47801, [string]$FwPhone = "")
function Test-HomeIp([string]$ip) { if ($ip -notmatch '^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\z') { return $false }; $a = @($ip -split "\." | ForEach-Object { [int]$_ }); if ($a | Where-Object { $_ -gt 255 }) { return $false }; $a[0] -eq 10 -or ($a[0] -eq 192 -and $a[1] -eq 168) -or ($a[0] -eq 172 -and $a[1] -ge 16 -and $a[1] -le 31) }
function Get-NodeRules($fw, [string]$node) { foreach ($r in $fw.Rules) { if ($r.Direction -eq 1 -and $r.Enabled -and (($r.ApplicationName -and [Environment]::ExpandEnvironmentVariables($r.ApplicationName) -eq $node) -or (-not $r.ApplicationName -and [string]$r.LocalPorts -match "\d"))) { $r } } }
function Test-FwPort($r, [int]$port) { if ($r.Protocol -notin 6, 256) { return $false }; $p = [string]$r.LocalPorts; if (-not $p -or $p -eq "*") { return $true }; foreach ($x in $p -split ",") { $a = $x.Trim() -split "-"; if ($a[0] -match '^\d+$' -and $port -ge [int]$a[0] -and $port -le [int]$a[-1]) { return $true } }; $false }
function Get-PhoneFirewall([string]$node, [int]$port) {   # state: "only" (ip: the addresses let in), "open" (more than single addresses), "blocked" (a rule stops it), "closed" (nothing lets it in), "public" (this network counts as public) or "" (not known)
  $o = @{ state = ""; ip = "" }
  try {
    $fw = New-Object -ComObject HNetCfg.FwPolicy2; if (-not $fw.FirewallEnabled(2)) { $o.state = "open"; return $o }
    $l = @(Get-NodeRules $fw $node | Where-Object { ($_.Profiles -band 2) -and (Test-FwPort $_ $port) }); $allow = @($l | Where-Object { $_.Action -eq 1 })
    if ($l | Where-Object { $_.Action -eq 0 }) { $o.state = "blocked"; return $o }
    if (-not $allow) { $o.state = "closed"; return $o }
    if (-not ($fw.CurrentProfileTypes -band 2)) { $o.state = "public"; return $o }
    $ips = @($allow | ForEach-Object { [string]$_.RemoteAddresses -split "," } | ForEach-Object { $_ -replace "/(32|255\.255\.255\.255)$", "" } | Select-Object -Unique)
    if ($ips | Where-Object { -not (Test-HomeIp $_) }) { $o.state = "open" } else { $o.state = "only"; $o.ip = $ips -join ", " }
  } catch { }
  $o
}
if ($FwFix) {
  if (-not (Test-Path -LiteralPath $FwNode -PathType Leaf) -or (Split-Path $FwNode -Leaf) -ne "node.exe" -or -not (Test-HomeIp $FwPhone)) { exit 1 }
  $fw = New-Object -ComObject HNetCfg.FwPolicy2
  foreach ($r in @(Get-NodeRules $fw $FwNode | Where-Object { $_.Action -eq 0 -and ($_.Profiles -band 2) -and (Test-FwPort $_ $FwPort) })) {
    if ($r.Profiles -eq 0x7fffffff) { $r.Profiles = 5 } elseif ($r.Profiles -band 5) { $r.Profiles = $r.Profiles -band 5 } else { $r.Enabled = $false }
  }
  $done = $false   # rules for just this port (also ones you made yourself) now let in only the phone
  foreach ($r in @(Get-NodeRules $fw $FwNode | Where-Object { $_.Action -eq 1 -and ($_.Profiles -band 2) -and $_.Protocol -eq 6 -and [string]$_.LocalPorts -eq "$FwPort" })) { $r.Profiles = 2; $r.RemoteAddresses = $FwPhone; $done = $true }
  if (-not $done) {
    $n = New-Object -ComObject HNetCfg.FWRule; $n.Name = "MyVers phone access"; $n.Description = "Lets your phone read the live game data in the MyVers app"; $n.ApplicationName = $FwNode
    $n.Protocol = 6; $n.LocalPorts = "$FwPort"; $n.RemoteAddresses = $FwPhone; $n.Direction = 1; $n.Profiles = 2; $n.Action = 1; $n.Enabled = $true; $fw.Rules.Add($n)
  }
}
