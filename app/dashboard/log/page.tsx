'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { formatTanggal } from '@/lib/kgb';
import { LABEL_AKSI, LogAktivitas } from '@/lib/log';
import { Avatar, Badge, IKON, Icon, btnGhost } from '@/components/ui';

const PER_HALAMAN = 20;

const waktu = (ts: string) =>
  new Date(ts).toLocaleString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta',
  }) + ' WIB';

type Saring = 'semua' | 'buat_sk' | 'selesai';

export default function LogPage() {
  const [rows, setRows] = useState<LogAktivitas[]>([]);
  const [total, setTotal] = useState(0);
  const [memuat, setMemuat] = useState(true);
  const [galat, setGalat] = useState('');
  const [saring, setSaring] = useState<Saring>('semua');
  const [cari, setCari] = useState('');
  const [kata, setKata] = useState('');
  const [halaman, setHalaman] = useState(1);

  // Tunda pencarian 300 ms supaya tidak query tiap ketikan
  useEffect(() => {
    const t = setTimeout(() => setKata(cari.trim()), 300);
    return () => clearTimeout(t);
  }, [cari]);

  useEffect(() => setHalaman(1), [saring, kata]);

  useEffect(() => {
    let batal = false;
    (async () => {
      setMemuat(true);
      let q = supabase.from('log_aktivitas').select('*', { count: 'exact' }).order('created_at', { ascending: false });
      if (saring !== 'semua') q = q.eq('aksi', saring);
      if (kata) {
        const aman = kata.replace(/[%,()]/g, ' ');
        q = q.or(`pegawai_nama.ilike.%${aman}%,pegawai_nip.ilike.%${aman}%,user_nama.ilike.%${aman}%`);
      }
      const dari = (halaman - 1) * PER_HALAMAN;
      const { data, error, count } = await q.range(dari, dari + PER_HALAMAN - 1);
      if (batal) return;
      if (error) setGalat(error.message);
      else {
        setGalat('');
        setRows(data as LogAktivitas[]);
        setTotal(count ?? 0);
      }
      setMemuat(false);
    })();
    return () => {
      batal = true;
    };
  }, [saring, kata, halaman]);

  const totalHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Log aktivitas</h1>
        <p className="text-sm text-slate-500 mt-0.5">Riwayat siapa yang membuat SK dan menandai KGB selesai. Log dihapus otomatis setelah 2 bulan dan tidak bisa diubah dari aplikasi.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <Icon d={IKON.cari} className="w-[18px] h-[18px]" />
          </span>
          <input
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--st-sky)] focus:border-transparent transition"
            placeholder="Cari pegawai, NIP, atau admin"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Saring aksi">
          {([['semua', 'Semua'], ['buat_sk', 'Buat SK'], ['selesai', 'Selesai']] as const).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSaring(k)}
              aria-pressed={saring === k}
              className={`text-sm font-semibold px-3.5 py-2 rounded-full ring-1 ring-inset transition ${
                saring === k ? 'bg-[var(--st-accent)] text-white ring-transparent' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {galat && (
        <p className="text-sm text-red-700 bg-red-50 ring-1 ring-inset ring-red-200 rounded-xl px-4 py-3">
          Log tidak bisa dibaca: {galat}. Pastikan supabase/log_aktivitas.sql sudah dijalankan di Supabase.
        </p>
      )}

      <div className="bg-white rounded-2xl ring-1 ring-slate-200/80 shadow-sm shadow-slate-900/[0.03]">
        {memuat && <p className="px-5 py-8 text-sm text-slate-500">Memuat...</p>}

        {!memuat && !galat && rows.length === 0 && (
          <div className="py-14 px-6 text-center">
            <span className="mx-auto w-12 h-12 rounded-full bg-slate-100 text-slate-400 grid place-items-center">
              <Icon d={IKON.log} className="w-6 h-6" />
            </span>
            <p className="mt-3 font-semibold text-slate-700">{kata || saring !== 'semua' ? 'Tidak ada log yang cocok' : 'Belum ada aktivitas tercatat'}</p>
            <p className="text-sm text-slate-500">Log muncul setelah ada SK yang dibuat atau KGB yang ditandai selesai.</p>
          </div>
        )}

        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li
              key={r.id}
              className={`flex flex-wrap items-start gap-x-4 gap-y-2 pl-4 pr-5 py-4 border-l-4 ${
                r.aksi === 'selesai' ? 'border-l-emerald-400' : 'border-l-sky-400'
              }`}
            >
              <Avatar nama={r.pegawai_nama} />
              <div className="min-w-0 flex-1 basis-60">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={r.aksi === 'selesai' ? 'hijau' : 'biru'}>{LABEL_AKSI[r.aksi]}</Badge>
                  <span className="font-semibold text-slate-900">{r.pegawai_nama}</span>
                </div>
                <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">{r.pegawai_nip}</p>
                <p className="text-sm text-slate-600 mt-1">
                  {r.tanggal_kgb && <>KGB {formatTanggal(r.tanggal_kgb)}</>}
                  {r.keterangan && <>{r.tanggal_kgb ? ' · ' : ''}{r.keterangan}</>}
                </p>
              </div>
              <div className="text-right text-sm sm:ml-auto">
                <p className="font-semibold text-slate-800">{r.user_nama}</p>
                <p className="text-xs text-slate-500">{waktu(r.created_at)}</p>
              </div>
            </li>
          ))}
        </ul>

        {!galat && total > 0 && (
          <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-slate-100 text-sm text-slate-500">
            <span>{total} catatan</span>
            <div className="flex items-center gap-2">
              <button className={btnGhost} disabled={halaman <= 1} onClick={() => setHalaman(halaman - 1)}>Sebelumnya</button>
              <span className="tabular-nums">{halaman} / {totalHalaman}</span>
              <button className={btnGhost} disabled={halaman >= totalHalaman} onClick={() => setHalaman(halaman + 1)}>Berikutnya</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
