'use strict';
// Login Google kampus dan pengambilan data terkunci dari Firestore.
// Pemeriksaan email di sini hanya untuk pesan yang jelas; pembatasan sebenarnya ada di aturan Firestore.
window.buatMasuk = ({ el, utama, ulang }) => {
  const DOMAIN = 'umsida.ac.id', SDK = 'https://www.gstatic.com/firebasejs/12.19.0/';
  const cfg = window.FIREBASE_UMSIDA || {}, siapCfg = !!(cfg.apiKey && cfg.authDomain && cfg.projectId);
  // Di komputer pengelola data dibaca langsung dari folder data/.
  const lokal = ['', 'localhost', '127.0.0.1'].includes(location.hostname);
  const wadah = document.getElementById('akun');
  let sdk, pesan = '';
  const sah = (u) => !!u && u.emailVerified && (u.email || '').toLowerCase().endsWith('@' + DOMAIN);

  function muatSdk() {
    return sdk ||= (async () => {
      const [{ initializeApp }, a] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js')]);
      const auth = a.getAuth(initializeApp({ apiKey: cfg.apiKey, authDomain: cfg.authDomain, projectId: cfg.projectId }));
      await auth.authStateReady();
      return { a, auth };
    })().catch((e) => { sdk = null; throw e; });
  }
  function gambarAkun(u) {
    wadah.replaceChildren(...(u ? [el('span', null, u.email), el('button', { type: 'button', onclick: keluar }, 'Keluar')] : []));
  }
  async function keluar() {
    const { a, auth } = await muatSdk();
    await a.signOut(auth);
    location.reload(); // mengosongkan data yang sudah termuat di memori
  }
  async function masuk(tombol) {
    tombol.disabled = true; pesan = '';
    try {
      const { a, auth } = await muatSdk();
      const p = new a.GoogleAuthProvider();
      p.setCustomParameters({ hd: DOMAIN, prompt: 'select_account' });
      const { user } = await a.signInWithPopup(auth, p);
      if (!sah(user)) { await a.signOut(auth); pesan = `Akun ${user.email} bukan email @${DOMAIN}. Pilih akun kampus Anda.`; }
    } catch (e) {
      console.error(e);
      pesan = { 'auth/popup-closed-by-user': 'Jendela masuk ditutup sebelum selesai.', 'auth/cancelled-popup-request': 'Jendela masuk ditutup sebelum selesai.', 'auth/popup-blocked': 'Peramban memblokir jendela masuk. Izinkan pop-up untuk situs ini, lalu coba lagi.', 'auth/unauthorized-domain': 'Alamat situs ini belum didaftarkan di Firebase (Authentication > Settings > Authorized domains).', 'auth/network-request-failed': 'Tidak dapat menghubungi layanan masuk. Periksa koneksi internet.' }[e.code] || 'Gagal masuk. Coba lagi.';
    }
    ulang();
  }
  function panel() {
    const tombol = el('button', { type: 'button', class: 'utama', onclick: () => masuk(tombol) }, 'Masuk dengan Google');
    utama.replaceChildren(el('section', { class: 'kartu masuk' }, el('h1', null, 'Statistik jurnal terbitan'),
      el('p', null, `Bagian ini hanya untuk sivitas UMSIDA. Masuk dengan email @${DOMAIN}.`),
      siapCfg ? tombol : el('p', { class: 'ket' }, 'Login belum disiapkan oleh pengelola situs.'),
      pesan && el('p', { class: 'galat', role: 'alert' }, pesan),
      el('p', { class: 'ket' }, 'Tanpa login, Anda tetap dapat membuka ', el('a', { href: '#/kesiapan' }, 'Kesiapan jurnal'), ' dan ', el('a', { href: '#/publikasi' }, 'Publikasi sivitas'), '.')));
  }
  const perluMasuk = () => Object.assign(new Error('Perlu masuk'), { masuk: true });

  async function dokumen(nama, token) {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/statistik/${nama}`, { headers: { Authorization: 'Bearer ' + token } });
    if (r.status === 401 || r.status === 403) { pesan = 'Akun ini tidak diizinkan membuka statistik jurnal.'; throw perluMasuk(); }
    if (!r.ok) throw new Error(r.status === 404 ? 'Data statistik jurnal belum dikirim ke Firebase' : `Firebase tidak menjawab dengan benar (kode ${r.status})`);
    return (await r.json()).fields;
  }
  // Data disimpan sebagai JSON terkompresi yang dipecah, karena satu dokumen Firestore dibatasi 1 MB.
  async function ambil(nama) {
    if (!siapCfg) throw perluMasuk();
    const { auth } = await muatSdk(), u = auth.currentUser;
    if (!sah(u)) { gambarAkun(null); throw perluMasuk(); }
    gambarAkun(u);
    const token = await u.getIdToken(), info = await dokumen(nama, token);
    const n = +info.bagian.integerValue, versi = info.versi.stringValue;
    const potong = await Promise.all(Array.from({ length: n }, (_, i) => dokumen(`${nama}-${versi}-${i}`, token)));
    const biner = potong.map((p) => Uint8Array.from(atob(p.isi.bytesValue), (c) => c.charCodeAt(0)));
    return new Response(new Blob(biner).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  }
  return { lokal, ambil, panel };
};
