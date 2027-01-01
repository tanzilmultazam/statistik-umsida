# Membaca situs tiap jurnal (OJS), Crossref, dan DOAJ, lalu menulis fakta ke data/kesiapan.js.
# Penilaian terhadap juknis akreditasi dan kriteria Scopus dihitung di aset/kesiapan.js.
# -CacheDir menyimpan halaman agar proses dapat diulang tanpa merayap lagi. -Hanya membatasi ke singkatan tertentu.
param([string]$CacheDir = '', [string[]]$Hanya = @(), [int]$Paralel = 3)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::DefaultConnectionLimit = 20
[regex]::CacheSize = 2000
$akar = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding($false)
if ($CacheDir -and -not (Test-Path $CacheDir)) { New-Item -ItemType Directory $CacheDir | Out-Null }
$cfg = [IO.File]::ReadAllText((Join-Path $akar 'konfigurasi/jurnal.json'), $utf8) | ConvertFrom-Json

# ISSN menurut OpenAlex, dibaca dari data yang sudah diambil.
$issnOA = @{}
$berkasJurnal = Join-Path $akar 'data/jurnal.js'
if (Test-Path $berkasJurnal) {
    $awal = [IO.File]::ReadAllText($berkasJurnal, $utf8)
    $awal = $awal.Substring(0, [Math]::Min(60000, $awal.Length))
    foreach ($m in [regex]::Matches($awal, '\{"id":"(S\d+)","nama":"[^"]*","issn":\[([^\]]*)\]')) {
        $issnOA[$m.Groups[1].Value] = @([regex]::Matches($m.Groups[2].Value, '\d{4}-\d{3}[\dX]') | ForEach-Object { $_.Value })
    }
}
$semua = @(foreach ($j in $cfg.jurnal) {
    if ($j.luar_katalog) { continue }
    $is = @(); if ($j.openalex -and $issnOA.ContainsKey($j.openalex)) { $is = @($issnOA[$j.openalex]) }
    @{ s = $j.singkatan; nama = $j.nama; url = $j.url; bidang = $j.bidang; id = $j.openalex; issn = $is }
})

$pekerja = {
    param($j, $semua, $CacheDir, $kini, $bersama, $dulu)
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $opsi = [Text.RegularExpressions.RegexOptions]'IgnoreCase,Singleline'

    function Write-Catatan([string]$x) { if ($CacheDir) { [IO.File]::AppendAllText((Join-Path $CacheDir "_$($j.s).log"), "$([DateTime]::Now.ToString('HH:mm:ss.f')) $x`n") } }
    Write-Catatan 'mulai'
    function Get-Laman([string]$url, [int]$coba = 2, [int]$batas = 20000) {
        $berkas = ''
        if ($CacheDir) {
            $sha = [Security.Cryptography.SHA1]::Create()
            $berkas = Join-Path $CacheDir ([BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($url))).Replace('-', '') + '.txt')
            if (Test-Path $berkas) { $t = [IO.File]::ReadAllText($berkas, $utf8); $i = $t.IndexOf("`n"); return @{ kode = [int]$t.Substring(0, $i); isi = $t.Substring($i + 1) } }
        }
        $kode = 0; $isi = ''; $milikKampus = $url -match 'umsida\.ac\.id'
        if ($milikKampus -and $bersama.mati -ge 10) { throw 'Server jurnal tidak menjawab' }
        for ($n = 1; $n -le $coba; $n++) {
            try {
                if ($milikKampus) { Start-Sleep -Milliseconds 400 } else { Start-Sleep -Milliseconds 150 }
                $q = [Net.HttpWebRequest]::Create($url)
                $q.AutomaticDecompression = [Net.DecompressionMethods]::GZip -bor [Net.DecompressionMethods]::Deflate
                $q.UserAgent = 'statistik-publikasi/1.0'
                $q.Timeout = $batas; $q.ReadWriteTimeout = $batas
                Write-Catatan "minta $url"
                $r = $q.GetResponse()
                Write-Catatan '  kepala'
                try { $kode = [int]$r.StatusCode; $isi = (New-Object IO.StreamReader($r.GetResponseStream(), $utf8)).ReadToEnd() } finally { $r.Dispose() }
                Write-Catatan "  $($isi.Length)"
                break
            } catch {
                $ex = $_.Exception; while ($ex.InnerException -and $ex -isnot [Net.WebException]) { $ex = $ex.InnerException }
                $kode = 0; if ($ex -is [Net.WebException] -and $ex.Response) { $kode = [int]$ex.Response.StatusCode; $ex.Response.Close() }
                Write-Catatan "galat $kode $url $($ex.Message)"
                if ($kode -in 401, 403, 404, 410) { break }
                Start-Sleep -Seconds (2 * $n)
            }
        }
        if ($milikKampus) { if ($kode) { $bersama.mati = 0 } else { $bersama.mati++ } }
        if ($berkas -and $kode -ne 0) { [IO.File]::WriteAllText($berkas, "$kode`n$isi", $utf8) }
        return @{ kode = $kode; isi = $isi }
    }
    # HTML menjadi daftar potongan teks per blok.
    function Get-Blok([string]$h) {
        $h = [regex]::Replace($h, '<(script|style|svg|noscript|select)\b.*?</\1>|<!--.*?-->', ' ', $opsi)
        $i = $h.IndexOf('<body'); if ($i -gt 0) { $h = $h.Substring($i) }
        $h = [regex]::Replace($h, '</?(p|div|li|ul|ol|tr|td|th|table|h\d|section|article|header|footer|nav|main|aside|br|span class="block"|dt|dd|dl|form|button|label)\b[^>]*>', "`n", $opsi)
        $h = [Net.WebUtility]::HtmlDecode([regex]::Replace($h, '<[^>]+>', ' '))
        return @($h -split "`n" | ForEach-Object { ($_ -replace '\s+', ' ').Trim() } | Where-Object { $_.Length -gt 1 })
    }
    function Get-Kutipan([string]$t, $m, [int]$lebar = 70) {
        $a = [Math]::Max(0, $m.Index - $lebar); $b = [Math]::Min($t.Length, $m.Index + $m.Length + $lebar)
        return ($t.Substring($a, $b - $a) -replace '\s+', ' ').Trim()
    }
    function Get-Bahasa([string]$t) {
        $en = [regex]::Matches($t, '\b(the|of|and|to|is|for|that|with|are|by)\b', $opsi).Count
        $id = [regex]::Matches($t, '\b(yang|dan|untuk|dengan|dari|pada|adalah|dalam|ini|oleh)\b', $opsi).Count
        if ($en + $id -lt 8) { return '' }
        $p = $en / ($en + $id)
        if ($p -ge 0.85) { return 'en' } elseif ($p -le 0.15) { return 'id' } else { return 'campur' }
    }
    # Sumber primer: artikel jurnal, prosiding, tesis, dan sejenisnya. Ditaksir dari bentuk rujukannya.
    function Test-Primer([string]$x) {
        if ($x -match '10\.\d{4,9}/978|\bISBN\b') { return $false }
        return [regex]::IsMatch($x, '\b10\.\d{4,9}/|\bjournals?\b|\bjurnal\b|\bvol(?:ume)?\b\.?|\bno\.\s*\d|\b\d{1,4}\s*\(\d{1,3}\)|proceedings?|prosiding|conference|symposium|dissertation|disertasi|\bthesis\b|\btesis\b|skripsi|\bet al\b.{0,200}\bpp?\.\s*\d', $opsi)
    }
    function Test-Issn([string]$x) {
        $d = $x.Replace('-', ''); $n = 0
        for ($i = 0; $i -lt 7; $i++) { $n += (8 - $i) * [int][string]$d[$i] }
        $c = (11 - $n % 11) % 11; $k = [string]$c; if ($c -eq 10) { $k = 'X' }
        return ($d[7].ToString().ToUpper() -eq $k)
    }
    $negaraPola = @{ ID = 'Indonesia'; MY = 'Malaysia'; SG = 'Singapore|Singapura'; TH = 'Thailand'; PH = 'Philippines|Filipina'; VN = 'Viet ?nam'; BN = 'Brunei'; TL = 'Timor[- ]Leste'; KH = 'Cambodia'; MM = 'Myanmar'; AU = 'Australia'; NZ = 'New Zealand'; JP = 'Japan|Jepang'; KR = 'South Korea|Korea Selatan|Republic of Korea'; CN = 'China|Tiongkok'; TW = 'Taiwan'; HK = 'Hong Kong'; IN = 'India'; PK = 'Pakistan'; BD = 'Bangladesh'; LK = 'Sri Lanka'; NP = 'Nepal'; AF = 'Afghanistan'; IR = 'Iran'; IQ = 'Iraq|Irak'; SA = 'Saudi Arabia|Arab Saudi'; AE = 'United Arab Emirates|\bUAE\b'; QA = 'Qatar'; KW = 'Kuwait'; OM = 'Oman'; YE = 'Yemen'; JO = 'Jordan'; LB = 'Lebanon'; PS = 'Palestine'; SY = 'Syria'; TR = 'Turkey|T.rkiye|Turki\b'; EG = 'Egypt|Mesir'; LY = 'Libya'; TN = 'Tunisia'; DZ = 'Algeria'; MA = 'Morocco|Maroko'; SD = 'Sudan'; NG = 'Nigeria'; GH = 'Ghana'; KE = 'Kenya'; ET = 'Ethiopia'; TZ = 'Tanzania'; UG = 'Uganda'; ZA = 'South Africa|Afrika Selatan'; ZW = 'Zimbabwe'; UZ = 'Uzbekistan'; KZ = 'Kazakhstan'; KG = 'Kyrgyzstan'; TJ = 'Tajikistan'; TM = 'Turkmenistan'; AZ = 'Azerbaijan'; RU = 'Russia|Rusia'; UA = 'Ukraine'; PL = 'Poland|Polandia'; RO = 'Romania'; BG = 'Bulgaria'; HU = 'Hungary|Hungaria'; CZ = 'Czech'; SK = 'Slovakia'; RS = 'Serbia'; HR = 'Croatia'; GR = 'Greece|Yunani'; IT = 'Italy|Italia\b'; ES = 'Spain|Spanyol'; PT = 'Portugal'; FR = 'France|Prancis'; DE = 'Germany|Jerman'; AT = 'Austria'; CH = 'Switzerland|Swiss'; NL = 'Netherlands|Belanda'; BE = 'Belgium'; GB = 'United Kingdom|\bUK\b|England|Inggris Raya|Scotland|Wales'; IE = 'Ireland'; SE = 'Sweden|Swedia'; NO = 'Norway'; FI = 'Finland'; DK = 'Denmark'; US = 'United States|\bUSA\b|\bU\.S\.A?\b|Amerika Serikat'; CA = 'Canada|Kanada'; MX = 'Mexico'; BR = 'Brazil|Brasil'; AR = 'Argentina'; CL = 'Chile'; CO = 'Colombia'; PE = '\bPeru\b' }
    function Get-Negara([string]$t) { return @($negaraPola.Keys | Where-Object { [regex]::IsMatch($t, '(?:\b|^)(?:' + $negaraPola[$_] + ')') } | Sort-Object) }
    $polaInst = '\b(Universit\w+|Univ\.?|Uniwersytet|Universidad\w*|Institut\w*|Politeknik|Polytechnic|College|Sekolah Tinggi|STIE\w*|STKIP|STMIK|STIKES\w*|STAI\w*|UIN|IAIN|IAI|UNISA|Poltekkes|Akademi|Academy|BRIN|Kementerian|Ministry|Hospital|Rumah Sakit|RSUD?|Badan Riset)\b'
    function Get-Institusi($blok) {
        $h = New-Object 'Collections.Generic.Dictionary[string,string]'
        foreach ($b in $blok) {
            $b = [regex]::Replace($b, '(?i)(scopus|sinta|orcid|wos|google scholar)\s*(author)?\s*(id)?\s*:?\s*[\d-]*\s*\.?', ';')
            foreach ($p in ($b -split '[,;()\[\]|/]| - ')) {
                $x = ($p -creplace '^.*?\b(?=(Universitas|Universiti|Institut|Politeknik|Sekolah Tinggi|UIN|IAIN) )', '' -replace '\s+Jl\b.*$', '').Trim(' .:-'); if ($x.Length -gt 90 -or $x.Length -lt 3) { continue }
                $m = [regex]::Match($x, $polaInst, $opsi); if (-not $m.Success) { continue }
                if ($x -match '^((Univ\w*|Institut\w*|College|Academy)|(College|Institute|Academy|Faculty) of (Medicine|Education|Science|Law|Engineering|Economics))$') { continue }
                $k = ($x.ToLower() -replace '[^a-z ]', ' ' -replace '\b(university|universitas|universiti|univ|of|institute|institut|the|department|faculty|fakultas|prodi)\b', ' ' -replace '\s+', ' ').Trim()
                if ($k -and -not $h.ContainsKey($k)) { $h[$k] = $x }
            }
        }
        return @($h.Values)
    }
    function Get-NamaOrang($blok) {
        $o = New-Object Collections.Generic.List[string]
        foreach ($b in $blok) {
            $x = ($b -split '[,(:;|]| - |Scopus|SINTA|Sinta ID|ORCID|Google')[0]
            $x = ($x -replace '\b(Prof|Assoc|Asst|Assist|Associate|Assistant|Professor|Dr|Drs|Dra|Hj?|Ir|Mr|Mrs|Ms|Apt|dr|drg|Ph\.?D|Ts|PhD)\b\.?', ' ' -replace '[^\p{L}\s''.-]', ' ' -replace '\s+', ' ').Trim(' .-')
            $n = $x.Split(' ').Count
            if ($n -lt 2 -or $n -gt 6 -or $x.Length -gt 50 -or $x -match $polaInst) { continue }
            if ($x -cnotmatch '^\p{Lu}' -or $x -match '\b(editor\w*|editorial|team|board|chief|reviewers?|journal|jurnal|submission|managing|section|layout|mitra|bestari|dewan|redaksi|penyunting|indonesia|policy|stud(?:y|ies)|komunikasi|media|budaya|sastra|ilmu|manajemen|hukum|teknologi|pendidikan|education|sciences?|languages?|linguistics?|management|engineering|communication|economics?|ekonomi|psychology|psikologi|health|kesehatan|law|islam|technology|accounting|akuntansi|agriculture|research|administration|focus|scope|fields?|expertise|bidang|peer|login|make|about|current|archives|vol|for|and|the|support|contact)\b') { continue }
            if (-not $o.Contains($x)) { $o.Add($x) }
        }
        return @($o)
    }
    $bulan = @{ jan = 1; feb = 2; mar = 3; apr = 4; may = 5; mei = 5; jun = 6; jul = 7; aug = 8; agu = 8; sep = 9; oct = 10; okt = 10; nov = 11; dec = 12; des = 12 }
    $polaBulan = '\b(jan(?:uar[yi])?|feb(?:ruar[yi])?|mar(?:ch|et)?|apr(?:il)?|may|mei|jun[ei]?|jul[yi]?|aug(?:ust)?|agustus|sept?(?:ember)?|o[ck]t(?:ober)?|nov(?:ember)?|de[cs](?:ember)?)\b'

    $f = @{ s = $j.s; id = $j.id; galat = ''; ojs = ''; basis = ''; laman = @{}; rusak = @(); issn = @(); temuan = @(); terbitan = @(); sampel = @(); editor = $null; mitra = $null; rangkap = @(); crossref = $null; doaj = $null; gagalMuat = 0; janggal = @() }
    $h = Get-Laman $j.url
    if ($h.kode -eq 0) { throw 'Situs tidak menjawab' }
    if ($h.kode -ne 200) { $f.galat = "Situs tidak dapat dibuka (kode $($h.kode))"; return ($f | ConvertTo-Json -Depth 8 -Compress) }
    $f.judul = ([Net.WebUtility]::HtmlDecode([regex]::Match($h.isi, '<title>(.*?)</title>', $opsi).Groups[1].Value) -replace '\s+', ' ').Trim()
    $f.ojs = [regex]::Match($h.isi, 'Open Journal Systems ([\d.]+)').Groups[1].Value
    $basis = [regex]::Match($h.isi, 'https?://[^"'']+?/index\.php/[A-Za-z0-9_-]+(?=/(?:about|issue|login|search))').Value
    if (-not $basis) { $basis = $j.url.TrimEnd('/') }
    $f.basis = $basis
    $inang = ([uri]$basis).Host
    $robots = Get-Laman "https://$inang/robots.txt" 1
    if ($robots.kode -eq 200 -and $robots.isi -match '(?im)^\s*User-agent:\s*\*\s*(?:\r?\n\s*(?!User-agent)[^\r\n]*)*?\r?\n\s*Disallow:\s*/\s*$') { $f.galat = 'robots.txt melarang perayapan'; return ($f | ConvertTo-Json -Depth 8 -Compress) }

    # --- Halaman kebijakan yang tertaut dari beranda ---
    $tautan = @{}
    foreach ($m in [regex]::Matches($h.isi, '<a\b[^>]*href="\s*(?:https?://[^/"]+)?' + [regex]::Escape(([uri]$basis).AbsolutePath) + '/([^"#?]+)[^"]*"[^>]*>(.*?)</a>', $opsi)) {
        $p = $m.Groups[1].Value.Trim().TrimEnd('/')
        if ($p -match '^(issue|article|login|user|search|gateway|catalog|information|announcement|index|ai$|oai|\$)' -or $p -match '\.(pdf|docx?)$') { continue }
        $t = ([Net.WebUtility]::HtmlDecode([regex]::Replace($m.Groups[2].Value, '<[^>]+>', ' ')) -replace '\s+', ' ').Trim()
        if (-not $tautan.ContainsKey($p) -or ($t -and -not $tautan[$p])) { $tautan[$p] = $t }
    }
    $f.tautan = $tautan.Count
    $versi35 = $f.ojs -like '3.5*'
    $tim = 'about/editorialTeam'; if ($versi35) { $tim = 'about/editorialMasthead' }
    foreach ($p in 'about', 'about/submissions', 'about/contact', $tim) { if (-not @($tautan.Keys | Where-Object { $_ -eq $p }).Count) { $tautan[$p] = '' } }

    $blokLaman = @{}; $mentah = @{}; $hitung = @{}
    foreach ($p in @($tautan.Keys | Sort-Object | Select-Object -First 45)) {
        $r = Get-Laman "$basis/$p"
        if ($r.kode -eq 0) { $f.gagalMuat++; if ($f.gagalMuat -ge 3) { throw 'Terlalu banyak halaman tidak menjawab' }; continue }
        if ($r.kode -ne 200) { if ($tautan[$p]) { $f.rusak += @{ j = $p; t = $tautan[$p]; k = $r.kode } }; continue }
        $mentah[$p] = $r.isi
        $blokLaman[$p] = Get-Blok $r.isi
        foreach ($b in @($blokLaman[$p] | Select-Object -Unique)) { $hitung[$b] = 1 + [int]$hitung[$b] }
    }
    # Potongan yang berulang di banyak halaman adalah menu, kepala, kaki, atau bilah sisi.
    $ambang = [Math]::Max(3, [Math]::Ceiling($blokLaman.Count * 0.45))
    $isiLaman = @{}; $blokIsi = @{}
    foreach ($p in $blokLaman.Keys) { $blokIsi[$p] = @($blokLaman[$p] | Where-Object { $hitung[$_] -lt $ambang }); $isiLaman[$p] = $blokIsi[$p] -join ' | ' }
    $bingkai = @($hitung.Keys | Where-Object { $hitung[$_] -ge $ambang }) -join ' | '
    $beranda = (Get-Blok $h.isi) -join ' | '

    $aturan = @(
        @('etika', 'ethic|^pes$|cope', 'ethic|etika'), @('telaah', 'peer|^prp$|reviewprocess', 'peer[- ]?review|penelaahan'), @('editor', 'editorial(team|masthead|board)|^team', 'editorial (team|board|masthead)|dewan (redaksi|editor)|tim editor'),
        @('mitra', '^reviewers?$|reviewerlist|mitra|^reviewers?acknow', '^(peer[- ]?)?reviewers?$|mitra bestari|list of reviewers'), @('biaya', 'fee|apc|charge', 'fee|charge|\bapc\b|biaya'), @('panduan', 'guide|submissions|panduan|^ga$', 'guide|guideline|panduan|petunjuk'),
        @('ai', 'ai-?policy', '\bai\b.*(policy|usage)|artificial|kecerdasan'), @('plagiasi', 'plagiar|^pp$', 'plagiar'), @('akses', 'openaccess|open-access', 'open access|akses terbuka'), @('hakcipta', 'copyright|licen', 'copyright|licen[sc]e|hak cipta'),
        @('arsip', 'archiving|archivingpolicy|repository|^pap$', 'archiving|pengarsipan|repository'), @('jadwal', 'frequency', 'frequency|frekuensi|schedule'), @('jenis', 'section|manuscript', 'section polic|types? of manuscript|manuscript type'),
        @('kepengarangan', 'authorcriteria|authorship', 'authorship|kepengarangan'), @('pelanggaran', 'allegation|misconduct', 'misconduct|allegation'), @('pasca', 'post-?publication|discussion', 'post-?publication|discussion'),
        @('koreksi', 'retract|correct|corrig|withdraw', 'retract|corrig|errat|correction|withdraw'), @('kepemilikan', 'owner', 'ownership|kepemilikan'), @('konflik', 'coi|conflict', 'conflict|konflik'), @('kontak', 'contact', 'contact|kontak'),
        @('lingkup', 'scope|^about$|focus', 'scope|lingkup|about the journal'), @('indeks', 'index(ing|service)|^is$|abstract', 'index|pengindeks'), @('crossmark', 'crossmark', 'crossmark'))
    $milik = @{}
    foreach ($a in $aturan) {
        $cocok = @($blokLaman.Keys | Where-Object { $_ -match $a[1] -or ($tautan[$_] -and $tautan[$_] -match $a[2]) } | Sort-Object)
        if ($a[0] -eq 'telaah') { $cocok = @($cocok | Where-Object { $_ -notmatch '^reviewers?$' }) }
        if (-not $cocok.Count) { continue }
        $teks = ($cocok | ForEach-Object { $isiLaman[$_] }) -join ' | '
        $milik[$a[0]] = $teks
        $utama = @($cocok | Sort-Object { - $isiLaman[$_].Length })[0]
        $f.laman[$a[0]] = @{ u = $utama; k = [regex]::Matches($teks, '\w+').Count }
    }
    $semuaTeks = ($isiLaman.Keys | Sort-Object | ForEach-Object { $isiLaman[$_] }) -join ' | '

    Write-Catatan 'halaman dibaca'
    # --- 16 klausul COPE (unsur C.4): halaman sendiri, atau disebut di halaman lain ---
    $klausul = @(
        @('a', '', '(?:e-?|p-?)?ISSN'), @('b', 'lingkup', 'aims? (?:and|&) scope|focus (?:and|&) scope|ruang lingkup'), @('c', 'jenis', 'original (?:research )?articles?|review articles?|artikel (?:hasil )?penelitian'),
        @('d', 'jadwal', '(?:published|issued|publishes|terbit)\b.{0,60}(?:twice|times|kali|\d+ issues|every|monthly|quarterly|january|june|april|october|maret|agustus|desember)'), @('e', 'akses', 'open access|akses terbuka'), @('f', 'kontak', '[\w.+-]+@[\w-]+\.[\w.]+'),
        @('g', 'hakcipta', 'copyright|hak cipta'), @('h', '', 'creative commons|CC[- ]BY'), @('i', 'kepemilikan', 'ownership|owned by|kepemilikan'), @('j', 'kepengarangan', 'authorship (?:criteria|should|must|is)|substantial contributions?|kriteria kepengarangan'),
        @('k', 'pelanggaran', 'research misconduct|allegations? of|pelanggaran (?:etik|riset)'), @('l', 'pasca', 'post-?publication'), @('m', 'koreksi', 'retraction|corrigendum|erratum|pencabutan artikel'), @('n', 'arsip', 'LOCKSS|CLOCKSS|PKP PN|Portico|electronic archiving|archiving policy|pengarsipan'),
        @('o', 'konflik', 'conflicts? of interest|competing interests?|konflik kepentingan'), @('p', 'plagiasi', 'plagiaris|plagiat|plagiasi'))
    $f.cope = @{}
    foreach ($k in $klausul) {
        $url = ''; $cara = 0
        if ($k[1] -and $f.laman.ContainsKey($k[1]) -and ($f.laman[$k[1]].k -ge 25 -or ($k[1] -eq 'jadwal' -and $f.laman[$k[1]].k -ge 8))) { $cara = 2; $url = $f.laman[$k[1]].u }
        else {
            $di = @($isiLaman.Keys | Where-Object { [regex]::IsMatch($isiLaman[$_], $k[2], $opsi) } | Sort-Object)
            if ($di.Count) { $cara = 1; $url = $di[0] } elseif ([regex]::IsMatch($bingkai + ' | ' + $beranda, $k[2], $opsi) -and $k[0] -in 'a', 'f', 'h', 'g') { $cara = 1; $url = '' }
        }
        $f.cope[$k[0]] = @{ c = $cara; u = $url }
    }

    Write-Catatan 'cope'
    # --- Mutu isi kebijakan ---
    $t = [string]$milik['etika']; $f.etikaCope = [regex]::IsMatch($t, '\bCOPE\b|Committee on Publication Ethics', $opsi)
    $t = [string]$milik['telaah']; if (-not $t) { $t = [string]$milik['lingkup'] + [string]$milik['etika'] }
    $f.telaah = @{
        tipe = [regex]::Match($t, '(?:double|single|triple)[- ]?(?:blind|anonymous)|open (?:peer )?review|anonymous(?:ly)? review', $opsi).Value
        jumlah = [regex]::IsMatch($t, '\b(?:one|two|three|four|at least|minimum|\d|dua|tiga)\b[^.|]{0,40}\b(?:reviewers?|referees?|experts?|mitra bestari|reviewer)\b', $opsi)
        waktu = [regex]::IsMatch($t, '\b(?:\d+|one|two|three|four|six|eight)\b[^.|]{0,20}\b(?:weeks?|days?|months?|minggu|hari|bulan)\b', $opsi)
        kriteria = [regex]::IsMatch($t, 'originality|novelty|methodolog|scientific merit|criteria|kebaruan|orisinal', $opsi)
        keputusan = [regex]::IsMatch($t, 'accept|reject|revision|final decision|keputusan|diterima', $opsi)
        similaritas = [regex]::IsMatch($t, 'plagiar|similarity|turnitin|similaritas', $opsi)
        tahapan = [regex]::IsMatch($t, '(?:initial|preliminary|pre-?|desk)[- ]?(?:screening|review|evaluation|check|assessment)|\b(?:stages?|steps?|rounds?|workflow|flowchart)\b|first(?:ly)?,? .{0,80}\bthen\b|tahap|alur|\b(?:editors?|reviewers?)\s+(?:will\s+)?(?:sends?|forwards?|returns?|assigns?)\b|(?:sent|forwarded|assigned) to (?:the |at least |two )*reviewers?|dikirim(?:kan)? (?:ke|kepada) (?:mitra|reviewer)', $opsi)
        kualifikasi = [regex]::IsMatch($t, '\b(?:reviewers?|referees?|mitra bestari)\b[^.|]{0,90}\b(?:expert\w*|qualif\w*|competen\w*|experienced?|speciali[sz]\w*|h-index|pakar|ahli|kompeten\w*|kualifikasi)\b|\b(?:expert\w*|qualified|competent|experienced)\b[^.|]{0,50}\b(?:reviewers?|referees?)\b', $opsi)
    }
    $f.jalurCepat = ''
    $m = [regex]::Match($semuaTeks, 'fast[- ]?track', $opsi); if ($m.Success) { $f.jalurCepat = Get-Kutipan $semuaTeks $m }
    $t = [string]$milik['ai']; $kal = @($t -split '[.|;]')
    $f.ai = @{
        penulis = @($kal | Where-Object { $_ -match '\b(authors?|penulis)\b' -and $_ -match 'disclos|declar|acknowledg|transparen|state|report|ungkap|menyatakan' }).Count -gt 0
        editor = @($kal | Where-Object { $_ -match '\b(editors?|editorial)\b' -and $_ -match '\b(ai|artificial|tools?|llms?|generative|upload|confidential\w*)\b' }).Count -gt 0
        mitra = @($kal | Where-Object { $_ -match '\b(reviewers?|mitra bestari)\b' -and $_ -match '\b(not|prohibit\w*|never|cannot|forbidden|avoid|refrain|dilarang|tidak)\b' }).Count -gt 0
    }
    $t = [string]$milik['panduan']
    $mentahPanduan = ($mentah.Keys | Where-Object { $_ -match 'guide|submissions|panduan' } | ForEach-Object { $mentah[$_] }) -join ' '
    $f.panduan = @{
        kata = [regex]::Matches($t, '\w+').Count
        gaya = [regex]::Match($t, '\b(APA|IEEE|Chicago|Vancouver|Harvard|AMA|MLA|Turabian)\b').Value
        templat = [regex]::IsMatch($mentahPanduan + $h.isi, 'href="[^"]*(?:template|\.docx?|\.dotx?)[^"]*"|<a\b[^>]*>(?:(?!</a>).){0,200}template', $opsi)
    }
    $f.bahasa = @{ beranda = Get-Bahasa $beranda; kebijakan = Get-Bahasa $semuaTeks }
    $f.bebasBiaya = [regex]::IsMatch([string]$milik['biaya'], 'free of charge|no (?:charge|fee)|tidak (?:dipungut|dikenakan)|gratis|does not charge', $opsi)
    $m = [regex]::Match($beranda + ' | ' + $semuaTeks, '(?:\d{1,3}\s*/\s*[CE]\s*/\s*(?:C3|KPT)[^|]{0,80}|(?:valid|berlaku)\s+(?:until|from|through|sampai|hingga|mulai)[^|]{0,80}|masa berlaku[^|]{0,80})', $opsi)
    $f.masaBerlaku = ''; if ($m.Success) { $f.masaBerlaku = Get-Kutipan ($beranda + ' | ' + $semuaTeks) $m 30 }
    $f.sertifikat = [regex]::IsMatch($h.isi, '<img[^>]*(?:sertif|certificate|akreditasi)[^>]*>', $opsi)
    $f.sintaTautan = [regex]::Match($h.isi, 'https?://sinta\.[^"'']+/journals/[^"'']+', $opsi).Value

    # Prapublikasi (D.1): label pada beranda, menu, atau halaman jurnal. Diperiksa lagi pada arsip di bawah.
    $polaPra = '\b(?:articles? in[- ]press|issues? in[- ]progress|online first|early view|accepted manuscripts?)\b'
    $f.prapub = [regex]::Match($beranda + ' | ' + (@($tautan.Values) -join ' | '), $polaPra, $opsi).Value
    # C.4 a dan f: ISSN harus bertautan ke basis data ISSN, kontak harus memuat alamat fisik.
    $f.issnTaut = [regex]::IsMatch($h.isi, 'href="[^"]*(?:portal\.issn\.org|issn\.(?:brin|lipi|pdii\.lipi)\.go\.id)', $opsi)
    $f.alamat = [regex]::IsMatch([string]$milik['kontak'] + ' | ' + $bingkai + ' | ' + $beranda, '\b(?:Jl|Jln|Jalan|Street|Raya)\b\.?\s*\w+|Kode Pos|\b61\d{3}\b', $opsi)

    Write-Catatan 'mutu'
    # --- Dewan editor dan mitra bestari ---
    function Get-Dewan([string]$kunci) {
        $ps = @($blokIsi.Keys | Where-Object { $_ -match $kunci } | Sort-Object { - $isiLaman[$_].Length })
        if (-not $ps.Count) { return $null }
        $b = $blokIsi[$ps[0]]; $t = $isiLaman[$ps[0]]
        $idS = @([regex]::Matches($t + ' ' + $mentah[$ps[0]], '(?:authorId=|Scopus[^0-9|<]{0,40}|\b)([5-7]\d{9,10})\b', $opsi) | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique)
        return @{ u = $ps[0]; kata = [regex]::Matches($t, '\w+').Count; negara = @(Get-Negara $t); inst = @(Get-Institusi $b | Select-Object -First 80); scopus = $idS.Count; idS = $idS; nama = @(Get-NamaOrang $b | Select-Object -First 120) }
    }
    $f.editor = Get-Dewan 'editorial(team|masthead|board)'
    $f.mitra = Get-Dewan '^reviewers?$|reviewerlist|mitra|^reviewers?acknow'
    # h-indeks editor yang mencantumkan ORCID, dihitung OpenAlex. Yang disimpan hanya jumlahnya, bukan nama.
    $f.hindeks = $null
    if ($f.editor) {
        $orc = @([regex]::Matches($mentah[$f.editor.u], 'orcid\.org/(\d{4}-\d{4}-\d{4}-\d{3}[\dX])') | ForEach-Object { $_.Groups[1].Value } | Select-Object -Unique -First 50)
        if ($orc.Count) {
            try {
                $uo = 'https://api.openalex.org/authors?per-page=100&select=orcid,summary_stats&filter=orcid:' + ($orc -join '|'); if ($env:OPENALEX_API_KEY) { $uo += '&api_key=' + $env:OPENALEX_API_KEY }
                $hi = @{}; foreach ($x in @((Invoke-RestMethod $uo -UserAgent 'statistik-publikasi/1.0' -TimeoutSec 30).results)) { $v = [int]$x.summary_stats.h_index; if (-not $hi.ContainsKey($x.orcid) -or $v -gt $hi[$x.orcid]) { $hi[$x.orcid] = $v } }
                $f.hindeks = @{ orcid = $orc.Count; n = $hi.Count; h3 = @($hi.Values | Where-Object { $_ -ge 3 }).Count; h5 = @($hi.Values | Where-Object { $_ -ge 5 }).Count }
            } catch { if ($dulu) { $f.hindeks = $dulu.hindeks } }
        }
    }
    if ($f.editor -and $f.mitra) {
        $idSama = @($f.editor.idS | Where-Object { $f.mitra.idS -contains $_ })
        $kunciNama = { param($x) ($x.ToLower() -replace '[^a-z ]', '' -replace '\s+', ' ').Trim() }
        $nm = @{}; foreach ($x in $f.mitra.nama) { $nm[(& $kunciNama $x)] = $x }
        $f.rangkap = @($f.editor.nama | Where-Object { $nm.ContainsKey((& $kunciNama $_)) } | Select-Object -Unique)
        $f.rangkapId = $idSama.Count
    }
    foreach ($d in $f.editor, $f.mitra) { if ($d) { $d.Remove('idS'); $d.jmlNama = @($d.nama).Count; $d.Remove('nama') } }

    Write-Catatan 'dewan'
    # --- Sisa salin-tempel dari jurnal lain ---
    $dikenal = @{}; foreach ($x in $semua) { foreach ($i in $x.issn) { $dikenal[$i] = $x } }
    $issnHalaman = @{}
    foreach ($p in $blokLaman.Keys) { foreach ($m in [regex]::Matches($isiLaman[$p], '(?<![\d-])\d{4}-\d{3}[\dXx](?![\d-])')) { $dpn = $isiLaman[$p].Substring([Math]::Max(0, $m.Index - 50), [Math]::Min(50, $m.Index)); if (-not $dikenal.ContainsKey($m.Value.ToUpper()) -and $dpn -notmatch 'ISSN') { continue }; if (-not $issnHalaman.ContainsKey($m.Value)) { $issnHalaman[$m.Value] = @{ l = $p; q = Get-Kutipan $isiLaman[$p] $m 40 } } } }
    foreach ($m in [regex]::Matches($bingkai + ' | ' + $beranda, '(?i)ISSN[^\d]{0,40}\d{4}-\d{3}[\dXx](?![\d-])|(?<![\d-])\d{4}-\d{3}[\dXx](?![\d-])')) { foreach ($n in [regex]::Matches($m.Value, '(?<![\d-])\d{4}-\d{3}[\dXx](?![\d-])')) { if ($m.Value -notmatch 'ISSN' -and -not $dikenal.ContainsKey($n.Value.ToUpper())) { continue }; $issnHalaman[$n.Value] = @{ l = ''; q = 'Kepala, kaki, atau bilah sisi situs' } } }
    foreach ($i in $issnHalaman.Keys) {
        $a = $i.Substring(0, 4); $b = $i.Substring(5, 3)
        $st = 'lain'
        if ($j.issn -contains $i.ToUpper()) { $st = 'cocok' }
        elseif ($dikenal.ContainsKey($i.ToUpper())) { $st = 'jurnal-lain' }
        elseif (-not (Test-Issn $i)) { $st = 'tidak-sah' }
        $pemilik = ''; if ($st -eq 'jurnal-lain') { $pemilik = $dikenal[$i.ToUpper()].nama }
        $f.issn += @{ n = $i.ToUpper(); st = $st; p = $pemilik; l = $issnHalaman[$i].l; q = $issnHalaman[$i].q }
    }
    $kataSendiri = @(($j.nama.ToLower() -replace '[^a-z ]', ' ').Split(' ') | Where-Object { $_.Length -gt 3 })
    foreach ($p in @($isiLaman.Keys | Where-Object { $_ -notmatch 'index|history|reviewer|editorial|acknowl|contact|announce|scopuscit' } | Sort-Object)) {
        $t = $isiLaman[$p]; $sudah = @{}
        foreach ($x in $semua) {
            if ($x.s -eq $j.s) { continue }
            $pola = @([regex]::Escape($x.nama))
            if ($x.s -cmatch '^[A-Z]{5,}$|^JKMP$|^JBMP$|^JIMS$|^PELS$|^PSSH$|^IJIS$|^JEES$|^MJAP$') { $pola += '\b' + [regex]::Escape($x.s) + '\b' }
            if ($x.nama -match '^(Rechtsidee|Nabatia)$') { $pola = @('\b' + $x.nama + '\b') }
            $m = [regex]::Match($t, '(?<![\w])(?:' + ($pola -join '|') + ')(?![\w])')
            if ($m.Success) {
                $q = Get-Kutipan $t $m
                if ($q -match 'https?://|doi|Vol\.|\(\d{4}\)') { continue }
                $f.temuan += @{ t = 'nama-jurnal'; l = $p; q = $q; x = $x.nama }
            }
        }
        foreach ($m in [regex]::Matches($t, '((?:[A-Z][\w&-]+,? )(?:(?:of|and|the|in|on|for|&|[A-Z][\w&-]+),? ){1,9})\(' + [regex]::Escape($j.s) + '\)')) {
            $w = @(($m.Groups[1].Value.ToLower() -replace '[^a-z ]', ' ').Split(' ') | Where-Object { $_.Length -gt 3 -and $_ -notin 'journal', 'jurnal', 'indonesian', 'international', 'with', 'from' })
            if ($w.Count -ge 2 -and @($w | Where-Object { $kataSendiri -contains $_ }).Count / $w.Count -lt 0.34 -and -not $sudah.a) { $sudah.a = 1; $f.temuan += @{ t = 'nama-jurnal'; l = $p; q = Get-Kutipan $t $m; x = $m.Groups[1].Value.Trim() } }
        }
        if ($j.bidang -ne 'Ilmu Hukum' -and $j.bidang -notmatch 'Multidisiplin') {
            $m = [regex]::Match($t, 'legal scholarship|fields? of Legal Studies|normative or doctrinal', $opsi)
            if ($m.Success) { $f.temuan += @{ t = 'bidang-lain'; l = $p; q = Get-Kutipan $t $m; x = 'bidang hukum' } }
        }
        $m = [regex]::Match($t, 'lorem ipsum|\[(?:journal name|nama jurnal|insert[^\]]*)\]', $opsi)
        if ($m.Success) { $f.temuan += @{ t = 'teks-contoh'; l = $p; q = Get-Kutipan $t $m; x = '' } }
    }
    # Tautan ke situs jurnal penerbit lain, di beranda maupun halaman kebijakan.
    $asing = @{}
    foreach ($p in @('') + @($mentah.Keys | Sort-Object)) {
        $src = $h.isi; if ($p) { $src = $mentah[$p] }
        foreach ($m in [regex]::Matches($src, '<a\b[^>]*href="(https?://([^/"]+)/[^"]*index\.php/[^"]*)"[^>]*>(.*?)</a>', $opsi)) {
            $d = $m.Groups[2].Value.ToLower()
            if ($d -match 'umsida\.ac\.id$|pkp\.sfu\.ca$|sinta|garuda|moraref|crossref' -or $asing.ContainsKey($d)) { continue }
            if ($m.Groups[1].Value -notmatch '/(information|about|login|user|submission|index$|[A-Za-z]*(policy|guide|ethic|fee|scope|template|statement)[A-Za-z]*)') { continue }
            $asing[$d] = @{ t = 'tautan-luar'; l = $p; q = (([regex]::Replace($m.Groups[3].Value, '<[^>]+>', ' ') -replace '\s+', ' ').Trim()); x = $m.Groups[1].Value }
        }
    }
    $f.temuan += @($asing.Values)
    foreach ($k in 'etika', 'telaah', 'biaya', 'ai', 'plagiasi', 'akses', 'arsip', 'kepengarangan', 'pelanggaran', 'pasca', 'koreksi', 'kepemilikan', 'jadwal') { if ($f.laman.ContainsKey($k) -and $f.laman[$k].k -lt 15) { $f.temuan += @{ t = 'laman-kosong'; l = $f.laman[$k].u; q = ''; x = $tautan[$f.laman[$k].u] } } }

    Write-Catatan 'salin-tempel'
    # --- Terbitan tiga tahun terakhir ---
    $idTerbit = New-Object Collections.Generic.List[string]
    for ($n = 1; $n -le 4; $n++) {
        $u = "$basis/issue/archive"; if ($n -gt 1) { $u += "/$n" }
        $r = Get-Laman $u; if ($r.kode -ne 200) { break }
        if (-not $f.prapub) { $f.prapub = [regex]::Match($r.isi, $polaPra, $opsi).Value }
        $baru = 0
        foreach ($m in [regex]::Matches($r.isi, '/issue/view/(\d+)(?=["/])')) { if (-not $idTerbit.Contains($m.Groups[1].Value)) { $idTerbit.Add($m.Groups[1].Value); $baru++ } }
        if (-not $baru -or $r.isi -notmatch ('issue/archive/' + ($n + 1) + '\b')) { break }
    }
    $f.jmlTerbitan = $idTerbit.Count
    $lama = 0; $artikelSampel = New-Object Collections.Generic.List[string]
    foreach ($id in $idTerbit) {
        $batasLama = 3; if ($f.janggal.Count) { $batasLama = 20 } # arsip dengan nomor janggal tidak berurutan, jadi dibaca lebih jauh
        if ($lama -ge $batasLama -or $f.terbitan.Count -ge 60) { break }
        $r = Get-Laman "$basis/issue/view/$id"
        if ($r.kode -eq 0) { $f.gagalMuat++; if ($f.gagalMuat -ge 3) { throw 'Terlalu banyak halaman tidak menjawab' } }
        if ($r.kode -ne 200) { continue }
        $jd = ([Net.WebUtility]::HtmlDecode([regex]::Match($r.isi, '<title>(.*?)</title>', $opsi).Groups[1].Value) -replace '\s+', ' ').Trim()
        $jd = ($jd -split ' \| ')[0]
        $mt = [regex]::Match($jd, '\((\d{4})\)'); if (-not $mt.Success) { $mt = [regex]::Match($jd, '\b(20\d{2})\b') }
        $tgl = ''
        $teksT = ([Net.WebUtility]::HtmlDecode([regex]::Replace($r.isi, '<[^>]+>', ' ')) -replace '\s+', ' ')
        $mp = [regex]::Match($teksT, '(?:Published|Diterbitkan|Terbit|Publish(?:ed)? ?Date|Tanggal Terbit)\s*:?\s*(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})[-/ ]([A-Za-z]{3,9}|\d{1,2})[-/ ](\d{4})|([A-Za-z]{3,9})\.? (\d{1,2}),? (\d{4}))', $opsi)
        if ($mp.Success) {
            $g = $mp.Groups
            if ($g[1].Success) { $tgl = $g[1].Value + '-' + $g[2].Value + '-' + $g[3].Value }
            elseif ($g[4].Success) { $bl = $g[5].Value; if ($bl -match '^\d+$') { $bl = [int]$bl } else { $bl = $bulan[$bl.Substring(0, 3).ToLower()] }; if ($bl) { $tgl = '{0}-{1:00}-{2:00}' -f $g[6].Value, [int]$bl, [int]$g[4].Value } }
            else { $bl = $bulan[$g[7].Value.Substring(0, 3).ToLower()]; if ($bl) { $tgl = '{0}-{1:00}-{2:00}' -f $g[9].Value, [int]$bl, [int]$g[8].Value } }
        }
        $th = 0; if ($mt.Success) { $th = [int]$mt.Groups[1].Value } elseif ($tgl) { $th = [int]$tgl.Substring(0, 4) }
        $vj = [regex]::Match($jd, 'Vol\w*\.?\s*(\d+)', $opsi)
        if ($vj.Success -and [int64]$vj.Groups[1].Value -gt 150 -and $vj.Groups[1].Value -ne "$th") { $f.janggal += @{ i = $id; j = $jd } }
        if ($th -and $th -lt $kini - 3) { $lama++; continue }
        $lama = 0
        $bm = @([regex]::Matches($jd, $polaBulan, $opsi)); $bn = 0; if ($bm.Count) { $bn = $bulan[$bm[$bm.Count - 1].Value.Substring(0, 3).ToLower()] }
        $ar = @{}; $gl = @{}
        foreach ($m in [regex]::Matches($r.isi, '/article/(?:view|download)/(\d+)(/\d+)?')) { $ar[$m.Groups[1].Value] = 1; if ($m.Groups[2].Success) { $gl[$m.Groups[1].Value] = 1 } }
        $mv = [regex]::Match($jd, 'Vol\w*\.?\s*(\w+)', $opsi); $mn = [regex]::Match($jd, '\bNo\w*\.?\s*([\w-]+)', $opsi)
        $f.terbitan += @{ i = $id; j = $jd; th = $th; tgl = $tgl; bln = [int]$bn; n = $ar.Count; pdf = $gl.Count; v = $mv.Groups[1].Value; no = $mn.Groups[1].Value }
        if ($artikelSampel.Count -lt 10) { foreach ($a in @($ar.Keys | Sort-Object { [int]$_ } | Select-Object -First 5)) { if ($artikelSampel.Count -lt 10) { $artikelSampel.Add($a) } } }
    }

    Write-Catatan 'terbitan'
    # --- Contoh artikel terbaru ---
    $pdfDiuji = $false; $macet = 0; $alamatPdf = New-Object Collections.Generic.List[string]
    foreach ($a in $artikelSampel) {
        if ($macet -ge 2) { break }
        $r = Get-Laman "$basis/article/view/$a" 1 12000; if ($r.kode -ne 200) { if ($r.kode -eq 0) { $macet++ }; $f.sampel += @{ a = $a; k = $r.kode }; continue }
        $meta = { param($n) @([regex]::Matches($r.isi, '<meta name="' + $n + '"[^>]*content="([^"]*)"', $opsi) | ForEach-Object { [Net.WebUtility]::HtmlDecode($_.Groups[1].Value).Trim() }) }
        $rujuk = @(& $meta 'citation_reference'); $baruR = 0; $adaT = 0; $primer = @($rujuk | Where-Object { Test-Primer $_ }).Count
        foreach ($x in $rujuk) { $y = @([regex]::Matches(($x -replace 'https?://\S+', ''), '(?<!\d)(19[5-9]\d|20[0-3]\d)(?!\d)') | ForEach-Object { [int]$_.Value } | Where-Object { $_ -le $kini }); if ($y.Count) { $adaT++; if (($y | Measure-Object -Maximum).Maximum -ge $kini - 10) { $baruR++ } } }
        $abs = (& $meta 'DC\.Description') -join ' '
        $pdf = @(& $meta 'citation_pdf_url')[0]; $pk = -1
        if ($pdf -and -not $pdfDiuji) {
            $pdfDiuji = $true; $pk = 0
            Write-Catatan "pdf $pdf"
            try { $q = [Net.HttpWebRequest]::Create($pdf); $q.UserAgent = 'statistik-publikasi/1.0'; $q.Timeout = 20000; $q.AddRange(0, 7); $z = $q.GetResponse(); try { $bf = New-Object byte[] 8; $nb = $z.GetResponseStream().Read($bf, 0, 8); if ([Text.Encoding]::ASCII.GetString($bf, 0, $nb) -like '%PDF*') { $pk = 1 } } finally { $q.Abort(); $z.Dispose() } } catch {
                # Tidak menjawab berarti tidak terperiksa; hanya penolakan dari server yang dihitung gagal.
                $ex = $_.Exception; while ($ex.InnerException -and $ex -isnot [Net.WebException]) { $ex = $ex.InnerException }
                if ($pk -ne 1) { if ($ex -is [Net.WebException] -and $ex.Response) { $ex.Response.Close() } else { $pk = -1 } }
            }
        }
        if ($pdf) { $alamatPdf.Add($pdf) }
        $in = @(& $meta 'citation_author_institution' | Where-Object { $_ }); $pn = @(& $meta 'citation_author' | Where-Object { $_ })
        # G.2: nama minimal dua kata, nama belakang tidak satu huruf, tanpa gelar.
        $nmBuruk = @($pn | Where-Object { $w = @($_.Trim() -split '\s+'); $w.Count -lt 2 -or $w[-1] -match '^\p{L}\.?$' -or $_ -match '\b(Prof|Dr|Drs|Dra|Ir|S\.?Pd|M\.?Pd|M\.?Si|M\.?Kes|S\.?T|M\.?T|S\.?E|M\.?M|S\.?H|M\.?H|Ph\.?D)\b\.' }).Count
        $f.sampel += @{ a = $a; k = 200; doi = @(& $meta 'citation_doi')[0]; issn = @(& $meta 'citation_issn')[0]; pdf = [bool]$pdf; pk = $pk; r = $rujuk.Count; rt = $adaT; rb = $baruR; bhs = (Get-Bahasa $abs); abs = [regex]::Matches($abs, '\w+').Count; rp = $primer; np = $pn.Count; nb = $nmBuruk; ni = $in.Count; nn = @($in | Where-Object { (Get-Negara $_).Count }).Count; kunci = @(& $meta 'DC\.Subject').Count; riwayat = [regex]::IsMatch($r.isi, '\b(Received|Accepted|Submitted|Diterima)\b\s*(?:<[^>]+>|\s|:){0,12}\d', $opsi) }
    }

    # --- Sembilan unsur kelengkapan PDF (G.1), hanya bila pdftotext tersedia (di GitHub Actions) ---
    $f.galley = $null
    if (Get-Command pdftotext -ErrorAction SilentlyContinue) {
        $uji = New-Object Collections.Generic.List[object]
        foreach ($a in @($alamatPdf | Select-Object -Unique)) {
            if ($uji.Count -ge 3 -or $macet -ge 2) { break }
            $tmp = [IO.Path]::GetTempFileName()
            try {
                Start-Sleep -Milliseconds 400
                $q = [Net.HttpWebRequest]::Create($a); $q.UserAgent = 'statistik-publikasi/1.0'; $q.Timeout = 30000; $q.ReadWriteTimeout = 30000
                $z = $q.GetResponse(); try { if ($z.ContentLength -gt 15MB) { continue }; $s = [IO.File]::Create($tmp); try { $z.GetResponseStream().CopyTo($s) } finally { $s.Dispose() } } finally { $z.Dispose() }
                $pt = (& pdftotext -enc UTF-8 -q $tmp - ) -join "`n"
                if ($pt.Length -lt 500) { continue }
                $dpn = $pt; $ff = $pt.IndexOf([char]12); if ($ff -gt 300) { $dpn = $pt.Substring(0, $ff) }
                # Halaman sampul dari OJS dihitung bersama halaman sesudahnya.
                if ($dpn.Length -lt 1500) { $dpn = $pt.Substring(0, [Math]::Min(6000, $pt.Length)) }
                $kn = @(($j.nama.ToLower() -replace '[^a-z ]', ' ').Split(' ') | Where-Object { $_.Length -gt 3 }); $dl = $dpn.ToLower()
                $uji.Add(@{
                    sirahan = ((@($kn | Where-Object { $dl.Contains($_) }).Count -ge [Math]::Ceiling($kn.Count * 0.7)) -or $dpn -cmatch ('\b' + [regex]::Escape($j.s) + '\b') -or ($j.s.Length -ge 5 -and $dl.Contains($j.s.ToLower()))) -and $dpn -match '\bvol(?:ume)?\b\.?\s*\(?\d' -and $dpn -match '\b20\d{2}\b'
                    lisensi = $dpn -match 'creative commons|\bCC[- ]BY|open access article|lisensi'
                    hakcipta = $dpn -match 'copyright|hak cipta|\u00A9'
                    riwayat = $dpn -match '(?:received|accepted|revised|published|available online|diterima|direvisi|disetujui|diterbitkan|submitted)\b[^\n]{0,20}\n?[^\n]{0,20}\d{4}'
                    doi = $dpn -match '\b10\.\d{4,9}/\S+'
                    ai = $pt -match '(?:declaration|statement|disclos\w*|declare\w*|pernyataan)[^.]{0,80}(?:generative ai|\bAI\b|artificial intelligence|kecerdasan (?:artifisial|buatan))|(?:generative ai|\bAI\b|artificial intelligence|kecerdasan (?:artifisial|buatan))[^.]{0,100}(?:preparation|writing|drafting|editing|proofread\w*|penulisan|penyusunan) (?:of |process|naskah|artikel|this|the)|\bno (?:generative )?(?:ai|artificial intelligence)\b[^.]{0,40}\bused\b'
                    kontribusi = $pt -match 'authors?.{0,3} contributions?|contributions? of (?:the )?authors?|credit author|kontribusi penulis'
                    dana = $pt -match '\bfunding\b|funded by|financial support|pendanaan|didanai|sumber dana'
                    konflik = $pt -match 'conflicts? of interest|competing interests?|konflik kepentingan|benturan kepentingan'
                })
            } catch { Write-Catatan "pdf gagal $a"; $macet++ } finally { Remove-Item $tmp -ErrorAction SilentlyContinue }
        }
        if ($uji.Count) { $gu = @{ n = $uji.Count }; foreach ($k in 'sirahan', 'lisensi', 'hakcipta', 'riwayat', 'doi', 'ai', 'kontribusi', 'dana', 'konflik') { $gu[$k] = @($uji | Where-Object { $_[$k] }).Count }; $f.galley = $gu }
    }
    if (-not $f.galley -and $dulu) { $f.galley = $dulu.galley }

    Write-Catatan 'artikel'
    # --- Crossref dan DOAJ ---
    $issn = @($j.issn) + @($f.sampel | ForEach-Object { $_.issn }) + @($f.issn | Where-Object { $_.st -eq 'lain' } | ForEach-Object { $_.n }) | Where-Object { $_ -match '^\d{4}-\d{3}[\dXx]$' -and -not ($dikenal.ContainsKey($_) -and $j.issn -notcontains $_) } | Select-Object -Unique
    foreach ($i in @($issn | Select-Object -First 4)) {
        $r = Get-Laman "https://api.crossref.org/journals/$i" 3
        if ($r.kode -ne 200) { continue }
        $cj = ($r.isi | ConvertFrom-Json).message
        $c = @{ issn = $i; penerbit = $cj.publisher; total = [int]$cj.counts.'total-dois'; n = 0; kutip = 0; setor = 0; cukup = 0; rt = 0; rb = 0; abstrak = 0; orcid = 0; afiliasi = 0; lisensi = 0; doi = @{}; ref = 0; primer = 0; nref = 0; hal = @{}; nSisip = 0; sisip = @() }
        $kursor = '*'; $tglT = @{}; foreach ($x in $f.terbitan) { if ($x.tgl -and $x.v) { $tglT["$($x.v)|$($x.no)"] = $x } }
        for ($h2 = 0; $h2 -lt 40; $h2++) {
            $r = Get-Laman ("https://api.crossref.org/journals/$i/works?filter=from-pub-date:" + ($kini - 3) + "&rows=100&select=DOI,resource,reference,references-count,is-referenced-by-count,issue,volume,author,license,abstract,page,published&cursor=" + [uri]::EscapeDataString($kursor)) 4
            if ($r.kode -ne 200) { $c.terpotong = $true; break }
            $msg = ($r.isi | ConvertFrom-Json).message
            if (-not @($msg.items).Count) { break }
            foreach ($w in $msg.items) {
                $c.n++; $c.kutip += [int]$w.'is-referenced-by-count'
                $nr = [int]$w.'references-count'
                if ($nr) { $c.setor++; if ($nr -ge 15) { $c.cukup++ } }
                $rf = @($w.reference | Where-Object { $_ }); $teksR = @($rf | ForEach-Object { if ($_.'journal-title') { 'journal' } else { "$($_.DOI) $($_.unstructured) $($_.'article-title')" } } | Where-Object { $_.Trim().Length -gt 3 })
                if ($teksR.Count) { $c.nref++; $c.ref += $teksR.Count; $c.primer += @($teksR | Where-Object { Test-Primer $_ }).Count }
                # Halaman pertama nomor 1 tiap volume, dan artikel yang terbit jauh sesudah nomornya.
                $kt = "$($w.volume)|$($w.issue)"
                if ("$($w.issue)" -eq '1' -and [string]$w.page -match '^(\d{1,4})(?:\s*-|$)') { $a1 = [int]$Matches[1]; $v1 = "$($w.volume)"; if (-not $c.hal.ContainsKey($v1)) { $c.hal[$v1] = @{ min = $a1; n = 0 } }; $c.hal[$v1].n++; if ($a1 -lt $c.hal[$v1].min) { $c.hal[$v1].min = $a1 } }
                $dp = $null; if ($w.published) { $dp = @(@($w.published.'date-parts')[0]) }
                if ($dp -and $dp.Count -eq 3 -and $tglT.ContainsKey($kt)) {
                    $ta = Get-Date -Year $dp[0] -Month $dp[1] -Day $dp[2]; $tn = [datetime]::ParseExact($tglT[$kt].tgl, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture)
                    $bt = $tglT[$kt].bln; if (-not $bt) { $bt = 12 }; $akhirB = (Get-Date -Year $tglT[$kt].th -Month $bt -Day 1).Date.AddMonths(1)
                    # Nomor yang dibuka sebelum waktunya wajar diisi bertahap; yang dicatat hanya artikel sesudah bulan terbitnya lewat.
                    if (($ta - $tn).TotalDays -gt 31 -and ($ta - $akhirB).TotalDays -gt 31) { $c.nSisip++; if ($c.sisip.Count -lt 3) { $c.sisip += @{ d = $w.DOI; t = ('{0}-{1:00}-{2:00}' -f $dp[0], [int]$dp[1], [int]$dp[2]); j = $tglT[$kt].j; n = $tglT[$kt].tgl } } }
                }
                foreach ($x in $w.reference) { $y = 0; $mm = [regex]::Match([string]$x.year, '\d{4}'); if ($mm.Success) { $y = [int]$mm.Value } else { $ys = @([regex]::Matches(([string]$x.unstructured -replace 'https?://\S+', ''), '(?<!\d)(19[5-9]\d|20[0-3]\d)(?!\d)') | ForEach-Object { [int]$_.Value } | Where-Object { $_ -le $kini }); if ($ys.Count) { $y = ($ys | Measure-Object -Maximum).Maximum } }; if ($y) { $c.rt++; if ($y -ge $kini - 10) { $c.rb++ } } }
                if ($w.abstract) { $c.abstrak++ }; if ($w.license) { $c.lisensi++ }
                if (@($w.author | Where-Object { $_.ORCID }).Count) { $c.orcid++ }
                if (@($w.author | Where-Object { @($_.affiliation).Count -gt 0 }).Count) { $c.afiliasi++ }
                $k = "$($w.volume)|$($w.issue)"; if (-not $c.doi.ContainsKey($k)) { $c.doi[$k] = New-Object Collections.Generic.List[string] }; $c.doi[$k].Add($w.DOI.ToLower())
            }
            $kursor = $msg.'next-cursor'; if (-not $kursor -or @($msg.items).Count -lt 100) { break }
        }
        # Total Crossref sama untuk ISSN cetak dan elektronik, jadi yang dipilih ISSN dengan artikel terbaru terbanyak.
        if (-not $f.crossref -or $c.n -gt $f.crossref.n -or ($c.n -eq $f.crossref.n -and $c.total -gt $f.crossref.total)) { $f.crossref = $c }
        $r = Get-Laman "https://doaj.org/api/search/journals/issn:$i" 2
        if ($r.kode -eq 200) { $ada = ([int]($r.isi | ConvertFrom-Json).total -gt 0); if ($ada -or $null -eq $f.doaj) { $f.doaj = $ada } }
    }
    # DOI contoh yang tidak ada di daftar Crossref diuji ke doi.org.
    $punya = @{}
    if ($f.crossref) { foreach ($d in $f.crossref.doi.Values) { foreach ($x in $d) { $punya[$x] = 1 } }; $f.crossref.Remove('doi') }
    foreach ($x in $f.sampel) {
        if (-not $x.doi) { continue }
        $x.aktif = $punya.ContainsKey($x.doi.ToLower())
        if (-not $x.aktif) { $k = (Get-Laman ('https://doi.org/api/handles/' + [uri]::EscapeDataString($x.doi)) 2).kode; $x.aktif = $null; if ($k -eq 200) { $x.aktif = $true } elseif ($k -eq 404) { $x.aktif = $false } }
    }
    return ($f | ConvertTo-Json -Depth 8 -Compress)
}

# Pemutus: berhenti bila server jurnal berturut-turut tidak menjawab, agar tidak membebani server yang sedang bermasalah.
$bersama = [hashtable]::Synchronized(@{ mati = 0 })
# Hasil sebelumnya dipakai lagi untuk jurnal yang kali ini gagal diperiksa.
$lamaJ = @{}; $lamaO = @{}; $berkasLama = Join-Path $akar 'data/kesiapan.js'
if (Test-Path $berkasLama) { foreach ($b in [IO.File]::ReadAllLines($berkasLama, $utf8)) { if ($b.StartsWith('{')) { $b = $b.TrimEnd(','); $o = $b | ConvertFrom-Json; if (-not $o.galat) { $lamaJ[$o.s] = $b; $lamaO[$o.s] = $o } } } }
$daftar = @($semua | Where-Object { -not $Hanya.Count -or $Hanya -contains $_.s })
$kolam = [runspacefactory]::CreateRunspacePool(1, $Paralel); $kolam.Open()
$tugas = @(foreach ($j in $daftar) {
    $ps = [powershell]::Create(); $ps.RunspacePool = $kolam
    [void]$ps.AddScript($pekerja.ToString()).AddArgument($j).AddArgument($semua).AddArgument($CacheDir).AddArgument([DateTime]::UtcNow.Year).AddArgument($bersama).AddArgument($lamaO[$j.s])
    @{ j = $j; ps = $ps; h = $ps.BeginInvoke() }
})
$hasil = New-Object Collections.Generic.List[string]; $gagal = 0
$sisa = New-Object Collections.ArrayList (,$tugas)
while ($sisa.Count) {
    $x = @($sisa | Where-Object { $_.h.IsCompleted })[0]
    if (-not $x) { Start-Sleep -Milliseconds 300; continue }
    $sisa.Remove($x)
    try { $o = @($x.ps.EndInvoke($x.h)); $hasil.Add([string]$o[-1]); Write-Output "  $($x.j.s): selesai" | Out-Host }
    catch {
        $gagal++; $e = $_.Exception; while ($e.InnerException) { $e = $e.InnerException }
        Write-Output "  $($x.j.s): GAGAL $($e.Message) $($e.ErrorRecord.InvocationInfo.ScriptLineNumber)" | Out-Host
        if ($lamaJ.ContainsKey($x.j.s)) { $hasil.Add($lamaJ[$x.j.s]) }
        else { $hasil.Add((@{ s = $x.j.s; id = $x.j.id; galat = $e.Message } | ConvertTo-Json -Compress)) }
    }
    $x.ps.Dispose()
}
$kolam.Close()
if ($gagal -gt 0.3 * $daftar.Count) { throw "$gagal dari $($daftar.Count) jurnal gagal diperiksa. Data lama tidak diubah." }
# --- Portal ISSN: nama, penerbit, dan frekuensi terdaftar. Satu permintaan per detik sesuai robots.txt situsnya. ---
$portal = @{}
if (Test-Path $berkasLama) { $m = [regex]::Match([IO.File]::ReadAllText($berkasLama, $utf8), '"portal":(\{.*?\}\}),"jurnal"'); if ($m.Success) { foreach ($x in ($m.Groups[1].Value | ConvertFrom-Json).PSObject.Properties) { $portal[$x.Name] = $x.Value } } }
$dicari = New-Object Collections.Generic.List[string]
foreach ($b in $hasil) { $o = $b | ConvertFrom-Json; $is = @($o.issn | Where-Object { $_.st -in 'cocok', 'lain' } | ForEach-Object { $_.n }) + @($semua | Where-Object { $_.s -eq $o.s } | ForEach-Object { $_.issn }) + @($o.sampel | ForEach-Object { $_.issn }); foreach ($i in @($is | Where-Object { $_ -match '^\d{4}-\d{3}[\dXx]$' } | Select-Object -Unique -First 4)) { if (-not $dicari.Contains($i)) { $dicari.Add($i) } } }
$gagalP = 0
foreach ($i in $dicari) {
    if ($gagalP -ge 5) { Write-Output '  Portal ISSN tidak menjawab; memakai data lama.' | Out-Host; break }
    $bp = ''; $isi = ''; if ($CacheDir) { $bp = Join-Path $CacheDir "issn-$i.html" }
    if ($bp -and (Test-Path $bp)) { $isi = [IO.File]::ReadAllText($bp, $utf8) }
    else {
        Start-Sleep -Milliseconds 1100
        try { $wc = New-Object Net.WebClient; $wc.Encoding = $utf8; $wc.Headers['User-Agent'] = 'statistik-publikasi/1.0'; $isi = $wc.DownloadString("https://portal.issn.org/resource/ISSN/$i"); $gagalP = 0; if ($bp) { [IO.File]::WriteAllText($bp, $isi, $utf8) } } catch { $gagalP++; continue }
    }
    $teks = [Net.WebUtility]::HtmlDecode([regex]::Replace([regex]::Replace($isi, '(?s)<(script|style|svg)\b.*?</\1>', ' '), '<[^>]+>', "`n")) -replace '\s*\n\s*', ' | '
    $ambil = { param($n) [regex]::Match($teks, '\| ' + $n + ': \| ([^|]+) \|').Groups[1].Value.Trim() }
    $nm = & $ambil 'Title proper'; if (-not $nm) { $nm = & $ambil 'Key title' }
    if ($nm) { $portal[$i] = @{ nama = $nm; penerbit = (& $ambil '(?:Earliest publisher|Latest publisher|Publisher)'); frek = (& $ambil 'Frequency'); media = (& $ambil 'Medium') } }
}
$portalJson = '{}'; if ($portal.Count) { $portalJson = $portal | ConvertTo-Json -Depth 4 -Compress }
$tuju = Join-Path $akar 'data/kesiapan.js'; if ($Hanya.Count) { $tuju = Join-Path $akar 'data/kesiapan-uji.js.tmp' }
$waktu = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", [Globalization.CultureInfo]::InvariantCulture)
$katalog = $cfg.jurnal | Where-Object { -not $_.luar_katalog } | ConvertTo-Json -Depth 5 -Compress
[IO.File]::WriteAllText("$tuju.baru", "window.DATA_KESIAPAN={`"waktu`":`"$waktu`",`"katalog`":$katalog,`"portal`":$portalJson,`"jurnal`":[`n" + ($hasil -join ",`n") + "`n]};`n", $utf8)
Move-Item -Force "$tuju.baru" $tuju
Write-Output ("Selesai: {0:N0} KB" -f ((Get-Item $tuju).Length / 1KB)) | Out-Host
