'use strict';
// Kartu tiga edisi terakhir, artikel karya editor, serta asal editor dan mitra bestari pada halaman rinci jurnal.
window.buatEdisi = ({ el, bulat, persen, namaNegara, tabel, bersih }) => {
  const ASEAN = new Set(['MY', 'SG', 'TH', 'PH', 'VN', 'BN', 'TL', 'KH', 'MM', 'LA']);
  const tglId = (t) => (t ? new Date(t + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');
  // Kode unsur mengikuti skrip/cek-edisi.ps1: [kode, nama bidang, label, sebutan saat kosong]
  const UNSUR = [['d', 'doi', 'DOI terdaftar', 'DOI'], ['a', 'abstrak', 'Abstrak', 'abstrak'], ['r', 'rujukan', 'Daftar rujukan', 'daftar rujukan'], ['l', 'lisensi', 'Lisensi', 'lisensi'],
    ['o', 'orcid', 'ORCID penulis', 'ORCID'], ['f', 'afiliasi', 'Afiliasi penulis', 'afiliasi'], ['c', 'crossmark', 'Crossmark', 'Crossmark']];
  const SEBUT = Object.fromEntries(UNSUR.map(([k, , , s]) => [k, s]));
  const kurangUnsur = (a, k) => a.k.includes('d') || a.k.includes(k); // tanpa DOI terdaftar, unsur lain ikut kosong
  const daftarJumlah = (items, nama) => items.map(([k, n]) => `${nama ? nama(k) : k} (${bulat(n)})`).join(', ');
  const luar = (url, ...isi) => el('a', { href: url, target: '_blank', rel: 'noopener' }, ...isi);

  function kartu(j, e, bukaMeta) {
    const taklukan = e.penulis - e.kenal, asing = e.negara.filter(([k]) => k !== 'ID');
    const nAsean = asing.filter(([k]) => ASEAN.has(k)), nLain = asing.filter(([k]) => !ASEAN.has(k));
    const lengkap = e.n ? UNSUR.reduce((a, [, k]) => a + e.meta[k], 0) / (UNSUR.length * e.n) : null, perlu = (e.art || []).filter((x) => x.k).length;
    const provTerbaca = e.provinsi.reduce((a, [, n]) => a + n, 0);
    const berjalan = e.bln && e.th && Date.UTC(e.th, e.bln, 1) > Date.now() || /in progress|on progress/i.test(e.j);
    const baris = (l, v, k) => el('div', null, el('dt', null, l), el('dd', null, v, k && el('small', null, k)));
    return el('article', { class: 'kartu edisi' },
      el('h3', null, luar(`${j.url}/issue/view/${e.i}`, e.j)),
      el('p', { class: 'ket' }, [`${bulat(e.n)} artikel`, `${bulat(e.penulis)} penulis`, e.tgl && 'dibuka ' + tglId(e.tgl)].filter(Boolean).join(' · ')),
      berjalan && el('p', { class: 'ket' }, 'Edisi masih berjalan, angkanya bisa berubah.'),
      e.n ? [
        el('h4', null, 'Penulis'),
        el('dl', { class: 'rinci' },
          baris('Penulis internal UMSIDA', e.kenal ? persen(e.internal / e.kenal) : '–', `${bulat(e.internal)} dari ${bulat(e.kenal)} penulis yang asalnya terbaca`),
          baris('Penulis luar negeri', bulat(e.ln), asing.length ? `${bulat(asing.length)} negara` : 'tidak ada'),
          baris('Asia Tenggara', bulat(e.asean), nAsean.length ? daftarJumlah(nAsean, namaNegara) : 'di luar Indonesia'),
          baris('Luar Asia Tenggara', bulat(e.ln - e.asean), nLain.length ? daftarJumlah(nLain, namaNegara) : null),
          baris('Afiliasi', bulat(e.lembaga), 'lembaga berbeda'),
          baris('Provinsi', bulat(e.provinsi.length), e.idn > provTerbaca ? `${bulat(e.idn - provTerbaca)} penulis Indonesia belum terbaca provinsinya` : 'asal penulis Indonesia')),
        taklukan > 0 && el('p', { class: 'ket' }, `Asal ${bulat(taklukan)} penulis tidak terbaca karena afiliasinya kosong atau tidak dikenali.`),
        el('details', null, el('summary', null, 'Lihat provinsi dan afiliasi'),
          e.provinsi.length ? el('p', null, el('b', null, 'Provinsi: '), daftarJumlah(e.provinsi)) : null,
          e.inst.length ? el('p', null, el('b', null, 'Afiliasi: '), daftarJumlah(e.inst), e.lembaga > e.inst.length ? `, dan ${bulat(e.lembaga - e.inst.length)} lainnya` : '') : null),
        el('h4', null, 'Metadata dan DOI'),
        el('dl', { class: 'rinci' },
          baris('Kelengkapan', persen(lengkap), 'rata-rata tujuh unsur di Crossref'),
          baris('DOI terdaftar', `${bulat(e.meta.doi)}/${bulat(e.n)}`, 'artikel'),
          baris('Crossmark', `${bulat(e.meta.crossmark)}/${bulat(e.n)}`, 'artikel')),
        e.crGagal ? el('p', { class: 'ket' }, 'Crossref tidak menjawab saat data diambil, jadi angkanya belum lengkap.') : null,
        perlu ? el('button', { type: 'button', class: 'buka', onclick: () => bukaMeta(e.i) }, `Lihat ${bulat(perlu)} artikel yang perlu dibenahi`) : null,
      ] : el('p', { class: 'kosong' }, 'Data artikelnya belum terbaca.'));
  }

  // Langkah perbaikan satu artikel: yang kosong di situs diisi dulu, lalu metadatanya disetor ke Crossref.
  function langkah(a) {
    if (a.lama) return a.k.includes('d') ? 'Periksa DOI di situs jurnal, lalu daftarkan ke Crossref' : 'Lengkapi afiliasi di situs jurnal, lalu setor ulang ke Crossref';
    const isi = [...(a.k.includes('d') ? 'dof' : 'of')].filter((k) => a.s.includes(k) && kurangUnsur(a, k)).map((k) => SEBUT[k]);
    return [isi.length && `Isi ${isi.join(', ')} di OJS`, a.k.includes('d') ? 'daftarkan DOI ke Crossref' : 'setor ulang metadata ke Crossref'].filter(Boolean).join(', lalu ').replace(/^./, (x) => x.toUpperCase());
  }
  const sebutKurang = (a) => (a.lama ? (a.k.includes('d') ? 'DOI kosong' : 'Afiliasi sebagian penulis tidak terbaca')
    : a.k.includes('d') ? (a.s.includes('d') ? 'DOI tidak ada di metadata situs' : 'DOI belum terdaftar di Crossref') + ', jadi unsur lain ikut kosong'
      : 'Belum ada: ' + [...a.k].map((k) => SEBUT[k]).join(', '));

  // Satu bagian untuk seluruh urusan metadata dan DOI: ringkasan per unsur, lalu daftar artikelnya.
  function metadata(j, lama) {
    const semua = j.edisi.flatMap((e) => (e.art || []).map((a) => ({ ...a, e })));
    const punya = new Set(semua.map((a) => a.d).filter(Boolean));
    const tua = lama.filter((a) => !a.d || !punya.has(a.d));
    if (!semua.length && !tua.length) return null;
    let ed = semua.length ? '' : 'lama', un = '';
    const wadah = el('section', { class: 'kartu', id: 'metadata', tabindex: -1 });
    const pilihan = (label, nilai, daftar, ubah) => el('label', null, label, el('select', { onchange: (x) => { ubah(x.target.value); segar(); } }, daftar.map(([v, l]) => el('option', { value: v, selected: v === nilai }, l))));
    function segar() {
      const darLama = ed === 'lama', pakai = darLama ? tua : semua.filter((a) => !ed || String(a.e.i) === ed);
      const unsur = darLama ? [['d', '', 'DOI tercatat'], ['f', '', 'Afiliasi semua penulis terbaca']] : UNSUR;
      if (un && !unsur.some(([k]) => k === un)) un = '';
      const kurang = (a, k) => (darLama ? a.k.includes(k) : kurangUnsur(a, k));
      const baris = pakai.filter((a) => (un ? kurang(a, un) : a.k));
      const terdaftar = pakai.filter((a) => !a.k.includes('d'));
      const rata = darLama || terdaftar.length < 2 ? [] : UNSUR.slice(1).filter(([k]) => terdaftar.every((a) => a.k.includes(k))).map(([, , l]) => l);
      wadah.replaceChildren(...[
        el('div', { class: 'saring' },
          pilihan('Edisi', ed, [...(semua.length ? [['', 'Tiga edisi terakhir'], ...j.edisi.filter((e) => e.n).map((e) => [String(e.i), e.j])] : []), ...(tua.length ? [['lama', 'Artikel lainnya, menurut OpenAlex']] : [])], (v) => { ed = v; }),
          pilihan('Unsur yang kosong', un, [['', 'Semua'], ...unsur.map(([k, , l]) => [k, l])], (v) => { un = v; })),
        el('div', { class: 'meter kolom' }, unsur.map(([k, , l]) => {
          const ada = pakai.filter((a) => !kurang(a, k)).length;
          return el('button', { type: 'button', 'aria-pressed': String(un === k), title: 'Tampilkan artikel yang kosong', onclick: () => { un = un === k ? '' : k; segar(); } },
            el('p', null, el('span', null, l), el('b', null, `${bulat(ada)}/${bulat(pakai.length)}`)), el('div', { class: 'rel' }, el('i', { style: `width:${pakai.length ? (ada / pakai.length) * 100 : 0}%` })));
        })),
        rata.length ? el('p', { class: 'ket perhatian' }, el('b', null, 'Kosong di semua artikel: '), `${rata.join(', ')}. Periksa pengaturan penyetoran Crossref di OJS dulu, sebelum membenahi artikel satu per satu.`) : null,
        el('h4', null, `${bulat(baris.length)} artikel perlu dibenahi`),
        baris.length ? tabel({
          data: baris, urut: 1, perHal: 15, cari: 'Cari judul atau DOI', label: 'Artikel yang perlu dibenahi', berkas: 'perlu-dibenahi-' + j.s.toLowerCase().replace(/\W+/g, '-'),
          teks: (a) => `${a.t} ${a.d}`,
          kol: [
            { nama: 'Artikel', kelas: 'judul', nilai: (a) => bersih(a.t) || 'Artikel ' + a.i, isi: (a) => [
              luar(a.lama ? (a.d ? 'https://doi.org/' + a.d : 'https://openalex.org/' + a.i) : `${j.url}/article/view/${a.i}`, bersih(a.t) || 'Artikel ' + a.i),
              el('div', { class: 'sub' }, [a.lama ? a.th : a.e.j, a.d || 'tanpa DOI'].filter(Boolean).join(' \u00b7 '))] },
            { nama: 'Yang kurang', nilai: (a) => (a.k.includes('d') ? 9 : a.k.length), csv: sebutKurang, isi: sebutKurang },
            { nama: 'Langkah', csv: langkah, isi: (a) => [langkah(a), a.lama ? null : el('div', { class: 'sub' }, luar(`${j.url}/workflow/access/${a.i}`, 'Buka di OJS'))] },
            { nama: 'Edisi', hanyaCsv: true, csv: (a) => (a.lama ? a.th : a.e.j) }, { nama: 'DOI', hanyaCsv: true, csv: (a) => a.d },
            { nama: 'Alamat OJS', hanyaCsv: true, csv: (a) => (a.lama ? '' : `${j.url}/workflow/access/${a.i}`) }] }) : null,
        el('p', { class: 'ket catatan' }, darLama ? 'Dibaca dari catatan OpenAlex, yang bisa tertinggal dari perbaikan di situs jurnal.' : 'ORCID dan afiliasi dianggap ada di Crossref bila sedikitnya satu penulis memilikinya. Tautan OJS memerlukan akun editor jurnal.')].filter(Boolean));
    }
    segar();
    return { wadah, buka: (i) => { ed = String(i); un = ''; segar(); wadah.scrollIntoView({ block: 'start' }); wadah.focus({ preventScroll: true }); } };
  }

  function karyaEditor(j) {
    const k = j.karyaEditor, n = j.editor?.n || 0;
    if (!k) return el('section', { class: 'kartu' }, el('h3', null, 'Artikel karya editor'), el('p', { class: 'kosong' }, 'Halaman dewan editor tidak terbaca.'));
    // Satu artikel dapat ditulis beberapa editor, jadi digabung per artikel.
    const art = new Map();
    for (const e of k.editor) for (const a of e.a) { if (!art.has(a.i)) art.set(a.i, { ...a, nama: [] }); art.get(a.i).nama.push(e.nama); }
    const urut = [...art.values()].sort((a, b) => b.t.localeCompare(a.t));
    return el('section', { class: 'kartu' }, el('h3', null, 'Artikel karya editor'), el('p', { class: 'ket' }, `Terbit di jurnal ini, ${tglId(k.dari)} sampai ${tglId(k.sampai)}.`),
      el('dl', { class: 'rinci' },
        el('div', null, el('dt', null, 'Editor yang menulis'), el('dd', null, n ? persen(k.editor.length / Math.max(n, k.editor.length)) : bulat(k.editor.length), el('small', null, n ? `${bulat(k.editor.length)} dari sekitar ${bulat(n)} editor` : 'jumlah editor tidak terbaca'))),
        el('div', null, el('dt', null, 'Artikel yang ditulis editor'), el('dd', null, k.artikel ? persen(k.olehEditor / k.artikel) : '–', el('small', null, `${bulat(k.olehEditor)} dari ${bulat(k.artikel)} artikel`)))),
      urut.length ? el('ul', { class: 'temuan' }, urut.map((a) => el('li', null, luar(`${j.url}/article/view/${a.i}`, a.j || 'Artikel ' + a.i), el('p', null, [a.nama.join(', '), tglId(a.t)].filter(Boolean).join(' · '))))) : null,
      el('p', { class: 'ket catatan' }, 'Dicocokkan dari nama lengkap atau ORCID. Nama yang ditulis berbeda tidak terhitung, dan orang lain bernama sama bisa ikut terhitung.'));
  }

  function dewan(judul, d, url) {
    if (!d || !(d.n || d.negara.length || d.inst.length)) return el('section', { class: 'kartu' }, el('h3', null, judul), el('p', { class: 'kosong' }, 'Daftarnya tidak terbaca di situs jurnal.'));
    return el('section', { class: 'kartu' }, el('h3', null, luar(`${url}/${d.u}`, judul)),
      el('dl', { class: 'rinci' },
        el('div', null, el('dt', null, 'Negara'), el('dd', null, d.negara.length ? bulat(d.negara.length) : '–', el('small', null, d.n ? `dari sekitar ${d.n === 120 ? '120 orang atau lebih' : bulat(d.n) + ' orang'}` : null))),
        el('div', null, el('dt', null, 'Lembaga'), el('dd', null, d.inst.length >= 80 ? '≥ 80' : d.inst.length ? bulat(d.inst.length) : '–'))),
      d.negara.length ? el('p', null, d.negara.map(namaNegara).sort((a, b) => a.localeCompare(b, 'id')).join(', ')) : el('p', { class: 'ket' }, 'Negara asal tidak tertulis di halamannya.'),
      d.inst.length ? el('details', null, el('summary', null, 'Lihat lembaga'), el('p', null, d.inst.join(', '))) : null);
  }

  // lama: artikel dari OpenAlex ({i, t, d, th, k, lama}) untuk melacak metadata di luar tiga edisi terakhir.
  return (j, lama = []) => {
    if (!j) return [];
    const meta = metadata(j, lama);
    return [
      el('h2', null, 'Tiga edisi terakhir'),
      j.edisi.length ? el('div', { class: 'kisi tiga' }, j.edisi.map((e) => kartu(j, e, (i) => meta.buka(i)))) : el('p', { class: 'ket' }, 'Belum ada edisi yang memuat artikel di situs jurnal ini.'),
      meta && el('h2', null, 'Kelengkapan metadata dan DOI'), meta && meta.wadah,
      el('h2', null, 'Editor dan mitra bestari'),
      el('div', { class: 'kisi tiga' }, dewan('Dewan editor', j.editor, j.url), dewan('Mitra bestari', j.mitra, j.url), karyaEditor(j)),
    ].filter(Boolean);
  };
};
