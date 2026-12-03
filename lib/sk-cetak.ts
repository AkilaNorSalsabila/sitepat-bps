// Cetak SK KGB. Tampilan dibuat khusus untuk kertas A4 (bukan hasil konversi Word -> HTML),
// supaya kolom, titik dua, dan tanda tangan selalu sejajar dan hasil cetak sama di semua browser.
import { BULAN } from './kgb';
import { IsiSurat, mkBaru, mkLama, rupiah, tanggal2Digit } from './sk';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// "2025-01-01" -> "1 Januari 2025" (tanpa nol di depan, sama seperti di template Word)
const tanggal1Digit = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
};

// Ukuran halaman dan margin sama dengan template Word: A4, atas 15 mm, kanan 17,8 mm, bawah 7,6 mm, kiri 25,4 mm.
const CSS = `
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
:root{--p:4.93mm}
body{font-family:"Times New Roman","Liberation Serif",Times,serif;font-size:12pt;line-height:var(--p);color:#000;
  -webkit-print-color-adjust:exact;print-color-adjust:exact}
.lembar{width:210mm;height:296mm;padding:15mm 17.8mm 0 25.4mm;margin:0 auto;position:relative;overflow:hidden}
.isi{width:166.8mm;position:relative}
p{margin:0}
.kop{height:32mm;position:relative;text-align:center}
.kop img{position:absolute;left:65.9mm;top:-10.5mm;width:36.3mm;height:31.9mm}
.kop .t1,.kop .t2{position:absolute;left:0;right:0;font-weight:bold}
.kop .t1{top:15.1mm;font-size:20pt;line-height:7.8mm}
.kop .t2{top:23.1mm;font-size:18pt;line-height:7mm}
.garis{height:0;border-top:1mm solid #000;margin:0 -5.5mm 3.9mm -1.8mm}
table{border-collapse:collapse;border-spacing:0;table-layout:fixed;width:100%}
td{padding:0;vertical-align:top;height:var(--p);line-height:var(--p);white-space:pre}
td.bebas{white-space:pre-wrap}
.ar{font-family:Arial,"Liberation Sans",Helvetica,sans-serif;font-size:11pt}
.nomor{font-family:Arial,"Liberation Sans",Helvetica,sans-serif;font-weight:bold;font-size:10pt;margin-left:-.9mm}
.alamat{margin:calc(var(--p) - .5mm) 0 0 3.2mm}
.kota{margin:0 0 0 12.7mm;text-decoration:underline}
.buka{margin-top:3.57mm;text-align:justify;text-indent:25.4mm}
.blok{margin-top:var(--p)}
.dasar{margin-top:-.5mm}
.sub td{height:var(--p)}
.diberikan{margin:var(--p) 0 0 12.7mm}
.enam{margin-top:-.7mm}
.penutup{margin-top:var(--p);text-align:justify;text-indent:6.4mm}
.ttd{margin-left:104.8mm;width:62mm;text-align:center;break-inside:avoid;page-break-inside:avoid}
.ttd .kotak{position:relative;height:9.2mm}
.ttd .kotak.ada{height:10.2mm}
.ttd .kotak img{position:absolute;left:50%;top:0;transform:translateX(-50%);max-width:48mm;max-height:100%;width:auto;height:auto;display:block}
.ttd .nama{text-decoration:underline}
.tembusan{break-inside:avoid;page-break-inside:avoid}
.tembusan .jdl span{text-decoration:underline}
.tembusan ol{margin:0;padding:0;list-style:none;font-size:11pt;counter-reset:n}
.tembusan li{position:relative;padding-left:6.4mm;counter-increment:n;line-height:4.9mm}
.tembusan li::before{content:counter(n) ".";position:absolute;left:0}
`;

export function htmlSurat(s: IsiSurat, urlLogo: string): string {
  const bulanKgb = `${BULAN[Number(s.tmt.split('-')[1]) - 1]} ${s.tmt.split('-')[0]}`;
  const tembusan = [
    'Kepala Badan Pusat Statistik di Jakarta.',
    'Kepala Kantor Pelayanan Perbendaharaan Negara Kota Mojokerto',
    'Kepala Kantor Regional BKN , Jl. Letjen S. Parman, Waru di Sidoarjo',
    'Kepala Kantor PT. TASPEN (PERSERO), Jl. Raya Diponegoro 193 Surabaya',
    'Pembuat Daftar Gaji yang bersangkutan',
    'Pegawai yang bersangkutan.',
    'Arsip',
  ];

  // Butir 1-9: nomor | label | titik dua | isi. Lebar kolom = posisi tab di template Word.
  const kolom9 = '<colgroup><col style="width:6.4mm"><col style="width:52.4mm"><col style="width:4.7mm"><col></colgroup>';
  const baris = (no: string, label: string, isi: string) =>
    `<tr><td>${no}</td><td>${label}</td><td>:</td><td class="bebas">${isi}</td></tr>`;

  // Butir a-c: dua kelompok kolom (a-b dan c + masa kerja), titik dua lurus di tiap kelompok
  const kolomA = '<colgroup><col style="width:6.4mm"><col style="width:6.3mm"><col style="width:31.8mm"><col style="width:3.2mm"><col></colgroup>';
  const kolomC = '<colgroup><col style="width:6.4mm"><col style="width:6.3mm"><col style="width:69.9mm"><col style="width:3.2mm"><col></colgroup>';
  const sub = (huruf: string, label: string, isi: string) =>
    `<tr><td></td><td>${huruf}</td><td>${label}</td><td>:</td><td class="bebas">${isi}</td></tr>`;

  const adaTtd = !!s.ttd;
  const gambarTtd = adaTtd ? `<img src="${esc(s.ttd as string)}" alt="">` : '';

  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>SK KGB ${esc(s.pegawai.nama)} ${esc(s.tmt)}</title>
<style>${CSS}</style></head><body><div class="lembar"><div class="isi" id="isi">

<div class="kop"><img src="${esc(urlLogo)}" alt=""><div class="t1">BADAN PUSAT STATISTIK</div><div class="t2">KOTA MOJOKERTO</div></div>
<div class="garis"></div>

<table><colgroup><col style="width:3.2mm"><col style="width:19.1mm"><col style="width:3.1mm"><col style="width:81.1mm"><col></colgroup>
<tr><td></td><td>Nomor</td><td>:</td><td><span class="nomor">${esc(s.nomor)}</span></td><td>Mojokerto, ${esc(tanggal2Digit(s.tanggalSurat))}</td></tr>
<tr><td></td><td>Lampiran</td><td>:</td><td colspan="2">-</td></tr>
<tr><td></td><td>Perihal</td><td>:</td><td colspan="2">Kenaikan Gaji Berkala</td></tr>
<tr><td></td><td></td><td></td><td colspan="2">Bulan : ${esc(bulanKgb)}</td></tr>
</table>

<div class="alamat"><p>Kepada Yang Terhormat :</p><p>Kepala Kantor Pelayanan</p><p>Perbendaharaan Negara Mojokerto</p><p>Jl. Gajahmada No. 147</p><p>di –</p></div>
<p class="kota">MOJOKERTO</p>

<p class="buka">Dengan ini diberitahukan bahwa berhubung dengan telah dipenuhinya masa kerja dan syarat-syarat lainnya kepada :</p>

<table class="blok">${kolom9}
${baris('1.', 'N a m a', esc(s.pegawai.nama))}
${baris('2.', 'Nomor Induk Pegawai (NIP)', `<span class="ar">${esc(s.pegawai.nip)}</span>`)}
${baris('3.', 'Pangkat/Jabatan', esc(s.pangkatJabatan))}
${baris('4.', 'Kantor/Tempat', 'BPS Kota Mojokerto')}
${baris('5.', 'Gaji Pokok Lama', esc(rupiah(s.gajiLama)))}
</table>
<p class="dasar">( Atas dasar S.K.P terakhir tentang gaji/pangkat yang ditentukan )</p>
<table class="sub">${kolomA}
${sub('a.', 'Oleh Pejabat', 'Kepala Badan Pusat Statistik Kota Mojokerto')}
${sub('b.', 'Tanggal, Nomor', `${esc(tanggal2Digit(s.skpTanggal))}&nbsp; Nomor : <span class="ar">${esc(s.skpNomor)}</span>`)}
</table>
<table class="sub">${kolomC}
${sub('c.', 'Tanggal mulai berlakunya gaji tersebut', esc(tanggal1Digit(s.skpTmt)))}
${sub('', 'Masa kerja golongan pada tanggal tsb.', esc(mkLama(s.mkLamaBulan)))}
</table>

<p class="diberikan">Diberikan kenaikan gaji berkala hingga memperoleh &nbsp;:</p>
<table class="enam">${kolom9}
${baris('6.', 'Gaji Pokok Baru', esc(rupiah(s.gajiBaru)))}
${baris('7.', 'Berdasarkan Masa Kerja', esc(mkBaru(s.mkBaruBulan)))}
${baris('8.', 'Dalam Golongan', esc(s.golongan))}
${baris('9.', 'Mulai Tanggal', esc(tanggal2Digit(s.tmt)))}
</table>

<p class="penutup">Diharapkan&nbsp; agar sesuai dengan UU No 5 Tahun 2014 dan Peraturan Pemerintah Nomor 5 Tahun 2015 dan terakhir berdasarkan Peraturan Pemerintah Nomor 15 tahun 2019 dan PP No 5 Tahun 2024 kepada Pegawai Negeri tersebut dapat dibayarkan penghasilannya berdasarkan Gaji Pokok baru.</p>

<div class="ttd">
<p>Kepala BPS Kota Mojokerto,</p>
<div class="kotak${adaTtd ? ' ada' : ''}">${gambarTtd}</div>
<p class="nama">${esc(s.kepalaNama)}</p>
<p>NIP : ${esc(s.kepalaNip)}</p>
</div>

<div class="tembusan"><p class="jdl"><span>Tembusan</span> : disampaikan kepada Yth.</p>
<ol>${tembusan.map((t) => `<li>${esc(t)}</li>`).join('')}</ol></div>

</div></div></body></html>`;
}

// Cetak langsung: SK ditampilkan di bingkai tersembunyi lalu dialog cetak browser dibuka.
// Tanpa gambar tanda tangan, kolomnya dibiarkan kosong untuk tanda tangan basah.
export async function cetakSk(s: IsiSurat): Promise<void> {
  const bingkai = document.createElement('iframe');
  bingkai.setAttribute('aria-hidden', 'true');
  bingkai.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;visibility:hidden;';
  document.body.appendChild(bingkai);
  const doc = bingkai.contentDocument;
  const jendela = bingkai.contentWindow;
  if (!doc || !jendela) {
    bingkai.remove();
    throw new Error('Browser tidak bisa membuka dialog cetak.');
  }

  const logo = new URL('/templates/kop-bps.png', window.location.origin).href;
  doc.open();
  doc.write(htmlSurat(s, logo));
  doc.close();

  try {
    // Tunggu logo dan gambar tanda tangan selesai dimuat, supaya tidak tercetak kosong
    await Promise.all(
      Array.from(doc.images).map(
        (img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((ok) => {
                img.onload = () => ok();
                img.onerror = () => ok();
              })
      )
    );
    if (doc.fonts?.ready) await doc.fonts.ready;

    // Pengaman: kalau karena font di perangkat ini isi sedikit melebihi 1 halaman, dikecilkan tipis agar tetap 1 lembar.
    const isi = doc.getElementById('isi') as HTMLElement;
    const tinggiTersedia = (297 - 15 - 6) * (96 / 25.4); // px: isi boleh sampai 6 mm dari tepi bawah kertas
    const tinggiIsi = isi.getBoundingClientRect().height;
    if (tinggiIsi > tinggiTersedia) {
      const z = Math.max(0.85, tinggiTersedia / tinggiIsi - 0.003);
      (isi.style as CSSStyleDeclaration & { zoom: string }).zoom = String(z);
    }

    jendela.focus();
    jendela.print();
  } finally {
    setTimeout(() => bingkai.remove(), 60000);
  }
}
