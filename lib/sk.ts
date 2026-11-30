// Aturan pembuatan SK KGB: data otomatis dari SK sebelumnya + pengisian template Word.
import type JSZip from 'jszip';
import { BULAN, Pegawai, tambahTahun } from './kgb';

export type SkKgb = {
  id: string;
  pegawai_id: string;
  tmt_baru: string;
  nomor_sk: string;
  tanggal_surat: string;
  jabatan: string | null;
  golongan: string | null;
  pangkat_jabatan: string;
  gaji_lama: number;
  gaji_baru: number;
  mk_lama_bulan: number;
  mk_baru_bulan: number;
  skp_tanggal: string | null;
  skp_nomor: string | null;
  skp_tmt: string | null;
  kepala_nama: string | null;
  kepala_nip: string | null;
};

export type Kepala = { nama: string; nip: string };

// Bawaan kalau pengaturan penandatangan belum pernah disimpan. Setelah itu diganti lewat form Buat SK.
export const KEPALA_BAWAAN: Kepala = { nama: 'Insaf Santoso, S.ST M.Si.', nip: '197701221999011001' };

// Bagian nomor setelah nomor urut. Kode klasifikasi (KP.630) bisa berganti tiap tahun, jadi bisa diubah di form.
export const NOMOR_SUFIKS_BAWAAN = (tahun: number) => `/3576/KP.630/TAHUN ${tahun}`;
export const KOTA_SURAT = 'Mojokerto'; // dicetak di template, hanya untuk info

const PANGKAT: Record<string, string> = {
  'i/a': 'Juru Muda', 'i/b': 'Juru Muda Tingkat I', 'i/c': 'Juru', 'i/d': 'Juru Tingkat I',
  'ii/a': 'Pengatur Muda', 'ii/b': 'Pengatur Muda Tingkat I', 'ii/c': 'Pengatur', 'ii/d': 'Pengatur Tingkat I',
  'iii/a': 'Penata Muda', 'iii/b': 'Penata Muda Tingkat I', 'iii/c': 'Penata', 'iii/d': 'Penata Tingkat I',
  'iv/a': 'Pembina', 'iv/b': 'Pembina Tingkat I', 'iv/c': 'Pembina Utama Muda', 'iv/d': 'Pembina Utama Madya', 'iv/e': 'Pembina Utama',
};

export const namaPangkat = (gol: string | null) => PANGKAT[(gol ?? '').replace(/\s/g, '').toLowerCase()] ?? null;

// Butir 3 di SK: "Pembina (IV/a) /Statistisi Ahli Muda". P3K tidak punya pangkat, jadi hanya jabatan.
export function susunPangkatJabatan(jenis: 'pns' | 'p3k', golongan: string | null, jabatan: string | null): string {
  const jab = (jabatan ?? '').trim();
  const gol = (golongan ?? '').trim();
  if (jenis === 'p3k') return jab || '-';
  const pangkat = namaPangkat(gol);
  const depan = pangkat ? `${pangkat} (${gol})` : gol;
  return [depan, jab].filter(Boolean).join(' /') || '-';
}

/* ---------- Format ---------- */

const p2 = (n: number) => String(n).padStart(2, '0');

// Tanggal hari ini (YYYY-MM-DD) menurut WIB, bukan zona waktu perangkat
export const hariIni = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

export const rupiah = (n: number) => `Rp. ${n.toLocaleString('id-ID')},-`;

// "5.399.900" atau "5399900" -> 5399900. Kosong/tidak valid -> 0
export const angka = (s: string) => Number(s.replace(/\D/g, '')) || 0;
export const titikRibuan = (n: number) => (n ? n.toLocaleString('id-ID') : '');

export const tanggal2Digit = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${p2(d)} ${BULAN[m - 1]} ${y}`;
};

export const mkLama = (bulan: number) => `${Math.floor(bulan / 12)} Tahun  ${p2(bulan % 12)}  Bln.`;
export const mkBaru = (bulan: number) => `${Math.floor(bulan / 12)} tahun  ${p2(bulan % 12)} bulan`;

/* ---------- Data otomatis dari SK sebelumnya ---------- */

export type FormSk = {
  urut: string;
  sufiks: string;
  tanggalSurat: string;
  jabatan: string;
  golongan: string;
  gajiLama: string;
  mkLamaTahun: string;
  mkLamaBulan: string;
  skpTanggal: string;
  skpNomor: string;
  skpTmt: string;
  gajiBaru: string;
  kepalaNama: string;
  kepalaNip: string;
};

export type Rancangan = {
  form: FormSk;
  dariSebelumnya: boolean; // data lama diambil otomatis dari SK sebelumnya
  sudahAda: boolean; // SK untuk TMT ini sudah pernah dibuat
};

// semua: daftar SK pegawai ini. tmt: jadwal KGB yang sedang dibuatkan SK-nya.
export function rancangSk(p: Pegawai, tmt: string, semua: SkKgb[], kepala: Kepala = KEPALA_BAWAAN): Rancangan {
  const urut = [...semua].sort((a, b) => b.tmt_baru.localeCompare(a.tmt_baru));
  const ada = urut.find((s) => s.tmt_baru === tmt);
  const sebelum = urut.find((s) => s.tmt_baru < tmt);
  const tahun = Number(tmt.slice(0, 4));
  const tglBawaan = hariIni(); // tanggal surat = hari ini (saat tombol Buat SK diklik), masih bisa diubah di form

  if (ada) {
    const m = ada.nomor_sk.match(/^(\d+)(.*)$/);
    return {
      sudahAda: true,
      dariSebelumnya: false,
      form: {
        urut: m ? m[1] : '',
        sufiks: m ? m[2] : ada.nomor_sk,
        tanggalSurat: ada.tanggal_surat,
        jabatan: ada.jabatan ?? p.jabatan ?? '',
        golongan: ada.golongan ?? p.golongan ?? '',
        gajiLama: titikRibuan(ada.gaji_lama),
        mkLamaTahun: String(Math.floor(ada.mk_lama_bulan / 12)),
        mkLamaBulan: String(ada.mk_lama_bulan % 12),
        skpTanggal: ada.skp_tanggal ?? '',
        skpNomor: ada.skp_nomor ?? '',
        skpTmt: ada.skp_tmt ?? '',
        gajiBaru: titikRibuan(ada.gaji_baru),
        // SK yang sudah dibuat memakai penandatangan saat itu, bukan yang terbaru
        kepalaNama: ada.kepala_nama ?? kepala.nama,
        kepalaNip: ada.kepala_nip ?? kepala.nip,
      },
    };
  }

  const dasar = {
    urut: '',
    sufiks: NOMOR_SUFIKS_BAWAAN(tahun),
    tanggalSurat: tglBawaan,
    jabatan: p.jabatan ?? '',
    golongan: p.golongan ?? '',
    gajiBaru: '',
    kepalaNama: kepala.nama,
    kepalaNip: kepala.nip,
  };

  if (sebelum) {
    // Gaji baru SK lalu -> gaji lama. Masa kerja SK lalu + 2 tahun. SK lalu -> "S.K.P terakhir".
    const mk = sebelum.mk_baru_bulan; // masa kerja pada tanggal SK lalu berlaku
    return {
      sudahAda: false,
      dariSebelumnya: true,
      form: {
        ...dasar,
        gajiLama: titikRibuan(sebelum.gaji_baru),
        mkLamaTahun: String(Math.floor(mk / 12)),
        mkLamaBulan: String(mk % 12),
        skpTanggal: sebelum.tanggal_surat,
        skpNomor: sebelum.nomor_sk,
        skpTmt: sebelum.tmt_baru,
      },
    };
  }

  // SK pertama di aplikasi: data lama diisi manual sekali saja
  return {
    sudahAda: false,
    dariSebelumnya: false,
    form: {
      ...dasar,
      gajiLama: '',
      mkLamaTahun: '',
      mkLamaBulan: '0',
      skpTanggal: '',
      skpNomor: '',
      skpTmt: tambahTahun(tmt, -2),
    },
  };
}

export const nomorLengkap = (f: Pick<FormSk, 'urut' | 'sufiks'>) => {
  const u = f.urut.trim();
  return `${/^\d+$/.test(u) ? u.padStart(3, '0') : u}${f.sufiks}`;
};

export const mkBulan = (tahun: string, bulan: string) => (Number(tahun) || 0) * 12 + (Number(bulan) || 0);

// Masa kerja baru = masa kerja lama + 2 tahun
export const mkBaruBulan = (lamaBulan: number) => lamaBulan + 24;

/* ---------- Isi template Word ---------- */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export type IsiSurat = {
  nomor: string;
  tanggalSurat: string;
  tmt: string;
  pegawai: Pick<Pegawai, 'nama' | 'nip'>;
  pangkatJabatan: string;
  golongan: string;
  gajiLama: number;
  gajiBaru: number;
  mkLamaBulan: number;
  mkBaruBulan: number;
  skpTanggal: string;
  skpNomor: string;
  skpTmt: string;
  kepalaNama: string;
  kepalaNip: string;
  ttd?: string | null; // gambar tanda tangan digital (data URL PNG), kosong = tanda tangan basah
};

export function nilaiTemplate(s: IsiSurat): Record<string, string> {
  const [y, m] = s.tmt.split('-').map(Number);
  return {
    NOMOR: s.nomor,
    TGL_SURAT: tanggal2Digit(s.tanggalSurat),
    BULAN_KGB: `${BULAN[m - 1]} ${y}`,
    NAMA: s.pegawai.nama,
    NIP: s.pegawai.nip,
    PANGKAT_JABATAN: s.pangkatJabatan,
    GAJI_LAMA: rupiah(s.gajiLama),
    SKP_TGL: tanggal2Digit(s.skpTanggal),
    SKP_NOMOR: s.skpNomor,
    SKP_TMT: (() => {
      const [a, b, c] = s.skpTmt.split('-').map(Number);
      return `${c} ${BULAN[b - 1]} ${a}`;
    })(),
    MK_LAMA: mkLama(s.mkLamaBulan),
    GAJI_BARU: rupiah(s.gajiBaru),
    MK_BARU: mkBaru(s.mkBaruBulan),
    GOLONGAN: s.golongan,
    TMT_BARU: tanggal2Digit(s.tmt),
    KEPALA_NAMA: s.kepalaNama,
    KEPALA_NIP: s.kepalaNip,
  };
}

/* ---------- Tanda tangan digital (gambar) ---------- */

export type TtdGambar = { dataUrl: string; lebar: number; tinggi: number }; // lebar/tinggi asli (piksel)

const EMU_INCI = 914400;
// Kolom tanda tangan di template: mulai 5940 twips dari margin kiri, lebar 3518 twips. Pusatnya 7699 twips.
const PUSAT_TTD_EMU = 7699 * 635;
const KOTAK_TTD = { lebar: 1.6 * EMU_INCI, tinggi: 0.6 * EMU_INCI }; // gambar dimuat di kotak ini, rasio dijaga

export function drawingTtd(g: Pick<TtdGambar, 'lebar' | 'tinggi'>, rid: string): string {
  const skala = Math.min(KOTAK_TTD.lebar / g.lebar, KOTAK_TTD.tinggi / g.tinggi);
  const cx = Math.round(g.lebar * skala);
  const cy = Math.round(g.tinggi * skala);
  const kiri = Math.round(PUSAT_TTD_EMU - cx / 2);
  return (
    '<w:r><w:drawing>' +
    '<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="251659264" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1">' +
    '<wp:simplePos x="0" y="0"/>' +
    `<wp:positionH relativeFrom="column"><wp:posOffset>${kiri}</wp:posOffset></wp:positionH>` +
    '<wp:positionV relativeFrom="paragraph"><wp:posOffset>0</wp:posOffset></wp:positionV>' +
    `<wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/>` +
    '<wp:docPr id="9001" name="Tanda tangan"/><wp:cNvGraphicFramePr/>' +
    '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
    '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:nvPicPr><pic:cNvPr id="0" name="ttd.png"/><pic:cNvPicPr/></pic:nvPicPr>' +
    `<pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
    '</pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>'
  );
}

const PENANDA_TTD = '<w:r><w:t>{{TTD}}</w:t></w:r>';

// Mengisi seluruh isian di dalam file Word (zip). Murni, tidak butuh browser.
export async function isiDokumen(zip: JSZip, s: IsiSurat, ttd?: TtdGambar | null) {
  let xml = await zip.file('word/document.xml')!.async('string');
  const nilai = nilaiTemplate(s);
  for (const [k, v] of Object.entries(nilai)) xml = xml.split(`{{${k}}}`).join(esc(v));

  if (ttd) {
    const rid = 'rIdTtd1';
    xml = xml.split(PENANDA_TTD).join(drawingTtd(ttd, rid));
    zip.file('word/media/ttd.png', ttd.dataUrl.replace(/^data:image\/png;base64,/, ''), { base64: true });

    const relPath = 'word/_rels/document.xml.rels';
    const rel = await zip.file(relPath)!.async('string');
    zip.file(
      relPath,
      rel.replace(
        '</Relationships>',
        `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/ttd.png"/></Relationships>`
      )
    );
    const ct = await zip.file('[Content_Types].xml')!.async('string');
    if (!/Extension="png"/i.test(ct)) {
      zip.file('[Content_Types].xml', ct.replace('<Override', '<Default Extension="png" ContentType="image/png"/><Override'));
    }
  } else {
    xml = xml.split(PENANDA_TTD).join('');
  }

  if (/\{\{[A-Z_]+\}\}/.test(xml)) throw new Error('Ada isian template yang belum terisi.');
  zip.file('word/document.xml', xml);
}

// Ukuran asli gambar (piksel), dibaca di browser
function ukuranGambar(dataUrl: string): Promise<{ lebar: number; tinggi: number }> {
  return new Promise((ok, gagal) => {
    const img = new Image();
    img.onload = () => ok({ lebar: img.naturalWidth, tinggi: img.naturalHeight });
    img.onerror = () => gagal(new Error('Gambar tanda tangan tidak bisa dibaca.'));
    img.src = dataUrl;
  });
}

// Foto/scan tanda tangan (PNG/JPG) -> PNG kecil: latar putih dibuat transparan dan kelebihan tepi dipotong
export async function siapkanTtd(file: File): Promise<string> {
  if (!/^image\/(png|jpeg)$/.test(file.type)) throw new Error('Pilih gambar PNG atau JPG.');
  if (file.size > 5 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 5 MB.');

  const bacaan = await new Promise<string>((ok, gagal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => gagal(new Error('Gambar tidak bisa dibaca.'));
    r.readAsDataURL(file);
  });
  const { lebar, tinggi } = await ukuranGambar(bacaan);
  const img = new Image();
  await new Promise<void>((ok, gagal) => {
    img.onload = () => ok();
    img.onerror = () => gagal(new Error('Gambar tidak bisa dibaca.'));
    img.src = bacaan;
  });

  const skala = Math.min(1, 480 / lebar);
  const w = Math.max(1, Math.round(lebar * skala));
  const h = Math.max(1, Math.round(tinggi * skala));
  const kanvas = document.createElement('canvas');
  kanvas.width = w;
  kanvas.height = h;
  const ctx = kanvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung pengolahan gambar.');
  ctx.drawImage(img, 0, 0, w, h);

  const px = ctx.getImageData(0, 0, w, h);
  const d = px.data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const terang = Math.min(d[i], d[i + 1], d[i + 2]);
      // putih (>= 225) jadi transparan, abu-abu terang sebagian transparan, tinta tetap
      if (terang >= 225) d[i + 3] = 0;
      else if (terang > 170) d[i + 3] = Math.round((d[i + 3] * (225 - terang)) / 55);
      if (d[i + 3] > 20) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) throw new Error('Tanda tangan tidak terdeteksi. Gunakan gambar dengan tinta gelap di latar terang.');
  ctx.putImageData(px, 0, 0);

  const pad = 4;
  const cx = Math.max(0, x0 - pad), cy = Math.max(0, y0 - pad);
  const cw = Math.min(w - cx, x1 - x0 + 1 + pad * 2), ch = Math.min(h - cy, y1 - y0 + 1 + pad * 2);
  const hasil = document.createElement('canvas');
  hasil.width = cw;
  hasil.height = ch;
  hasil.getContext('2d')!.drawImage(kanvas, cx, cy, cw, ch, 0, 0, cw, ch);
  return hasil.toDataURL('image/png');
}

// Mengisi public/templates/sk_kgb.docx dengan data SK, hasilnya berupa file Word
export async function isiTemplateSk(s: IsiSurat, ttdUrl?: string | null): Promise<Blob> {
  const { default: JSZipKelas } = await import('jszip');
  const res = await fetch('/templates/sk_kgb.docx');
  if (!res.ok) throw new Error('Template SK tidak ditemukan (public/templates/sk_kgb.docx).');

  const zip = await JSZipKelas.loadAsync(await res.arrayBuffer());
  const ttd = ttdUrl ? { dataUrl: ttdUrl, ...(await ukuranGambar(ttdUrl)) } : null;
  await isiDokumen(zip, s, ttd);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export async function unduhSk(s: IsiSurat) {
  const blob = await isiTemplateSk(s, s.ttd);
  const nama = `SK KGB ${s.pegawai.nama.replace(/[\\/:*?"<>|]/g, '')} ${s.tmt}.docx`;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Cetak langsung: tampilkan SK di bingkai tersembunyi lalu buka dialog cetak browser.
// Tanpa gambar tanda tangan, kolomnya kosong untuk tanda tangan basah.
export async function cetakSk(s: IsiSurat) {
  const blob = await isiTemplateSk(s, s.ttd);
  const { renderAsync } = await import('docx-preview');

  const bingkai = document.createElement('iframe');
  bingkai.setAttribute('aria-hidden', 'true');
  bingkai.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(bingkai);
  const doc = bingkai.contentDocument;
  const jendela = bingkai.contentWindow;
  if (!doc || !jendela) {
    bingkai.remove();
    throw new Error('Browser tidak bisa membuka dialog cetak.');
  }
  doc.open();
  doc.write(
    '<!doctype html><html><head><meta charset="utf-8"><title>SK KGB</title><style>' +
      '@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}' +
      '.docx-wrapper{background:#fff!important;padding:0!important}' +
      '.docx-wrapper>section.docx{box-shadow:none!important;margin:0!important}' +
      '</style></head><body><div id="isi"></div></body></html>'
  );
  doc.close();

  try {
    await renderAsync(blob, doc.getElementById('isi') as HTMLElement, undefined, {
      inWrapper: true,
      breakPages: true,
      useBase64URL: true,
    });
    await new Promise((r) => setTimeout(r, 400)); // beri waktu gambar kop selesai dimuat
    jendela.focus();
    jendela.print();
  } finally {
    setTimeout(() => bingkai.remove(), 60000);
  }
}
