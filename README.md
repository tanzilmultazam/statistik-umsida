# Statistik Publikasi UMSIDA

Tiga dasbor dalam satu situs statis, memakai data terbuka [OpenAlex](https://openalex.org) dan pemeriksaan langsung ke situs jurnal:

- **Jurnal terbitan**: kinerja jurnal dan prosiding yang diterbitkan UMSIDA, dengan perbandingan dan halaman rinci per jurnal.
- **Kesiapan jurnal**: kesiapan tiap jurnal untuk akreditasi (Permendiktisaintek 9/2026 dan juknis Kepdirjen 374/2026) dan pengajuan Scopus, berikut hal yang perlu dibetulkan di situsnya.
- **Publikasi sivitas**: kinerja karya dengan penulis berafiliasi UMSIDA, dengan halaman rinci per penulis.

## Membuka

Klik dua kali `index.html`. Tidak perlu server, basis data, atau instalasi.

## Memperbarui data

Jalankan `perbarui-data.cmd` (Windows) atau `pwsh skrip/perbarui-data.ps1` (Linux). Bila pengambilan gagal atau tidak lengkap, data lama tidak diubah.

Berkas yang sama juga memeriksa situs semua jurnal (`skrip/cek-kesiapan.ps1`, sekitar 20-30 menit, tiga jurnal sekaligus agar tidak membebani server). Untuk memeriksa ulang satu jurnal sebagai uji, jalankan skrip itu dengan `-Hanya JEES`; hasilnya ditulis ke berkas terpisah dan tidak mengubah data situs. Jurnal yang gagal dibuka memakai hasil pemeriksaan sebelumnya. Kelengkapan PDF hanya diperiksa bila `pdftotext` terpasang, seperti di GitHub Actions; di komputer lain hasil sebelumnya dipakai.

Terakhir, `skrip/cek-edisi.ps1` menyusun statistik tiga edisi terakhir tiap jurnal (asal penulis, metadata Crossref, Crossmark, artikel karya editor) ke `data/edisi.js`. Skrip ini memakai daftar terbitan dari hasil pemeriksaan situs. Dengan `-Hanya JEES`, hanya jurnal itu yang diganti.

Satu pembaruan memakai sekitar 340 panggilan API. Tanpa kunci, kuota gratis OpenAlex sekitar 1.000 panggilan per hari dan dibagi bersama seluruh jaringan kampus. Kunci gratis memberi kuota 10 kali lipat: buat di <https://openalex.org/settings/api-key>, lalu simpan di `konfigurasi/kunci-api.txt`. Berkas itu tidak ikut terunggah ke GitHub.

## Menerbitkan di GitHub Pages

1. Unggah seluruh isi folder ini ke cabang `main` sebuah repositori.
2. Buka **Settings > Pages**, pilih sumber **GitHub Actions**.
3. Buka **Settings > Secrets and variables > Actions**, tambahkan secret bernama `OPEN_ALEX` berisi kunci API OpenAlex. Ini diperlukan karena kuota tanpa kunci di server GitHub dipakai bersama pengguna lain.

Situs terbit setiap ada perubahan. Data diperbarui otomatis setiap tanggal 2, dan statistik edisi setiap tanggal 3. Keduanya dipisah supaya server jurnal tidak terbebani. Untuk memperbarui kapan saja, buka **Actions > Situs statistik > Run workflow** dan pilih `utama` atau `edisi`, beri jeda beberapa jam di antaranya.

## Login @umsida.ac.id

Menu **Jurnal terbitan** hanya terbuka untuk akun Google @umsida.ac.id. Datanya (`data/jurnal.js` dan `data/edisi.js`) disimpan di Firestore dan tidak ikut ke repo publik. Cara menyiapkannya ada di [PANDUAN-LOGIN.md](PANDUAN-LOGIN.md). Di komputer pengelola, `index.html` membaca data langsung dari folder `data/` tanpa login.

## Mengubah daftar jurnal

`konfigurasi/jurnal.json` memuat nama, bidang, dan akreditasi SINTA dari Portal Jurnal UMSIDA. Jurnal baru dari penerbit UMSIDA ditemukan otomatis; isi kolom `openalex` dengan ID sumbernya agar nama dan akreditasinya tampil. Jurnal dengan `"openalex": null` tampil sebagai belum ditemukan. Sesudah mengubah berkas ini, perbarui data.

- `akreditasi_sampai` dan `akreditasi_nomor` (opsional): tahun dan nomor terbitan terakhir yang dicakup akreditasi, tampil di tabel perbandingan jurnal. Diisi tangan dari SINTA dan sertifikat; perbarui setelah akreditasi ulang.
- `akhir_akreditasi` (opsional, pada entri jurnal): tanggal akhir masa berlaku, mis. `"2028-05-31"`. Dipakai untuk menghitung batas akreditasi ulang bila tanggalnya tidak tertulis di situs jurnal.
- `sumber_tambahan`: ID sumber yang harus ikut dihitung walau penerbitnya tercatat lain.
- `sumber_dikecualikan`: ID sumber yang tidak boleh dihitung.

## Susunan

| Bagian | Isi |
|---|---|
| `index.html`, `aset/` | Tampilan dan perhitungan |
| `data/` | Salinan data hasil skrip |
| `konfigurasi/` | Daftar jurnal dan kunci API |
| `skrip/perbarui-data.ps1` | Pengambil data OpenAlex |
| `skrip/cek-kesiapan.ps1` | Pemeriksa situs jurnal, Crossref, DOAJ, dan Portal ISSN |
| `skrip/cek-edisi.ps1` | Statistik tiga edisi terakhir: OAI-PMH situs jurnal, Crossref, OpenAlex, dan ROR |
| `aset/edisi.js` | Kartu edisi, editor, dan mitra bestari pada halaman jurnal |
| `aset/masuk.js`, `aset/firebase.js` | Login Google dan pengenal proyek Firebase |
| `konfigurasi/firestore.rules` | Aturan yang membatasi pembaca ke @umsida.ac.id |
| `skrip/firebase.ps1` | Pengirim data terkunci ke Firestore (PowerShell 7) |
| `skrip/ringkas-jurnal.ps1` | Ringkasan publik untuk halaman Kesiapan jurnal |
| `aset/kesiapan.js` | Aturan penilaian kesiapan akreditasi dan Scopus |
| `.github/workflows/situs.yml` | Penerbitan dan pembaruan otomatis |
