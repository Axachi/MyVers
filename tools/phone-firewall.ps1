# Can the phone reach the live data (Node.js, TCP port 47801), or does Windows Firewall stop it?
# shard-watch.ps1 loads this for the check on Tools. "Let only this phone in" there runs it again with -FwFix and the phone's address, as
# administrator: Windows asks you first. The fix lets in that one address on that one port, on private networks, and makes an
# exception for that port in the rules that block Node.js (a block always beats an allow). Everything else stays closed.
# ZeroTier is optional and needs this only once: with "zerotier" as the phone, every device on your own ZeroTier network may knock. Windows
# counts ZeroTier as public, so that rule only holds for this PC's ZeroTier address, and a public Wi-Fi stays closed. Each phone must still
# pair with a number typed on this PC.
# -FwClose takes an address out again (Remove on Tools), or the whole ZeroTier rule. It only ever closes: no block is lifted, nothing is let in.
param([switch]$FwFix, [switch]$FwClose, [string]$FwNode = "", [int]$FwPort = 47801, [string]$FwPhone = "")
function Test-HomeIp([string]$ip) { if ($ip -notmatch '^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\z') { return $false }; $a = @($ip -split "\." | ForEach-Object { [int]$_ }); if ($a | Where-Object { $_ -gt 255 }) { return $false }; $a[0] -eq 10 -or ($a[0] -eq 192 -and $a[1] -eq 168) -or ($a[0] -eq 172 -and $a[1] -ge 16 -and $a[1] -le 31) }
function Get-NodeRules($fw, [string]$node) { foreach ($r in $fw.Rules) { if ($r.Direction -eq 1 -and $r.Enabled -and (($r.ApplicationName -and [Environment]::ExpandEnvironmentVariables($r.ApplicationName) -eq $node) -or (-not $r.ApplicationName -and [string]$r.LocalPorts -match "\d"))) { $r } } }
function Test-FwPort($r, [int]$port) { if ($r.Protocol -notin 6, 256) { return $false }; $p = [string]$r.LocalPorts; if (-not $p -or $p -eq "*") { return $true }; foreach ($x in $p -split ",") { $a = $x.Trim() -split "-"; if ($a[0] -match '^\d+$' -and $port -ge [int]$a[0] -and $port -le [int]$a[-1]) { return $true } }; $false }
function Get-PortsWithout([string]$list, [int]$port) {   # a rule's ports with one taken out: "*" and 47801 give "1-47800,47802-65535"
  if (-not $list -or $list -eq "*") { $list = "1-65535" }
  @(foreach ($x in $list -split ",") { $a = $x.Trim() -split "-"; if ($a[0] -notmatch '^\d+$' -or $port -lt [int]$a[0] -or $port -gt [int]$a[-1]) { $x.Trim(); continue }
    foreach ($s in @(@([int]$a[0], ($port - 1)), @(($port + 1), [int]$a[-1]))) { if ($s[0] -lt $s[1]) { "$($s[0])-$($s[1])" } elseif ($s[0] -eq $s[1]) { "$($s[0])" } } }) -join ","
}
$FwZt = "MyVers phone access (ZeroTier)"
function Get-ZtPath([string]$phone) {   # this PC's address on ZeroTier and that network (all of it for "zerotier"), or nothing when the phone's address is not on it
  $bits = { param($x) -join ($x -split "\." | ForEach-Object { [Convert]::ToString([int]$_, 2).PadLeft(8, "0") }) }
  foreach ($c in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ($c.Name -notlike "ZeroTier*" -or $c.OperationalStatus -ne "Up") { continue }
    foreach ($a in $c.GetIPProperties().UnicastAddresses) {
      $me = [string]$a.Address; $len = $a.PrefixLength; if (-not (Test-HomeIp $me) -or $len -lt 16 -or $len -gt 30) { continue }
      $net = (& $bits $me).Substring(0, $len); if ($phone -ne "zerotier" -and ($phone -eq $me -or (& $bits $phone).Substring(0, $len) -ne $net)) { continue }
      $b = $net.PadRight(32, "0"); return @{ local = $me; name = $c.Name; net = "$((0, 8, 16, 24 | ForEach-Object { [Convert]::ToInt32($b.Substring($_, 8), 2) }) -join '.')/$len" }
    }
  }
}
function Get-ZtPhone($fw, [string]$node, [int]$port, [string]$me) {   # who ZeroTier lets in: "all" (your ZeroTier network), one phone's address, or "" (also when a rule blocks it after all, or this PC's ZeroTier address has changed)
  $z = @(Get-NodeRules $fw $node | Where-Object { $_.Name -eq $FwZt -and $_.Action -eq 1 }) | Select-Object -First 1; if (-not $z -or ([string]$z.LocalAddresses -replace "/.*$", "") -ne $me) { return "" }
  if (Get-NodeRules $fw $node | Where-Object { $_.Action -eq 0 -and ($_.Profiles -band $z.Profiles) -and (Test-FwPort $_ $port) }) { return "" }
  $who = [string]$z.RemoteAddresses -replace "/(32|255\.255\.255\.255)$", ""; if (Test-HomeIp $who) { $who } else { "all" }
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
  $o = @{ state = ""; ip = ""; zt = ""; ztpc = ""; ztrule = $false }
  try {
    $fw = New-Object -ComObject HNetCfg.FwPolicy2; $o.ztrule = [bool](Get-NodeRules $fw $node | Where-Object { $_.Name -eq $FwZt }); $z = Get-ZtPath "zerotier"; if ($z) { $o.ztpc = $z.local; $o.zt = Get-ZtPhone $fw $node $port $z.local }; if (-not $fw.FirewallEnabled(2)) { $o.state = "open"; return $o }
    $l = @(Get-NodeRules $fw $node | Where-Object { ($_.Profiles -band 2) -and $_.Name -ne $FwZt -and (Test-FwPort $_ $port) }); $allow = @($l | Where-Object { $_.Action -eq 1 })
    if ($l | Where-Object { $_.Action -eq 0 }) { $o.state = "blocked"; return $o }
    if (-not $allow) { $o.state = "closed"; return $o }
    if (-not ($fw.CurrentProfileTypes -band 2)) { $o.state = "public"; return $o }
    $ips = @($allow | ForEach-Object { [string]$_.RemoteAddresses -split "," } | ForEach-Object { $_ -replace "/(32|255\.255\.255\.255)$", "" } | Select-Object -Unique)
    if ($ips | Where-Object { -not (Test-HomeIp $_) }) { $o.state = "open" } else { $o.state = "only"; $o.ip = $ips -join ", " }
  } catch { }
  $o
}
if ($FwClose) {
  if (-not ($FwPhone -eq "zerotier" -or (Test-HomeIp $FwPhone))) { exit 1 }
  $fw = New-Object -ComObject HNetCfg.FwPolicy2
  foreach ($r in @(Get-NodeRules $fw $FwNode | Where-Object { $_.Action -eq 1 -and $_.Protocol -eq 6 -and [string]$_.LocalPorts -eq "$FwPort" })) {
    if ($FwPhone -eq "zerotier") { if ($r.Name -ne $FwZt) { continue }; $keep = @() }
    else { $all = @([string]$r.RemoteAddresses -split ","); $keep = @($all | Where-Object { ($_ -replace "/(32|255\.255\.255\.255)$", "") -ne $FwPhone }); if ($keep.Count -eq $all.Count) { continue } }
    if ($keep) { $r.RemoteAddresses = $keep -join "," } elseif ($r.Name -in $FwZt, "MyVers phone access") { $fw.Rules.Remove($r.Name) } else { $r.Enabled = $false }   # a rule you made yourself is switched off, not deleted
  }
  exit 0
}
if ($FwFix) {
  if (-not (Test-Path -LiteralPath $FwNode -PathType Leaf) -or (Split-Path $FwNode -Leaf) -ne "node.exe" -or -not ($FwPhone -eq "zerotier" -or (Test-HomeIp $FwPhone))) { exit 1 }
  $fw = New-Object -ComObject HNetCfg.FwPolicy2; $zt = Get-ZtPath $FwPhone; $bit = 2; if ($FwPhone -eq "zerotier") { if (-not $zt) { exit 1 }; $FwPhone = $zt.net }
  if ($zt) { $c = [string](Get-NetConnectionProfile -InterfaceAlias $zt.name -ErrorAction SilentlyContinue).NetworkCategory; $bit = if ($c -eq "Private") { 2 } elseif ($c -like "Domain*") { 1 } else { 4 } }
  if ($fw.DefaultInboundAction($bit) -ne 0) { exit 1 }   # without "block unless allowed", taking a block away would open more than this port
  foreach ($r in @(Get-NodeRules $fw $FwNode | Where-Object { $_.Action -eq 0 -and ($_.Profiles -band $bit) -and (Test-FwPort $_ $FwPort) })) {
    if ($r.Protocol -eq 6) { $ports = Get-PortsWithout ([string]$r.LocalPorts) $FwPort; if ($ports) { $r.LocalPorts = $ports; continue } }   # the block stays on for every other port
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
