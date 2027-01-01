'use strict';
// Kartu tiga edisi terakhir, artikel karya editor, serta asal editor dan mitra bestari pada halaman rinci jurnal.
window.buatEdisi = ({ el, bulat, persen, namaNegara }) => {
  const ASEAN = new Set(['MY', 'SG', 'TH', 'PH', 'VN', 'BN', 'TL', 'KH', 'MM', 'LA']);
  const tglId = (t) => (t ? new Date(t + 'T00:00:00Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');
  const METADATA = [['doi', 'DOI terdaftar'], ['abstrak', 'Abstrak'], ['rujukan', 'Daftar rujukan'], ['lisensi', 'Lisensi'], ['orcid', 'ORCID penulis'], ['afiliasi', 'Afiliasi penulis']];
  const ukur = (l, n, total) => el('div', null, el('p', null, el('span', null, l), el('b', null, `${bulat(n)}/${bulat(total)}`)),
    el('div', { class: 'rel' }, el('i', { style: `width:${total ? (n / total) * 100 : 0}%` })));
  const daftarJumlah = (items, nama) => items.map(([k, n]) => `${nama ? nama(k) : k} (${bulat(n)})`).join(', ');
  const luar = (url, ...isi) => el('a', { href: url, target: '_blank', rel: 'noopener' }, ...isi);

  function kartu(j, e) {
    const taklukan = e.penulis - e.kenal, asing = e.negara.filter(([k]) => k !== 'ID');
    const nAsean = asing.filter(([k]) => ASEAN.has(k)), nLain = asing.filter(([k]) => !ASEAN.has(k));
    const lengkap = e.n ? METADATA.reduce((a, [k]) => a + e.meta[k], 0) / (METADATA.length * e.n) : null;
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
        el('h4', null, 'Metadata di Crossref'),
        e.crGagal ? el('p', { class: 'ket' }, 'Crossref tidak menjawab saat data diambil, jadi angkanya belum lengkap.') : null,
        el('p', { class: 'ket' }, el('b', { class: 'besar' }, persen(lengkap)), ' rata-rata enam unsur di bawah'),
        el('div', { class: 'meter' }, METADATA.map(([k, l]) => ukur(l, e.meta[k], e.n)), ukur('Crossmark', e.meta.crossmark, e.n), ukur('Pendanaan (bila ada)', e.meta.dana, e.n)),
        el('p', { class: 'ket catatan' }, `Di situs jurnal: afiliasi semua penulis terisi pada ${bulat(e.ojs.afiliasi)} artikel, ORCID pada ${bulat(e.ojs.orcid)} artikel.`),
        e.tanpaDoi.length ? el('details', null, el('summary', null, `${bulat(e.n - e.meta.doi)} artikel tidak ditemukan di Crossref`),
          el('p', null, e.tanpaDoi.flatMap((a, i) => [i ? ', ' : '', luar(`${j.url}/article/view/${a}`, 'artikel ' + a)]), e.n - e.meta.doi > e.tanpaDoi.length ? ', dan lainnya' : '')) : null,
      ] : el('p', { class: 'kosong' }, 'Data artikelnya belum terbaca.'));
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

  return (j) => (!j ? [] : [
    el('h2', null, 'Tiga edisi terakhir'),
    j.edisi.length ? el('div', { class: 'kisi tiga' }, j.edisi.map((e) => kartu(j, e))) : el('p', { class: 'ket' }, 'Belum ada edisi yang memuat artikel di situs jurnal ini.'),
    el('h2', null, 'Editor dan mitra bestari'),
    el('div', { class: 'kisi tiga' }, dewan('Dewan editor', j.editor, j.url), dewan('Mitra bestari', j.mitra, j.url), karyaEditor(j)),
  ]);
};
