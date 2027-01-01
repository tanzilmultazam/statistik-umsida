# Meringkas data/jurnal.js (terkunci) menjadi data/ringkas-jurnal.js (publik) untuk halaman Kesiapan jurnal.
# Isinya hanya jumlah per jurnal: negara dan institusi penulis dalam empat tahun terbit terakhir, serta sitasi per tahun.
$ErrorActionPreference = 'Stop'
$akar = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
$t = [IO.File]::ReadAllText((Join-Path $akar 'data/jurnal.js'), $utf8).Trim()
$t = $t.Substring($t.IndexOf('{')).TrimEnd(';')
if ($PSVersionTable.PSVersion.Major -ge 6) { $d = $t | ConvertFrom-Json -AsHashtable }
else { Add-Type -AssemblyName System.Web.Extensions; $js = New-Object Web.Script.Serialization.JavaScriptSerializer; $js.MaxJsonLength = [int]::MaxValue; $d = $js.DeserializeObject($t) }
if ($d['waktu'] -is [datetime]) { $kini = $d['waktu'].Year } else { $kini = [int]([string]$d['waktu']).Substring(0, 4) }
$j = @{}
foreach ($w in $d['karya']) {
    if ($w[9] -lt 0 -or $d['tipe'][$w[4]] -eq 'paratext') { continue }
    $id = $d['sumber'][$w[9]][0]
    if (-not $j.ContainsKey($id)) { $j[$id] = @{ neg = @{}; ins = @{}; ums = 0; sit = @{} } }
    $x = $j[$id]
    for ($i = 0; $i + 1 -lt $w[7].Count; $i += 2) { $x.sit["$($w[7][$i])"] = [int]$x.sit["$($w[7][$i])"] + $w[7][$i + 1] }
    if ($w[3] -ge $kini - 3 -and $w[3] -le $kini) { foreach ($n in $w[17]) { $x.neg[$n] = 1 }; foreach ($n in $w[18]) { $x.ins[$n] = 1 }; if ($w[14] -gt 0) { $x.ums = 1 } }
}
if (-not $j.Count) { throw 'data/jurnal.js kosong. Ringkasan lama tidak diubah.' }
$baris = foreach ($id in ($j.Keys | Sort-Object)) {
    $x = $j[$id]; $s = @($x.sit.Keys | Sort-Object | ForEach-Object { "[$_,$($x.sit[$_])]" }) -join ','
    "`"$id`":{`"negara`":$($x.neg.Count),`"lembaga`":$($x.ins.Count + $x.ums),`"sitasi`":[$s]}"
}
[IO.File]::WriteAllText((Join-Path $akar 'data/ringkas-jurnal.js'), "window.DATA_RINGKAS={`"jurnal`":{`n" + ($baris -join ",`n") + "`n}};`n", $utf8)
Write-Output "  ringkas-jurnal.js: $($j.Count) jurnal" | Out-Host
