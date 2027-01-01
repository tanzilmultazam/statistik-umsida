# Mengambil data OpenAlex dan menulis data/jurnal.js serta data/publikasi.js.
# Berjalan di Windows PowerShell 5.1 dan PowerShell 7 (Windows/Linux).
# Kunci API (opsional): variabel lingkungan OPENALEX_API_KEY atau berkas konfigurasi/kunci-api.txt
# -CacheDir menyimpan respons mentah agar proses dapat diulang tanpa memakai kuota.
param([string]$CacheDir = '')

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
try { Add-Type -AssemblyName System.Web } catch { }

$akar = Split-Path -Parent $PSScriptRoot
$dirData = Join-Path $akar 'data'
if (-not (Test-Path $dirData)) { New-Item -ItemType Directory $dirData | Out-Null }
if ($CacheDir -and -not (Test-Path $CacheDir)) { New-Item -ItemType Directory $CacheDir | Out-Null }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$inv = [Globalization.CultureInfo]::InvariantCulture

$cfg = [IO.File]::ReadAllText((Join-Path $akar 'konfigurasi/jurnal.json'), $utf8) | ConvertFrom-Json
$kunci = $env:OPENALEX_API_KEY
$berkasKunci = Join-Path $akar 'konfigurasi/kunci-api.txt'
if (-not $kunci -and (Test-Path $berkasKunci)) { $kunci = [IO.File]::ReadAllText($berkasKunci).Trim() }

function Get-OpenAlex([string]$jalur) {
    $cache = ''
    if ($CacheDir) {
        $sha = [Security.Cryptography.SHA1]::Create()
        $nama = [BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($jalur))).Replace('-', '')
        $cache = Join-Path $CacheDir "$nama.json"
        if (Test-Path $cache) { return ([IO.File]::ReadAllText($cache, $utf8) | ConvertFrom-Json) }
    }
    $url = "https://api.openalex.org/$jalur"
    if ($kunci) { $url += "&api_key=$kunci" }
    for ($coba = 1; ; $coba++) {
        try {
            $req = [Net.HttpWebRequest]::Create($url)
            $req.AutomaticDecompression = [Net.DecompressionMethods]::GZip -bor [Net.DecompressionMethods]::Deflate
            $req.UserAgent = 'statistik-publikasi/1.0'
            $req.Timeout = 90000
            $res = $req.GetResponse()
            try {
                $sr = New-Object IO.StreamReader($res.GetResponseStream(), $utf8)
                $teks = $sr.ReadToEnd()
            } finally { $res.Dispose() }
            $obj = $teks | ConvertFrom-Json
            if ($cache) { [IO.File]::WriteAllText($cache, $teks, $utf8) }
            return $obj
        } catch {
            # Pesan galat sengaja tidak memuat URL agar kunci API tidak ikut tercatat.
            $ex = $_.Exception
            while ($ex.InnerException -and $ex -isnot [Net.WebException]) { $ex = $ex.InnerException }
            $kode = 0
            if ($ex -is [Net.WebException] -and $ex.Response) { $kode = [int]$ex.Response.StatusCode }
            if ($coba -ge 6 -or $kode -in 400, 401, 403, 404) {
                throw "OpenAlex gagal (HTTP $kode): $($ex.Message). Bila HTTP 429, kuota harian habis; data lama tidak diubah."
            }
            Start-Sleep -Seconds ([Math]::Min(60, [Math]::Pow(2, $coba)))
        }
    }
}

function ConvertTo-Str($s) {
    if ($null -eq $s) { return 'null' }
    return '"' + [System.Web.HttpUtility]::JavaScriptStringEncode([string]$s) + '"'
}
function Get-Ekor([string]$id) { return $id.Substring($id.LastIndexOf('/') + 1) }

# Kamus: memetakan id ke nomor urut dan menyimpan barisnya sebagai JSON.
function New-Kamus { return @{ idx = @{}; baris = (New-Object Collections.Generic.List[string]) } }
function Get-Nomor($k, [string]$id, [scriptblock]$buat) {
    if ($k.idx.ContainsKey($id)) { return $k.idx[$id] }
    $n = $k.baris.Count
    $k.idx[$id] = $n
    $k.baris.Add((& $buat))
    return $n
}

$pilih = 'id,doi,title,publication_year,type,cited_by_count,counts_by_year,fwci,citation_normalized_percentile,open_access,primary_location,authorships,primary_topic,is_retracted,sustainable_development_goals'
$institusi = [string]$cfg.institusi
$asean = 'MY', 'SG', 'TH', 'PH', 'VN', 'BN', 'TL', 'KH', 'MM', 'LA'

function Get-Karya([string]$filter, [bool]$semuaPenulis, [string]$label) {
    $tipe = New-Kamus; $oa = New-Kamus; $sumber = New-Kamus; $bidang = New-Kamus
    $topik = New-Kamus; $penulis = New-Kamus; $negara = New-Kamus; $inst = New-Kamus
    $baris = New-Object Collections.Generic.List[string]
    $terlihat = New-Object 'Collections.Generic.HashSet[string]'
    $total = [int](Get-OpenAlex "works?filter=$filter&per-page=1&select=id").meta.count
    # Dipecah per tahun terbit: paging biasa dibatasi 10.000 hasil per kueri (cursor wajib memakai kunci API).
    $kini = [DateTime]::UtcNow.Year
    $potongan = @('<2021') + @(2021..$kini | ForEach-Object { "$_" }) + @(">$kini")
    $hal = 0
    foreach ($pot in $potongan) {
      for ($no = 1; ; $no++) {
        $r = Get-OpenAlex "works?filter=$filter,publication_year:$pot&per-page=100&select=$pilih&sort=publication_date&page=$no"
        if ([int]$r.meta.count -gt 10000) { throw "Potongan tahun $pot melebihi 10.000 karya; perlu dipecah lagi. Data lama tidak diubah." }
        if (@($r.results).Count -eq 0) { break }
        foreach ($w in $r.results) {
            $id = Get-Ekor $w.id
            if (-not $terlihat.Add($id)) { continue }
            $tp = [string]$w.type
            $nTipe = Get-Nomor $tipe $tp { ConvertTo-Str $tp }
            $so = [string]$w.open_access.oa_status
            $nOa = Get-Nomor $oa $so { ConvertTo-Str $so }

            $nSumber = -1
            $s = $w.primary_location.source
            if ($s -and $s.id) {
                $nSumber = Get-Nomor $sumber ([string]$s.id) {
                    $daftar = @($s.listed_in | ForEach-Object { ConvertTo-Str $_ }) -join ','
                    $doaj = 0; if ($s.is_in_doaj) { $doaj = 1 }
                    '[' + (ConvertTo-Str (Get-Ekor $s.id)) + ',' + (ConvertTo-Str $s.display_name) + ',' + (ConvertTo-Str $s.type) + ',' + $doaj + ',[' + $daftar + ']]'
                }
            }
            $nBidang = -1; $nTopik = -1
            $t = $w.primary_topic
            if ($t -and $t.id) {
                $nBidang = Get-Nomor $bidang ([string]$t.field.id) { ConvertTo-Str $t.field.display_name }
                $nTopik = Get-Nomor $topik ([string]$t.id) { ConvertTo-Str $t.display_name }
            }

            $tanda = 0
            $p = $w.citation_normalized_percentile
            if ($p) { if ($p.is_in_top_10_percent) { $tanda += 1 }; if ($p.is_in_top_1_percent) { $tanda += 2 } }
            if ($w.is_retracted) { $tanda += 4 }

            $jml = 0; $jmlUms = 0; $jmlKosong = 0; $jmlLn = 0; $jmlAsean = 0
            $dPenulis = New-Object Collections.Generic.List[int]
            $hNegara = New-Object 'Collections.Generic.HashSet[int]'
            $hInst = New-Object 'Collections.Generic.HashSet[int]'
            foreach ($a in $w.authorships) {
                $jml++
                $milik = $false; $ada = $false
                foreach ($i in $a.institutions) {
                    if (-not $i.id) { continue }
                    $ada = $true
                    if ($i.id.EndsWith($institusi)) { $milik = $true; continue }
                    [void]$hInst.Add((Get-Nomor $inst ([string]$i.id) { '[' + (ConvertTo-Str (Get-Ekor $i.id)) + ',' + (ConvertTo-Str $i.display_name) + ',' + (ConvertTo-Str $i.country_code) + ']' }))
                }
                foreach ($c in $a.countries) { if ($c) { $ada = $true; [void]$hNegara.Add((Get-Nomor $negara ([string]$c) { ConvertTo-Str $c })) } }
                # Luar negeri: negara penulis terbaca dan tidak ada Indonesia di antaranya.
                $neg = @($a.countries | Where-Object { $_ })
                if (-not $milik -and $neg.Count -and $neg -notcontains 'ID') { $jmlLn++; if (@($neg | Where-Object { $asean -contains $_ }).Count) { $jmlAsean++ } }
                if ($milik) { $jmlUms++; if ($a.author_position -eq 'first') { $tanda += 8 } }
                elseif (-not $ada) { $jmlKosong++ }
                if (($semuaPenulis -or $milik) -and $a.author.id) {
                    $dPenulis.Add((Get-Nomor $penulis ([string]$a.author.id) { '[' + (ConvertTo-Str (Get-Ekor $a.author.id)) + ',' + (ConvertTo-Str $a.author.display_name) + ']' }))
                }
            }
            $sit = @(foreach ($c in $w.counts_by_year) { if ($c.cited_by_count -gt 0) { "$($c.year),$($c.cited_by_count)" } }) -join ','
            $sdg = @(foreach ($g in $w.sustainable_development_goals) { if ($g.id) { Get-Ekor $g.id } }) -join ','
            $fw = 'null'; if ($null -ne $w.fwci) { $fw = ([double]$w.fwci).ToString('0.###', $inv) }
            $thn = 0; if ($w.publication_year) { $thn = [int]$w.publication_year }
            $doi = $null; if ($w.doi) { $doi = ([string]$w.doi).Replace('https://doi.org/', '') }

            $baris.Add('[' + (ConvertTo-Str $id) + ',' + (ConvertTo-Str $w.title) + ',' + (ConvertTo-Str $doi) + ",$thn,$nTipe,$([int]$w.cited_by_count),$fw,[$sit],$nOa,$nSumber,$nBidang,$nTopik,$tanda,$jml,$jmlUms,$jmlKosong,[" + ($dPenulis -join ',') + '],[' + (@($hNegara) -join ',') + '],[' + (@($hInst) -join ',') + "],[$sdg],$jmlLn,$jmlAsean]")
        }
        $hal++
        if ($hal % 10 -eq 0) { Write-Output "  ${label}: $($baris.Count) / $total" | Out-Host }
        if ($no * 100 -ge [int]$r.meta.count) { break }
      }
    }
    # Pagar pengaman: jangan menimpa data baik dengan hasil yang terpotong.
    if ($total -eq 0 -or $baris.Count -lt 0.98 * $total) { throw "Data $label tidak lengkap: $($baris.Count) dari $total. Data lama tidak diubah." }
    Write-Output "  ${label}: selesai, $($baris.Count) karya" | Out-Host
    $bagian = New-Object Collections.Generic.List[string]
    foreach ($x in @(@('tipe', $tipe), @('oa', $oa), @('sumber', $sumber), @('bidang', $bidang), @('topik', $topik), @('penulis', $penulis), @('negara', $negara), @('institusi', $inst))) {
        $bagian.Add('"' + $x[0] + '":[' + ($x[1].baris -join ',') + ']')
    }
    $bagian.Add('"karya":[' + "`n" + ($baris -join ",`n") + "`n]")
    return ($bagian -join ",`n")
}

function Write-Data([string]$nama, [string]$var, [string]$isi) {
    $tuju = Join-Path $dirData $nama
    [IO.File]::WriteAllText("$tuju.tmp", "window.$var={$isi};`n", $utf8)
    Move-Item -Force "$tuju.tmp" $tuju
    Write-Output ("  {0}: {1:N1} MB" -f $nama, ((Get-Item $tuju).Length / 1MB)) | Out-Host
}

$waktu = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", $inv)

Write-Output 'Mencari sumber terbitan UMSIDA...' | Out-Host
$r = Get-OpenAlex ('sources?filter=host_organization:' + ($cfg.penerbit -join '|') + '&per-page=100')
$sumberOA = @($r.results)
if ($cfg.sumber_tambahan.Count -gt 0) {
    $sumberOA += @((Get-OpenAlex ('sources?filter=ids.openalex:' + ($cfg.sumber_tambahan -join '|') + '&per-page=100')).results)
}
$sumberOA = @($sumberOA | Where-Object { $cfg.sumber_dikecualikan -notcontains (Get-Ekor $_.id) })
if ($sumberOA.Count -eq 0) { throw 'Tidak ada sumber terbitan ditemukan. Data lama tidak diubah.' }
$profil = @(foreach ($s in $sumberOA) {
    $issn = @($s.issn | Where-Object { $_ } | ForEach-Object { ConvertTo-Str $_ }) -join ','
    $doaj = 0; if ($s.is_in_doaj) { $doaj = 1 }
    '{"id":' + (ConvertTo-Str (Get-Ekor $s.id)) + ',"nama":' + (ConvertTo-Str $s.display_name) + ",`"issn`":[$issn],`"doaj`":$doaj,`"url`":" + (ConvertTo-Str $s.homepage_url) + '}'
}) -join ",`n"

Write-Output 'Mengambil artikel jurnal UMSIDA...' | Out-Host
$idSumber = @($sumberOA | ForEach-Object { Get-Ekor $_.id }) -join '|'
$isiJurnal = Get-Karya "primary_location.source.id:$idSumber" $true 'jurnal'
Write-Output 'Mengambil publikasi sivitas UMSIDA...' | Out-Host
$isiPub = Get-Karya "authorships.institutions.id:$institusi" $false 'publikasi'

$daftarId = @($sumberOA | ForEach-Object { ConvertTo-Str (Get-Ekor $_.id) }) -join ','
$katalog = $cfg.jurnal | ConvertTo-Json -Depth 5 -Compress
Write-Data 'jurnal.js' 'DATA_JURNAL' ("`"waktu`":`"$waktu`",`"katalog`":$katalog,`"profil`":[`n$profil`n],`n$isiJurnal")
Write-Data 'publikasi.js' 'DATA_PUBLIKASI' ("`"waktu`":`"$waktu`",`"terbitanUmsida`":[$daftarId],`n$isiPub")
& (Join-Path $PSScriptRoot 'ringkas-jurnal.ps1')
Write-Output 'Selesai.' | Out-Host
