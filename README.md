# Statistik Publikasi UMSIDA

Tiga dasbor dalam satu situs statis, memakai data terbuka [OpenAlex](https://openalex.org) dan pemeriksaan langsung ke situs jurnal:

- **Jurnal terbitan**: kinerja jurnal dan prosiding yang diterbitkan UMSIDA, dengan perbandingan dan halaman rinci per jurnal.
- **Kesiapan jurnal**: kesiapan tiap jurnal untuk akreditasi (Permendiktisaintek 9/2026 dan juknis Kepdirjen 374/2026) dan pengajuan Scopus, berikut hal yang perlu dibetulkan di situsnya.
- **Publikasi sivitas**: kinerja karya dengan penulis berafiliasi UMSIDA, dengan halaman rinci per penulis.

## Membuka

Klik dua kali `index.html`. Tidak perlu server, basis data, atau instalasi.

## Memperbarui data

Jalankan `perbarui-data.cmd` (Windows) atau `pwsh skrip/perbarui-data.ps1` (Linux). Bila pengambilan gagal atau tidak lengkap, data lama tidak diubah.

Berkas yang sama juga memeriksa situs semua jurnal (`skrip/cek-kesiapan.ps1`, sekitar 20-30 menit, tiga jurnal sekaligus agar tidak membebani server). Untuk memeriksa ulang satu jurnal sebagai uji, jalankan skrip itu dengan `-Hanya JEES`; hasilnya ditulis ke berkas terpisah dan tidak mengubah data situs. Jurnal yang gagal dibuka memakai hasil pemeriksaan sebelumnya.

Satu pembaruan memakai sekitar 340 panggilan API. Tanpa kunci, kuota gratis OpenAlex sekitar 1.000 panggilan per hari dan dibagi bersama seluruh jaringan kampus. Kunci gratis memberi kuota 10 kali lipat: buat di <https://openalex.org/settings/api-key>, lalu simpan di `konfigurasi/kunci-api.txt`. Berkas itu tidak ikut terunggah ke GitHub.

## Menerbitkan di GitHub Pages

1. Unggah seluruh isi folder ini ke cabang `main` sebuah repositori.
2. Buka **Settings > Pages**, pilih sumber **GitHub Actions**.
3. Buka **Settings > Secrets and variables > Actions**, tambahkan secret `OPENALEX_API_KEY`. Ini diperlukan karena kuota tanpa kunci di server GitHub dipakai bersama pengguna lain.

Situs terbit setiap ada perubahan. Data diperbarui otomatis setiap tanggal 2, atau kapan saja lewat **Actions > Situs statistik > Run workflow**.

## Mengubah daftar jurnal

`konfigurasi/jurnal.json` memuat nama, bidang, dan akreditasi SINTA dari Portal Jurnal UMSIDA. Jurnal baru dari penerbit UMSIDA ditemukan otomatis; isi kolom `openalex` dengan ID sumbernya agar nama dan akreditasinya tampil. Jurnal dengan `"openalex": null` tampil sebagai belum ditemukan. Sesudah mengubah berkas ini, perbarui data.

- `sumber_tambahan`: ID sumber yang harus ikut dihitung walau penerbitnya tercatat lain.
- `sumber_dikecualikan`: ID sumber yang tidak boleh dihitung.

## Susunan

| Bagian | Isi |
|---|---|
| `index.html`, `aset/` | Tampilan dan perhitungan |
| `data/` | Salinan data hasil skrip |
| `konfigurasi/` | Daftar jurnal dan kunci API |
| `skrip/perbarui-data.ps1` | Pengambil data OpenAlex |
| `skrip/cek-kesiapan.ps1` | Pemeriksa situs jurnal, Crossref, dan DOAJ |
| `aset/kesiapan.js` | Aturan penilaian kesiapan akreditasi dan Scopus |
| `.github/workflows/situs.yml` | Penerbitan dan pembaruan otomatis |
