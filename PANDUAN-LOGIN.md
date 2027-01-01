# Menyiapkan login @umsida.ac.id

Dikerjakan sekali. Nama menu di Firebase bisa sedikit berbeda dari yang tertulis di sini.

Pakai paket gratis (Spark); tidak perlu kartu kredit. Bila akun kampus tidak diizinkan membuat proyek, pakai akun Google pribadi. Yang boleh membuka statistik tetap hanya email @umsida.ac.id.

## 1. Buat proyek

1. Buka <https://console.firebase.google.com> dan pilih **Create a project**.
2. Beri nama, misalnya `statistik-umsida`. Google Analytics boleh dimatikan.

## 2. Nyalakan login Google

1. Buka **Authentication > Get started**.
2. Di **Sign-in method**, pilih **Google**, nyalakan, isi email dukungan, lalu simpan. Jangan nyalakan cara masuk lain.
3. Di **Settings > Authorized domains**, tambahkan `tanzilmultazam.github.io`.

## 3. Buat tempat data dan kuncinya

1. Buka **Firestore Database > Create database**. Biarkan nama basis datanya `(default)`.
2. Pilih lokasi `asia-southeast2 (Jakarta)` dan **production mode**.
3. Di tab **Rules**, ganti seluruh isinya dengan isi berkas `konfigurasi/firestore.rules`, lalu **Publish**.

Langkah ketiga inilah yang membatasi pembaca. Tanpa aturan itu, tidak ada yang bisa membuka data, termasuk Anda.

## 4. Sambungkan situs

1. Buka **Project settings > General > Your apps**, pilih ikon web (`</>`), beri nama, lalu daftarkan. Firebase Hosting tidak perlu.
2. Salin `apiKey`, `authDomain`, dan `projectId` ke berkas `aset/firebase.js`, lalu simpan. Ketiganya memang terlihat oleh pengunjung situs dan bukan rahasia.

## 5. Beri izin GitHub mengirim data

1. Buka **Project settings > Service accounts > Generate new private key**. Sebuah berkas JSON akan terunduh.
2. Buka <https://github.com/tanzilmultazam/statistik-umsida/settings/secrets/actions/new>.
3. Isi nama `FIREBASE_AKUN`, tempel **seluruh isi** berkas JSON itu, lalu simpan.
4. Hapus berkas JSON dari komputer.

Berkas JSON ini rahasia. Jangan dikirim lewat chat atau email, dan jangan ditaruh di folder ini.

## Sesudahnya

Unggah perubahan ke GitHub, hapus `data/jurnal.js` dari repo, lalu jalankan **Actions > Situs statistik > Run workflow** dengan pilihan `utama`. Beberapa jam kemudian jalankan sekali lagi dengan pilihan `edisi`. Statistik jurnal dapat dibuka setelah langkah "Kirim data terkunci ke Firebase" selesai.

Salinan lama `data/jurnal.js` masih ada di riwayat repo publik. Isinya data terbuka OpenAlex. Kartu edisi dan statistik editor tidak pernah masuk ke sana.
