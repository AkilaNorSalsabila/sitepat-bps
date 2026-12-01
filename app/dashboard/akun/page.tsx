'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Badge, ConfirmDialog, Modal, btnGhost, btnPrimary } from '@/components/ui';
import PasswordInput from '@/components/PasswordInput';

type Akun = { id: string; full_name: string; username: string; email: string; status: string; created_at: string };

const nada = { pending: 'kuning', approved: 'hijau', rejected: 'merah', nonaktif: 'abu' } as const;
const urutanStatus: Record<string, number> = { pending: 0, approved: 1, nonaktif: 2, rejected: 3 };
const tombol = 'inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-lg border transition';
const btnKecil = `${tombol} border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const btnBiru = `${tombol} border-transparent bg-[var(--st-accent)] text-white hover:bg-[var(--st-accent-hover)]`;
const btnBahaya = `${tombol} border-red-200 bg-white text-red-600 hover:bg-red-50`;

function IkonMata({ tutup }: { tutup: boolean }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4" aria-hidden="true">
      {tutup ? (
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
      ) : (
        <>
          <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12c1.274 4.057 5.065 7 9.542 7 4.477 0 8.268-2.943 9.542-7-1.274-4.057-5.064-7-9.542-7-4.477 0-8.268 2.943-9.542 7Z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
        </>
      )}
    </svg>
  );
}

export default function AkunPage() {
  const [rows, setRows] = useState<Akun[]>([]);
  const [saya, setSaya] = useState('');
  const [galat, setGalat] = useState('');
  const [tick, setTick] = useState(0);
  const [ganti, setGanti] = useState<Akun | null>(null);
  const [pwBaru, setPwBaru] = useState('');
  const [proses, setProses] = useState(false);
  const [pesanGanti, setPesanGanti] = useState('');
  const [berhasil, setBerhasil] = useState('');
  // id akun -> password tercatat (string), '' kalau belum ada catatan. Tidak ada di sini = disembunyikan.
  const [terlihat, setTerlihat] = useState<Record<string, string>>({});
  const [hapus, setHapus] = useState<Akun | null>(null);
  const [menghapus, setMenghapus] = useState(false);
  const [galatHapus, setGalatHapus] = useState('');

  useEffect(() => {
    let batal = false;
    const muat = async () => {
      const { data: u } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, username, email, status, created_at')
        .order('created_at', { ascending: false });
      if (batal) return;
      setSaya(u.user?.id ?? '');
      if (error) setGalat(error.message);
      else setRows(data as Akun[]);
    };
    muat();
    return () => {
      batal = true;
    };
  }, [tick]);

  const ubah = async (id: string, status: string) => {
    const { error } = await supabase.from('profiles').update({ status }).eq('id', id);
    if (error) setGalat(error.message);
    else setTick((t) => t + 1);
  };

  const sembunyikan = (id: string) =>
    setTerlihat((t) => {
      const baru = { ...t };
      delete baru[id];
      return baru;
    });

  const lihatPassword = async (a: Akun) => {
    if (terlihat[a.id] !== undefined) return sembunyikan(a.id);
    setGalat('');
    const { data } = await supabase.auth.getSession();
    const res = await fetch('/api/akun/sandi/lihat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
      body: JSON.stringify({ userId: a.id }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setGalat(j.error ?? 'Gagal membuka catatan password.');
    setTerlihat((t) => ({ ...t, [a.id]: j.password ?? '' }));
  };

  const hapusAkun = async () => {
    if (!hapus) return;
    setMenghapus(true);
    setGalatHapus('');
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/akun/hapus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ userId: hapus.id }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? 'Gagal menghapus akun.');
      setHapus(null);
      setTick((t) => t + 1);
    } catch (err) {
      setGalatHapus(err instanceof Error ? err.message : 'Gagal menghapus akun.');
    } finally {
      setMenghapus(false);
    }
  };

  const tutupGanti = () => {
    setGanti(null);
    setPwBaru('');
    setPesanGanti('');
    setBerhasil('');
  };

  // Huruf dan angka yang mudah dibaca (tanpa 0/O, 1/l/I)
  const buatOtomatis = () => {
    const h = 'abcdefghjkmnpqrstuvwxyz23456789';
    const acak = crypto.getRandomValues(new Uint32Array(8));
    setPwBaru(Array.from(acak, (n) => h[n % h.length]).join(''));
  };

  const simpanPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ganti) return;
    setPesanGanti('');
    if (pwBaru.length < 6) return setPesanGanti('Password minimal 6 karakter.');
    setProses(true);
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/akun/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ userId: ganti.id, password: pwBaru }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error ?? 'Gagal mengganti password.');
      setBerhasil(pwBaru);
      sembunyikan(ganti.id);
    } catch (err) {
      setPesanGanti(err instanceof Error ? err.message : 'Gagal mengganti password.');
    } finally {
      setProses(false);
    }
  };

  const daftar = [...rows].sort((x, y) => (urutanStatus[x.status] ?? 9) - (urutanStatus[y.status] ?? 9));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Akun admin</h1>
        <p className="text-sm text-slate-500 mt-1">Akun yang baru mendaftar berstatus pending sampai disetujui di sini.</p>
      </div>

      {galat && <p className="text-sm text-red-600 bg-red-50 ring-1 ring-inset ring-red-200 rounded-xl px-4 py-3">⚠️ {galat}</p>}

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-slate-500">
            <tr>
              <th className="text-left px-4 py-3">Akun</th>
              <th className="text-left px-4 py-3">Password</th>
              <th className="text-left px-4 py-3">Status</th>
              <th className="text-left px-4 py-3">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {daftar.map((a) => {
              const nilai = terlihat[a.id]; // undefined = disembunyikan, '' = belum tercatat
              const aktif = a.status === 'approved';
              return (
                <tr key={a.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">
                      {a.full_name}
                      {a.id === saya && <span className="ml-1.5 text-xs font-medium text-slate-400">(Anda)</span>}
                    </p>
                    <p className="text-xs text-slate-500 font-mono">@{a.username}</p>
                    <p className="text-xs text-slate-500 break-all">{a.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-slate-900 break-all">
                        {nilai === undefined ? (
                          <span className="text-slate-400 tracking-widest">••••••••</span>
                        ) : nilai ? (
                          <b className="select-all">{nilai}</b>
                        ) : (
                          <span className="font-sans text-xs text-slate-400">belum tercatat</span>
                        )}
                      </span>
                      <button type="button" className={btnKecil} onClick={() => lihatPassword(a)}>
                        <IkonMata tutup={nilai !== undefined} />
                        {nilai === undefined ? 'Lihat' : 'Tutup'}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={nada[a.status as keyof typeof nada] ?? 'abu'}>{a.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {a.status === 'pending' && (
                        <>
                          <button className={btnBiru} onClick={() => ubah(a.id, 'approved')}>Setujui</button>
                          <button className={btnBahaya} onClick={() => ubah(a.id, 'rejected')}>Tolak</button>
                        </>
                      )}
                      {aktif && <button className={btnKecil} onClick={() => setGanti(a)}>Atur password</button>}
                      {aktif && a.id !== saya && (
                        <button className={btnBahaya} onClick={() => ubah(a.id, 'nonaktif')}>Nonaktifkan</button>
                      )}
                      {(a.status === 'nonaktif' || a.status === 'rejected') && (
                        <>
                          <button className={btnKecil} onClick={() => ubah(a.id, 'approved')}>Aktifkan</button>
                          <button className={btnBahaya} onClick={() => { setGalatHapus(''); setHapus(a); }}>Hapus akun</button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {ganti && (
        <Modal title={`Atur password @${ganti.username}`} onClose={tutupGanti}>
          {berhasil ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600">
                Password <b>{ganti.full_name}</b> (@{ganti.username}) sudah diganti. Sampaikan password ini ke yang bersangkutan:
              </p>
              <p className="text-center text-2xl font-mono font-bold tracking-wider text-slate-900 bg-slate-50 ring-1 ring-inset ring-slate-200 rounded-xl py-4 select-all">
                {berhasil}
              </p>
              <p className="text-xs text-slate-500">
                Password ini tercatat dan bisa dilihat lagi di kolom Password.
              </p>
              <div className="flex justify-end">
                <button className={btnPrimary} onClick={tutupGanti}>Selesai</button>
              </div>
            </div>
          ) : (
            <form onSubmit={simpanPassword} className="space-y-4">
              <p className="text-sm text-slate-600">
                Buat password baru untuk <b>{ganti.full_name}</b>. Password lamanya langsung tidak berlaku.
              </p>
              <PasswordInput id="pw-baru" label="Password baru" value={pwBaru} onChange={setPwBaru} autoComplete="new-password" disabled={proses} placeholder="minimal 6 karakter" />
              <button type="button" className="text-xs font-semibold text-[var(--st-link)] hover:underline" onClick={buatOtomatis}>
                Buat otomatis
              </button>
              {pesanGanti && <p className="text-sm text-red-600">⚠️ {pesanGanti}</p>}
              <div className="flex justify-end gap-2">
                <button type="button" className={btnGhost} onClick={tutupGanti} disabled={proses}>Batal</button>
                <button type="submit" className={btnPrimary} disabled={proses}>{proses ? 'Menyimpan...' : 'Simpan password'}</button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {hapus && (
        <ConfirmDialog
          judul="Hapus akun ini?"
          pesan={
            <>
              Akun <b>{hapus.full_name}</b> (@{hapus.username}) akan dihapus permanen dan tidak bisa dikembalikan. Orangnya harus mendaftar ulang kalau ingin masuk lagi.
            </>
          }
          labelYa="Ya, hapus"
          bahaya
          sedang={menghapus}
          galat={galatHapus}
          onYa={hapusAkun}
          onBatal={() => setHapus(null)}
        />
      )}
    </div>
  );
}
