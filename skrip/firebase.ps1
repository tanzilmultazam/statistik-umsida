# Mengirim data terkunci (data/jurnal.js, data/edisi.js) ke Firestore, atau mengambil salinan terakhirnya dengan -Ambil.
# Perlu PowerShell 7 dan variabel lingkungan FIREBASE_AKUN berisi JSON akun layanan (di GitHub: secret bernama FIREBASE_AKUN).
param([switch]$Ambil, [ValidateSet('jurnal', 'edisi')][string[]]$Hanya = @('jurnal', 'edisi'))

$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
if ($PSVersionTable.PSVersion.Major -lt 7) { throw 'Skrip ini perlu PowerShell 7.' }
if (-not $env:FIREBASE_AKUN) { throw 'Secret FIREBASE_AKUN belum diisi.' }
try { $akun = $env:FIREBASE_AKUN | ConvertFrom-Json } catch { throw 'Isi FIREBASE_AKUN bukan JSON akun layanan yang utuh.' }
if (-not $akun.private_key -or -not $akun.client_email -or -not $akun.project_id) { throw 'Isi FIREBASE_AKUN tidak lengkap.' }
$akar = Split-Path -Parent $PSScriptRoot
$utf8 = [Text.UTF8Encoding]::new($false)
$daftar = [ordered]@{ jurnal = 'DATA_JURNAL'; edisi = 'DATA_EDISI' }

# --- Token akses dari akun layanan ---
function ConvertTo-Url64([byte[]]$b) { [Convert]::ToBase64String($b).TrimEnd('=').Replace('+', '-').Replace('/', '_') }
$kini = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$isi = (ConvertTo-Url64 $utf8.GetBytes('{"alg":"RS256","typ":"JWT"}')) + '.' + (ConvertTo-Url64 $utf8.GetBytes((@{ iss = $akun.client_email; scope = 'https://www.googleapis.com/auth/datastore'; aud = 'https://oauth2.googleapis.com/token'; iat = $kini; exp = $kini + 3600 } | ConvertTo-Json -Compress)))
$rsa = [Security.Cryptography.RSA]::Create(); $rsa.ImportFromPem($akun.private_key)
$jwt = $isi + '.' + (ConvertTo-Url64 $rsa.SignData($utf8.GetBytes($isi), [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.RSASignaturePadding]::Pkcs1))
$token = (Invoke-RestMethod 'https://oauth2.googleapis.com/token' -Method Post -Body @{ grant_type = 'urn:ietf:params:oauth:grant-type:jwt-bearer'; assertion = $jwt }).access_token
$kepala = @{ Authorization = "Bearer $token" }
$dasar = "https://firestore.googleapis.com/v1/projects/$($akun.project_id)/databases/(default)/documents/statistik"

function Get-Dokumen([string]$nama) {
    $r = Invoke-WebRequest "$dasar/$nama" -Headers $kepala -SkipHttpErrorCheck -MaximumRetryCount 3 -RetryIntervalSec 5
    if ($r.StatusCode -eq 404) { return $null }
    if ($r.StatusCode -ne 200) { throw "Firestore menjawab kode $($r.StatusCode) untuk $nama" }
    return ($r.Content | ConvertFrom-Json).fields
}
function Set-Dokumen([string]$nama, $fields) {
    [void](Invoke-RestMethod "$dasar/$nama" -Method Patch -Headers $kepala -ContentType 'application/json' -Body (@{ fields = $fields } | ConvertTo-Json -Depth 5 -Compress) -MaximumRetryCount 3 -RetryIntervalSec 5)
}

foreach ($nama in $Hanya) {
    $berkas = Join-Path $akar "data/$nama.js"; $awalan = "window.$($daftar[$nama])="
    $info = Get-Dokumen $nama
    if ($Ambil) {
        if (-not $info) { Write-Output "  ${nama}: belum ada di Firestore"; continue }
        $ms = [IO.MemoryStream]::new()
        for ($i = 0; $i -lt [int]$info.bagian.integerValue; $i++) { $p = Get-Dokumen "$nama-$($info.versi.stringValue)-$i"; if (-not $p) { throw "Bagian $i dari $nama hilang" }; $b = [Convert]::FromBase64String($p.isi.bytesValue); $ms.Write($b, 0, $b.Length) }
        $ms.Position = 0; $gz = [IO.Compression.GZipStream]::new($ms, [IO.Compression.CompressionMode]::Decompress); $teks = [IO.StreamReader]::new($gz, $utf8).ReadToEnd()
        [IO.File]::WriteAllText($berkas, "$awalan$teks;`n", $utf8); Write-Output "  ${nama}: diambil"
        continue
    }
    if (-not (Test-Path $berkas)) { throw "data/$nama.js tidak ada" }
    $teks = [IO.File]::ReadAllText($berkas, $utf8).Trim()
    if (-not $teks.StartsWith($awalan)) { throw "data/$nama.js tidak dikenali" }
    $teks = $teks.Substring($awalan.Length).TrimEnd(';')
    [void]($teks | ConvertFrom-Json -AsHashtable) # menolak berkas yang rusak
    $ms = [IO.MemoryStream]::new(); $gz = [IO.Compression.GZipStream]::new($ms, [IO.Compression.CompressionLevel]::Optimal, $true); $b = $utf8.GetBytes($teks); $gz.Write($b, 0, $b.Length); $gz.Dispose(); $padat = $ms.ToArray()
    # Bagian baru ditulis dulu, baru penunjuknya diganti, supaya pembaca tidak pernah mendapat campuran data lama dan baru.
    $versi = [DateTime]::UtcNow.ToString('yyyyMMddHHmmss'); $ukuran = 700000; $n = [int][Math]::Ceiling($padat.Length / $ukuran)
    for ($i = 0; $i -lt $n; $i++) { Set-Dokumen "$nama-$versi-$i" @{ isi = @{ bytesValue = [Convert]::ToBase64String($padat, $i * $ukuran, [Math]::Min($ukuran, $padat.Length - $i * $ukuran)) } } }
    Set-Dokumen $nama @{ versi = @{ stringValue = $versi }; bagian = @{ integerValue = "$n" } }
    if ($info) { for ($i = 0; $i -lt [int]$info.bagian.integerValue; $i++) { [void](Invoke-WebRequest "$dasar/$nama-$($info.versi.stringValue)-$i" -Method Delete -Headers $kepala -SkipHttpErrorCheck) } }
    Write-Output ("  {0}: terkirim, {1:N0} KB dalam {2} bagian" -f $nama, ($padat.Length / 1KB), $n)
}
