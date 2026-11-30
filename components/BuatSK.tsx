'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Pegawai, formatTanggal, formatBulan } from '@/lib/kgb';
import {
  FormSk, KEPALA_BAWAAN, Kepala, Rancangan, SkKgb, angka, mkBaru, mkBaruBulan, mkBulan, mkLama, nomorLengkap,
  cetakSk, rancangSk, rupiah, siapkanTtd, susunPangkatJabatan, titikRibuan, unduhSk,
} from '@/lib/sk';
import { btnGhost, btnPrimary } from '@/components/ui';

const input =
  'w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--st-sky)] focus:border-transparent transition';

function Isian({ label, hint, children, className = '' }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-semibold text-slate-600 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-400 mt-1">{hint}</span>}
    </label>
  );
}

function Bagian({ judul, catatan, children }: { judul: string; catatan?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-bold text-slate-800">{judul}</h3>
        {catatan && <p className="text-xs text-slate-500 mt-0.5">{catatan}</p>}
      </div>
      {children}
    </section>
  );
}

export default function BuatSK({
  pegawai,
  onClose,
  onSaved,
}: {
  pegawai: Pegawai;
  onClose: () => void;
  onSaved: () => void;
}) {
  const tmt = pegawai.kgb_berikutnya!;
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState<string | null>(null);
  const [rancangan, setRancangan] = useState<Rancangan | null>(null);
  const [f, setF] = useState<FormSk | null>(null);
  const [kunciLama, setKunciLama] = useState(true); // data lama otomatis: terkunci sampai tombol Ubah ditekan
  const [simpan, setSimpan] = useState<null | 'unduh' | 'cetak'>(null);
  const [perbaruiJabatan, setPerbaruiJabatan] = useState(true);
  const [kepalaTersimpan, setKepalaTersimpan] = useState<Kepala>(KEPALA_BAWAAN);
  const [jadikanBawaan, setJadikanBawaan] = useState(true);
  // Tanda tangan digital: gambar milik kepala dengan NIP ttdNip. Hanya dipakai kalau NIP di form sama.
  const [ttd, setTtd] = useState<string | null>(null);
  const [ttdTersimpan, setTtdTersimpan] = useState<string | null>(null);
  const [ttdNip, setTtdNip] = useState('');
  const [pakaiTtd, setPakaiTtd] = useState(false);

  useEffect(() => {
    let batal = false;
    (async () => {
      const { data, error } = await supabase.from('sk_kgb').select('*').eq('pegawai_id', pegawai.id);
      if (batal) return;
      if (error) {
        setGalat(
          `Data SK tidak bisa dibaca: ${error.message}. Pastikan supabase/sk_kgb.sql sudah dijalankan di Supabase.`
        );
        setMemuat(false);
        return;
      }
      // Pengaturan penandatangan: kalau tabelnya belum ada, pakai bawaan
      let kepala = KEPALA_BAWAAN;
      const { data: png } = await supabase.from('sk_pengaturan').select('*').eq('id', 1).maybeSingle();
      if (png?.kepala_nama && png?.kepala_nip) kepala = { nama: png.kepala_nama, nip: png.kepala_nip };
      if (batal) return;
      setKepalaTersimpan(kepala);
      setTtd(png?.kepala_ttd ?? null);
      setTtdTersimpan(png?.kepala_ttd ?? null);
      setTtdNip(png?.kepala_nip ?? '');
      const r = rancangSk(pegawai, tmt, (data ?? []) as SkKgb[], kepala);
      setRancangan(r);
      setF(r.form);
      setKunciLama(r.dariSebelumnya);
      setMemuat(false);
    })();
    return () => {
      batal = true;
    };
  }, [pegawai, tmt]);

  const hitung = useMemo(() => {
    if (!f) return null;
    const lamaBulan = mkBulan(f.mkLamaTahun, f.mkLamaBulan);
    return {
      nomor: nomorLengkap(f),
      pangkatJabatan: susunPangkatJabatan(pegawai.jenis, f.golongan, f.jabatan),
      gajiLama: angka(f.gajiLama),
      gajiBaru: angka(f.gajiBaru),
      lamaBulan,
      baruBulan: mkBaruBulan(lamaBulan),
    };
  }, [f, pegawai.jenis]);

  if (memuat) return <p className="text-sm text-slate-500">Memuat data SK...</p>;
  if (!f || !rancangan || !hitung) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-700 bg-red-50 ring-1 ring-inset ring-red-200 rounded-xl px-4 py-3">{galat}</p>
        <button className={btnGhost} onClick={onClose}>Tutup</button>
      </div>
    );
  }

  const ubah = (k: keyof FormSk) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const ubahUang = (k: 'gajiLama' | 'gajiBaru') => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: titikRibuan(angka(e.target.value)) });
  const jabatanBerubah = f.jabatan.trim() !== (pegawai.jabatan ?? '').trim();
  const nipForm = f.kepalaNip.replace(/\s/g, '');
  const ttdAktif = !!ttd && ttdNip === nipForm; // gambar tanda tangan cocok dengan penandatangan di form
  const ttdBerubah = ttd !== ttdTersimpan;
  const kepalaBerubah = f.kepalaNama.trim() !== kepalaTersimpan.nama || f.kepalaNip.replace(/\s/g, '') !== kepalaTersimpan.nip;

  function periksa(): string | null {
    if (!f || !hitung) return 'Data belum siap.';
    if (!f.urut.trim()) return 'Nomor SK belum diisi.';
    if (!f.tanggalSurat) return 'Tanggal surat belum diisi.';
    if (!f.golongan.trim()) return 'Golongan belum diisi.';
    if (hitung.gajiLama <= 0) return 'Gaji pokok lama belum diisi.';
    if (hitung.gajiBaru <= 0) return 'Gaji pokok baru belum diisi.';
    if (hitung.gajiBaru < hitung.gajiLama) return 'Gaji pokok baru lebih kecil dari gaji pokok lama. Periksa lagi angkanya.';
    if (!f.mkLamaTahun.trim()) return 'Masa kerja lama (tahun) belum diisi.';
    if (!f.skpTanggal || !f.skpNomor.trim() || !f.skpTmt) return 'Data S.K.P terakhir (tanggal, nomor, mulai berlaku) belum lengkap.';
    if (!f.kepalaNama.trim()) return 'Nama penandatangan belum diisi.';
    if (!/^\d{18}$/.test(f.kepalaNip.replace(/\s/g, ''))) return 'NIP penandatangan harus 18 angka.';
    return null;
  }

  async function simpanLalu(mode: 'unduh' | 'cetak') {
    if (!f || !hitung) return;
    const pesan = periksa();
    if (pesan) return setGalat(pesan);
    setGalat(null);
    setSimpan(mode);
    try {
      const { error } = await supabase.from('sk_kgb').upsert(
        {
          pegawai_id: pegawai.id,
          tmt_baru: tmt,
          nomor_sk: hitung.nomor,
          tanggal_surat: f.tanggalSurat,
          jabatan: f.jabatan.trim() || null,
          golongan: f.golongan.trim(),
          pangkat_jabatan: hitung.pangkatJabatan,
          gaji_lama: hitung.gajiLama,
          gaji_baru: hitung.gajiBaru,
          mk_lama_bulan: hitung.lamaBulan,
          mk_baru_bulan: hitung.baruBulan,
          skp_tanggal: f.skpTanggal,
          skp_nomor: f.skpNomor.trim(),
          skp_tmt: f.skpTmt,
          kepala_nama: f.kepalaNama.trim(),
          kepala_nip: f.kepalaNip.replace(/\s/g, ''),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'pegawai_id,tmt_baru' }
      );
      if (error) throw new Error(`Gagal menyimpan: ${error.message}`);

      if ((kepalaBerubah || ttdBerubah) && jadikanBawaan) {
        const { error: e3 } = await supabase.from('sk_pengaturan').upsert({
          id: 1,
          kepala_nama: f.kepalaNama.trim(),
          kepala_nip: f.kepalaNip.replace(/\s/g, ''),
          kepala_ttd: ttdAktif ? ttd : null,
          updated_at: new Date().toISOString(),
        });
        if (e3) throw new Error(`SK tersimpan, tetapi pengaturan penandatangan gagal disimpan: ${e3.message}`);
      }

      if (jabatanBerubah && perbaruiJabatan) {
        const { error: e2 } = await supabase.from('pegawai').update({ jabatan: f.jabatan.trim() || null }).eq('id', pegawai.id);
        if (e2) throw new Error(`SK tersimpan, tetapi jabatan pegawai gagal diperbarui: ${e2.message}`);
      }

      const isi = {
        nomor: hitung.nomor,
        tanggalSurat: f.tanggalSurat,
        tmt,
        pegawai,
        pangkatJabatan: hitung.pangkatJabatan,
        golongan: f.golongan.trim(),
        gajiLama: hitung.gajiLama,
        gajiBaru: hitung.gajiBaru,
        mkLamaBulan: hitung.lamaBulan,
        mkBaruBulan: hitung.baruBulan,
        skpTanggal: f.skpTanggal,
        skpNomor: f.skpNomor.trim(),
        skpTmt: f.skpTmt,
        kepalaNama: f.kepalaNama.trim(),
        kepalaNip: f.kepalaNip.replace(/\s/g, ''),
        ttd: pakaiTtd && ttdAktif ? ttd : null,
      };
      let catatan: string | null = null;
      if (mode === 'cetak') {
        try {
          await cetakSk(isi);
        } catch {
          // Cetak langsung gagal: SK sudah tersimpan, jadi unduh saja agar bisa dicetak dari Word
          await unduhSk(isi);
          catatan = 'Cetak langsung gagal, jadi file Word diunduh. Buka file itu lalu cetak dari Word (Ctrl+P).';
        }
      } else {
        await unduhSk(isi);
      }
      if (catatan) window.alert(catatan);
      onSaved();
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Terjadi kesalahan.');
    } finally {
      setSimpan(null);
    }
  }

  const terkunci = rancangan.dariSebelumnya && kunciLama;

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-slate-50 ring-1 ring-inset ring-slate-200 px-4 py-3">
        <p className="font-semibold text-slate-900">{pegawai.nama}</p>
        <p className="text-xs text-slate-500 font-mono tabular-nums">{pegawai.nip}</p>
        <p className="text-xs text-slate-600 mt-1">
          KGB berlaku <b>{formatTanggal(tmt)}</b> (bulan {formatBulan(tmt)})
        </p>
      </div>

      {pegawai.jenis === 'p3k' && (
        <p className="text-xs text-amber-800 bg-amber-50 ring-1 ring-inset ring-amber-200 rounded-xl px-4 py-3">
          Template ini dasar hukumnya untuk PNS (UU 5/2014, PP 15/2019, PP 5/2024). Untuk P3K, periksa dulu apakah isinya sesuai
          sebelum dipakai.
        </p>
      )}

      {rancangan.sudahAda && (
        <p className="text-xs text-sky-800 bg-sky-50 ring-1 ring-inset ring-sky-200 rounded-xl px-4 py-3">
          SK untuk KGB ini sudah pernah dibuat. Datanya dimuat kembali, silakan ubah lalu unduh ulang.
        </p>
      )}

      <Bagian judul="1. Surat">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Isian label="Nomor SK (nomor urut)" hint={`Hasil: ${hitung.nomor || '-'}`}>
            <input className={input} inputMode="numeric" placeholder="mis. 8" value={f.urut} onChange={ubah('urut')} autoFocus />
          </Isian>
          <Isian label="Lanjutan nomor" hint="Kode klasifikasi bisa berganti tiap tahun">
            <input className={input} value={f.sufiks} onChange={ubah('sufiks')} />
          </Isian>
          <Isian label="Tanggal surat">
            <input className={input} type="date" value={f.tanggalSurat} onChange={ubah('tanggalSurat')} />
          </Isian>
        </div>
      </Bagian>

      <Bagian judul="2. Pegawai" catatan="Kalau jabatan berubah, ganti di sini.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Isian label="Jabatan">
            <input className={input} value={f.jabatan} onChange={ubah('jabatan')} />
          </Isian>
          <Isian label="Golongan" hint={pegawai.jenis === 'pns' ? 'mis. IV/a' : undefined}>
            <input className={input} value={f.golongan} onChange={ubah('golongan')} />
          </Isian>
        </div>
        <p className="text-xs text-slate-500">
          Tercetak di butir 3: <b className="text-slate-700">{hitung.pangkatJabatan}</b>
        </p>
        {jabatanBerubah && (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={perbaruiJabatan} onChange={(e) => setPerbaruiJabatan(e.target.checked)} />
            Perbarui juga jabatan di data pegawai
          </label>
        )}
      </Bagian>

      <Bagian
        judul="3. Data lama (SK terakhir)"
        catatan={
          rancangan.dariSebelumnya ? (
            <>Diambil otomatis dari SK sebelumnya, tidak perlu diisi lagi.</>
          ) : rancangan.sudahAda ? undefined : (
            <>Belum ada SK tersimpan untuk pegawai ini, jadi diisi sekali saja. Berikutnya otomatis.</>
          )
        }
      >
        {terkunci ? (
          <div className="rounded-xl ring-1 ring-inset ring-slate-200 divide-y divide-slate-100 text-sm">
            {[
              ['Gaji pokok lama', rupiah(hitung.gajiLama)],
              ['Masa kerja golongan', mkLama(hitung.lamaBulan)],
              ['S.K.P terakhir', `${formatTanggal(f.skpTanggal)}, Nomor ${f.skpNomor}`],
              ['Mulai berlaku', formatTanggal(f.skpTmt)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-4 py-2.5">
                <span className="text-slate-500">{k}</span>
                <span className="font-semibold text-slate-800 text-right">{v}</span>
              </div>
            ))}
            <div className="px-4 py-2.5 text-right">
              <button type="button" className="text-xs font-semibold text-[var(--st-link)] hover:underline" onClick={() => setKunciLama(false)}>
                Ubah data lama
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Isian label="Gaji pokok lama (Rp)">
              <input className={input} inputMode="numeric" placeholder="5.235.000" value={f.gajiLama} onChange={ubahUang('gajiLama')} />
            </Isian>
            <div className="grid grid-cols-2 gap-3">
              <Isian label="Masa kerja (tahun)">
                <input className={input} inputMode="numeric" value={f.mkLamaTahun} onChange={ubah('mkLamaTahun')} />
              </Isian>
              <Isian label="Masa kerja (bulan)">
                <input className={input} inputMode="numeric" value={f.mkLamaBulan} onChange={ubah('mkLamaBulan')} />
              </Isian>
            </div>
            <Isian label="Tanggal S.K.P terakhir">
              <input className={input} type="date" value={f.skpTanggal} onChange={ubah('skpTanggal')} />
            </Isian>
            <Isian label="Nomor S.K.P terakhir">
              <input className={input} placeholder="005/3576/KP.600/TAHUN 2024" value={f.skpNomor} onChange={ubah('skpNomor')} />
            </Isian>
            <Isian label="Mulai berlaku gaji tersebut" hint="Masa kerja di atas adalah per tanggal ini">
              <input className={input} type="date" value={f.skpTmt} onChange={ubah('skpTmt')} />
            </Isian>
          </div>
        )}
      </Bagian>

      <Bagian judul="4. Gaji baru">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Isian label="Gaji pokok baru (Rp)" hint="Lihat tabel gaji PP 5/2024 sesuai golongan dan masa kerja">
            <input className={input} inputMode="numeric" placeholder="5.399.900" value={f.gajiBaru} onChange={ubahUang('gajiBaru')} />
          </Isian>
        </div>
        <div className="rounded-xl bg-emerald-50 ring-1 ring-inset ring-emerald-200 px-4 py-3 text-sm text-emerald-900 space-y-0.5">
          <p>
            Berdasarkan masa kerja: <b>{mkBaru(hitung.baruBulan)}</b> <span className="text-emerald-700">(otomatis, masa kerja lama + 2 tahun)</span>
          </p>
          <p>
            Mulai tanggal: <b>{formatTanggal(tmt)}</b>
          </p>
        </div>
      </Bagian>

      <Bagian judul="5. Penandatangan" catatan="Kepala BPS yang menandatangani. Kalau kepala berganti, ubah di sini.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Isian label="Nama (beserta gelar)">
            <input className={input} value={f.kepalaNama} onChange={ubah('kepalaNama')} />
          </Isian>
          <Isian label="NIP" hint="18 angka">
            <input className={input} inputMode="numeric" value={f.kepalaNip} onChange={ubah('kepalaNip')} />
          </Isian>
        </div>
        <div className="rounded-xl ring-1 ring-inset ring-slate-200 px-4 py-3 space-y-2.5">
          <p className="text-xs font-semibold text-slate-600">Tanda tangan digital (opsional)</p>
          {ttdAktif ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ttd!} alt="Tanda tangan" className="h-12 max-w-[10rem] object-contain bg-white ring-1 ring-slate-200 rounded-lg px-2" />
              <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => { setTtd(null); setPakaiTtd(false); }}>
                Hapus
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              {ttd ? 'Gambar tanda tangan yang tersimpan milik NIP lain. Unggah ulang untuk penandatangan ini.' : 'Belum ada gambar tanda tangan.'}
            </p>
          )}
          <input
            type="file"
            accept="image/png,image/jpeg"
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
            onChange={async (e) => {
              const berkas = e.target.files?.[0];
              e.target.value = '';
              if (!berkas) return;
              try {
                setGalat(null);
                setTtd(await siapkanTtd(berkas));
                setTtdNip(nipForm);
                setPakaiTtd(true);
              } catch (err) {
                setGalat(err instanceof Error ? err.message : 'Gambar tidak bisa diproses.');
              }
            }}
          />
          <label className={`flex items-center gap-2 text-xs ${ttdAktif ? 'text-slate-700' : 'text-slate-400'}`}>
            <input type="checkbox" checked={pakaiTtd && ttdAktif} disabled={!ttdAktif} onChange={(e) => setPakaiTtd(e.target.checked)} />
            Bubuhkan tanda tangan digital pada SK ini (unduh dan cetak)
          </label>
          <p className="text-[11px] text-slate-400">
            Ini gambar tanda tangan, bukan tanda tangan elektronik tersertifikasi. Pastikan kantor menerimanya. Latar putih gambar dihapus otomatis.
          </p>
        </div>
        {(kepalaBerubah || ttdBerubah) && (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={jadikanBawaan} onChange={(e) => setJadikanBawaan(e.target.checked)} />
            Jadikan bawaan untuk SK berikutnya (nama, NIP, dan gambar tanda tangan)
          </label>
        )}
        <p className="text-[11px] text-slate-400">
          Tulisan jabatan ("Kepala BPS Kota Mojokerto") di template tidak berubah. Untuk Plt. atau perubahan jabatan, edit template Word-nya.
        </p>
      </Bagian>

      {galat && <p className="text-sm text-red-700 bg-red-50 ring-1 ring-inset ring-red-200 rounded-xl px-4 py-3">{galat}</p>}

      <p className="text-[11px] text-slate-400 text-right -mb-3">Tanpa tanda tangan digital, kolomnya kosong untuk tanda tangan basah.</p>
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <button type="button" className={btnGhost} onClick={onClose} disabled={!!simpan}>
          Batal
        </button>
        <button type="button" className={btnGhost} onClick={() => simpanLalu('unduh')} disabled={!!simpan}>
          {simpan === 'unduh' ? 'Menyimpan...' : 'Simpan & unduh (.docx)'}
        </button>
        <button type="button" className={btnPrimary} onClick={() => simpanLalu('cetak')} disabled={!!simpan}>
          {simpan === 'cetak' ? 'Menyiapkan...' : 'Simpan & cetak'}
        </button>
      </div>
    </div>
  );
}
