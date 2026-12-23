# Can the phone reach the live data (Node.js, TCP port 47801), or does Windows Firewall stop it?
# shard-watch.ps1 loads this for the check on Tools. "Let only this phone in" there runs it again with -FwFix and the phone's address, as
# administrator: Windows asks you first. The fix lets in that one address on that one port, on private networks, and takes the private
# network out of the rules that block Node.js (a block always beats an allow). Everything else stays closed.
# A phone on your ZeroTier network gets a rule of its own: Windows counts ZeroTier as public, so that rule only holds for this PC's ZeroTier
# address, and a public Wi-Fi stays closed.
param([switch]$FwFix, [string]$FwNode = "", [int]$FwPort = 47801, [string]$FwPhone = "")
function Test-HomeIp([string]$ip) { if ($ip -notmatch '^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\z') { return $false }; $a = @($ip -split "\." | ForEach-Object { [int]$_ }); if ($a | Where-Object { $_ -gt 255 }) { return $false }; $a[0] -eq 10 -or ($a[0] -eq 192 -and $a[1] -eq 168) -or ($a[0] -eq 172 -and $a[1] -ge 16 -and $a[1] -le 31) }
function Get-NodeRules($fw, [string]$node) { foreach ($r in $fw.Rules) { if ($r.Direction -eq 1 -and $r.Enabled -and (($r.ApplicationName -and [Environment]::ExpandEnvironmentVariables($r.ApplicationName) -eq $node) -or (-not $r.ApplicationName -and [string]$r.LocalPorts -match "\d"))) { $r } } }
function Test-FwPort($r, [int]$port) { if ($r.Protocol -notin 6, 256) { return $false }; $p = [string]$r.LocalPorts; if (-not $p -or $p -eq "*") { return $true }; foreach ($x in $p -split ",") { $a = $x.Trim() -split "-"; if ($a[0] -match '^\d+$' -and $port -ge [int]$a[0] -and $port -le [int]$a[-1]) { return $true } }; $false }
$FwZt = "MyVers phone access (ZeroTier)"
function Get-ZtPath([string]$phone) {   # the ZeroTier adapter this address belongs to: this PC's address there and the kind of network, or nothing
  foreach ($a in @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.InterfaceAlias -like "ZeroTier*" -and $_.PrefixLength -ge 16 -and $_.PrefixLength -le 30 })) {
    $bits = { param($x) -join ($x -split "\." | ForEach-Object { [Convert]::ToString([int]$_, 2).PadLeft(8, "0") }) }
    if ((& $bits $phone).Substring(0, $a.PrefixLength) -eq (& $bits $a.IPAddress).Substring(0, $a.PrefixLength) -and $phone -ne $a.IPAddress) {
      $c = [string](Get-NetConnectionProfile -InterfaceAlias $a.InterfaceAlias -ErrorAction SilentlyContinue).NetworkCategory
      return @{ local = [string]$a.IPAddress; bit = $(if ($c -eq "Private") { 2 } elseif ($c -like "Domain*") { 1 } else { 4 }) }
    }
  }
}
function Get-ZtPhone($fw, [string]$node, [int]$port) {   # the ZeroTier phone that is let in, or "" (also when a rule blocks it after all)
  $z = @(Get-NodeRules $fw $node | Where-Object { $_.Name -eq $FwZt -and $_.Action -eq 1 }) | Select-Object -First 1; if (-not $z) { return "" }
  if (Get-NodeRules $fw $node | Where-Object { $_.Action -eq 0 -and ($_.Profiles -band $z.Profiles) -and (Test-FwPort $_ $port) }) { return "" }
  [string]$z.RemoteAddresses -replace "/(32|255\.255\.255\.255)$", ""
}
function Find-Phones {   # other devices on the home network and ZeroTier, with the names they give; asks each address once
  $own = @(Get-NetIPAddress -AddressFamily IPv4 | Where-Object { (Test-HomeIp $_.IPAddress) -and $_.AddressState -eq "Preferred" })
  foreach ($a in $own) { $b = $a.IPAddress -replace "\d+$", ""; 1..254 | ForEach-Object { [void](New-Object Net.NetworkInformation.Ping).SendPingAsync("$b$_", 900) } }
  Start-Sleep -Milliseconds 1400
  $l = @(foreach ($a in $own) { Get-NetNeighbor -InterfaceIndex $a.InterfaceIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.State -notin "Unreachable", "Incomplete", "Permanent" -and (Test-HomeIp $_.IPAddress) -and $_.IPAddress -notmatch "\.(0|255)$" -and $_.LinkLayerAddress -notmatch "^(FF|00-00-00)" } | ForEach-Object { @{ ip = $_.IPAddress; net = $(if ($a.InterfaceAlias -like "ZeroTier*") { "ZeroTier" } else { $a.InterfaceAlias }); ask = [Net.Dns]::GetHostEntryAsync($_.IPAddress) } } })
  $end = (Get-Date).AddMilliseconds(1500); while ((Get-Date) -lt $end -and ($l | Where-Object { -not $_.ask.IsCompleted })) { Start-Sleep -Milliseconds 100 }
  $l | ForEach-Object { $n = ""; if ($_.ask.Status -eq "RanToCompletion") { $n = $_.ask.Result.HostName -replace "\..*$", "" }; if ($n -match "^\d+$") { $n = "" }; @{ ip = $_.ip; net = $_.net; name = $n } }
}
function Get-PhoneFirewall([string]$node, [int]$port) {   # state: "only" (ip: the addresses let in), "open" (more than single addresses), "blocked" (a rule stops it), "closed" (nothing lets it in), "public" (this network counts as public) or "" (not known)
  $o = @{ state = ""; ip = ""; zt = "" }
  try {
    $fw = New-Object -ComObject HNetCfg.FwPolicy2; $o.zt = Get-ZtPhone $fw $node $port; if (-not $fw.FirewallEnabled(2)) { $o.state = "open"; return $o }
    $l = @(Get-NodeRules $fw $node | Where-Object { ($_.Profiles -band 2) -and $_.Name -ne $FwZt -and (Test-FwPort $_ $port) }); $allow = @($l | Where-Object { $_.Action -eq 1 })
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
  $fw = New-Object -ComObject HNetCfg.FwPolicy2; $zt = Get-ZtPath $FwPhone; $bit = if ($zt) { $zt.bit } else { 2 }
  if ($fw.DefaultInboundAction($bit) -ne 0) { exit 1 }   # without "block unless allowed", taking a block away would open more than this port
  foreach ($r in @(Get-NodeRules $fw $FwNode | Where-Object { $_.Action -eq 0 -and ($_.Profiles -band $bit) -and (Test-FwPort $_ $FwPort) })) {
    $rest = $r.Profiles -band 7 -band (-bnot $bit); if ($rest) { $r.Profiles = $rest } else { $r.Enabled = $false }
  }
  $mine = @(Get-NodeRules $fw $FwNode | Where-Object { $_.Action -eq 1 -and $_.Protocol -eq 6 -and [string]$_.LocalPorts -eq "$FwPort" })
  if ($zt) { $mine = @($mine | Where-Object { $_.Name -eq $FwZt }) } else { $mine = @($mine | Where-Object { $_.Name -ne $FwZt -and ($_.Profiles -band 2) }) }
  foreach ($r in $mine) { $r.Profiles = $bit; $r.RemoteAddresses = $FwPhone; if ($zt) { $r.LocalAddresses = $zt.local } }   # also rules you made yourself for just this port
  if (-not $mine) {
    $n = New-Object -ComObject HNetCfg.FWRule; $n.Name = $(if ($zt) { $FwZt } else { "MyVers phone access" }); $n.Description = "Lets your phone read the live game data in the MyVers app"; $n.ApplicationName = $FwNode
    $n.Protocol = 6; $n.LocalPorts = "$FwPort"; $n.RemoteAddresses = $FwPhone; if ($zt) { $n.LocalAddresses = $zt.local }; $n.Direction = 1; $n.Profiles = $bit; $n.Action = 1; $n.Enabled = $true; $fw.Rules.Add($n)
  }
}
