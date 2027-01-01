'use strict';
// Modul Kesiapan: menilai fakta di data/kesiapan.js terhadap juknis akreditasi (Kepdirjen 374/2026) dan kriteria Scopus.
// Fakta dikumpulkan skrip/cek-kesiapan.ps1; semua aturan penilaian ada di berkas ini.
window.buatKesiapan = ({ el, angka, batang, tabel, saringan, ganti, ekor, muat, terbitanJurnal, tidakAda, sitasiPerTahun, utama, bulat, persen, K }) => {
  const STATUS = { ya: ['✓', 'Terpenuhi'], sebagian: ['!', 'Sebagian'], tidak: ['✕', 'Belum'], manual: ['?', 'Cek manual'] };
  const KLAUSUL = {
    a: 'ISSN', b: 'Fokus dan ruang lingkup', c: 'Jenis manuskrip', d: 'Jadwal penerbitan', e: 'Akses', f: 'Informasi kontak', g: 'Hak cipta', h: 'Lisensi',
    i: 'Kepemilikan dan pengelolaan', j: 'Kriteria kepengarangan', k: 'Pelanggaran riset', l: 'Diskusi pascapublikasi', m: 'Koreksi dan retraksi',
    n: 'Pengarsipan elektronik', o: 'Konflik kepentingan', p: 'Kebijakan plagiasi',
  };
  const GALLEY = { sirahan: 'sirahan jurnal', lisensi: 'lisensi', hakcipta: 'hak cipta', riwayat: 'riwayat naskah', doi: 'DOI', ai: 'pernyataan penggunaan AI', kontribusi: 'kontribusi penulis', dana: 'pendanaan', konflik: 'konflik kepentingan' };
  const BULAN =['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const larik = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
  // Kutipan dipotong di batas kata; '|' adalah pemisah blok dari perayap.
  const petik = (q) => `“…${q.replace(/^\S*\s/, '').replace(/\s\S*$/, '').replace(/\s*\|\s*/g, ' · ')}…”`;
  const bagi = (a, b) => (b ? a / b : null);

  const FREK = { Annual: 1, Semiannual: 2, 'Three times a year': 3, Quarterly: 4, Bimonthly: 6, Monthly: 12 };
  const inti = (x) => (x || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/&/g, ' dan ').replace(/\b(and|jurnal|journal|the)\b/g, (m) => (m === 'and' ? 'dan' : ' ')).replace(/[^a-z0-9]+/g, ' ').trim();
  const kata = (x) => new Set((x || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 2 && !['and', 'dan', 'the', 'jurnal', 'journal', 'online'].includes(w)));
  // Nama dianggap sama bila intinya sama, atau salah satunya memuat seluruh kata yang lain (beda singkatan atau subjudul).
  const serupa = (a, b) => { if (inti(a) && inti(a) === inti(b)) return 2; const A = kata(a), B = kata(b); if (!A.size || !B.size) return 0; const s = [...A].filter((w) => B.has(w)).length; return s === A.size && s === B.size ? 2 : s === Math.min(A.size, B.size) ? 1 : 0; };
  const SAINTEK = /teknik|teknologi|elektro|agro|kesehatan|bidan|laborator|kedokteran|sipil|infrastruktur|sains/i;
  const tglId = (x) => new Date(x).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  // Tanggal akhir akreditasi: kolom akhir_akreditasi di katalog, atau tanggal terakhir pada teks masa berlaku di situs.
  function akhirBerlaku(k, teks) {
    if (k.akhir_akreditasi) return k.akhir_akreditasi;
    const m = [...(teks || '').matchAll(/(\d{1,2})[\s/-]+([a-z]{3,9})[\s/-]+(20\d{2})/gi)].pop();
    const b = m && { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 }[m[2].slice(0, 3).toLowerCase()];
    return b && /(sampai|hingga|until|through|berakhir|s\.?d\.?)/i.test(teks) ? `${m[3]}-${String(b).padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
  }

  // f: fakta satu jurnal; k: entri katalog; oa: baris OpenAlex (boleh kosong); portal: data Portal ISSN; waktu: saat pemeriksaan
  function nilai(f, k, oa, portal, waktu) {
    const kini = +waktu.slice(0, 4);
    const P = [], S = [], U = [], T = [];
    const lama = (x) => (f.laman?.[x] ? `${f.basis}/${f.laman[x].u}` : null);
    const halaman = (p) => (p ? `${f.basis}/${p}` : f.basis);
    const sampel = larik(f.sampel), baca = sampel.filter((s) => s.k === 200), terbit = larik(f.terbitan);
    const cek = (arr, kode, nama, st, bukti, saran, url) => arr.push({ kode, nama, st, bukti, saran: st === 'ya' ? '' : saran, url });

    // ---- Fakta turunan ----
    const issn = larik(f.issn), cocok = issn.filter((i) => i.st === 'cocok'), salah = issn.filter((i) => i.st === 'jurnal-lain' || i.st === 'tidak-sah');
    const tahun = [kini - 3, kini - 2, kini - 1];
    const perTahun = tahun.map((y) => terbit.filter((t) => t.th === y));
    // Juknis menghitung tiga tahun mundur dari tanggal pengajuan; di sini dari tanggal pemeriksaan.
    const mundur = (n) => `${+waktu.slice(0, 4) - n}${waktu.slice(4, 10)}`;
    const saat = (t) => t.tgl || `${t.th}-${String(t.bln || 12).padStart(2, '0')}-28`;
    const jendela = [3, 2, 1].map((n) => terbit.filter((t) => saat(t) >= mundur(n) && saat(t) < (n === 1 ? waktu.slice(0, 10) + '~' : mundur(n - 1))));
    const tigaTahun = jendela.flat();
    const minTerbit = Math.min(...perTahun.map((x) => x.length));
    const kurang5 = tigaTahun.filter((t) => t.n < 5);
    const ed = f.editor, mb = f.mitra, nNeg = (x) => larik(x?.negara).length, nIns = (x) => larik(x?.inst).length;
    const abs = baca.filter((s) => s.bhs), absEn = abs.filter((s) => s.bhs === 'en' || s.bhs === 'campur');
    const doi = baca.filter((s) => s.doi), doiMati = doi.filter((s) => s.aktif === false), tanpaPdf = baca.filter((s) => !s.pdf);
    const pdfUji = baca.find((s) => s.pk >= 0);
    const baris = oa ? oa.karya.filter((w) => w[K.TAHUN] >= kini - 3 && w[K.TAHUN] <= kini) : [];
    const negP = new Set(baris.flatMap((w) => w[K.NEGARA])).size, insP = new Set(baris.flatMap((w) => w[K.INST])).size + (baris.some((w) => w[K.NUMS] > 0) ? 1 : 0);
    const sitThn = oa ? sitasiPerTahun(oa.karya) : new Map();
    const sitasi = oa ? [kini - 3, kini - 2, kini - 1, kini].reduce((a, y) => a + (sitThn.get(y) || 0), 0) : null;
    // Tepat waktu: terbit paling lambat akhir bulan yang tertera pada judul nomor (atau akhir tahunnya bila bulan tidak tertera).
    const bertanggal = tigaTahun.filter((t) => t.tgl);
    const lambat = bertanggal.filter((t) => t.tgl.slice(0, 7) > `${t.th}-${String(t.bln || 12).padStart(2, '0')}`);
    const tepat = bertanggal.length ? 1 - lambat.length / bertanggal.length : null;
    const akre = /^Sinta/.test(k.akreditasi);
    // Catatan Portal ISSN untuk ISSN yang dipakai jurnal ini; versi daring didahulukan.
    const catat = [...new Set([...cocok, ...issn.filter((i) => i.st === 'lain')].map((i) => i.n).concat(baca.map((s) => s.issn).filter(Boolean)))].filter((n) => portal[n]).map((n) => ({ n, ...portal[n], sama: Math.max(serupa(portal[n].nama, k.nama), serupa(portal[n].nama, f.judul)) }));
    const reg = catat.sort((a, b) => b.sama - a.sama || (b.media === 'Online') - (a.media === 'Online'))[0];
    const terdaftar = cocok.length || (reg && reg.sama && issn.some((i) => i.n === reg.n));
    const frek = reg && FREK[reg.frek], beda = frek ? tahun.filter((y, i) => perTahun[i].length !== frek) : [];
    const akhirAk = akre ? akhirBerlaku(k, f.masaBerlaku) : null, batasUlang = akhirAk && new Date(Date.UTC(+akhirAk.slice(0, 4), +akhirAk.slice(5, 7) - 7, +akhirAk.slice(8, 10))).toISOString().slice(0, 10);

    // ---- Prasyarat akreditasi (Tahap 1 dan 2.1) ----
    cek(P, 'issn', 'e-ISSN valid dan konsisten', salah.length ? 'tidak' : terdaftar ? 'ya' : 'manual',
      !salah.length && !cocok.length && terdaftar ? `ISSN ${reg.n} tercantum di situs dan terdaftar di Portal ISSN atas nama ${reg.nama}.` : salah.length ? `Situs memuat ${salah.map((i) => `${i.n} (${i.p ? 'milik ' + i.p : 'angka kontrol tidak sah'})`).join(', ')}.` : cocok.length ? `ISSN ${cocok.map((i) => i.n).join(', ')} tercantum di situs.` : issn.length ? `Situs mencantumkan ${issn.map((i) => i.n).join(', ')}; kepemilikannya belum dapat dicocokkan otomatis.` : 'Tidak ada ISSN yang terbaca di situs.',
      salah.length ? 'Ganti ISSN yang salah di seluruh situs, lalu cocokkan nama jurnal dan penerbit dengan Portal ISSN.' : 'Pastikan e-ISSN tercantum dan sama dengan data Portal ISSN.', salah.length ? halaman(salah[0].l) : f.basis);
    const asing = reg?.penerbit && !/muhammadiyah (university of )?sidoarjo|umsida/i.test(reg.penerbit);
    cek(P, 'issnnama', 'Nama dan penerbit sama dengan Portal ISSN', !reg ? 'manual' : asing || !reg.sama ? 'tidak' : reg.sama === 1 ? 'sebagian' : 'ya',
      !reg ? 'Catatan ISSN jurnal ini tidak terbaca di Portal ISSN.' : `Portal ISSN mencatat ${reg.n} sebagai “${reg.nama.replace(/[.\s]+$/, '')}”${reg.penerbit ? `, penerbit ${reg.penerbit}` : ', tanpa keterangan penerbit pada data terbukanya'}. Katalog: “${k.nama}”.`, 'Samakan nama jurnal dan penerbit di situs dengan data ISSN, atau ajukan perubahan data ke ISSN BRIN.', reg && `https://portal.issn.org/resource/ISSN/${reg.n}`);
    cek(P, 'tigatahun', 'Terbit 3 tahun berturut-turut', jendela.every((x) => x.length) ? 'ya' : 'tidak',
      `Dihitung mundur dari ${tglId(waktu.slice(0, 10))}: ${jendela.map((x, i) => `${['tahun ketiga', 'tahun kedua', 'setahun terakhir'][i]} ${x.length} nomor`).join(', ')}.`, 'Tunggu sampai ada terbitan pada tiga tahun berturut-turut; isi tahun yang kosong tidak dapat disusulkan.', `${f.basis}/issue/archive`);
    cek(P, 'frekuensi', 'Minimal 2 terbitan per tahun, 5 artikel per terbitan', !tigaTahun.length || minTerbit < 2 || kurang5.length ? 'tidak' : beda.length ? 'sebagian' : 'ya',
      !tigaTahun.length ? 'Belum ada terbitan dalam tiga tahun terakhir.' : [`Jumlah nomor ${tahun.map((y, i) => `${y}: ${perTahun[i].length}`).join(', ')}`, beda.length ? `data ISSN mencatat ${frek} kali setahun` : '', kurang5.length ? `${kurang5.length} nomor memuat kurang dari 5 artikel: ${kurang5.slice(0, 4).map((t) => `${t.j} (${t.n})`).join('; ')}` : 'semua nomor memuat sedikitnya 5 artikel'].filter(Boolean).join('; ') + '.',
      'Jaga minimal dua nomor setahun dengan sedikitnya lima artikel, dan samakan frekuensinya dengan data ISSN. Artikel tidak boleh disisipkan ke nomor yang sudah terbit.', kurang5.length ? `${f.basis}/issue/view/${kurang5[0].i}` : `${f.basis}/issue/archive`);
    const dua = nIns(ed) >= 2, empat = nIns(mb) >= 4;
    cek(P, 'dewan', 'Afiliasi editor dan mitra bestari cukup beragam', !mb ? 'tidak' : !ed ? 'manual' : dua && empat ? 'ya' : mb.kata < 20 ? 'tidak' : 'sebagian',
      `Editor: ${ed ? nIns(ed) + ' afiliasi terbaca' : 'halaman tidak terbaca'}. Mitra bestari: ${mb ? nIns(mb) + ' afiliasi terbaca' : 'halaman terpisah tidak ditemukan'}. Juknis tidak menyebut angka; patokan di sini 2 afiliasi editor dan 4 afiliasi mitra bestari, batas agar B.3 dan B.1 tidak bernilai 0.`,
      'Sediakan halaman editor dan halaman mitra bestari yang terpisah, lengkap dengan afiliasi dan negara.', mb ? halaman(mb.u) : ed ? halaman(ed.u) : f.basis);
    cek(P, 'etika', 'Etika publikasi mengacu COPE', f.laman?.etika ? (f.etikaCope ? 'ya' : 'sebagian') : 'tidak',
      f.laman?.etika ? (f.etikaCope ? 'Halaman etika tersedia dan menyebut COPE.' : 'Halaman etika tersedia, tetapi tidak menyebut COPE.') : 'Halaman etika publikasi tidak ditemukan dari beranda.', 'Cantumkan kebijakan etika publikasi yang mengacu pada COPE dan tautkan dari beranda.', lama('etika'));
    cek(P, 'biaya', 'Informasi biaya penulis (APC)', f.laman?.biaya ? 'ya' : 'tidak', f.laman?.biaya ? 'Halaman biaya tersedia.' : 'Halaman biaya tidak ditemukan dari beranda.', 'Tampilkan halaman biaya penulis, juga bila biayanya nol.', lama('biaya'));
    cek(P, 'doi', 'DOI aktif dan PDF dapat diakses', !baca.length ? (sampel.length ? 'tidak' : 'manual') : doi.length < baca.length || doiMati.length || pdfUji?.pk === 0 ? 'tidak' : tanpaPdf.length ? 'sebagian' : 'ya',
      !baca.length ? (sampel.length ? 'Halaman artikel contoh tidak dapat dibuka.' : 'Belum ada artikel yang dapat diperiksa.') : [`Dari ${baca.length} artikel contoh, ${doi.length} punya DOI`, doiMati.length ? `${doiMati.length} DOI tidak aktif (mis. ${doiMati[0].doi})` : doi.length ? 'tidak ada DOI mati' : '', pdfUji ? (pdfUji.pk ? 'PDF contoh terbuka' : 'PDF contoh gagal dibuka') : tanpaPdf.length < baca.length ? 'PDF contoh belum teruji karena server tidak menjawab' : '', tanpaPdf.length ? `${tanpaPdf.length} artikel tanpa PDF` : ''].filter(Boolean).join('; ') + '.',
      'Daftarkan DOI semua artikel ke Crossref dan pastikan setiap artikel memiliki PDF yang terbuka.', doiMati.length ? `${f.basis}/article/view/${doiMati[0].a}` : baca[0] && `${f.basis}/article/view/${baca[0].a}`);
    if (akre) cek(P, 'masa', 'Peringkat dan masa berlaku akreditasi tercantum', f.masaBerlaku ? 'ya' : f.sertifikat ? 'sebagian' : 'tidak', !f.masaBerlaku && f.sertifikat ? 'Beranda memajang gambar sertifikat; nomor SK dan masa berlakunya tidak tertulis sebagai teks.' : f.masaBerlaku ? `Terbaca di situs: “${f.masaBerlaku}”` : `Katalog mencatat ${k.akreditasi}, tetapi nomor SK atau masa berlakunya tidak terbaca sebagai teks.`, 'Tulis peringkat, nomor dan tanggal SK, serta tanggal akhir masa berlaku sebagai teks di laman jurnal (Permendiktisaintek 9/2026 Pasal 10).', f.basis);
    if (akre) cek(P, 'ulang', 'Waktu pengajuan akreditasi ulang', !akhirAk ? 'manual' : waktu.slice(0, 10) <= batasUlang ? 'ya' : 'tidak',
      !akhirAk ? 'Tanggal akhir masa berlaku tidak terbaca di situs, jadi batas pengajuan belum dapat dihitung.' : `Masa berlaku berakhir ${tglId(akhirAk)}; batas mengajukan ${tglId(batasUlang)}.`, akhirAk ? 'Batas enam bulan sudah lewat. Sesudah masa berlaku habis, jurnal berstatus tidak terakreditasi sampai ada penetapan baru.' : 'Ajukan paling lambat enam bulan sebelum masa berlaku habis, sesudah sedikitnya tiga nomor baru terbit sejak penilaian terakhir.', f.basis);
    cek(P, 'akun','Akun editor untuk asesor', 'manual', 'Tidak dapat diperiksa dari luar.', 'Siapkan nama pengguna dan kata sandi dengan peran editor, lalu uji masuk sebelum mengajukan.');

    // ---- Perkiraan unsur tata kelola dan mutu yang dapat dihitung ----
    const unsur = (kode, nama, v, maks, bukti, url) => U.push({ kode, nama, v, maks, bukti, url });
    if (mb) unsur('B.1', 'Keberagaman mitra bestari', (nNeg(mb) >= 5 ? 6 : (nNeg(mb) >= 3 && nIns(mb) >= 6) || nIns(mb) >= 8 ? 4 : nIns(mb) >= 6 ? 2 : nIns(mb) >= 4 ? 1 : 0), 6, `${nNeg(mb)} negara, ${nIns(mb)} institusi terbaca. Nilai tertinggi yang mungkin; bukti telaah dan jumlah penelaah per naskah hanya terlihat di OJS.`, halaman(mb.u));
    const hi = f.hindeks, hMin = SAINTEK.test(k.bidang) ? 5 : 3;
    if (ed) unsur('B.3', 'Keberagaman dewan editor', (nNeg(ed) >= 5 ? 5 : nNeg(ed) >= 2 || nIns(ed) >= 6 ? 3 : nIns(ed) >= 4 ? 2 : nIns(ed) >= 2 ? 1 : 0), 5, `${nNeg(ed)} negara, ${nIns(ed)} institusi terbaca. Nilai tertinggi yang mungkin; rekam jejak dan keaktifan dinilai asesor. ${hi?.n ? `h-indeks: ${hi[hMin === 5 ? 'h5' : 'h3']} dari ${hi.n} orang yang ber-ORCID di halaman ini mencapai batas anggota ${hMin} (ketua ${hMin + (hMin === 5 ? 2 : 1)}) menurut OpenAlex, yang biasanya lebih tinggi daripada Scopus.` : `h-indeks belum dapat dicek karena ORCID editor tidak tercantum; batasnya ketua ${hMin + (hMin === 5 ? 2 : 1)}, anggota ${hMin}.`}`, halaman(ed.u));
    if (baris.length) unsur('B.4', 'Keberagaman penulis', negP >= 5 ? 6 : negP >= 2 || insP >= 8 ? 4 : insP >= 4 ? 2 : insP >= 2 ? 1 : 0, 6, `${negP} negara, ${insP} institusi dalam tiga tahun (OpenAlex). Asesor melihatnya per nomor, jadi ini nilai tertinggi yang mungkin.`);
    unsur('B.5', 'Pengelolaan daring', f.ojs ? 1 : 0, 1, f.ojs ? `Memakai OJS ${f.ojs}.` : 'Sistem jurnal tidak dikenali.', f.basis);
    const tl = f.telaah || {}, komponen = [[tl.tipe, 'tipe telaah'], [tl.tahapan, 'tahapan proses'], [tl.kriteria, 'kriteria'], [tl.kualifikasi, 'kualifikasi mitra bestari'], [tl.jumlah, 'jumlah mitra bestari'], [tl.waktu, 'batas waktu'], [tl.similaritas, 'pemeriksaan kemiripan'], [tl.keputusan, 'keputusan editorial']];
    const kurangT = komponen.filter((x) => !x[0]).map((x) => x[1]), nT = 8 - kurangT.length;
    unsur('C.1', 'Kebijakan penelaahan', !tl.tipe && nT < 3 ? 0 : nT === 8 ? 2 : 1, 2, `${nT} dari 8 komponen terbaca${kurangT.length ? '; belum terbaca: ' + kurangT.join(', ') : ''}.`, lama('telaah'));
    const pn = f.panduan || {};
    unsur('C.2', 'Petunjuk penulisan', pn.kata < 250 ? 0 : pn.templat ? 1 : 0.5, 1, `${bulat(pn.kata || 0)} kata${pn.gaya ? '' : ', gaya rujukan tidak terbaca'}, ${pn.templat ? 'templat tersedia' : 'templat tidak ditemukan'}.`, lama('panduan'));
    const ai = f.ai || {}, kurangAi = [[ai.penulis, 'pengungkapan oleh penulis'], [ai.editor, 'pengungkapan oleh editor'], [ai.mitra, 'larangan bagi mitra bestari']].filter((x) => !x[0]).map((x) => x[1]);
    unsur('C.3', 'Kebijakan kecerdasan artifisial', !f.laman?.ai ? 0 : kurangAi.length ? 0.5 : 1, 1, !f.laman?.ai ? 'Halaman kebijakan AI tidak ditemukan.' : kurangAi.length ? `Belum terbaca: ${kurangAi.join(', ')}.` : 'Mengatur penulis, editor, dan mitra bestari.', lama('ai'));
    // Klausul ISSN dan kontak baru lengkap bila ada tautan ke basis data ISSN dan alamat fisik.
    const kl = Object.keys(KLAUSUL).map((x) => { const c = { x, ...(f.cope?.[x] || { c: 0 }) }; c.kurang = c.c && x === 'a' && f.issnTaut === false ? 'tanpa tautan ke basis data ISSN' : c.c && x === 'f' && f.alamat === false ? 'tanpa alamat fisik' : ''; return c; });
    const penuh = kl.filter((x) => x.c && !x.kurang), pK = penuh.length / 16;
    unsur('C.4', 'Kelengkapan 16 klausul COPE', pK === 1 ? 3 : pK >= 0.75 ? 2 : pK >= 0.5 ? 1 : 0, 3, `${penuh.length} dari 16 klausul terpenuhi${pK < 1 ? '; kurang: ' + kl.filter((x) => !penuh.includes(x)).map((x) => KLAUSUL[x.x].replace(/^(?!ISSN)./, (h) => h.toLowerCase()) + (x.kurang ? ` (${x.kurang})` : '')).join(', ') : ''}.`);
    const cr = f.crossref;
    if (tepat != null) unsur('D.1', 'Jadwal penerbitan', tepat === 1 && f.prapub ? 2 : tepat > 0.75 ? 1.5 : tepat > 0.25 ? 1 : 0.5, 2, `${f.prapub ? `Ada prapublikasi (${f.prapub}).` : 'Label Article in Press atau Issue in Progress tidak ditemukan, padahal nilai 2 mensyaratkannya.'} ${cr?.nSisip ? `${cr.nSisip} artikel terindikasi disisipkan; bila terbukti, nilainya 0. ` : ''}` + (lambat.length ? `${lambat.length} dari ${bertanggal.length} nomor terbit setelah bulan yang tertera, mis. ${lambat[0].j} (terbit ${lambat[0].tgl}).` : `${bertanggal.length} nomor terbit sesuai periode.`), lambat.length ? `${f.basis}/issue/view/${lambat[0].i}` : `${f.basis}/issue/archive`);
    // ---- D.2: penomoran ----
    if (tigaTahun.length) {
      const masalahNo = [], romawi = tigaTahun.filter((t) => /^[ivxlc]+$/i.test(t.v || '') || /^[ivxlc]+$/i.test(t.no || '')), tanpa = tigaTahun.filter((t) => !t.v || !t.no);
      const perThn = tahun.map((y, i) => [...new Set(perTahun[i].map((t) => +t.v).filter(Boolean))]);
      // Satu volume boleh melintasi dua tahun, asalkan volume tertingginya naik satu tiap tahun.
      const loncat = perThn.some((v, i) => v.length > 2 || (i && v.length && perThn[i - 1].length && Math.max(...v) !== Math.max(...perThn[i - 1]) + 1));
      const pasang = tigaTahun.filter((t) => t.v && t.no).map((t) => `${t.v}|${t.no}`), ganda = pasang.filter((x, i) => pasang.indexOf(x) !== i);
      const halSalah = Object.entries(cr?.hal || {}).filter(([v, h]) => h.min > 1 && tigaTahun.some((t) => t.v === v && t.no === '1' && h.n >= t.n));
      if (romawi.length) masalahNo.push(`angka Romawi dipakai pada ${romawi[0].j}`);
      if (tanpa.length) masalahNo.push(`volume atau nomor tidak terbaca pada ${tanpa.length} terbitan, mis. ${tanpa[0].j || '(tanpa judul)'}`);
      if (loncat) masalahNo.push(`volume tidak naik satu setiap tahun (${tahun.map((y, i) => `${y}: ${perThn[i].join(' dan ') || '–'}`).join(', ')})`);
      if (ganda.length) masalahNo.push(`volume dan nomor yang sama dipakai dua kali (${ganda[0].replace('|', ' nomor ')})`);
      if (halSalah.length) masalahNo.push(`halaman volume ${halSalah.map((x) => x[0]).join(', ')} tidak mulai dari 1`);
      unsur('D.2', 'Sistem penomoran', masalahNo.length > 1 ? 0 : masalahNo.length ? 0.5 : 1, 1, masalahNo.length ? masalahNo.join('; ').replace(/^./, (h) => h.toUpperCase()) + '.' : 'Volume dan nomor berurutan, memakai angka Arab.', `${f.basis}/issue/archive`);
    }
    if (sitasi != null) unsur('E.1', 'Sitasi tiga tahun terakhir', sitasi > 75 ? 6 : sitasi >= 31 ? 4 : sitasi >= 11 ? 3 : sitasi >= 5 ? 2 : 1, 6, `${bulat(sitasi)} sitasi menurut OpenAlex, memakai ambang basis data DOI.`);
    unsur('E.2', 'Indeksasi', f.doaj ? 3 : 1, 6, f.doaj ? 'Terdaftar di DOAJ. Nilai 4–6 memerlukan pengindeks bereputasi internasional.' : 'Tidak ditemukan di DOAJ. Pengindeks lain belum diperiksa, jadi ini nilai terendah yang wajar.');
    // F.7: cukup bila sebagian besar artikel punya minimal 15 rujukan; sumber primer ditaksir dari bentuk rujukan.
    const sr = baca.filter((s) => s.r), pakaiCr = cr?.nref >= 10, nRef = pakaiCr ? cr.setor : sr.length, nCukup = pakaiCr ? cr.cukup : sr.filter((s) => s.r >= 15).length;
    const primer = pakaiCr ? bagi(cr.primer, cr.ref) : bagi(sr.reduce((a, s) => a + (s.rp || 0), 0), sr.reduce((a, s) => a + s.r, 0));
    if (primer != null && nRef >= 3) unsur('F.7', 'Nisbah sumber primer', nCukup / nRef <= 0.5 ? 0.5 : primer > 0.8 ? 3 : primer >= 0.4 ? 2 : 1, 3, `Sekitar ${persen(primer)} rujukan tampak sebagai sumber primer; ${nCukup} dari ${nRef} artikel punya minimal 15 rujukan (${pakaiCr ? 'Crossref' : 'artikel contoh'}). Jenis sumber ditaksir dari teks rujukan.`);
    const rt = cr?.rt || 0, rs = baca.filter((s) => s.rt);
    const mut = rt >= 50 ? cr.rb / rt : bagi(rs.reduce((a, s) => a + s.rb, 0), rs.reduce((a, s) => a + s.rt, 0));
    if (mut != null) unsur('F.8', 'Kemutakhiran rujukan', mut > 0.8 ? 3 : mut >= 0.4 ? 2 : 1, 3, `${persen(mut)} rujukan yang tahunnya terbaca terbit dalam 10 tahun terakhir (${rt >= 50 ? 'Crossref' : 'artikel contoh'}).`);
    const g = f.galley;
    if (g?.n) {
      const ada = Object.keys(GALLEY).filter((x) => g[x] * 2 > g.n), kurangG = Object.keys(GALLEY).filter((x) => !ada.includes(x));
      unsur('G.1', 'Kelengkapan PDF artikel', ada.length >= 8 ? 3 : ada.length >= 6 ? 2 : ada.length >= 4 ? 1 : 0.5, 3, `${ada.length} dari 9 unsur terbaca pada ${g.n} PDF contoh${kurangG.length ? '; belum terbaca: ' + kurangG.map((x) => GALLEY[x]).join(', ') : ''}. Sirahan, lisensi, hak cipta, riwayat naskah, dan DOI dicari di halaman pertama sesuai juknis; yang berupa gambar atau ada di halaman lain tidak terhitung.`);
    }
    const sn = baca.filter((s) => s.np), nmB = sn.reduce((a, s) => a + (s.nb || 0), 0), nmN = sn.reduce((a, s) => a + s.np, 0), afK = sn.filter((s) => s.ni < s.np).length;
    if (sn.length) {
      const baik = sn.filter((s) => !s.nb && s.ni >= s.np).length;
      unsur('G.2', 'Nama dan afiliasi penulis', baik === sn.length ? 1 : baik * 2 >= sn.length ? 0.5 : 0, 1, [nmB ? `${nmB} dari ${nmN} nama hanya satu kata, nama belakangnya disingkat, atau memakai gelar` : 'Nama penulis lengkap', afK ? `afiliasi kurang pada ${afK} dari ${sn.length} artikel contoh` : 'setiap penulis punya afiliasi'].join('; ') + ' (metadata).', `${f.basis}/article/view/${(sn.find((s) => s.nb || s.ni < s.np) || sn[0]).a}`);
    }
    const skor = U.reduce((a, x) => a + x.v, 0), maks = U.reduce((a, x) => a + x.maks, 0);

    // ---- Scopus ----
    const akhir = terbit.map((t) => t.tgl).filter(Boolean).sort().pop();
    cek(S, 's-telaah', 'Telaah sejawat dijelaskan secara publik', f.laman?.telaah ? (tl.tipe ? 'ya' : 'sebagian') : 'tidak', f.laman?.telaah ? (tl.tipe ? `Jenis telaah tertulis: ${tl.tipe}.` : 'Halaman telaah ada, tetapi jenis telaahnya tidak terbaca.') : 'Halaman proses telaah tidak ditemukan.', 'Tulis jenis telaah, jumlah penelaah, dan alur keputusan dalam bahasa Inggris.', lama('telaah'));
    cek(S, 's-teratur', 'Terbit teratur dan ber-ISSN', salah.length || !tigaTahun.length || !perTahun[2].length ? 'tidak' : tepat == null ? 'manual' : tepat > 0.75 && cocok.length ? 'ya' : 'sebagian',
      [salah.length ? 'ada ISSN yang salah di situs' : cocok.length ? 'ISSN cocok' : 'ISSN belum dapat dicocokkan', tepat == null ? 'tanggal terbit tidak terbaca' : `${persen(tepat)} nomor tepat waktu`, akhir ? `terbitan terakhir ${akhir}` : ''].filter(Boolean).join('; ') + '.', 'Terbitkan setiap nomor pada bulan yang dijadwalkan dan betulkan ISSN.', `${f.basis}/issue/archive`);
    cek(S, 's-riwayat', 'Punya riwayat publikasi', perTahun.filter((x) => x.length).length >= 2 ? 'ya' : terbit.length ? 'sebagian' : 'tidak', `${bulat(f.jmlTerbitan || 0)} nomor di arsip. Scopus tidak menyebut jumlah tahun minimum.`, 'Kumpulkan beberapa nomor lengkap sebelum mengajukan.', `${f.basis}/issue/archive`);
    cek(S, 's-abstrak', 'Judul dan abstrak berbahasa Inggris', !abs.length ? 'manual' : absEn.length === abs.length ? 'ya' : absEn.length ? 'sebagian' : 'tidak', abs.length ? `${absEn.length} dari ${abs.length} abstrak contoh memuat bahasa Inggris.` : 'Abstrak contoh tidak terbaca.', 'Isi judul dan abstrak berbahasa Inggris pada metadata setiap artikel.', baca[0] && `${f.basis}/article/view/${baca[0].a}`);
    cek(S, 's-etika', 'Pernyataan etika dan malpraktik', f.laman?.etika ? 'ya' : 'tidak', f.laman?.etika ? 'Halaman etika tersedia.' : 'Halaman etika tidak ditemukan.', 'Sediakan pernyataan etika dan malpraktik publikasi.', lama('etika'));
    const Q = [];
    cek(Q, 'q-editor', 'Sebaran negara editor', !ed ? 'manual' : nNeg(ed) >= 5 ? 'ya' : nNeg(ed) >= 2 ? 'sebagian' : 'tidak', ed ? `${nNeg(ed)} negara terbaca.` : 'Halaman editor tidak terbaca.', 'Libatkan editor aktif dari lebih banyak negara.', ed && halaman(ed.u));
    cek(Q, 'q-penulis', 'Sebaran negara penulis', !baris.length ? 'manual' : negP >= 5 ? 'ya' : negP >= 2 ? 'sebagian' : 'tidak', baris.length ? `${negP} negara dalam tiga tahun (OpenAlex).` : 'Jurnal belum ada di OpenAlex.', 'Undang penulis dari luar Indonesia.');
    cek(Q, 'q-sitasi', 'Sitasi', sitasi == null ? 'manual' : sitasi > 75 ? 'ya' : sitasi > 10 ? 'sebagian' : 'tidak', sitasi == null ? 'Jurnal belum ada di OpenAlex.' : `${bulat(sitasi)} sitasi dalam tiga tahun menurut OpenAlex. Yang dinilai Scopus adalah sitasi dari artikel Scopus.`, 'Periksa sitasi jurnal di Scopus lewat pencarian REFSRCTITLE.');
    cek(Q, 'q-inggris', 'Beranda dan kebijakan berbahasa Inggris', !f.bahasa?.kebijakan ? 'manual' : f.bahasa.kebijakan === 'en' && f.bahasa.beranda !== 'id' ? 'ya' : f.bahasa.kebijakan === 'id' ? 'tidak' : 'sebagian', `Beranda: ${BHS[f.bahasa?.beranda] || 'tidak terbaca'}; kebijakan: ${BHS[f.bahasa?.kebijakan] || 'tidak terbaca'}.`, 'Sediakan beranda dan seluruh kebijakan dalam bahasa Inggris, tanpa mencampur dua bahasa pada satu halaman.', f.basis);
    cek(Q, 'q-ai', 'Kebijakan AI generatif', !f.laman?.ai ? 'tidak' : kurangAi.length ? 'sebagian' : 'ya', !f.laman?.ai ? 'Halaman tidak ditemukan.' : kurangAi.length ? `Belum terbaca: ${kurangAi.join(', ')}.` : 'Lengkap.', 'Atur penggunaan AI oleh penulis, editor, dan mitra bestari.', lama('ai'));
    cek(Q, 'q-mutu', 'Mutu isi artikel', 'manual', 'Kontribusi ilmiah, kejelasan abstrak, dan kesesuaian dengan ruang lingkup dinilai orang.', 'Minta dua pembaca luar menilai satu nomor terakhir sebelum mengajukan.');

    // ---- Temuan di situs ----
    const tem = (jenis, judul, isi, url, berat) => T.push({ jenis, judul, isi, url, berat });
    for (const i of salah) tem('issn', i.p ? `ISSN milik ${i.p}` : 'ISSN tidak sah', `${i.n}: ${/^Kepala, kaki/.test(i.q) ? i.q.toLowerCase() : petik(i.q)}`, halaman(i.l), 3);
    for (const t of larik(f.temuan)) {
      if (t.t === 'nama-jurnal') tem(t.t, `Menyebut nama jurnal lain: ${t.x}`, petik(t.q), halaman(t.l), 3);
      else if (t.t === 'bidang-lain') tem(t.t, 'Isi tidak sesuai bidang jurnal', petik(t.q), halaman(t.l), 3);
      else if (t.t === 'teks-contoh') tem(t.t, 'Teks contoh belum diganti', petik(t.q), halaman(t.l), 3);
      else if (t.t === 'tautan-luar') tem(t.t, /^https?:\/\/(192\.168\.|10\.|localhost)/.test(t.x) ? 'Menaut ke alamat jaringan lokal yang tidak dapat dibuka pembaca' : 'Menaut ke situs jurnal penerbit lain', `${t.q ? t.q + ': ' : ''}${t.x}`, halaman(t.l), 2);
      else if (t.t === 'laman-kosong') tem(t.t, 'Halaman hampir kosong', t.x || t.l, halaman(t.l), 2);
    }
    for (const r of larik(f.rusak)) if (r.k) tem('rusak', 'Tautan menu rusak', `${r.t} (kode ${r.k})`, halaman(r.j), 2);
    if (larik(f.rangkap).length) tem('rangkap', 'Nama yang sama tercantum sebagai editor dan mitra bestari', larik(f.rangkap).join(', '), mb && halaman(mb.u), 2);
    if (f.jalurCepat) tem('jalurcepat', 'Menyebut jalur cepat (fast track)', `${petik(f.jalurCepat)} Juknis melarang jalur cepat yang menjanjikan naskah diterima.`, f.basis, 2);
    const macet = sampel.filter((s) => s.k === 0);
    if (macet.length) tem('macet', 'Halaman artikel sering tidak menjawab', `${macet.length} dari ${sampel.length} halaman contoh tidak terbuka dalam 12 detik.`, `${f.basis}/article/view/${macet[0].a}`, 3);
    if (baca.length && !baca.some((s) => s.ni)) tem('afiliasi', 'Afiliasi penulis kosong pada metadata', `Terjadi pada semua ${baca.length} artikel contoh, sehingga pengindeks tidak dapat menghitung keberagaman penulis.`, `${f.basis}/article/view/${baca[0].a}`, 2);
    if (cr?.nSisip) { const c = larik(cr.sisip)[0]; tem('sisip', 'Artikel terindikasi disisipkan ke nomor lama', `${cr.nSisip} artikel tercatat terbit lebih dari sebulan sesudah bulan nomornya lewat, mis. ${c.j} (nomor terbit ${c.n}, artikel ${c.t}). Periksa apakah tanggalnya benar; juknis melarang penyisipan.`, `https://doi.org/${c.d}`, cr.nSisip >= 5 ? 3 : 2); }
    if (larik(f.janggal).length) tem('janggal', 'Nomor terbitan janggal di arsip', larik(f.janggal).map((t) => t.j).slice(0, 5).join('; ') + '. Periksa apakah entri ini memang dibuat pengelola.', `${f.basis}/issue/archive`, 3);
    if (f.gagalMuat) tem('takterbuka', 'Sebagian halaman tidak menjawab saat diperiksa', `${f.gagalMuat} halaman. Butir yang bergantung padanya dapat tercatat belum ada.`, f.basis, 1);
    T.sort((a, b) => b.berat - a.berat);

    const hit = (a) => ({ ya: a.filter((x) => x.st === 'ya').length, n: a.filter((x) => x.st !== 'manual').length, gagal: a.filter((x) => x.st === 'tidak' || x.st === 'sebagian') });
    const hp = hit(P), hs = hit(S);
    const masalah = [...new Set([...hp.gagal, ...hs.gagal].map((x) => x.kode).concat(T.map((t) => 't-' + t.jenis)))];
    const pertama = [...P.filter((x) => x.st === 'tidak'), ...S.filter((x) => x.st === 'tidak'), ...T.filter((t) => t.berat === 3).map((t) => ({ nama: t.judul })), ...P.filter((x) => x.st === 'sebagian')][0];
    return { f, k, P, S, Q, U, T, kl, skor, maks, hp, hs, masalah, pertama: pertama ? NAMA_MASALAH[pertama.kode] || pertama.nama : '', terbit, akhir };
  }
  const BHS = { en: 'Inggris', id: 'Indonesia', campur: 'campuran' };
  const NAMA_MASALAH = {
    issnnama: 'Nama atau penerbit berbeda dari Portal ISSN', ulang: 'Batas akreditasi ulang sudah lewat', 't-sisip': 'Artikel terindikasi disisipkan', issn: 'ISSN salah di situs', tigatahun: 'Belum terbit 3 tahun berturut-turut', frekuensi: 'Frekuensi atau jumlah artikel tidak sesuai', dewan: 'Afiliasi editor atau mitra bestari belum cukup terbaca', etika: 'Etika belum mengacu COPE',
    biaya: 'Tidak ada informasi biaya penulis', doi: 'DOI atau PDF bermasalah', masa: 'Masa berlaku akreditasi tidak tertulis', 's-telaah': 'Jenis telaah tidak dijelaskan', 's-teratur': 'Jadwal terbit atau ISSN bermasalah', 's-riwayat': 'Riwayat terbit masih pendek',
    's-abstrak': 'Abstrak Inggris belum lengkap', 's-etika': 'Tidak ada halaman etika', 't-nama-jurnal': 'Kebijakan menyebut jurnal lain', 't-bidang-lain': 'Panduan berisi bidang lain', 't-teks-contoh': 'Teks contoh belum diganti', 't-tautan-luar': 'Tautan ke penerbit lain atau jaringan lokal', 't-janggal': 'Nomor terbitan janggal di arsip', 't-takterbuka': 'Sebagian halaman tidak menjawab',
    't-laman-kosong': 'Halaman kebijakan hampir kosong', 't-rusak': 'Tautan menu rusak', 't-rangkap': 'Editor merangkap mitra bestari', 't-jalurcepat': 'Menyebut jalur cepat', 't-macet': 'Halaman artikel sering tidak menjawab', 't-afiliasi': 'Afiliasi penulis kosong di metadata',
  };

  const tanda = (st) => el('span', { class: 'st st-' + st }, el('i', { 'aria-hidden': 'true' }, STATUS[st][0]), STATUS[st][1]);
  const capai = (h) => { const st = h.gagal.length === 0 ? 'ya' : h.gagal.length <= 2 ? 'sebagian' : 'tidak'; return el('span', { class: 'st st-' + st }, el('i', { 'aria-hidden': 'true' }, STATUS[st][0]), `${h.ya} dari ${h.n}`); };

  function susun(d, dj) {
    if (d.hasil) return d.hasil;
    const kat = new Map(d.katalog.map((k) => [k.singkatan, k])), oa = new Map(terbitanJurnal(dj).map((j) => [j.id, j]));
    d.hasil = d.jurnal.map((f) => { const k = kat.get(f.s); return f.galat ? { f, k, galat: f.galat } : nilai(f, k, oa.get(k.openalex), d.portal || {}, d.waktu); });
    return d.hasil;
  }

  function daftar(d, dj, par) {
    const semua = susun(d, dj), isi = el('div');
    const unik = (g) => [...new Set(semua.map(g))].sort((a, b) => a.localeCompare(b, 'id')).map((x) => [x, x]);
    const adaM = [...new Set(semua.flatMap((x) => x.masalah || []))].filter((m) => NAMA_MASALAH[m]).sort((a, b) => NAMA_MASALAH[a].localeCompare(NAMA_MASALAH[b], 'id'));
    const segar = () => {
      ganti('kesiapan', par);
      const dasar = semua.filter((x) => (!par.get('akreditasi') || x.k.akreditasi === par.get('akreditasi')) && (!par.get('bidang') || x.k.bidang === par.get('bidang')));
      const pilih = dasar.filter((x) => !par.get('masalah') || x.masalah?.includes(par.get('masalah')));
      const nil = pilih.filter((x) => !x.galat), siap = (g) => nil.filter((x) => x[g].gagal.length === 0).length;
      const sering = adaM.map((m) => { const q = new URLSearchParams(par); q.set('masalah', m); return { nama: NAMA_MASALAH[m], n: dasar.filter((x) => x.masalah?.includes(m)).length, url: '#/kesiapan?' + q }; }).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 12);
      isi.replaceChildren(
        angka([
          ['Jurnal diperiksa', bulat(nil.length), pilih.length > nil.length ? `${pilih.length - nil.length} situs tidak terbaca` : 'semua situs terbaca'],
          ['Prasyarat akreditasi lolos', bulat(siap('hp')), 'semua butir yang dapat dicek otomatis'],
          ['Syarat minimum Scopus lolos', bulat(siap('hs')), 'semua butir yang dapat dicek otomatis'],
          ['Kurang 1–2 prasyarat', bulat(nil.filter((x) => x.hp.gagal.length > 0 && x.hp.gagal.length <= 2).length), 'untuk akreditasi'],
          ['Temuan di situs', bulat(nil.reduce((a, x) => a + x.T.length, 0)), `pada ${bulat(nil.filter((x) => x.T.length).length)} jurnal`],
          ['ISSN salah di situs', bulat(nil.filter((x) => x.masalah.includes('issn')).length), 'jurnal'],
        ]),
        el('div', { class: 'kisi satu' }, batang({ judul: 'Masalah yang paling sering', ket: 'Jumlah jurnal. Pilih masalah untuk melihat jurnalnya.', items: sering, satuan: 'jurnal' })),
        el('h2', null, 'Kesiapan per jurnal'),
        el('div', { class: 'kartu' }, tabel({
          data: pilih, urut: 2, perHal: 60, cari: 'Cari nama atau singkatan', berkas: 'kesiapan-jurnal-umsida', label: 'Kesiapan per jurnal', teks: (x) => [x.k.nama, x.k.singkatan, x.k.bidang].join(' '),
          kol: [
            { nama: 'Jurnal', kelas: 'utama', nilai: (x) => x.k.nama, isi: (x) => [el('a', { href: `#/kesiapan/${encodeURIComponent(x.f.s)}${ekor(par)}` }, x.k.nama), el('div', { class: 'sub' }, `${x.k.singkatan} · ${x.k.bidang}`)] },
            { nama: 'Akreditasi', nilai: (x) => x.k.akreditasi },
            { nama: 'Prasyarat akreditasi', num: true, nilai: (x) => (x.galat ? null : x.hp.ya / x.hp.n), isi: (x) => (x.galat ? '–' : capai(x.hp)), csv: (x) => (x.galat ? '' : `${x.hp.ya} dari ${x.hp.n}`), tip: 'Butir Tahap Pengajuan dan Pemeriksaan Awal yang dapat dicek otomatis' },
            { nama: 'Unsur terukur', num: true, nilai: (x) => (x.galat ? null : x.skor / x.maks), isi: (x) => (x.galat ? '–' : `${bulat(x.skor)} / ${bulat(x.maks)}`), csv: (x) => (x.galat ? '' : `${x.skor} / ${x.maks}`), tip: 'Perkiraan nilai tertinggi pada unsur yang dapat dihitung otomatis. Bukan nilai akreditasi.' },
            { nama: 'Syarat minimum Scopus', num: true, nilai: (x) => (x.galat ? null : x.hs.ya / x.hs.n), isi: (x) => (x.galat ? '–' : capai(x.hs)), csv: (x) => (x.galat ? '' : `${x.hs.ya} dari ${x.hs.n}`) },
            { nama: 'Temuan', num: true, nilai: (x) => x.T?.length ?? null, fmt: bulat, tip: 'Kesalahan isi, tautan rusak, dan hal lain yang perlu dibetulkan di situs' },
            { nama: 'Perbaiki lebih dulu', nilai: (x) => x.galat || x.pertama || 'Lanjut ke pemeriksaan manual' },
            { nama: 'Semua masalah', hanyaCsv: true, csv: (x) => (x.masalah || []).map((m) => NAMA_MASALAH[m]).join(', ') },
          ],
        })));
    };
    const sar = saringan(par, [
      { kunci: 'akreditasi', label: 'Akreditasi', baku: '', opsi: [['', 'Semua'], ...unik((x) => x.k.akreditasi)] },
      { kunci: 'bidang', label: 'Bidang', baku: '', opsi: [['', 'Semua'], ...unik((x) => x.k.bidang)] },
      { kunci: 'masalah', label: 'Masalah', baku: '', opsi: [['', 'Semua'], ...adaM.map((m) => [m, NAMA_MASALAH[m]])] }], segar);
    utama.replaceChildren(el('h1', null, 'Kesiapan akreditasi dan Scopus'),
      el('p', { class: 'ket' }, 'Dibaca langsung dari situs tiap jurnal, Crossref, dan DOAJ. Hasilnya alat bantu persiapan, bukan penilaian resmi asesor atau Scopus. ', el('a', { href: '#/metode' }, 'Cara memeriksa')), sar, isi);
    segar();
  }

  const butir = (arr) => el('ul', { class: 'butir' }, arr.map((x) => el('li', null, tanda(x.st), el('div', null, el('b', null, x.nama), el('p', null, x.bukti, x.url && [' ', el('a', { href: x.url, target: '_blank', rel: 'noopener' }, 'Buka halaman')]), x.saran && el('p', { class: 'saran' }, x.saran)))));

  function rinci(d, dj, par, s) {
    const x = susun(d, dj).find((y) => y.f.s === s);
    if (!x) return tidakAda('Jurnal', '#/kesiapan');
    const kepala = [el('a', { class: 'kembali', href: '#/kesiapan' + ekor(par) }, '← Semua jurnal'), el('h1', null, x.k.nama),
      el('p', { class: 'ket' }, `${x.k.akreditasi} · ${x.k.bidang} · `, el('a', { href: x.f.basis || x.k.url, target: '_blank', rel: 'noopener' }, 'Situs jurnal'), x.k.openalex && [' · ', el('a', { href: '#/jurnal/' + x.k.openalex }, 'Kinerja sitasi')])];
    if (x.galat) return utama.replaceChildren(...kepala, el('p', { class: 'kosong' }, x.galat + '.'));
    utama.replaceChildren(...kepala,
      el('div', { style: 'margin-top:20px' }, angka([
        ['Prasyarat akreditasi', `${x.hp.ya}/${x.hp.n}`, 'butir yang dapat dicek'],
        ['Unsur terukur', `${bulat(x.skor)}/${bulat(x.maks)}`, 'perkiraan tertinggi'],
        ['Syarat minimum Scopus', `${x.hs.ya}/${x.hs.n}`, 'butir yang dapat dicek'],
        ['Temuan di situs', bulat(x.T.length)],
        ['Artikel ber-DOI, 3 tahun', bulat(x.f.crossref?.n), 'terdaftar di Crossref'],
        ['Terbitan terakhir', el('span', { class: 'kecil' }, x.akhir ? new Date(x.akhir).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '–')],
      ])),
      x.T.length ? el('h2', null, 'Yang perlu dibetulkan di situs') : '',
      x.T.length ? el('div', { class: 'kartu' }, el('ul', { class: 'temuan' }, x.T.map((t) => el('li', null, el('b', null, t.judul), el('p', null, t.isi), t.url && el('a', { href: t.url, target: '_blank', rel: 'noopener' }, 'Buka halaman'))))) : '',
      el('h2', null, 'Prasyarat akreditasi'), el('div', { class: 'kartu' }, butir(x.P)),
      el('h2', null, 'Syarat minimum Scopus'), el('div', { class: 'kartu' }, butir(x.S)),
      el('h2', null, 'Penguat pengajuan Scopus'), el('div', { class: 'kartu' }, butir(x.Q)),
      el('h2', null, 'Perkiraan nilai unsur akreditasi'),
      el('p', { class: 'ket', style: 'margin-bottom:12px' }, `Hanya ${bulat(x.maks)} dari 100 poin yang dapat diperkirakan otomatis. Sisanya, terutama mutu artikel dan bukti telaah, dinilai asesor.`),
      el('div', { class: 'kartu gulir' }, el('table', null, el('thead', null, el('tr', null, el('th', null, 'Unsur'), el('th', { class: 'num' }, 'Perkiraan'), el('th', null, 'Dasar'))),
        el('tbody', null, x.U.map((u) => el('tr', null, el('td', { class: 'utama' }, `${u.kode} ${u.nama}`), el('td', { class: 'num' }, `${String(u.v).replace('.', ',')} / ${u.maks}`), el('td', null, u.bukti, u.url && [' ', el('a', { href: u.url, target: '_blank', rel: 'noopener' }, 'Buka halaman')])))))),
      el('div', { class: 'kisi' },
        el('section', { class: 'kartu' }, el('h3', null, '16 klausul COPE'), el('p', { class: 'ket' }, 'Dicari pada halaman yang tertaut dari beranda.'),
          el('ul', { class: 'klausul' }, x.kl.map((c) => el('li', null, tanda(!c.kurang && (c.c === 2 || (c.c && 'afh'.includes(c.x))) ? 'ya' : c.c ? 'sebagian' : 'tidak'), c.u ? el('a', { href: `${x.f.basis}/${c.u}`, target: '_blank', rel: 'noopener' }, KLAUSUL[c.x]) : KLAUSUL[c.x], c.kurang && el('small', null, ' ' + c.kurang), c.c === 1 &&!'afh'.includes(c.x) && el('small', null, ' disebut, tanpa halaman sendiri'))))),
        el('section', { class: 'kartu' }, el('h3', null, 'Terbitan tiga tahun terakhir'), el('p', { class: 'ket' }, 'Dibaca dari arsip jurnal.'),
          el('div', { class: 'gulir', style: 'max-height:520px;margin-top:8px' }, el('table', null, el('thead', null, el('tr', null, el('th', null, 'Nomor'), el('th', { class: 'num' }, 'Artikel'), el('th', null, 'Tanggal terbit'))),
            el('tbody', null, x.terbit.map((t) => el('tr', null, el('td', null, el('a', { href: `${x.f.basis}/issue/view/${t.i}`, target: '_blank', rel: 'noopener' }, t.j || '(tanpa judul)')), el('td', { class: 'num' }, bulat(t.n)), el('td', null, t.tgl || (t.bln ? BULAN[t.bln] : '–'))))))))));
  }
  return { daftar, rinci, susun };
};
