# Menyusun statistik tiga edisi terakhir tiap jurnal ke data/edisi.js: asal penulis, kelengkapan metadata, Crossmark, dan artikel karya editor.
# Penulis dan afiliasi dibaca lewat OAI-PMH situs jurnal; negara dan provinsi dilengkapi OpenAlex; metadata dicek ke Crossref.
# Memakai daftar terbitan dari data/kesiapan.js, jadi jalankan cek-kesiapan.ps1 lebih dulu.
param([string]$CacheDir = '', [string[]]$Hanya = @(), [int]$Paralel = 3)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::DefaultConnectionLimit = 20
$akar = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
if ($CacheDir -and -not (Test-Path $CacheDir)) { New-Item -ItemType Directory $CacheDir | Out-Null }
$semua = @(foreach ($b in [IO.File]::ReadAllLines((Join-Path $akar 'data/kesiapan.js'), $utf8)) { if ($b.StartsWith('{')) { $b.TrimEnd(',') | ConvertFrom-Json } })
if (-not $semua.Count) { throw 'data/kesiapan.js belum ada. Jalankan cek-kesiapan.ps1 lebih dulu.' }

$pekerja = {
    param($j, $CacheDir, $kini, $bersama)
    $ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $inv = [Globalization.CultureInfo]::InvariantCulture
    $opsi = [Text.RegularExpressions.RegexOptions]'IgnoreCase,Singleline'

    function Get-Laman([string]$url, [int]$coba = 2, [int]$batas = 40000) {
        $berkas = ''
        if ($CacheDir) {
            $sha = [Security.Cryptography.SHA1]::Create()
            $berkas = Join-Path $CacheDir ([BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($url))).Replace('-', '') + '.txt')
            if (Test-Path $berkas) { $t = [IO.File]::ReadAllText($berkas, $utf8); $i = $t.IndexOf("`n"); return @{ kode = [int]$t.Substring(0, $i); isi = $t.Substring($i + 1) } }
        }
        $kode = 0; $isi = ''; $kampus = $url -match 'umsida\.ac\.id'; $alamat = $url
        if ($kampus -and $bersama.mati -ge 8) { throw 'Server jurnal tidak menjawab' }
        if ($url -match '^https://api\.openalex\.org' -and $env:OPENALEX_API_KEY) { $alamat += '&api_key=' + $env:OPENALEX_API_KEY }
        for ($n = 1; $n -le $coba; $n++) {
            try {
                if ($kampus) { Start-Sleep -Milliseconds 400 } else { Start-Sleep -Milliseconds 200 }
                $q = [Net.HttpWebRequest]::Create($alamat)
                $q.AutomaticDecompression = [Net.DecompressionMethods]::GZip -bor [Net.DecompressionMethods]::Deflate
                $q.UserAgent = 'statistik-publikasi/1.0'; $q.Timeout = $batas; $q.ReadWriteTimeout = $batas
                $r = $q.GetResponse()
                try { $kode = [int]$r.StatusCode; $isi = (New-Object IO.StreamReader($r.GetResponseStream(), $utf8)).ReadToEnd() } finally { $r.Dispose() }
                break
            } catch {
                $ex = $_.Exception; while ($ex.InnerException -and $ex -isnot [Net.WebException]) { $ex = $ex.InnerException }
                $kode = 0; if ($ex -is [Net.WebException] -and $ex.Response) { $kode = [int]$ex.Response.StatusCode; $ex.Response.Close() }
                if ($kode -in 400, 401, 403, 404, 410) { break }
                Start-Sleep -Seconds (3 * $n)
            }
        }
        if ($kampus) { if ($kode) { $bersama.mati = 0 } else { $bersama.mati++ } }
        if ($berkas -and $kode -eq 200) { [IO.File]::WriteAllText($berkas, "$kode`n$isi", $utf8) }
        return @{ kode = $kode; isi = $isi }
    }
    function Get-Teks([string]$x) { return ([Net.WebUtility]::HtmlDecode([Net.WebUtility]::HtmlDecode([regex]::Replace($x, '<[^>]+>', ' '))) -replace '\s+', ' ').Trim() }
    # Kunci nama: huruf kecil tanpa tanda diakritik dan tanda baca.
    function Get-Kunci([string]$x) {
        $d = $x.Normalize([Text.NormalizationForm]::FormD); $d = [regex]::Replace($d, '\p{Mn}', '')
        return ($d.ToLowerInvariant() -replace "['\u2018\u2019]", '' -replace '[^a-z]+', ' ').Trim()
    }

    $negaraPola = [ordered]@{ ID = 'Indonesia'; MY = 'Malaysia|Universiti'; SG = 'Singapore|Singapura'; TH = 'Thailand'; PH = 'Philippines|Cotabato|Filipina'; VN = 'Viet ?nam'; BN = 'Brunei'; TL = 'Timor[- ]Leste'; KH = 'Cambodia'; MM = 'Myanmar'; LA = 'Laos'; AU = 'Australia'; NZ = 'New Zealand'; JP = 'Japan|Jepang'; KR = 'South Korea|Korea Selatan|Republic of Korea'; CN = 'China|Tiongkok'; TW = 'Taiwan'; HK = 'Hong Kong'; IN = 'India'; PK = 'Pakistan'; BD = 'Bangladesh'; LK = 'Sri Lanka'; NP = 'Nepal'; AF = 'Afghanistan'; IR = 'Iran'
        IQ = 'Iraq|Iraqi|Nineveh|Ninawa|Qadisiya|Al-Qasim Green|Hamdaniya|Musayyib|Al-Kadhim|Irak|Baghdad|Basrah?|Mosul|Babylon|Kufa|Karbala|Kerbala|Tikrit|Diyala|Kirkuk|Anbar|Wasit|Thi[- ]?Qar|Qadisiyah|Maysan|Misan|Muthanna|Samarra|Najaf'; SA = 'Saudi Arabia|Arab Saudi|King Saud'; AE = 'United Arab Emirates|UAE'; QA = 'Qatar'; KW = 'Kuwait'; OM = 'Oman'; YE = 'Yemen'; JO = 'Jordan'; LB = 'Lebanon|Lebanese'; PS = 'Palestine'; SY = 'Syria|Damascus'; TR = 'Turkey|T.rkiye|Turki'; EG = 'Egypt|Mesir|Cairo'; LY = 'Libya|Tripoli|Benghazi'; TN = 'Tunisia|Sfax'; DZ = 'Algeria'; MA = 'Morocco|Maroko'; SD = 'Sudan'; NG = 'Nigeria|Ignatius Ajuru'; GH = 'Ghana'; KE = 'Kenya'; ET = 'Ethiopia'; TZ = 'Tanzania'; UG = 'Uganda'; ZA = 'South Africa'; ZW = 'Zimbabwe'
        UZ = 'Uzbekistan|Uzbek|Tashkent|Toshkent|Samarkand|Samarqand|Bukhara|Fergana|Ferghana|Andijan|Namangan|Termez|Termiz|Urgench|Navoi|Navoiy|Karshi|Qarshi|Nukus|Jizzakh|Gulistan|Chirchik|Karakalpak'; KZ = 'Kazakhstan|Kazakh|Almaty'; KG = 'Kyrgyzstan'; TJ = 'Tajikistan'; TM = 'Turkmenistan'; AZ = 'Azerbaijan'; RU = 'Russia|Russian|Moscow'; UA = 'Ukraine'; PL = 'Poland'; RO = 'Romania'; BG = 'Bulgaria'; HU = 'Hungary'; CZ = 'Czech'; SK = 'Slovakia'; RS = 'Serbia'; HR = 'Croatia'; GR = 'Greece'; IT = 'Italy'; ES = 'Spain'; PT = 'Portugal'; FR = 'France'; DE = 'Germany'; AT = 'Austria'; CH = 'Switzerland'; NL = 'Netherlands'; BE = 'Belgium'; GB = 'United Kingdom|UK|England|Scotland|Wales'; IE = 'Ireland'; SE = 'Sweden'; NO = 'Norway'; FI = 'Finland'; DK = 'Denmark'; US = 'United States|USA'; CA = 'Canada'; MX = 'Mexico'; BR = 'Brazil'; AR = 'Argentina'; CL = 'Chile'; CO = 'Colombia'; PE = 'Peru' }
    $provinsiPola = [ordered]@{
        'DI Yogyakarta' = 'Sunan Kalijaga|Guna Bangsa|Yogyakarta|Jogjakarta|Gadjah Mada|Sleman|Bantul|Ahmad Dahlan|Sanata Dharma'; 'DKI Jakarta' = 'Jakarta|Trisakti|Bina Nusantara|Binus|Mercu Buana|Gunadarma'; 'Banten' = 'Universitas Terbuka|Fachruddin|Banten|Serang|Tangerang|Cilegon|Pamulang|Sultan Ageng Tirtayasa'
        'Jawa Timur' = 'Hafshawaty|Driyorejo|Hayam Wuruk|East Java|Jawa Timur|Sidoarjo|Surabaya|Malang|Jember|Madura|Bangkalan|Pamekasan|Sumenep|Gresik|Lamongan|Tuban|Bojonegoro|Kediri|Blitar|Tulungagung|Trenggalek|Ponorogo|Madiun|Magetan|Ngawi|Pacitan|Nganjuk|Jombang|Mojokerto|Pasuruan|Probolinggo|Lumajang|Situbondo|Bondowoso|Banyuwangi|Brawijaya|Airlangga|Sepuluh Nopember|Trunojoyo'
        'Jawa Tengah' = 'Sragen|Walisongo|Nuswantoro|Ungaran|Ngudi Waluyo|Central Java|Jawa Tengah|Semarang|Surakarta|Salatiga|Purwokerto|Purworejo|Magelang|Pekalongan|Tegal|Kudus|Pati|Jepara|Klaten|Sukoharjo|Kebumen|Cilacap|Wonosobo|Temanggung|Diponegoro|Jenderal Soedirman|Sebelas Maret|Solo'
        'Jawa Barat' = 'Cileungsi|West Java|Jawa Barat|Bandung|Bogor|Bekasi|Depok|Cirebon|Karawang|Singaperbangsa|Tasikmalaya|Garut|Sukabumi|Cianjur|Sumedang|Subang|Purwakarta|Kuningan|Indramayu|Majalengka|Cimahi|Padjadjaran|Padjajaran|Siliwangi|Pasundan|Universitas Indonesia$|University of Indonesia'
        'Kepulauan Riau' = 'Riau Islands|Kepulauan Riau|Batam|Tanjung ?pinang|Raja Ali Haji'; 'Riau' = 'Riau|Pekanbaru|Dumai|Bengkalis|Sultan Syarif Kasim|Lancang Kuning'; 'Aceh' = 'Iskandar Thani|Aceh|Syiah Kuala|Lhokseumawe|Malikussaleh|Langsa|Ar-Raniry|Teuku Umar'
        'Sumatera Utara' = 'Labuhan ?batu|North Sumat|Sumatera Utara|Medan|Padang ?sidimpuan|Pematang ?siantar|Nias|Binjai'; 'Sumatera Barat' = 'West Sumat|Sumatera Barat|Padang|Bukittinggi|Andalas|Batusangkar|Payakumbuh'; 'Sumatera Selatan' = 'South Sumat|Sumatera Selatan|Palembang|Sriwijaya|Lubuk ?linggau|Prabumulih'
        'Kepulauan Bangka Belitung' = 'Bangka|Belitung|Pangkal ?pinang'; 'Jambi' = 'Jambi'; 'Bengkulu' = 'Bengkulu|Curup'; 'Lampung' = 'Lampung|Metro|Teknokrat'; 'Bali' = 'Bali|Denpasar|Udayana|Singaraja|Warmadewa|Ganesha|Mahasaraswati'
        'Nusa Tenggara Barat' = 'Hamzar|West Nusa|Nusa Tenggara Barat|Mataram|Lombok|Sumbawa|Bima|Nahdlatul Wathan|Hamzanwadi|Mandalika'; 'Nusa Tenggara Timur' = 'Ledalero|East Nusa|Nusa Tenggara Timur|Kupang|Nusa Cendana|Flores|Ende|Maumere|Ruteng|Timor'
        'Kalimantan Barat' = 'West Kalimantan|Kalimantan Barat|Pontianak|Tanjungpura|Singkawang|Sambas|Sintang'; 'Kalimantan Tengah' = 'Central Kalimantan|Kalimantan Tengah|Palangka ?raya'; 'Kalimantan Selatan' = 'South Kalimantan|Kalimantan Selatan|Banjarmasin|Banjarbaru|Lambung Mangkurat|Martapura'; 'Kalimantan Timur' = 'East Kalimantan|Kalimantan Timur|Samarinda|Balikpapan|Mulawarman|Bontang|Kutai'; 'Kalimantan Utara' = 'Nunukan|North Kalimantan|Kalimantan Utara|Tarakan'
        'Sulawesi Utara' = 'North Sulawesi|Sulawesi Utara|Manado|Sam Ratulangi|Tondano|Bitung'; 'Gorontalo' = 'Gorontalo'; 'Sulawesi Tengah' = 'Central Sulawesi|Sulawesi Tengah|Palu|Tadulako|Poso|Luwuk|Toli-?toli'; 'Sulawesi Tenggara' = 'Southeast Sulawesi|South East Sulawesi|Sulawesi Tenggara|Kendari|Halu ?oleo|Kolaka|Buton|Bau-?bau'; 'Sulawesi Barat' = 'West Sulawesi|Sulawesi Barat|Majene|Mamuju|Polewali'; 'Sulawesi Selatan' = 'Pinrang|South Sulawesi|Sulawesi Selatan|Makass?ar|Hasanuddin|Pare-?pare|Palopo|Bone|Gowa|Alauddin|Sinjai|Sidrap|Sidenreng|Toraja|Bosowa'
        'Maluku Utara' = 'North Maluku|Maluku Utara|Ternate|Khairun|Halmahera'; 'Maluku' = 'Maluku|Ambon|Pattimura'; 'Papua Barat Daya' = 'Southwest Papua|Papua Barat Daya|Sorong'; 'Papua Barat' = 'West Papua|Papua Barat|Manokwari'; 'Papua Selatan' = 'South Papua|Papua Selatan|Merauke|Musamus'; 'Papua Tengah' = 'Central Papua|Papua Tengah|Nabire|Timika'; 'Papua' = 'Papua|Jayapura|Cenderawasih' }
    $polaInternal = '(?<!\b(?:SD|SMP|SMA|SMK|MI|MTs|MA|TK|RS|PDM|Sekolah|Sakit|Pimpinan)\w*\s+(?:\w+\s+)?)\bmuham\w*iy+ah?\b.{0,25}\bs[iu]doa\w*|\bumsida\b'
    $polaID = '\b(?:Universitas|Institut (?:Agama|Teknologi|Seni|Pertanian|Bisnis|Ilmu|Kesehatan|Sains|Keguruan)|Politeknik|Poltek\w*|Sekolah Tinggi|STIE\w*|STKIP|STMIK|STIKES\w*|STIKOM|STAIN?|STIT\w*|UIN|IAIN|IAI|IKIP|UPN|Akademi|BRIN|Badan|Dinas|Kementerian|Rumah Sakit|RSUD?|SMAN?|SMKN?|SMPN?|SDN?|MTs|PT\.?|Puskesmas|Fakultas|Muhammadiyah|Aisyiyah|Nahdlatul|State Islamic (?:University|Institute))\b'
    $polaLembaga = '\b(?:Universit\w*|Univ\b|Institut\w*|Politeknik|Polytechnic|College|Sekolah Tinggi|STIE\w*|STKIP|STMIK|STIKES\w*|STAI\w*|STIT\w*|UIN|IAIN|IAI|IKIP|UPN|Poltek\w*|Akademi|Academy|BRIN|Kementerian|Ministry|Hospital|Rumah Sakit|RSUD?|Directorate|Conservator\w*)\b'
    function Get-Cocok([string]$t, $pola) { # kunci pertama menurut letak kemunculan paling awal
        $k = ''; $letak = [int]::MaxValue
        foreach ($x in $pola.Keys) { $m = [regex]::Match($t, '\b(?:' + $pola[$x] + ')(?!\p{L})', $opsi); if ($m.Success -and $m.Index -lt $letak) { $k = $x; $letak = $m.Index } }
        return $k
    }
    function Get-Lembaga([string]$t) {
        $bag = @($t -split '[,;|/()]' | ForEach-Object { $_.Trim(' .-0123456789*') } | Where-Object { $_.Length -gt 2 })
        $c = @($bag | Where-Object { $_ -match '\b(?:Universit\w*|UIN|IAIN|IAI|Politeknik|Polytechnic|Sekolah Tinggi|IKIP|UPN)\b' }) + @($bag | Where-Object { $_ -match $polaLembaga -and $_ -notmatch '^(?:College|Institute|Academy) of (?:Medicine|Education|Science|Law|Engineering|Economics|Arts|Agriculture)\b' }) + @($bag | Where-Object { $_ -match $polaLembaga })
        if ($c.Count) { $n = $c[0] } elseif ($bag.Count) { $n = $bag[0] } else { return '' }
        $n = $n -creplace '^.*?\b(?=(?:Universitas|Universiti|Institut|Politeknik|Sekolah Tinggi|UIN|IAIN) )', ''
        if ($n.Length -gt 90) { $n = $n.Substring(0, 90) }
        return $n
    }
    function Get-KunciLembaga([string]$n) { return ((Get-Kunci $n) -replace '\b(?:university|universitas|universiti|univ|of|institute|institut|the|negeri|state|indonesia)\b', ' ' -replace '\s+', ' ').Trim() }

    # --- Tiga edisi terakhir yang sudah berisi artikel, menurut volume dan nomor ---
    $calon = @($j.terbitan | Where-Object { [int]$_.n -gt 0 })
    $angka = { param($x) $m = [regex]::Match([string]$x, '\d+'); if ($m.Success) { [int64]$m.Value } else { 0 } }
    $edisi = @($calon | Sort-Object @{ e = { & $angka $_.v }; Descending = $true }, @{ e = { & $angka $_.no }; Descending = $true }, @{ e = { [string]$_.tgl }; Descending = $true } | Select-Object -First 3)
    $o = [ordered]@{ s = $j.s; id = $j.id; url = $j.basis; edisi = @(); editor = $null; mitra = $null; karyaEditor = $null }
    foreach ($k in 'editor', 'mitra') { $d = $j.$k; if ($d) { $o[$k] = [ordered]@{ u = $d.u; n = [Math]::Max([int]$d.jmlNama, [int]$d.scopus); negara = @($d.negara); inst = @($d.inst) }
        # Baris "Nama - Lembaga" dipangkas menjadi lembaganya; kalimat pengantar dibuang
        $o[$k].inst = @($d.inst | Where-Object { $_ -and $_ -notmatch '(?i)\b(?:are|is) grouped\b' } | ForEach-Object { ($_ -replace '^.{3,80}?\s\u2014\s', '').Trim() } | Select-Object -Unique)
        # Ejaan khas Indonesia menandai negara walau halamannya tidak menuliskannya
        if ($o[$k].negara -notcontains 'ID' -and @($o[$k].inst | Where-Object { $_ -match '\b(?:Universitas|Sekolah Tinggi|STKIP|STIE|Politeknik|IAIN|UIN|Institut Agama Islam)\b' }).Count) { $o[$k].negara = @(@($o[$k].negara) + 'ID' | Where-Object { $_ } | Sort-Object) }
        if ($o[$k].n -lt 2) { $o[$k].n = 0 } # satu nama berarti daftarnya tidak terbaca, bukan dewan beranggota satu
    } }
    if (-not $edisi.Count) { return ($o | ConvertTo-Json -Depth 9 -Compress) }

    # --- Nomor artikel tiap edisi, dari halaman edisinya ---
    $milik = @{}; $no = 0
    foreach ($e in $edisi) {
        $r = Get-Laman "$($j.basis)/issue/view/$($e.i)"
        if ($r.kode -ne 200) { throw "Edisi $($e.i) tidak dapat dibuka" }
        foreach ($m in [regex]::Matches($r.isi, '/article/(?:view|download)/(\d+)')) { if (-not $milik.ContainsKey($m.Groups[1].Value)) { $milik[$m.Groups[1].Value] = $no } }
        $no++
    }

    # --- Artikel dan penulis lewat OAI-PMH ---
    $setahun = $kini.AddYears(-1)
    $mulai = $setahun; foreach ($e in $edisi) { if ($e.tgl) { $d = [datetime]::ParseExact($e.tgl, 'yyyy-MM-dd', $inv); if ($d -lt $mulai) { $mulai = $d } } }
    $art = @{}; $u = "$($j.basis)/oai?verb=ListRecords&metadataPrefix=marcxml&from=$($mulai.AddDays(-60).ToString('yyyy-MM-dd'))"
    for ($h = 0; $h -lt 40 -and $u; $h++) {
        $r = Get-Laman $u; $u = ''
        if ($r.kode -ne 200) { break }
        foreach ($blok in ($r.isi -split '<header\b' | Select-Object -Skip 1)) {
            if ($blok -match '^[^>]*status="deleted"') { continue }
            $id = [regex]::Match($blok, ':article/(\d+)<').Groups[1].Value; if (-not $id) { continue }
            $bidang = { param($tag, $kode) @([regex]::Matches($blok, '<data[Ff]ield tag="' + $tag + '"[^>]*>(.*?)</data[Ff]ield>', $opsi) | ForEach-Object { $m = [regex]::Match($_.Groups[1].Value, '<subfield code="' + $kode + '">(.*?)</subfield>', $opsi); if ($m.Success) { Get-Teks $m.Groups[1].Value } }) }
            $tgl = ''; $m = [regex]::Match($blok, 'tag="008">"%(\d\d)%(\d\d)%(\d\d)'); if ($m.Success) { $tgl = "20$($m.Groups[1].Value)-$($m.Groups[2].Value)-$($m.Groups[3].Value)" } else { $m = [regex]::Match($blok, '(20\d\d-\d\d-\d\d) \d\d:\d\d:\d\d</subfield>'); $tgl = $m.Groups[1].Value }
            $pen = @([regex]::Matches($blok, '<data[Ff]ield tag="(?:100|720)"[^>]*>(.*?)</data[Ff]ield>', $opsi) | ForEach-Object {
                $x = $_.Groups[1].Value; $nm = Get-Teks ([regex]::Match($x, 'code="a">(.*?)</subfield>', $opsi).Groups[1].Value)
                $p = @($nm -split ',', 2); if ($p.Count -eq 2) { $nm = ($p[1].Trim() + ' ' + $p[0].Trim()).Trim() }
                if ($nm) { @{ nama = $nm; af = Get-Teks ([regex]::Match($x, 'code="u">(.*?)</subfield>', $opsi).Groups[1].Value); orcid = [regex]::Match($x, '\d{4}-\d{4}-\d{4}-\d{3}[\dX]').Value } } })
            $art[$id] = @{ id = $id; judul = @(& $bidang '245' 'a')[0]; doi = ([string]@(& $bidang '024' 'a')[0]).ToLower(); tgl = $tgl; pen = $pen }
        }
        $m = [regex]::Match($r.isi, '<resumptionToken[^>]*>([^<]+)</resumptionToken>')
        if ($m.Success) { $u = "$($j.basis)/oai?verb=ListRecords&resumptionToken=" + [uri]::EscapeDataString($m.Groups[1].Value) }
    }
    # Artikel yang tidak muncul di OAI dibaca dari halamannya.
    $kurang = @($milik.Keys | Where-Object { -not $art.ContainsKey($_) } | Sort-Object { [int]$_ } -Descending)
    foreach ($id in @($kurang | Select-Object -First 40)) {
        $r = Get-Laman "$($j.basis)/article/view/$id"; if ($r.kode -ne 200) { continue }
        $pen = New-Object Collections.Generic.List[object]; $judul = ''; $doi = ''; $tgl = ''
        foreach ($m in [regex]::Matches($r.isi, '<meta name="citation_(author|author_institution|author_orcid|title|doi|date)"[^>]*content="([^"]*)"', $opsi)) {
            $v = Get-Teks $m.Groups[2].Value
            switch ($m.Groups[1].Value.ToLower()) { 'author' { $pen.Add(@{ nama = $v; af = ''; orcid = '' }) } 'author_institution' { if ($pen.Count) { $pen[$pen.Count - 1].af = $v } } 'author_orcid' { if ($pen.Count) { $pen[$pen.Count - 1].orcid = [regex]::Match($v, '\d{4}-\d{4}-\d{4}-\d{3}[\dX]').Value } } 'title' { $judul = $v } 'doi' { $doi = $v.ToLower() } 'date' { $tgl = $v.Replace('/', '-') } }
        }
        $art[$id] = @{ id = $id; judul = $judul; doi = $doi; tgl = $tgl; pen = @($pen) }
    }
    $isi = @($milik.Keys | Where-Object { $art.ContainsKey($_) } | ForEach-Object { $art[$_] })
    $tanpaRekaman = @($milik.Keys | Where-Object { -not $art.ContainsKey($_) }).Count

    # --- Crossref (metadata yang disetor) dan OpenAlex (lembaga, negara) per DOI ---
    # Artikel yang DOI-nya tidak tercantum di situs dicari di Crossref lewat alamat artikelnya.
    if (@($isi | Where-Object { -not $_.doi }).Count -and $j.crossref -and $j.crossref.issn) {
        $kursor = '*'; $peta = @{}
        for ($h = 0; $h -lt 20; $h++) {
            $r = Get-Laman ("https://api.crossref.org/journals/$($j.crossref.issn)/works?filter=from-pub-date:$($mulai.Year)&rows=100&select=DOI,resource&cursor=" + [uri]::EscapeDataString($kursor)) 4
            if ($r.kode -ne 200) { break }
            $msg = ($r.isi | ConvertFrom-Json).message
            foreach ($w in $msg.items) { $m = [regex]::Match([string]$w.resource.primary.URL, [regex]::Escape(([uri]$j.basis).Host) + '/.*/article/view/(\d+)'); if ($m.Success) { $peta[$m.Groups[1].Value] = $w.DOI.ToLower() } }
            $kursor = $msg.'next-cursor'; if (-not $kursor -or @($msg.items).Count -lt 100) { break }
        }
        foreach ($a in $isi) { if (-not $a.doi -and $peta.ContainsKey($a.id)) { $a.doi = $peta[$a.id] } }
    }
    $doi = @($isi | ForEach-Object { $_.doi } | Where-Object { $_ -match '^10\.\d{4,9}/[^\s,|]+$' } | Select-Object -Unique)
    $cr = @{}; $oa = @{}; $crGagal = $false; $oaGagal = $false
    for ($i = 0; $i -lt $doi.Count; $i += 40) {
        $bag = @($doi[$i..([Math]::Min($i + 39, $doi.Count - 1))])
        $r = Get-Laman ('https://api.crossref.org/works?rows=100&select=DOI,abstract,author,license,references-count,funder,update-policy,link,page&filter=' + (@($bag | ForEach-Object { 'doi:' + [uri]::EscapeDataString($_) }) -join ',')) 4
        if ($r.kode -eq 200) { foreach ($w in ($r.isi | ConvertFrom-Json).message.items) { $cr[$w.DOI.ToLower()] = $w } } else { $crGagal = $true }
        $r = Get-Laman ('https://api.openalex.org/works?per-page=100&select=doi,authorships&filter=doi:' + (@($bag | ForEach-Object { [uri]::EscapeDataString($_) }) -join '|')) 3
        if ($r.kode -eq 200) { foreach ($w in ($r.isi | ConvertFrom-Json).results) { $oa[($w.doi -replace '^https://doi\.org/', '').ToLower()] = $w } } else { $oaGagal = $true }
    }
    $idInst = @($oa.Values | ForEach-Object { $_.authorships } | ForEach-Object { $_.institutions } | Where-Object { $_.country_code -eq 'ID' } | ForEach-Object { $_.id -replace '^.*/', '' } | Select-Object -Unique)
    $wilayah = @{}
    for ($i = 0; $i -lt $idInst.Count; $i += 50) {
        $bag = @($idInst[$i..([Math]::Min($i + 49, $idInst.Count - 1))])
        $r = Get-Laman ('https://api.openalex.org/institutions?per-page=100&select=id,geo&filter=openalex:' + ($bag -join '|')) 3
        if ($r.kode -eq 200) { foreach ($w in ($r.isi | ConvertFrom-Json).results) { $p = Get-Cocok ([string]$w.geo.region) $provinsiPola; if (-not $p) { $p = Get-Cocok ([string]$w.geo.city) $provinsiPola }; $wilayah[($w.id -replace '^.*/', '')] = $p } }
    }

    # Afiliasi yang belum dikenali OpenAlex dicocokkan ke ROR, daftar lembaga riset yang memuat negara dan provinsinya.
    function Get-Ror([string]$af) {
        $kunci = $af.Substring(0, [Math]::Min(250, $af.Length)).Trim()
        if (-not $bersama.ror.ContainsKey($kunci)) {
            $x = $null; $langsung = [regex]::Match($kunci, 'ror\.org/(0[a-z0-9]{8})').Groups[1].Value # OJS 3.5 menulis alamat ROR, bukan nama lembaga
            if ($langsung) { $r = Get-Laman "https://api.ror.org/v2/organizations/$langsung" 2 20000 } else { $r = Get-Laman ('https://api.ror.org/v2/organizations?affiliation=' + [uri]::EscapeDataString($kunci)) 2 20000 }
            if ($r.kode -eq 200) {
                $rj = $r.isi | ConvertFrom-Json; if ($langsung) { $c = @(@{ organization = $rj }) } else { $c = @($rj.items | Where-Object { $_.chosen }) }
                if ($c.Count) { $g = $c[0].organization; $l = @($g.locations)[0].geonames_details; $pv = Get-Cocok ([string]$l.country_subdivision_name) $provinsiPola; if (-not $pv) { $pv = Get-Cocok ([string]$l.name) $provinsiPola }; $x = @{ id = [string]$g.id; display_name = [string]@($g.names | Where-Object { $_.types -contains 'ror_display' })[0].value; country_code = [string]$l.country_code; prov = $pv } }
            }
            $bersama.ror[$kunci] = $x
        }
        return $bersama.ror[$kunci]
    }
    # --- Asal setiap penulis ---
    $namaOA = @{}
    foreach ($a in $isi) {
        $w = $null; if ($a.doi) { $w = $oa[$a.doi] }; $sp = @(); if ($w) { $sp = @($w.authorships) }
        for ($i = 0; $i -lt $a.pen.Count; $i++) {
            $p = $a.pen[$i]; $s = $null; $kn = Get-Kunci $p.nama
            $s = @($sp | Where-Object { (Get-Kunci ([string]$_.raw_author_name)) -eq $kn })[0]
            if (-not $s -and $sp.Count -eq $a.pen.Count) { $s = $sp[$i] }
            $ins = @(); if ($s) { $ins = @($s.institutions | Where-Object { $_ } | ForEach-Object { $ki = [string]$_.ror; if (-not $ki) { $ki = [string]$_.id }; @{ id = $ki; display_name = [string]$_.display_name; country_code = [string]$_.country_code; prov = [string]$wilayah[($_.id -replace '^.*/', '')] } }) }
            $af = [string]$p.af; if (-not $af -and $s) { $af = (@($s.raw_affiliation_strings) -join '; ') }
            $ser = [regex]::Match($af, '^a:\d+:\{.*s:\d+:"([^"]*)";\}'); if ($ser.Success) { $af = $ser.Groups[1].Value; if ($af.Length -lt 4) { $af = '' } } # sisa format lama OJS
            $p.kunci = $kn; $p.internal = $false; $p.neg = ''; $p.prov = ''; $p.lem = ''; $p.kl = ''
            if ($af -match $polaInternal) { $p.internal = $true; $p.neg = 'ID'; $p.prov = 'Jawa Timur'; $p.lem = 'Universitas Muhammadiyah Sidoarjo'; $p.kl = 'umsida'; continue }
            if (-not $af -and -not $ins.Count) { continue }
            $i1 = $ins[0]
            if ($i1) { if ($i1.display_name -match $polaInternal) { if (-not $af) { $p.internal = $true; $p.neg = 'ID'; $p.prov = 'Jawa Timur'; $p.lem = 'Universitas Muhammadiyah Sidoarjo'; $p.kl = 'umsida'; continue } else { $i1 = $null } } }
            if (-not $i1 -and $af.Length -gt 5) { $i1 = Get-Ror $af; if ($i1 -and $i1.display_name -match $polaInternal) { if ($af -match 'ror\.org/') { $p.internal = $true; $p.neg = 'ID'; $p.prov = 'Jawa Timur'; $p.lem = 'Universitas Muhammadiyah Sidoarjo'; $p.kl = 'umsida'; continue }; $i1 = $null } }
            $p.neg = Get-Cocok $af $negaraPola
            if ($i1 -and (-not $p.neg -or $p.neg -eq 'ID' -and $af -notmatch '(?-i)\bIndonesia\b')) { $p.neg = [string]$i1.country_code }
            if (-not $p.neg -and ($af -cmatch $polaID -or (Get-Cocok $af $provinsiPola))) { $p.neg = 'ID' }
            $lem = Get-Lembaga $af; $p.lem = $lem; if ($i1 -and (-not $p.neg -or [string]$i1.country_code -eq $p.neg)) { $p.lem = [string]$i1.display_name; $p.kl = [string]$i1.id; $namaOA[(Get-KunciLembaga $lem)] = $i1 } else { $p.kl = Get-KunciLembaga $lem; if (-not $p.kl) { $p.kl = Get-Kunci $lem } }
            if ($p.neg -eq 'ID') { if ($i1 -and $p.kl -eq [string]$i1.id) { $p.prov = [string]$i1.prov }; if (-not $p.prov) { $p.prov = Get-Cocok $af $provinsiPola } }
        }
    }
    # Lembaga yang sama, yang di artikel lain sudah dikenali OpenAlex, disatukan.
    foreach ($a in $isi) { foreach ($p in $a.pen) { if ($p.kl -and $p.kl -notlike 'http*' -and $p.kl -ne 'umsida' -and $namaOA.ContainsKey($p.kl)) { $x = $namaOA[$p.kl]; if (-not $p.neg -or $p.neg -eq $x.country_code) { $p.kl = [string]$x.id; $p.lem = [string]$x.display_name; $p.neg = [string]$x.country_code; if ($p.neg -eq 'ID' -and -not $p.prov) { $p.prov = [string]$x.prov } } } } }

    if ($CacheDir) { [IO.File]::WriteAllLines((Join-Path $CacheDir "_asal-$($j.s).log"), [string[]]@($isi | ForEach-Object { $_.pen } | Where-Object { $_.af -and (-not $_.neg -or ($_.neg -eq 'ID' -and -not $_.prov)) } | ForEach-Object { "$($_.neg) | $($_.af)" } | Select-Object -Unique)) }
    $asean = 'MY', 'SG', 'TH', 'PH', 'VN', 'BN', 'TL', 'KH', 'MM', 'LA'
    $hitung = { param($daftar) $t = @{}; foreach ($x in $daftar) { if ($x) { $t[$x] = 1 + [int]$t[$x] } }; , @($t.Keys | Sort-Object @{ e = { - $t[$_] } }, @{ e = { $_ } } | ForEach-Object { , @($_, $t[$_]) }) }
    for ($no = 0; $no -lt $edisi.Count; $no++) {
        $e = $edisi[$no]; $as = @($isi | Where-Object { $milik[$_.id] -eq $no }); $org = @{}
        foreach ($a in $as) { foreach ($p in $a.pen) { if (-not $org.ContainsKey($p.kunci) -or (-not $org[$p.kunci].neg -and $p.neg)) { $org[$p.kunci] = $p } } }
        $ps = @($org.Values); $ln = @($ps | Where-Object { $_.neg -and $_.neg -ne 'ID' })
        $lemNama = @{}; foreach ($p in $ps) { if ($p.kl) { $lemNama[$p.kl] = $p.lem } }
        $lem = & $hitung @($ps | ForEach-Object { $_.kl })
        $mt = [ordered]@{ doi = 0; abstrak = 0; rujukan = 0; lisensi = 0; orcid = 0; afiliasi = 0; dana = 0; crossmark = 0 }; $daftarArt = New-Object Collections.Generic.List[object]
        foreach ($a in $as) {
            $w = $null; if ($a.doi) { $w = $cr[$a.doi] }
            # Kekurangan per artikel. k = belum ada di Crossref, s = belum ada di situs jurnal.
            # Kode: d DOI, a abstrak, r rujukan, l lisensi, o ORCID, f afiliasi, c Crossmark.
            $ks = ''; if (-not $a.doi) { $ks += 'd' }; if (-not @($a.pen | Where-Object { $_.orcid }).Count) { $ks += 'o' }; if (-not $a.pen.Count -or @($a.pen | Where-Object { -not $_.af }).Count) { $ks += 'f' }
            $baris = [ordered]@{ i = $a.id; t = [string]$a.judul; d = [string]$a.doi; k = 'd'; s = $ks }; $daftarArt.Add($baris)
            if (-not $w) { continue }
            $kk = ''; if (-not $w.abstract) { $kk += 'a' }; if (-not [int]$w.'references-count') { $kk += 'r' }; if (-not $w.license) { $kk += 'l' }; if (-not @($w.author | Where-Object { $_.ORCID }).Count) { $kk += 'o' }
            if (-not @($w.author | Where-Object { @($_.affiliation | Where-Object { $_ }).Count }).Count) { $kk += 'f' }; if (-not $w.'update-policy') { $kk += 'c' }; $baris.k = $kk
            $mt.doi++; if ($w.abstract) { $mt.abstrak++ }; if ([int]$w.'references-count') { $mt.rujukan++ }; if ($w.license) { $mt.lisensi++ }
            if (@($w.author | Where-Object { $_.ORCID }).Count) { $mt.orcid++ }; if (@($w.author | Where-Object { @($_.affiliation | Where-Object { $_ }).Count }).Count) { $mt.afiliasi++ }
            if (@($w.funder | Where-Object { $_ }).Count) { $mt.dana++ }; if ($w.'update-policy') { $mt.crossmark++ }
        }
        $ojs = [ordered]@{ afiliasi = @($as | Where-Object { $_.pen.Count -and -not @($_.pen | Where-Object { -not $_.af }).Count }).Count; orcid = @($as | Where-Object { @($_.pen | Where-Object { $_.orcid }).Count }).Count }
        $o.edisi += [ordered]@{ i = $e.i; j = $e.j; th = $e.th; bln = $e.bln; tgl = $e.tgl; n = $as.Count; penulis = $ps.Count; internal = @($ps | Where-Object { $_.internal }).Count; kenal = @($ps | Where-Object { $_.neg }).Count
            ln = $ln.Count; asean = @($ln | Where-Object { $asean -contains $_.neg }).Count; lembaga = $lem.Count; inst = @($lem | Select-Object -First 15 | ForEach-Object { , @($lemNama[$_[0]], $_[1]) })
            provinsi = (& $hitung @($ps | Where-Object { $_.neg -eq 'ID' } | ForEach-Object { $_.prov })); idn = @($ps | Where-Object { $_.neg -eq 'ID' }).Count; negara = (& $hitung @($ps | ForEach-Object { $_.neg })); meta = $mt; art = @($daftarArt | Sort-Object { [int]$_.i }); ojs = $ojs; crGagal = $crGagal; oaGagal = $oaGagal }
    }
    $o.tanpaRekaman = $tanpaRekaman

    # --- Artikel setahun terakhir yang ditulis editor jurnal ini: nama lengkap sama persis atau ORCID sama ---
    if ($j.editor -and $j.editor.u) {
        $r = Get-Laman "$($j.basis)/$($j.editor.u)"
        if ($r.kode -eq 200) {
            $h = [regex]::Replace($r.isi, '<(script|style|svg|nav|noscript)\b.*?</\1>', ' ', $opsi)
            $baris = @([regex]::Replace($h, '</?(?:p|div|li|ul|ol|tr|td|th|h\d|br|section|strong|b|a|span)\b[^>]*>', "`n", $opsi) -split "`n" | ForEach-Object { ' ' + (Get-Kunci (Get-Teks $_)) + ' ' } | Where-Object { $_.Length -gt 5 }); $teks = $baris -join '|'
            $orc = @([regex]::Matches($r.isi, '\d{4}-\d{4}-\d{4}-\d{3}[\dX]') | ForEach-Object { $_.Value } | Select-Object -Unique)
            $o.editor.n = [Math]::Max([int]$o.editor.n, [Math]::Max([int]$j.editor.scopus, $orc.Count))
            $batasA = $setahun.ToString('yyyy-MM-dd'); $batasB = $kini.ToString('yyyy-MM-dd')
            $th = @($art.Values | Where-Object { $_.tgl -ge $batasA -and $_.tgl -le $batasB -and $_.pen.Count })
            $ed = @{}; $na = 0
            foreach ($a in $th) {
                $kena = $false
                foreach ($p in $a.pen) {
                    $k = Get-Kunci $p.nama; if ($k.Split(' ').Count -lt 2 -or $k.Length -lt 7) { if (-not $p.orcid) { continue } }
                    if (($k.Split(' ').Count -ge 2 -and $teks.Contains(" $k ")) -or ($p.orcid -and $orc -contains $p.orcid)) { $kena = $true; if (-not $ed.ContainsKey($k)) { $ed[$k] = @{ nama = ($p.nama -replace '\s+', ' '); a = New-Object Collections.Generic.List[object] } }; $ed[$k].a.Add([ordered]@{ i = $a.id; j = $a.judul; d = $a.doi; t = $a.tgl }) }
                }
                if ($kena) { $na++ }
            }
            $o.karyaEditor = [ordered]@{ dari = $batasA; sampai = $batasB; artikel = $th.Count; olehEditor = $na; editor = @($ed.Values | Sort-Object { - $_.a.Count } | ForEach-Object { [ordered]@{ nama = $_.nama; a = @($_.a | Sort-Object { $_.t } -Descending) } }) }
        }
    }
    if ($o.karyaEditor -and $o.editor -and ($o.editor.n -lt 2 -or $o.editor.n -lt $o.karyaEditor.editor.Count)) { $o.editor.n = 0 }
    return ($o | ConvertTo-Json -Depth 9 -Compress)
}

$bersama = [hashtable]::Synchronized(@{ mati = 0; ror = [hashtable]::Synchronized(@{}) })
$berkas = Join-Path $akar 'data/edisi.js'; $lama = @{}
if (Test-Path $berkas) { foreach ($b in [IO.File]::ReadAllLines($berkas, $utf8)) { if ($b.StartsWith('{')) { $b = $b.TrimEnd(','); $lama[($b | ConvertFrom-Json).s] = $b } } }
$daftar = @($semua | Where-Object { -not $_.galat -and (-not $Hanya.Count -or $Hanya -contains $_.s) })
$kolam = [runspacefactory]::CreateRunspacePool(1, $Paralel); $kolam.Open()
$sisa = New-Object Collections.ArrayList
foreach ($j in $daftar) {
    $ps = [powershell]::Create(); $ps.RunspacePool = $kolam
    [void]$ps.AddScript($pekerja.ToString()).AddArgument($j).AddArgument($CacheDir).AddArgument([DateTime]::UtcNow).AddArgument($bersama)
    [void]$sisa.Add(@{ j = $j; ps = $ps; h = $ps.BeginInvoke() })
}
$hasil = @{}; $gagal = 0
while ($sisa.Count) {
    $x = @($sisa | Where-Object { $_.h.IsCompleted })[0]
    if (-not $x) { Start-Sleep -Milliseconds 300; continue }
    $sisa.Remove($x)
    try { $hasil[$x.j.s] = [string]@($x.ps.EndInvoke($x.h))[-1]; Write-Output "  $($x.j.s): selesai" | Out-Host }
    catch {
        $gagal++; $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
        Write-Output "  $($x.j.s): GAGAL $($e.Message) $($e.ErrorRecord.InvocationInfo.ScriptLineNumber)" | Out-Host
        if ($lama.ContainsKey($x.j.s)) { $hasil[$x.j.s] = $lama[$x.j.s] }
    }
    $x.ps.Dispose()
}
$kolam.Close()
if ($gagal -gt 0.3 * $daftar.Count) { throw "$gagal dari $($daftar.Count) jurnal gagal. Data edisi lama tidak diubah." }
if ($Hanya.Count) { foreach ($k in $lama.Keys) { if (-not $hasil.ContainsKey($k)) { $hasil[$k] = $lama[$k] } } }
$waktu = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", [Globalization.CultureInfo]::InvariantCulture)
[IO.File]::WriteAllText("$berkas.baru", "window.DATA_EDISI={`"waktu`":`"$waktu`",`"jurnal`":[`n" + (@($semua | Where-Object { $hasil[$_.s] } | ForEach-Object { $hasil[$_.s] }) -join ",`n") + "`n]};`n", $utf8)
Move-Item -Force "$berkas.baru" $berkas
Write-Output ("Selesai: {0} jurnal, {1:N0} KB" -f $hasil.Count, ((Get-Item $berkas).Length / 1KB)) | Out-Host
