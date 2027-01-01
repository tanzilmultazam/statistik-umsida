'use strict';
(() => {
  // Urutan kolom satu baris karya; harus sama dengan skrip/perbarui-data.ps1.
  const ID = 0, JUDUL = 1, DOI = 2, TAHUN = 3, TIPE = 4, SITASI = 5, FWCI = 6, SITTHN = 7, OA = 8, SUMBER = 9,
    BIDANG = 10, TOPIK = 11, TANDA = 12, NPEN = 13, NUMS = 14, NKOSONG = 15, PENULIS = 16, NEGARA = 17, INST = 18, SDG = 19, NLN = 20, NASEAN = 21;
  const utama = document.getElementById('utama');
  const nf = new Intl.NumberFormat('id-ID');
  const nf1 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ada = (f) => (v) => (v == null || !isFinite(v) ? '–' : f(v));
  const bulat = ada((v) => nf.format(v)), des1 = ada((v) => nf1.format(v)), des2 = ada((v) => nf2.format(v));
  const persen = ada((v) => nf1.format(v * 100) + '%');
  const namaNegara = (() => {
    const d = new Intl.DisplayNames(['id'], { type: 'region' });
    return (k) => { try { return d.of(k); } catch { return k; } };
  })();

  const TIPE_ID = {
    article: 'Artikel', preprint: 'Preprint', 'conference-paper': 'Makalah konferensi', book: 'Buku', 'book-chapter': 'Bab buku',
    dataset: 'Dataset', 'data-paper': 'Artikel data', review: 'Artikel ulasan', dissertation: 'Tugas akhir/disertasi', other: 'Lainnya',
    paratext: 'Materi pelengkap', 'book-review': 'Resensi buku', editorial: 'Editorial', retraction: 'Retraksi', erratum: 'Koreksi',
    'conference-abstract': 'Abstrak konferensi', letter: 'Surat', report: 'Laporan',
  };
  const OA_ID = { diamond: 'Diamond (gratis baca dan terbit)', gold: 'Gold', hybrid: 'Hybrid', green: 'Green (repositori)', bronze: 'Bronze', closed: 'Tertutup' };
  const BIDANG_ID = {
    'Social Sciences': 'Ilmu Sosial', 'Business, Management and Accounting': 'Bisnis, Manajemen, dan Akuntansi', 'Computer Science': 'Ilmu Komputer',
    Medicine: 'Kedokteran', Engineering: 'Teknik', Psychology: 'Psikologi', 'Arts and Humanities': 'Seni dan Humaniora',
    'Economics, Econometrics and Finance': 'Ekonomi, Ekonometrika, dan Keuangan', 'Agricultural and Biological Sciences': 'Ilmu Pertanian dan Hayati',
    'Environmental Science': 'Ilmu Lingkungan', 'Health Professions': 'Profesi Kesehatan', Nursing: 'Keperawatan', 'Decision Sciences': 'Ilmu Keputusan',
    'Materials Science': 'Ilmu Material', Energy: 'Energi', 'Biochemistry, Genetics and Molecular Biology': 'Biokimia, Genetika, dan Biologi Molekuler',
    Mathematics: 'Matematika', 'Physics and Astronomy': 'Fisika dan Astronomi', Chemistry: 'Kimia', 'Chemical Engineering': 'Teknik Kimia',
    'Earth and Planetary Sciences': 'Ilmu Kebumian', 'Immunology and Microbiology': 'Imunologi dan Mikrobiologi', Neuroscience: 'Ilmu Saraf',
    'Pharmacology, Toxicology and Pharmaceutics': 'Farmakologi dan Farmasi', Dentistry: 'Kedokteran Gigi', Veterinary: 'Kedokteran Hewan',
  };
  const SDG_ID = ['', 'Tanpa Kemiskinan', 'Tanpa Kelaparan', 'Kehidupan Sehat dan Sejahtera', 'Pendidikan Berkualitas', 'Kesetaraan Gender',
    'Air Bersih dan Sanitasi', 'Energi Bersih dan Terjangkau', 'Pekerjaan Layak dan Pertumbuhan Ekonomi', 'Industri, Inovasi, dan Infrastruktur',
    'Berkurangnya Kesenjangan', 'Kota dan Permukiman Berkelanjutan', 'Konsumsi dan Produksi Bertanggung Jawab', 'Penanganan Perubahan Iklim',
    'Ekosistem Lautan', 'Ekosistem Daratan', 'Perdamaian, Keadilan, dan Kelembagaan', 'Kemitraan untuk Mencapai Tujuan'];

  // ---------- DOM ----------
  function el(tag, prop, ...anak) {
    const svg = ['svg', 'g', 'path', 'rect', 'line', 'text', 'polyline'].includes(tag);
    const e = svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
    for (const [k, v] of Object.entries(prop || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    e.append(...anak.flat().filter((a) => a != null && a !== false));
    return e;
  }
  const bersih = (() => {
    const t = document.createElement('textarea');
    return (s) => {
      if (!s) return '(tanpa judul)';
      s = s.replace(/<\/?(?:i|b|em|strong|sub|sup|span|p|br|scp|u|mml:[a-z]+|jats:[a-z]+)\b[^>]*>/gi, '');
      if (s.includes('&')) { t.innerHTML = s.replace(/</g, '&lt;'); s = t.value; }
      return s.replace(/\s+/g, ' ').trim();
    };
  })();

  const tip = document.getElementById('tip');
  function bukaTip(x, y, judul, baris) {
    tip.replaceChildren(el('div', { class: 'j' }, judul), ...baris.map((b) =>
      el('div', null, b.warna && el('i', { style: 'background:' + b.warna }), el('b', null, b.nilai), ' ' + b.nama)));
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(x + 14, innerWidth - r.width - 8)) + 'px';
    tip.style.top = (y - r.height - 12 < 8 ? y + 16 : y - r.height - 12) + 'px';
  }
  const tutupTip = () => { tip.hidden = true; };
  addEventListener('scroll', tutupTip, { passive: true, capture: true });

  // ---------- Perhitungan ----------
  function indeksH(rows) {
    const s = rows.map((w) => w[SITASI]).sort((a, b) => b - a);
    let h = 0;
    while (h < s.length && s[h] > h) h++;
    return h;
  }
  function ringkas(rows) {
    const o = { n: rows.length, sitasi: 0, disitasi: 0, i10: 0, top10: 0, nPen: 0, nUms: 0, nKosong: 0, ln: 0, asean: 0, doi: 0, lengkap: 0 };
    let fw = 0, nFw = 0;
    const neg = new Set();
    for (const w of rows) {
      o.sitasi += w[SITASI];
      if (w[SITASI] > 0) o.disitasi++;
      if (w[SITASI] >= 10) o.i10++;
      if (w[FWCI] != null) { fw += w[FWCI]; nFw++; }
      if (w[TANDA] & 1) o.top10++;
      o.nPen += w[NPEN]; o.nUms += w[NUMS]; o.nKosong += w[NKOSONG]; o.ln += w[NLN]; o.asean += w[NASEAN];
      if (w[DOI]) o.doi++;
      if (w[NPEN] > 0 && w[NKOSONG] === 0) o.lengkap++;
      for (const n of w[NEGARA]) neg.add(n);
    }
    o.h = indeksH(rows);
    o.perKarya = o.n ? o.sitasi / o.n : null;
    o.fwci = nFw ? fw / nFw : null;
    o.negara = neg.size;
    const kenal = o.nPen - o.nKosong;
    o.eksternal = kenal ? (kenal - o.nUms) / kenal : null;
    o.internal = kenal ? o.nUms / kenal : null;
    return o;
  }
  // Sitasi yang diterima pada tahun Y oleh karya terbitan Y-1 dan Y-2, dibagi jumlah karya itu.
  function dampak2(rows, Y) {
    let n = 0, s = 0;
    for (const w of rows) {
      if (w[TAHUN] !== Y - 1 && w[TAHUN] !== Y - 2) continue;
      n++;
      for (let i = 0; i < w[SITTHN].length; i += 2) if (w[SITTHN][i] === Y) s += w[SITTHN][i + 1];
    }
    return n ? s / n : null;
  }
  function hitung(rows, ambil) {
    const m = new Map();
    for (const w of rows) for (const k of [].concat(ambil(w))) if (k != null && k !== -1) m.set(k, (m.get(k) || 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  }
  function sitasiPerTahun(rows) {
    const m = new Map();
    for (const w of rows) for (let i = 0; i < w[SITTHN].length; i += 2) m.set(w[SITTHN][i], (m.get(w[SITTHN][i]) || 0) + w[SITTHN][i + 1]);
    return m;
  }
  const rentang = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);

  // ---------- Grafik ----------
  const WARNA = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--netral)'];
  function sumbuRapi(maks) {
    if (maks <= 0) return { atas: 1, langkah: 1 };
    const kasar = maks / 4, p = 10 ** Math.floor(Math.log10(kasar));
    const langkah = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= kasar);
    return { atas: Math.ceil(maks / langkah - 1e-9) * langkah, langkah };
  }
  const pengamat = new ResizeObserver((es) => { for (const e of es) e.target._gambar?.(Math.round(e.contentRect.width)); });

  // data: [{x, v: [..]}]; seri: [{nama, warna}]
  function kolom({ judul, ket, data, seri, fmt = bulat, berjalan, lebar }) {
    // Seri yang seluruhnya nol tidak ditampilkan; warna seri lain tetap.
    if (seri.length > 1) {
      const pakai = seri.map((_, j) => data.some((d) => d.v[j]));
      if (pakai.some(Boolean)) { seri = seri.filter((_, j) => pakai[j]); data = data.map((d) => ({ x: d.x, v: d.v.filter((_, j) => pakai[j]) })); }
    }
    const bidang = el('div', { class: 'grafik' });
    const total = (d) => d.v.reduce((a, b) => a + (b || 0), 0);
    let lalu = 0;
    bidang._gambar = (W) => {
      if (!W || W === lalu) return;
      lalu = W;
      const T = 220, kiri = 46, bawah = 24, atas = 18, tinggi = T - bawah - atas;
      const { atas: maks, langkah } = sumbuRapi(Math.max(0, ...data.map(total)));
      const y = (v) => atas + tinggi * (1 - v / maks);
      const pita = (W - kiri) / Math.max(1, data.length), tebal = Math.max(2, Math.min(24, pita * 0.7));
      const svg = el('svg', { viewBox: `0 0 ${W} ${T}`, role: 'group', 'aria-label': judul });
      const fs = (v) => (maks >= 10000 ? nf.format(v / 1000) + (v ? ' rb' : '') : nf.format(v));
      for (let v = 0; v <= maks + langkah / 2; v += langkah) {
        svg.append(el('line', { x1: kiri, x2: W, y1: y(v), y2: y(v), stroke: v ? 'var(--garis)' : 'var(--sumbu)' }),
          el('text', { x: kiri - 8, y: y(v) + 4, 'text-anchor': 'end' }, fs(+v.toFixed(6))));
      }
      const tiap = Math.ceil(42 / pita);
      const puncak = data.reduce((a, d, i) => (total(d) > total(data[a]) ? i : a), 0);
      data.forEach((d, i) => {
        const cx = kiri + pita * (i + 0.5), tt = total(d);
        const baris = seri.map((s, j) => ({ nama: s.nama, nilai: fmt(d.v[j] || 0), warna: seri.length > 1 && s.warna })).reverse();
        if (seri.length > 1) baris.push({ nama: 'total', nilai: fmt(tt) });
        const label = d.x + (d.x === berjalan ? ' (tahun berjalan)' : '');
        const buka = (x, yy) => bukaTip(x, yy, label, baris);
        const g = el('g', {
          class: 'kol', tabindex: 0, role: 'img', 'aria-label': label + ': ' + baris.map((b) => b.nilai + ' ' + b.nama).join(', '),
          onpointermove: (e) => buka(e.clientX, e.clientY), onpointerleave: tutupTip, onblur: tutupTip,
          onfocus: () => { const r = g.getBoundingClientRect(); buka(r.left + r.width / 2, r.top + 20); },
        }, el('rect', { class: 'kena', x: kiri + pita * i, y: atas, width: pita, height: tinggi }));
        let dasar = 0;
        const isi = d.v.map((v, j) => [v || 0, j]).filter((a) => a[0] > 0);
        isi.forEach(([v, j], k) => {
          const y0 = y(dasar) - (k ? 2 : 0), y1 = y(dasar + v), t = Math.max(y0 - y1, 0.75), x0 = cx - tebal / 2;
          const r = k === isi.length - 1 ? Math.min(4, t, tebal / 2) : 0;
          g.append(el('path', {
            d: `M${x0},${y0}v${-(t - r)}q0,${-r} ${r},${-r}h${tebal - 2 * r}q${r},0 ${r},${r}v${t - r}z`,
            fill: seri[j].warna, 'fill-opacity': d.x === berjalan ? 0.5 : 1,
          }));
          dasar += v;
        });
        if (i === puncak && tt > 0) g.append(el('text', { x: cx, y: y(tt) - 5, 'text-anchor': 'middle' }, fmt(tt)));
        if ((data.length - 1 - i) % tiap === 0) g.append(el('text', { x: cx, y: T - 6, 'text-anchor': 'middle' }, String(d.x)));
        svg.append(g);
      });
      bidang.replaceChildren(svg);
    };
    if (data.length) pengamat.observe(bidang); else bidang.append(el('p', { class: 'kosong' }, 'Tidak ada data pada saringan ini.'));
    return el('section', { class: 'kartu' + (lebar ? ' lebar' : '') }, el('h3', null, judul), ket && el('p', { class: 'ket' }, ket),
      seri.length > 1 && el('ul', { class: 'legenda' }, seri.map((s) => el('li', null, el('i', { style: 'background:' + s.warna }), s.nama))),
      bidang,
      el('details', null, el('summary', null, 'Lihat tabel'), el('div', { class: 'gulir' }, el('table', null,
        el('thead', null, el('tr', null, el('th', null, 'Tahun'), seri.map((s) => el('th', { class: 'num' }, s.nama)))),
        el('tbody', null, [...data].reverse().map((d) => el('tr', null, el('td', null, String(d.x)), seri.map((_, j) => el('td', { class: 'num' }, fmt(d.v[j] || 0))))))))));
  }
  // items: [{nama, n, url}]
  function batang({ judul, ket, items, fmt = bulat, total, satuan = 'karya' }) {
    const maks = Math.max(1, ...items.map((i) => i.n));
    return el('section', { class: 'kartu' }, el('h3', null, judul), ket && el('p', { class: 'ket' }, ket),
      items.length ? el('ul', { class: 'batang' }, items.map((i) => el('li', {
        onpointermove: (e) => bukaTip(e.clientX, e.clientY, i.nama, [{ nilai: fmt(i.n), nama: total ? `(${persen(i.n / total)})` : satuan }]), onpointerleave: tutupTip,
      }, el('span', { class: 'nm' }, i.url ? el('a', { href: i.url }, i.nama) : i.nama),
      el('span', { class: 'jl' }, el('i', { style: `width:calc((100% - 56px) * ${i.n / maks})` }), el('span', null, fmt(i.n))))))
        : el('p', { class: 'kosong' }, 'Tidak ada data pada saringan ini.'));
  }
  function segmen({ judul, ket, items }) {
    const tot = items.reduce((a, i) => a + i.n, 0);
    return el('section', { class: 'kartu' }, el('h3', null, judul), ket && el('p', { class: 'ket' }, ket),
      tot ? [el('div', { class: 'segmen' }, items.filter((i) => i.n).map((i) => {
        const s = i.n / tot;
        return el('div', {
          style: `flex:${s} 1 0;background:${i.warna}`, tabindex: 0, role: 'img', 'aria-label': `${i.nama}: ${bulat(i.n)} (${persen(s)})`,
          onpointermove: (e) => bukaTip(e.clientX, e.clientY, i.nama, [{ nilai: bulat(i.n), nama: `karya (${persen(s)})`, warna: i.warna }]), onpointerleave: tutupTip,
        }, s > 0.14 ? persen(s) : '');
      })),
      el('ul', { class: 'legenda' }, items.map((i) => el('li', null, el('i', { style: 'background:' + i.warna }), i.nama))),
      el('details', null, el('summary', null, 'Lihat tabel'), el('table', null, el('tbody', null, items.map((i) =>
        el('tr', null, el('td', null, i.nama), el('td', { class: 'num' }, bulat(i.n)), el('td', { class: 'num' }, persen(i.n / tot)))))))]
        : el('p', { class: 'kosong' }, 'Tidak ada data pada saringan ini.'));
  }
  function trend(nilai) {
    const W = 84, T = 24, m = Math.max(1, ...nilai), lb = W / nilai.length;
    return el('svg', { class: 'trend', width: W, height: T, 'aria-hidden': 'true' }, nilai.map((v, i) =>
      el('rect', { x: i * lb, width: Math.max(1, lb - 2), y: T - Math.max(1, v / m * T), height: Math.max(1, v / m * T), fill: 'var(--s1)' })));
  }
  const angka = (items) => el('dl', { class: 'angka' }, items.map(([l, v, k]) => el('div', null, el('dt', null, l), el('dd', null, v, k && el('small', null, k)))));

  // ---------- Tabel ----------
  // kol: {nama, nilai(r), isi?(r), num?, fmt?, tip?, kelas?, csv?}
  function tabel({ kol: semuaKol, data, urut = 0, turun = true, perHal = 25, cari, teks, berkas, label }) {
    const kol = semuaKol.filter((c) => !c.hanyaCsv);
    let k = urut, t = turun, hal = 0, q = '';
    const tbody = el('tbody'), info = el('span', { role: 'status' });
    const sblm = el('button', { type: 'button', onclick: () => { hal--; segar(); } }, 'Sebelumnya');
    const brkt = el('button', { type: 'button', onclick: () => { hal++; segar(); } }, 'Berikutnya');
    const ths = kol.map((c, i) => el('th', { class: c.num ? 'num' : null, title: c.tip, scope: 'col' },
      c.nilai ? el('button', { type: 'button', onclick: () => { if (k === i) t = !t; else { k = i; t = !!c.num; } hal = 0; segar(); } }, c.nama) : c.nama));
    let susun = [];
    function segar() {
      const f = q.toLowerCase().split(/\s+/).filter(Boolean);
      susun = f.length ? data.filter((r) => { const s = teks(r).toLowerCase(); return f.every((x) => s.includes(x)); }) : data.slice();
      const g = kol[k].nilai, arah = t ? -1 : 1;
      susun = susun.map((r) => [g(r), r]).sort(([a], [b]) => {
        if (a == null || b == null) return (a == null) - (b == null);
        return arah * (typeof a === 'string' ? a.localeCompare(b, 'id') : a - b);
      }).map((x) => x[1]);
      const nHal = Math.max(1, Math.ceil(susun.length / perHal));
      hal = Math.min(Math.max(0, hal), nHal - 1);
      ths.forEach((h, i) => { if (i === k) h.setAttribute('aria-sort', t ? 'descending' : 'ascending'); else h.removeAttribute('aria-sort');
        const b = h.querySelector('button'); if (b) b.textContent = kol[i].nama + (i === k ? (t ? ' ↓' : ' ↑') : ''); });
      tbody.replaceChildren(...susun.slice(hal * perHal, (hal + 1) * perHal).map((r) => el('tr', null, kol.map((c) =>
        el('td', { class: [c.num && 'num', c.kelas].filter(Boolean).join(' ') || null }, c.isi ? c.isi(r) : c.fmt ? c.fmt(c.nilai(r)) : String(c.nilai(r) ?? '–'))))));
      if (!susun.length) tbody.append(el('tr', null, el('td', { colspan: kol.length, class: 'kosong' }, 'Tidak ada yang cocok.')));
      info.textContent = susun.length ? `${bulat(hal * perHal + 1)}–${bulat(Math.min(susun.length, (hal + 1) * perHal))} dari ${bulat(susun.length)}` : '0';
      sblm.disabled = hal === 0; brkt.disabled = hal >= nHal - 1;
      sblm.hidden = brkt.hidden = nHal === 1;
    }
    function unduh() {
      const sel = (v) => {
        if (v == null) return '';
        if (typeof v === 'number') return String(+v.toFixed(4)).replace('.', ',');
        const s = String(v);
        return '"' + (/^[=+\-@\t\r]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"';
      };
      const c = semuaKol.filter((x) => x.nilai || x.csv);
      const isi = [c.map((x) => sel(x.nama)).join(';'), ...susun.map((r) => c.map((x) => sel((x.csv || x.nilai)(r))).join(';'))].join('\r\n');
      const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + isi], { type: 'text/csv' })), download: berkas + '.csv' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    let jeda;
    segar();
    return el('div', null,
      el('div', { class: 'alat' }, cari ? el('input', { type: 'search', placeholder: cari, 'aria-label': cari, oninput: (e) => { clearTimeout(jeda); jeda = setTimeout(() => { q = e.target.value; hal = 0; segar(); }, 180); } }) : el('span'),
        berkas && el('button', { type: 'button', onclick: unduh }, 'Unduh CSV')),
      el('div', { class: 'gulir' }, el('table', { 'aria-label': label }, el('thead', null, el('tr', null, ths)), tbody)),
      el('div', { class: 'hal' }, info, sblm, brkt));
  }

  // ---------- Data ----------
  const muatan = {};
  // Statistik jurnal hanya dikirim ke akun kampus; di komputer pengelola dibaca dari folder data/.
  const TERKUNCI = ['jurnal', 'edisi'], BERKAS = { ringkas: 'ringkas-jurnal' };
  function siapkan(d) {
    if (d.waktu) { d.tahunKini = +d.waktu.slice(0, 4); d.Y = d.tahunKini - 1; }
    if (d.karya) d.karya = d.karya.filter((w) => d.tipe[w[TIPE]] !== 'paratext');
    return d;
  }
  function muat(nama) {
    const v = 'DATA_' + nama.toUpperCase(), berkas = BERKAS[nama] || nama;
    if (TERKUNCI.includes(nama) && !masuk.lokal) return muatan[nama] ||= masuk.ambil(nama).then(siapkan).catch((e) => { delete muatan[nama]; throw e; });
    return muatan[nama] ||= new Promise((ok, gagal) => {
      document.head.append(el('script', {
        src: `data/${berkas}.js`, onload: () => {
          const d = window[v];
          if (!d) return gagal(new Error(`data/${berkas}.js tidak terbaca`));
          ok(siapkan(d));
        }, onerror: () => { delete muatan[nama]; gagal(new Error(`Berkas data/${berkas}.js tidak ditemukan`)); },
      }));
    });
  }
  function terbitanJurnal(d) {
    if (d.jurnal) return d.jurnal;
    const kat = new Map(d.katalog.filter((k) => k.openalex).map((k) => [k.openalex, k]));
    const perSumber = new Map();
    for (const w of d.karya) {
      const id = d.sumber[w[SUMBER]]?.[0];
      if (!perSumber.has(id)) perSumber.set(id, []);
      perSumber.get(id).push(w);
    }
    return d.jurnal = d.profil.map((p) => {
      const k = kat.get(p.id) || {};
      return { ...p, nama: k.nama || p.nama, singkatan: k.singkatan || '', akreditasi: k.akreditasi || 'Belum dipetakan', sampai: k.akreditasi_sampai || null, sampaiNomor: k.akreditasi_nomor || '', bidang: k.bidang || 'Belum dipetakan', url: k.url || p.url, karya: perSumber.get(p.id) || [] };
    });
  }

  // ---------- Saringan ----------
  const opsi = (v, l, kini) => el('option', { value: v, selected: String(v) === String(kini) }, l ?? String(v));
  function saringan(par, daftar, ubah) {
    return el('div', { class: 'saring' }, daftar.map((s) => el('label', null, s.label,
      el('select', { onchange: (e) => { if (e.target.value === s.baku) par.delete(s.kunci); else par.set(s.kunci, e.target.value); ubah(); } },
        s.opsi.map(([v, l]) => opsi(v, l, par.get(s.kunci) ?? s.baku))))));
  }
  function saringTahun(d, par) {
    const ada = [...new Set(d.karya.map((w) => w[TAHUN]))].filter(Boolean).sort((a, b) => a - b);
    const min = ada[0], maks = ada[ada.length - 1];
    const thn = rentang(min, maks).reverse().map((y) => [String(y), String(y)]);
    return {
      kendali: [
        { kunci: 'dari', label: 'Terbit dari', baku: '', opsi: [['', `Awal (${min})`], ...thn] },
        { kunci: 'sampai', label: 'Sampai', baku: '', opsi: [['', `Terbaru (${maks})`], ...thn] },
      ],
      batas: () => { let a = +(par.get('dari') || min), b = +(par.get('sampai') || maks); if (a > b) [a, b] = [b, a]; return [a, b]; },
    };
  }
  const ganti = (jalur, par) => history.replaceState(null, '', '#/' + jalur + (par.size ? '?' + par : ''));
  const ekor = (par) => (par.size ? '?' + par : '');
  const warnai = (...nama) => nama.map((n, i) => ({ nama: n, warna: WARNA[i] }));

  function grafikDasar(d, rows, [a, b], kata) {
    const terbit = new Map(hitung(rows, (w) => w[TAHUN]));
    const sit = sitasiPerTahun(rows);
    const awal = Math.max(a, Math.min(...terbit.keys(), Infinity));
    const thnSit = [...sit.keys()].filter((y) => y >= a);
    return [
      kolom({ judul: `${kata} per tahun terbit`, data: isFinite(awal) ? rentang(awal, b).map((x) => ({ x, v: [terbit.get(x) || 0] })) : [], seri: warnai(kata.toLowerCase()), berjalan: d.tahunKini }),
      kolom({ judul: 'Sitasi diterima per tahun', ket: 'Tahun saat sitasi terjadi, untuk karya pada saringan ini.', data: thnSit.length ? rentang(Math.min(...thnSit), Math.max(...thnSit)).map((x) => ({ x, v: [sit.get(x) || 0] })) : [], seri: warnai('sitasi'), berjalan: d.tahunKini }),
    ];
  }
  function daftarKarya(d, rows, { berkas, kolSumber = true }) {
    const namaPen = (w) => w[PENULIS].map((i) => d.penulis[i][1]);
    return tabel({
      data: rows, urut: 2, berkas, cari: 'Cari judul, penulis, atau DOI', label: 'Daftar karya',
      teks: (w) => w[JUDUL] + ' ' + namaPen(w).join(' ') + ' ' + w[DOI] + ' ' + (d.sumber[w[SUMBER]]?.[1] || ''),
      kol: [
        { nama: 'Judul', kelas: 'judul', nilai: (w) => bersih(w[JUDUL]), isi: (w) => {
          const p = namaPen(w), s = d.sumber[w[SUMBER]];
          return [el('a', { href: w[DOI] ? 'https://doi.org/' + w[DOI] : 'https://openalex.org/' + w[ID], target: '_blank', rel: 'noopener' }, bersih(w[JUDUL])),
            w[TANDA] & 4 ? el('b', null, ' (ditarik)') : null,
            el('div', { class: 'sub' }, [p.slice(0, 4).join(', ') + (p.length > 4 ? `, +${p.length - 4}` : ''), kolSumber && s && s[1], TIPE_ID[d.tipe[w[TIPE]]] || d.tipe[w[TIPE]]].filter(Boolean).join(' · '))];
        } },
        { nama: 'Tahun', num: true, nilai: (w) => w[TAHUN], fmt: String },
        { nama: 'Sitasi', num: true, nilai: (w) => w[SITASI], fmt: bulat },
        { nama: 'FWCI', num: true, nilai: (w) => w[FWCI], fmt: des2, tip: 'Dampak sitasi dibanding rata-rata dunia (1,00) pada bidang, tahun, dan jenis karya yang sama' },
      ].concat([
        { nama: 'Penulis', csv: (w) => namaPen(w).join(', ') }, { nama: 'Sumber', csv: (w) => d.sumber[w[SUMBER]]?.[1] },
        { nama: 'Jenis', csv: (w) => TIPE_ID[d.tipe[w[TIPE]]] || d.tipe[w[TIPE]] }, { nama: 'DOI', csv: (w) => w[DOI] },
      ].map((c) => ({ ...c, hanyaCsv: true }))),
    });
  }

  // ---------- Modul jurnal ----------
  function halJurnal(d, par) {
    const semua = terbitanJurnal(d), th = saringTahun(d, par);
    const unik = (f) => [...new Set(semua.map(f))].sort((a, b) => a.localeCompare(b, 'id')).map((x) => [x, x]);
    const isi = el('div');
    const segar = () => {
      ganti('jurnal', par);
      const [a, b] = th.batas();
      const pilih = semua.filter((j) => (!par.get('akreditasi') || j.akreditasi === par.get('akreditasi')) && (!par.get('bidang') || j.bidang === par.get('bidang')));
      const baris = pilih.map((j) => {
        const rows = j.karya.filter((w) => w[TAHUN] >= a && w[TAHUN] <= b);
        const per = new Map(hitung(rows, (w) => w[TAHUN]));
        return { ...j, rows, r: ringkas(rows), dampak: dampak2(j.karya, d.Y), tren: rentang(d.Y - 9, d.Y).map((y) => per.get(y) || 0) };
      });
      const rows = baris.flatMap((x) => x.rows), r = ringkas(rows);
      const belum = d.katalog.filter((k) => !k.openalex);
      isi.replaceChildren(
        angka([
          ['Jurnal dan prosiding', bulat(pilih.length), `${bulat(d.katalog.filter((k) => !k.luar_katalog).length)} di katalog portal`],
          ['Artikel', bulat(r.n)],
          ['Sitasi', bulat(r.sitasi), `${des1(r.perKarya)} per artikel`],
          ['h-index gabungan', bulat(r.h), `${bulat(r.i10)} artikel disitasi ≥ 10 kali`],
          ['Penulis dari luar UMSIDA', persen(r.eksternal), 'dari penulis yang afiliasinya terbaca'],
          ['Negara asal penulis', bulat(r.negara)],
        ]),
        el('div', { class: 'kisi' }, grafikDasar(d, rows, [a, b], 'Artikel')),
        el('h2', null, 'Perbandingan antarjurnal'),
        el('div', { class: 'kartu' }, tabel({
          data: baris, urut: 7, perHal: 50, cari: 'Cari nama, singkatan, atau ISSN', berkas: 'kinerja-jurnal-umsida', label: 'Perbandingan kinerja jurnal',
          teks: (x) => [x.nama, x.singkatan, x.issn.join(' '), x.bidang].join(' '),
          kol: [
            { nama: 'Jurnal', kelas: 'utama', nilai: (x) => x.nama, isi: (x) => [el('a', { href: `#/jurnal/${x.id}${ekor(par)}` }, x.nama), el('div', { class: 'sub' }, [x.singkatan, x.bidang].filter(Boolean).join(' · '))] },
            { nama: 'Akreditasi', nilai: (x) => x.akreditasi },
            { nama: 'Akreditasi berakhir', kelas: 'rapat', nilai: (x) => x.sampai, tip: 'Tahun terbitan terakhir yang dicakup akreditasi menurut SINTA; nomornya dari sertifikat di situs jurnal bila ada',
              csv: (x) => [x.sampai, x.sampaiNomor].filter(Boolean).join(', '),
              isi: (x) => (!x.sampai ? '\u2013' : [String(x.sampai), x.sampaiNomor && el('div', { class: 'sub' }, x.sampaiNomor),
                x.sampai <= d.tahunKini && el('div', { class: 'sub segera' }, x.sampai < d.tahunKini ? 'Sudah lewat' : 'Tahun ini')]) },
            { nama: 'Artikel', num: true, nilai: (x) => x.r.n, fmt: bulat },
            { nama: 'Penulis internal', num: true, nilai: (x) => x.r.internal, fmt: persen, tip: 'Porsi penulis UMSIDA dari penulis yang afiliasinya terbaca' },
            { nama: 'Penulis luar negeri', num: true, nilai: (x) => x.r.ln, fmt: bulat, tip: 'Jumlah penulis yang afiliasinya hanya di luar Indonesia. Penulis dihitung di setiap artikelnya.' },
            { nama: 'Penulis Asia Tenggara', num: true, nilai: (x) => x.r.asean, fmt: bulat, tip: 'Bagian dari penulis luar negeri, tanpa Indonesia' },
            { nama: 'Sitasi', num: true, nilai: (x) => x.r.sitasi, fmt: bulat },
            { nama: `Terbit ${d.Y - 9}–${d.Y}`, isi: (x) => trend(x.tren) },
            { nama: 'Sitasi per artikel', num: true, nilai: (x) => x.r.perKarya, fmt: des1 },
            { nama: 'h-index', num: true, nilai: (x) => x.r.h, fmt: bulat },
            { nama: `Dampak 2 tahun (${d.Y})`, num: true, nilai: (x) => x.dampak, fmt: des2, tip: `Sitasi tahun ${d.Y} ke artikel terbitan ${d.Y - 2}–${d.Y - 1}, dibagi jumlah artikelnya. Tidak terpengaruh saringan tahun.` },
            { nama: 'FWCI rata-rata', num: true, nilai: (x) => x.r.fwci, fmt: des2, tip: '1,00 = rata-rata dunia pada bidang, tahun, dan jenis karya yang sama' },
            { nama: 'Negara', num: true, nilai: (x) => x.r.negara, fmt: bulat },
          ],
        })),
        belum.length ? el('h2', null, `${belum.length} jurnal di katalog portal belum ditemukan di OpenAlex`) : '',
        belum.length ? el('p', { class: 'ket' }, 'Kinerjanya belum dapat diukur di sini. Langkah pertama yang perlu dicek: ISSN sudah terdaftar dan setiap artikel punya DOI aktif di Crossref.') : '',
        belum.length ? el('ul', { class: 'daftar-nama' }, belum.map((k) => el('li', null, el('a', { href: `#/jurnal/${encodeURIComponent(k.singkatan)}${ekor(par)}` }, k.nama), ` (${k.singkatan})`))) : '',
      );
    };
    utama.replaceChildren(el('h1', null, 'Kinerja jurnal terbitan UMSIDA'),
      el('p', { class: 'ket' }, 'Produktivitas, dampak sitasi, dan keberagaman penulis pada jurnal dan prosiding yang diterbitkan Universitas Muhammadiyah Sidoarjo.'),
      saringan(par, [...th.kendali,
        { kunci: 'akreditasi', label: 'Akreditasi', baku: '', opsi: [['', 'Semua'], ...unik((j) => j.akreditasi)] },
        { kunci: 'bidang', label: 'Bidang', baku: '', opsi: [['', 'Semua'], ...unik((j) => j.bidang)] }], segar), isi);
    segar();
  }

  // Jurnal yang belum ada di OpenAlex dibuka dengan singkatannya dan hanya menampilkan data dari situsnya.
  function halJurnalTanpaOA(d, par, k, de) {
    utama.replaceChildren(el('a', { class: 'kembali', href: '#/jurnal' + ekor(par) }, '\u2190 Semua jurnal'), el('h1', null, k.nama),
      el('p', { class: 'ket' }, [k.akreditasi, k.bidang].filter(Boolean).join(' \u00b7 '), ' \u00b7 ', el('a', { href: k.url, target: '_blank', rel: 'noopener' }, 'Situs jurnal')),
      el('p', { class: 'ket' }, 'Jurnal ini belum ditemukan di OpenAlex, jadi statistik sitasinya belum tersedia.'), ...edisi(de.jurnal.find((x) => x.s === k.singkatan)));
  }
  function halDetailJurnal(d, par, id, de) {
    const j = terbitanJurnal(d).find((x) => x.id === id);
    const k = !j && d.katalog.find((x) => !x.openalex && x.singkatan === id);
    if (k) return halJurnalTanpaOA(d, par, k, de);
    if (!j) return tidakAda('Jurnal', '#/jurnal');
    const th = saringTahun(d, par), isi = el('div');
    const segar = () => {
      ganti('jurnal/' + id, par);
      const [a, b] = th.batas();
      const rows = j.karya.filter((w) => w[TAHUN] >= a && w[TAHUN] <= b), r = ringkas(rows);
      const awal = Math.min(...j.karya.map((w) => w[TAHUN]).filter(Boolean));
      const thnD = isFinite(awal) ? rentang(Math.max(awal + 1, d.Y - 9), d.Y) : [];
      isi.replaceChildren(
        angka([
          ['Artikel', bulat(r.n)],
          ['Sitasi', bulat(r.sitasi), `${des1(r.perKarya)} per artikel`],
          ['h-index', bulat(r.h), `${persen(r.n ? r.disitasi / r.n : null)} artikel pernah disitasi`],
          [`Dampak 2 tahun (${d.Y})`, des2(dampak2(j.karya, d.Y)), `${d.Y - 1}: ${des2(dampak2(j.karya, d.Y - 1))}`],
          ['Penulis dari luar UMSIDA', persen(r.eksternal), 'dari penulis yang afiliasinya terbaca'],
          ['Negara asal penulis', bulat(r.negara)],
        ]),
        el('div', { class: 'kisi' }, grafikDasar(d, rows, [a, b], 'Artikel'),
          kolom({ judul: 'Dampak 2 tahun', ket: 'Sitasi tahun itu ke artikel dua tahun sebelumnya, per artikel. Tidak mengikuti saringan tahun.', data: thnD.map((x) => ({ x, v: [dampak2(j.karya, x) || 0] })), seri: warnai('sitasi per artikel'), fmt: des2 }),
          batang({ judul: 'Negara asal penulis', ket: 'Jumlah artikel.', items: hitung(rows, (w) => w[NEGARA]).slice(0, 10).map(([k, n]) => ({ nama: namaNegara(d.negara[k]), n })), total: r.n }),
          batang({ judul: 'Institusi penulis selain UMSIDA', ket: 'Jumlah artikel.', items: hitung(rows, (w) => w[INST]).slice(0, 10).map(([k, n]) => ({ nama: d.institusi[k][1], n })), total: r.n }),
          batang({ judul: 'Topik utama', ket: 'Klasifikasi otomatis OpenAlex, dalam bahasa Inggris.', items: hitung(rows, (w) => w[TOPIK]).slice(0, 10).map(([k, n]) => ({ nama: d.topik[k], n })), total: r.n }),
          batang({ judul: 'Penulis paling sering terbit', ket: 'Jumlah artikel.', items: hitung(rows, (w) => w[PENULIS]).slice(0, 10).map(([k, n]) => ({ nama: d.penulis[k][1], n })), total: r.n })),
        el('h2', null, 'Artikel'), el('div', { class: 'kartu' }, daftarKarya(d, rows, { berkas: 'artikel-' + (j.singkatan || j.id).toLowerCase(), kolSumber: false })));
    };
    const info = [j.akreditasi, j.bidang, j.issn.length && 'ISSN ' + j.issn.join(', '), j.doaj && 'Terindeks DOAJ'].filter(Boolean).join(' · ');
    utama.replaceChildren(el('a', { class: 'kembali', href: '#/jurnal' + ekor(par) }, '← Semua jurnal'), el('h1', null, j.nama),
      el('p', { class: 'ket' }, info, ' · ', j.url && [el('a', { href: j.url, target: '_blank', rel: 'noopener' }, 'Situs jurnal'), ' · '], el('a', { href: 'https://openalex.org/' + id, target: '_blank', rel: 'noopener' }, 'OpenAlex')),
      ...edisi(de.jurnal.find((x) => x.id === id), j.karya.map((w) => ({ i: w[ID], t: w[JUDUL], d: (w[DOI] || '').toLowerCase(), th: w[TAHUN], k: (w[DOI] ? '' : 'd') + (w[NPEN] > 0 && w[NKOSONG] === 0 ? '' : 'f'), lama: true }))), el('h2', null, 'Kinerja sitasi'), saringan(par, th.kendali, segar), isi);
    segar();
  }

  // ---------- Modul publikasi ----------
  const JENIS = [['', 'Semua kecuali preprint'], ['semua', 'Semua jenis'], ['artikel', 'Artikel jurnal dan ulasan'], ['konferensi', 'Konferensi'], ['buku', 'Buku dan bab buku'], ['preprint', 'Preprint']];
  const KEL = (t) => (t === 'preprint' ? 'preprint' : /^(article|review|data-paper)$/.test(t) ? 'artikel' : /^conference/.test(t) ? 'konferensi' : /^book(-chapter)?$/.test(t) ? 'buku' : 'lain');
  // Kelompok kanal terbit sebuah karya.
  function kanal(d, w) {
    const s = d.sumber[w[SUMBER]];
    if (!s) return 'tanpa';
    if (d.terbitanUmsida.includes(s[0]) || /^umsida\b/i.test(s[1])) return 'umsida';
    return s[2] === 'repository' ? 'tanpa' : 'luar';
  }
  function saringPublikasi(d, par, jalur, gambar) {
    const th = saringTahun(d, par), isi = el('div');
    const bid = hitung(d.karya, (w) => w[BIDANG]).map(([k]) => [d.bidang[k], BIDANG_ID[d.bidang[k]] || d.bidang[k]]);
    const segar = () => {
      ganti(jalur, par);
      const bts = th.batas(), jn = par.get('jenis') || '', bd = par.get('ilmu');
      const rows = d.karya.filter((w) => {
        if (w[TAHUN] < bts[0] || w[TAHUN] > bts[1]) return false;
        if (bd && d.bidang[w[BIDANG]] !== bd) return false;
        const k = KEL(d.tipe[w[TIPE]]);
        return jn === 'semua' || (jn ? k === jn : k !== 'preprint');
      });
      for (const a of document.querySelectorAll('.subnav a')) a.setAttribute('href', a.getAttribute('href').split('?')[0] + ekor(par));
      isi.replaceChildren(...[].concat(gambar(rows, bts)).flat());
    };
    return [saringan(par, [...th.kendali, { kunci: 'jenis', label: 'Jenis karya', baku: '', opsi: JENIS }, { kunci: 'ilmu', label: 'Bidang ilmu', baku: '', opsi: [['', 'Semua'], ...bid] }], segar), isi, segar];
  }
  const kolaborasi = (d, rows) => {
    const c = [0, 0, 0];
    for (const w of rows) c[w[NEGARA].some((n) => d.negara[n] !== 'ID') ? 2 : w[INST].length ? 1 : 0]++;
    return c;
  };
  function halPublikasi(d, par, sub) {
    const jalur = 'publikasi' + (sub ? '/' + sub : '');
    const gambar = { '': ringkasPub, penulis: daftarPenulis, daftar: (rows) => el('div', { class: 'kartu' }, daftarKarya(d, rows, { berkas: 'publikasi-umsida' })) }[sub];
    const [s, isi, segar] = saringPublikasi(d, par, jalur, gambar);
    const nav = [['', 'Ringkasan'], ['penulis', 'Penulis'], ['daftar', 'Daftar karya']];
    utama.replaceChildren(el('h1', null, 'Kinerja publikasi ilmiah UMSIDA'),
      el('p', { class: 'ket' }, 'Karya dengan sedikitnya satu penulis berafiliasi Universitas Muhammadiyah Sidoarjo, di mana pun diterbitkan.'),
      el('nav', { class: 'subnav', 'aria-label': 'Bagian' }, nav.map(([k, l]) => el('a', { href: '#/publikasi' + (k && '/' + k) + ekor(par), 'aria-current': k === sub ? 'page' : null }, l))), s, isi);
    segar();

    function ringkasPub(rows, [a, b]) {
      const r = ringkas(rows), kol = kolaborasi(d, rows);
      const perThn = new Map();
      const KN = ['umsida', 'luar', 'tanpa'];
      for (const w of rows) {
        if (!perThn.has(w[TAHUN])) perThn.set(w[TAHUN], { j: [0, 0, 0, 0, 0], k: [0, 0, 0] });
        const o = perThn.get(w[TAHUN]);
        o.j[['artikel', 'konferensi', 'preprint', 'buku', 'lain'].indexOf(KEL(d.tipe[w[TIPE]]))]++;
        o.k[KN.indexOf(kanal(d, w))]++;
      }
      const thn = perThn.size ? rentang(Math.max(a, Math.min(...perThn.keys())), b) : [];
      const sinta = [0, 0, 0, 0, 0, 0];
      let nLuar = 0, doaj = 0, nSumber = 0;
      for (const w of rows) {
        const x = d.sumber[w[SUMBER]];
        if (!x) continue;
        nSumber++;
        if (x[3]) doaj++;
        if (kanal(d, w) === 'luar') nLuar++;
        const t = x[4].map((v) => /^sinta-s(\d)$/.exec(v)).find(Boolean);
        if (t) sinta[t[1] - 1]++;
      }
      const sit = grafikDasar(d, rows, [a, b], 'Karya')[1];
      const nm = (k) => BIDANG_ID[d.bidang[k]] || d.bidang[k];
      const mitra = hitung(rows, (w) => w[INST]);
      return [
        angka([
          ['Karya', bulat(r.n)],
          ['Sitasi', bulat(r.sitasi), `${des1(r.perKarya)} per karya`],
          ['h-index institusi', bulat(r.h), `${bulat(r.i10)} karya disitasi ≥ 10 kali`],
          ['FWCI rata-rata', des2(r.fwci), '1,00 = rata-rata dunia'],
          ['10% teratas dunia', persen(r.n ? r.top10 / r.n : null), `${bulat(r.top10)} karya menurut sitasi`],
          ['Kolaborasi internasional', persen(r.n ? kol[2] / r.n : null), `${bulat(kol[2])} karya`],
        ]),
        el('div', { class: 'kisi' },
          kolom({ judul: 'Karya per tahun terbit', data: thn.map((x) => ({ x, v: perThn.get(x)?.j || [0, 0, 0, 0, 0] })), seri: warnai('Artikel', 'Konferensi', 'Preprint', 'Buku', 'Lainnya'), berjalan: d.tahunKini }),
          sit,
          kolom({ judul: 'Tempat terbit', ket: `${persen(r.n ? nLuar / r.n : null)} karya terbit di luar kanal UMSIDA.`, data: thn.map((x) => ({ x, v: perThn.get(x)?.k || [0, 0, 0] })), seri: [{ nama: 'Terbitan UMSIDA', warna: WARNA[0] }, { nama: 'Terbitan luar', warna: WARNA[1] }, { nama: 'Repositori atau tidak tercatat', warna: WARNA[4] }], berjalan: d.tahunKini }),
          batang({ judul: 'Peringkat SINTA tempat terbit', ket: 'Menurut daftar SINTA di OpenAlex saat ini, bukan saat karya terbit.', items: [...sinta.map((n, i) => ({ nama: 'SINTA ' + (i + 1), n })), { nama: 'Tanpa peringkat SINTA', n: r.n - sinta.reduce((x, y) => x + y, 0) }], total: r.n }),
          segmen({ judul: 'Pola kolaborasi', ket: 'Berdasarkan afiliasi penulis yang terbaca.', items: [{ nama: 'Hanya UMSIDA', n: kol[0], warna: 'var(--s1)' }, { nama: 'Nasional', n: kol[1], warna: 'var(--s2)' }, { nama: 'Internasional', n: kol[2], warna: 'var(--s3)' }] }),
          batang({ judul: 'Akses terbuka', ket: `${persen(r.n ? doaj / r.n : null)} karya terbit di jurnal terindeks DOAJ.`, items: hitung(rows, (w) => w[OA]).map(([k, n]) => ({ nama: OA_ID[d.oa[k]] || d.oa[k], n })), total: r.n }),
          batang({ judul: 'Negara mitra', ket: 'Jumlah karya bersama.', items: hitung(rows, (w) => w[NEGARA].filter((n) => d.negara[n] !== 'ID')).slice(0, 10).map(([k, n]) => ({ nama: namaNegara(d.negara[k]), n })), total: r.n }),
          batang({ judul: 'Institusi mitra', ket: 'Jumlah karya bersama.', items: mitra.slice(0, 10).map(([k, n]) => ({ nama: d.institusi[k][1], n })), total: r.n }),
          batang({ judul: 'Bidang ilmu', ket: 'Klasifikasi otomatis OpenAlex.', items: hitung(rows, (w) => w[BIDANG]).slice(0, 12).map(([k, n]) => ({ nama: nm(k), n })), total: r.n }),
          batang({ judul: 'Tujuan Pembangunan Berkelanjutan (SDGs)', ket: 'Satu karya dapat masuk beberapa tujuan.', items: hitung(rows, (w) => w[SDG]).slice(0, 12).map(([k, n]) => ({ nama: `${k}. ${SDG_ID[k]}`, n })), total: r.n })),
        el('h2', null, 'Tempat terbit paling sering'),
        el('div', { class: 'kartu' }, tabelSumber(rows)),
      ];
    }
    function tabelSumber(rows) {
      const m = new Map();
      for (const w of rows) if (w[SUMBER] >= 0) { if (!m.has(w[SUMBER])) m.set(w[SUMBER], []); m.get(w[SUMBER]).push(w); }
      const data = [...m].map(([k, rs]) => ({ s: d.sumber[k], r: ringkas(rs), umsida: kanal(d, rs[0]) === 'umsida' }));
      return tabel({
        data, urut: 3, perHal: 15, cari: 'Cari tempat terbit', berkas: 'tempat-terbit-umsida', label: 'Tempat terbit', teks: (x) => x.s[1],
        kol: [
          { nama: 'Nama', kelas: 'utama', nilai: (x) => x.s[1], isi: (x) => el('a', { href: 'https://openalex.org/' + x.s[0], target: '_blank', rel: 'noopener' }, x.s[1]) },
          { nama: 'Penerbit', nilai: (x) => (x.umsida ? 'UMSIDA' : 'Luar') },
          { nama: 'SINTA', nilai: (x) => x.s[4].find((v) => /^sinta-s\d$/.test(v))?.slice(-1) ?? null },
          { nama: 'Karya', num: true, nilai: (x) => x.r.n, fmt: bulat },
          { nama: 'Sitasi', num: true, nilai: (x) => x.r.sitasi, fmt: bulat },
          { nama: 'Sitasi per karya', num: true, nilai: (x) => x.r.perKarya, fmt: des1 },
        ],
      });
    }
    function daftarPenulis(rows) {
      const m = new Map();
      for (const w of rows) for (const p of new Set(w[PENULIS])) { if (!m.has(p)) m.set(p, []); m.get(p).push(w); }
      const data = [...m].map(([k, rs]) => ({ id: d.penulis[k][0], nama: d.penulis[k][1], r: ringkas(rs), luar: rs.filter((w) => kanal(d, w) === 'luar').length / rs.length, akhir: Math.max(...rs.map((w) => w[TAHUN])) }));
      return [el('p', { class: 'ket', style: 'margin-bottom:12px' }, `${bulat(data.length)} profil penulis. Hanya karya dengan afiliasi UMSIDA yang dihitung. OpenAlex kadang memecah satu orang menjadi beberapa profil, atau menggabungkan orang bernama sama; periksa dulu sebelum dipakai untuk penilaian.`),
        el('div', { class: 'kartu' }, tabel({
          data, urut: 2, cari: 'Cari nama penulis', berkas: 'penulis-umsida', label: 'Penulis UMSIDA', teks: (x) => x.nama,
          kol: [
            { nama: 'Penulis', kelas: 'utama', nilai: (x) => x.nama, isi: (x) => el('a', { href: `#/publikasi/penulis/${x.id}${ekor(par)}` }, x.nama) },
            { nama: 'Karya', num: true, nilai: (x) => x.r.n, fmt: bulat },
            { nama: 'Sitasi', num: true, nilai: (x) => x.r.sitasi, fmt: bulat },
            { nama: 'Sitasi per karya', num: true, nilai: (x) => x.r.perKarya, fmt: des1 },
            { nama: 'h-index', num: true, nilai: (x) => x.r.h, fmt: bulat },
            { nama: 'FWCI rata-rata', num: true, nilai: (x) => x.r.fwci, fmt: des2, tip: '1,00 = rata-rata dunia' },
            { nama: 'Di terbitan luar', num: true, nilai: (x) => x.luar, fmt: persen, tip: 'Porsi karya yang terbit di luar kanal UMSIDA' },
            { nama: 'Karya terakhir', num: true, nilai: (x) => x.akhir, fmt: String },
          ],
        }))];
    }
  }
  function halPenulis(d, par, id) {
    const no = d.penulis.findIndex((p) => p[0] === id);
    if (no < 0) return tidakAda('Penulis', '#/publikasi/penulis');
    const [s, isi, segar] = saringPublikasi(d, par, 'publikasi/penulis/' + id, (semua, bts) => {
      const rows = semua.filter((w) => w[PENULIS].includes(no)), r = ringkas(rows), kol = kolaborasi(d, rows);
      return [angka([
        ['Karya', bulat(r.n)], ['Sitasi', bulat(r.sitasi), `${des1(r.perKarya)} per karya`], ['h-index', bulat(r.h)], ['FWCI rata-rata', des2(r.fwci), '1,00 = rata-rata dunia'],
        ['Di terbitan luar', persen(r.n ? rows.filter((w) => kanal(d, w) === 'luar').length / r.n : null), 'di luar kanal UMSIDA'], ['Kolaborasi internasional', persen(r.n ? kol[2] / r.n : null)],
      ]), el('div', { class: 'kisi' }, grafikDasar(d, rows, bts, 'Karya')), el('h2', null, 'Daftar karya'), el('div', { class: 'kartu' }, daftarKarya(d, rows, { berkas: 'karya-' + id }))];
    });
    utama.replaceChildren(el('a', { class: 'kembali', href: '#/publikasi/penulis' + ekor(par) }, '← Semua penulis'), el('h1', null, d.penulis[no][1]),
      el('p', { class: 'ket' }, 'Hanya karya dengan afiliasi UMSIDA. ', el('a', { href: 'https://openalex.org/' + id, target: '_blank', rel: 'noopener' }, 'Profil lengkap di OpenAlex')), s, isi);
    segar();
  }

  // ---------- Metode ----------
  function halMetode() {
    const df = (t, ...p) => [el('dt', null, t), el('dd', null, ...p)];
    utama.replaceChildren(el('div', { class: 'prosa' }, el('h1', null, 'Metode dan batasan'),
      el('p', { class: 'ket' }, 'Angka kinerja dihitung dari data terbuka OpenAlex. Kesiapan akreditasi dan Scopus dibaca langsung dari situs tiap jurnal. Tanggal pengambilan data tertera di bagian bawah halaman.'),
      el('h2', null, 'Cakupan'), el('dl', null,
        df('Jurnal terbitan', 'Semua sumber yang penerbitnya tercatat sebagai Universitas Muhammadiyah Sidoarjo di OpenAlex. Nama, bidang, dan akreditasi SINTA mengikuti katalog ', el('a', { href: 'https://journal.umsida.ac.id/' }, 'Portal Jurnal UMSIDA'), ' per 1 Januari 2027.'),
        df('Akhir akreditasi', 'Tahun terbitan terakhir yang dicakup akreditasi, dari riwayat akreditasi di SINTA per 1 Januari 2027. Nomor terbitannya dari sertifikat di situs jurnal bila ada.'),
        df('Penulis luar negeri', 'Penulis yang negaranya terbaca di OpenAlex dan tidak ada afiliasi Indonesianya. Asia Tenggara adalah bagian darinya, tanpa Indonesia. Seorang penulis dihitung di setiap artikelnya.'),
        df('Akses', 'Statistik jurnal terbitan hanya dapat dibuka dengan login Google @umsida.ac.id. Bagian lain terbuka untuk umum.'),
        df('Publikasi sivitas', 'Semua karya yang sedikitnya satu penulisnya berafiliasi UMSIDA. Afiliasi ditentukan OpenAlex dari metadata artikel.'),
        df('Preprint', 'Tidak ikut dihitung kecuali dipilih pada saringan jenis karya. Jumlahnya besar dan sebagian dapat merupakan versi awal dari artikel yang juga terhitung.'),
        df('Materi pelengkap', 'Sampul, daftar isi, dan sejenisnya selalu dikeluarkan.')),
      el('h2', null, 'Ukuran'), el('dl', null,
        df('h-index', 'Nilai h terbesar sehingga ada h karya yang masing-masing disitasi sedikitnya h kali, dihitung ulang sesuai saringan.'),
        df('Dampak 2 tahun', 'Sitasi yang diterima pada suatu tahun oleh artikel terbitan dua tahun sebelumnya, dibagi jumlah artikel itu. Rumusnya serupa Journal Impact Factor, tetapi ini bukan angka resmi Clarivate karena basis datanya berbeda.'),
        df('FWCI', 'Field-Weighted Citation Impact: sitasi suatu karya dibanding rata-rata dunia untuk bidang, tahun, dan jenis karya yang sama. Rata-ratanya mudah terangkat oleh beberapa karya yang sangat banyak disitasi.'),
        df('Penulis dari luar UMSIDA', 'Porsi kemunculan penulis yang afiliasinya terbaca dan bukan UMSIDA. Penulis tanpa afiliasi terbaca tidak ikut dihitung.'),
        df('Kolaborasi', 'Internasional bila ada afiliasi di luar Indonesia; nasional bila ada institusi lain di Indonesia; selain itu hanya UMSIDA.')),
      el('h2', null, 'Tiga edisi terakhir per jurnal'), el('dl', null,
        df('Edisi', 'Tiga edisi dengan volume dan nomor tertinggi yang sudah memuat artikel. Edisi yang masih berjalan ikut ditampilkan dan ditandai.'),
        df('Asal penulis', 'Nama dan afiliasi dibaca dari metadata situs jurnal, lalu dicocokkan ke OpenAlex dan ROR untuk negara dan provinsinya. Satu orang dihitung sekali per edisi. Persentase internal dihitung dari penulis yang asalnya terbaca. Asia Tenggara tidak termasuk Indonesia.'),
        df('Metadata dan Crossmark', 'Yang dihitung adalah metadata yang sudah disetor ke Crossref, bukan yang hanya tampil di situs. Artikel yang DOI-nya tidak terdaftar dihitung nol pada semua unsur. Artikel di luar tiga edisi terakhir dinilai dari catatan OpenAlex.'),
        df('Artikel karya editor', 'Artikel 12 bulan terakhir yang salah satu penulisnya tercantum di halaman dewan editor, dicocokkan dari nama lengkap atau ORCID.'),
        df('Asal editor dan mitra bestari', 'Hanya negara yang tertulis di halaman editor dan mitra bestari yang terhitung. Jumlah orangnya taksiran dari teks halaman.')),
      el('h2', null, 'Kesiapan akreditasi dan Scopus'), el('dl', null,
        df('Sumber data', 'Beranda setiap jurnal, halaman kebijakan yang tertaut dari beranda, halaman editor dan mitra bestari, arsip tiga tahun terakhir, dan hingga 10 artikel contoh. DOI dan rujukan dicek ke Crossref dan doi.org, indeksasi ke DOAJ, nama serta frekuensi terdaftar ke Portal ISSN, sitasi, asal penulis, dan h-indeks editor ke OpenAlex. Hingga tiga PDF per jurnal dibaca untuk mencari sembilan unsur kelengkapan artikel.'),
        df('Acuan akreditasi', el('a', { href: 'https://lldikti16.kemdiktisaintek.go.id/wp-content/uploads/2026/07/PERMENDIKTISAINTEK_Nomor_9_Tahun_2026_Tentang_AKREDITASI_JURNAL.pdf' }, 'Permendiktisaintek 9/2026'), ' dan petunjuk teknis Kepdirjen Sains dan Teknologi 374/2026: nilai 90 ke atas peringkat 1, 80 peringkat 2, 70 peringkat 3, 60 peringkat 4. Tata kelola berbobot 46 poin dan mutu artikel 54 poin.'),
        df('Acuan Scopus', el('a', { href: 'https://www.elsevier.com/products/scopus/content/content-policy-and-selection' }, 'Kebijakan pemilihan konten Scopus'), '. Lima syarat minimum dicek terpisah dari faktor penguat, seperti sebaran negara dan sitasi.'),
        df('Unsur terukur', 'Jumlah perkiraan nilai pada unsur yang dapat dihitung dari luar. Unsur yang bergantung pada bukti di dalam OJS memakai nilai tertinggi yang mungkin. Jangan dibaca sebagai ramalan peringkat.'),
        df('Taksiran', 'Jenis rujukan (primer atau bukan) ditaksir dari teks rujukannya. Artikel sisipan ditandai bila tanggal terbitnya lebih dari sebulan sesudah bulan nomornya lewat; tanggal yang salah isi juga akan tertandai. h-indeks hanya dihitung untuk editor yang ber-ORCID dan ditampilkan sebagai jumlah, tanpa nama.'),
        df('Yang tidak dapat diperiksa', 'Bukti telaah, rekam jejak dan keaktifan editor serta mitra bestari, integritas penerbit, mutu isi artikel, persetujuan etik, serta akun editor untuk asesor. Juknis mengurangi 10 sampai 20 poin untuk pelanggaran integritas dan 3 poin untuk persetujuan etik yang tidak dicantumkan.'),
        df('Kemungkinan keliru', 'Pemeriksaan membaca teks. Kebijakan yang berupa gambar atau berada di halaman yang tidak tertaut dari beranda dapat tercatat belum ada. Buka tautan pada setiap butir sebelum bertindak.')),
      el('h2', null, 'Batasan'), el('ul', null,
        el('li', null, 'Cakupan OpenAlex berbeda dari Scopus, Web of Science, SINTA, dan Google Scholar, jadi angkanya tidak akan sama.'),
        el('li', null, 'Karya dengan metadata afiliasi yang kosong atau salah tidak terhitung sebagai karya UMSIDA.'),
        el('li', null, 'Sitasi dan karya tahun-tahun terakhir masih akan bertambah karena pengindeksan butuh waktu.'),
        el('li', null, 'Profil penulis disusun otomatis dan dapat terpecah atau tercampur.'))));
  }

  const tidakAda = (apa, kembali) => utama.replaceChildren(el('h1', null, apa + ' tidak ditemukan'), el('p', null, el('a', { href: kembali }, 'Kembali ke daftar')));

  const edisi = window.buatEdisi({ el, bulat, persen, namaNegara, tabel, bersih });
  const kesiapan = window.buatKesiapan({ el, angka, batang, tabel, saringan, ganti, ekor, muat, tidakAda, utama, bulat, persen });
  const masuk = window.buatMasuk({ el, utama, ulang: () => rute() });

  // ---------- Rute ----------
  let urutan = 0;
  const siap = new Set();
  async function rute() {
    const ini = ++urutan;
    const [jalur, q] = location.hash.replace(/^#\/?/, '').split('?');
    const [modul = 'jurnal', a, b] = jalur ? jalur.split('/') : ['jurnal'];
    const par = new URLSearchParams(q || '');
    tutupTip();
    for (const l of document.querySelectorAll('.atas nav a')) { if (l.dataset.modul === modul) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current'); }
    try {
      if (modul === 'metode') halMetode();
      else if (['jurnal', 'publikasi', 'kesiapan'].includes(modul)) {
        if (!siap.has(modul)) utama.replaceChildren(el('p', { class: 'muat' }, 'Memuat data…'));
        const [d, dj, de] = await Promise.all([muat(modul), modul === 'kesiapan' ? muat('ringkas') : null, modul === 'jurnal' && a ? muat('edisi') : null]);
        siap.add(modul);
        if (ini !== urutan) return;
        document.getElementById('waktu-data').textContent = (modul === 'kesiapan' ? 'Situs jurnal diperiksa ' : 'Data disalin ') + new Date(d.waktu).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
        if (modul === 'kesiapan') a ? kesiapan.rinci(d, dj, par, decodeURIComponent(a)) : kesiapan.daftar(d, dj, par);
        else if (modul === 'jurnal') a ? halDetailJurnal(d, par, decodeURIComponent(a), de) : halJurnal(d, par);
        else if (a === 'penulis' && b) halPenulis(d, par, b);
        else halPublikasi(d, par, ['penulis', 'daftar'].includes(a) ? a : '');
      } else tidakAda('Halaman', '#/jurnal');
      document.title = (utama.querySelector('h1')?.textContent || 'Statistik') + ' | Statistik Publikasi UMSIDA';
      scrollTo(0, 0);
    } catch (e) {
      if (e.masuk) { if (ini === urutan) { masuk.panel(); document.title = 'Masuk | Statistik Publikasi UMSIDA'; } return; }
      console.error(e);
      if (ini === urutan) utama.replaceChildren(el('h1', null, 'Data belum dapat ditampilkan'), el('p', null, masuk.lokal ? `${e.message}. Jalankan perbarui-data.cmd, lalu muat ulang halaman ini.` : `${e.message}. Muat ulang halaman ini, atau coba lagi nanti.`));
    }
  }
  addEventListener('hashchange', rute);
  rute();
})();
