'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Badge, Modal, btnGhost, btnPrimary } from '@/components/ui';
import PasswordInput from '@/components/PasswordInput';

type Akun = { id: string; full_name: string; username: string; email: string; status: string; created_at: string };

const nada = { pending: 'kuning', approved: 'hijau', rejected: 'merah', nonaktif: 'abu' } as const;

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

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">Akun admin</h1>
      <p className="text-sm text-slate-500">Akun yang baru mendaftar berstatus pending sampai disetujui di sini.</p>
      {galat && <p className="text-sm text-red-600">⚠️ {galat}</p>}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr>
              <th className="text-left p-3">Nama</th>
              <th className="text-left p-3">Username</th>
              <th className="text-left p-3">Email</th>
              <th className="text-left p-3">Password</th>
              <th className="text-left p-3">Status</th>
              <th className="p-3" />
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id} className="border-t border-slate-100">
                <td className="p-3">
                  <p className="font-semibold text-slate-800">{a.full_name}</p>
                </td>
                <td className="p-3 text-slate-700 font-mono text-xs">@{a.username}</td>
                <td className="p-3 text-slate-600">{a.email}</td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    {terlihat[a.id] === undefined ? (
                      <span className="font-mono text-xs text-slate-400 tracking-widest">••••••••</span>
                    ) : terlihat[a.id] ? (
                      <span className="font-mono text-xs font-semibold text-slate-800 select-all">{terlihat[a.id]}</span>
                    ) : (
                      <span className="text-xs text-slate-400">belum tercatat</span>
                    )}
                    <button
                      type="button"
                      onClick={() => lihatPassword(a)}
                      aria-label={terlihat[a.id] === undefined ? 'Lihat password' : 'Sembunyikan password'}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.8} stroke="currentColor" className="w-4 h-4">
                        {terlihat[a.id] === undefined ? (
                          <>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12c1.274 4.057 5.065 7 9.542 7 4.477 0 8.268-2.943 9.542-7-1.274-4.057-5.064-7-9.542-7-4.477 0-8.268 2.943-9.542 7Z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
                          </>
                        ) : (
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88" />
                        )}
                      </svg>
                    </button>
                  </div>
                </td>
                <td className="p-3"><Badge tone={nada[a.status as keyof typeof nada] ?? 'abu'}>{a.status}</Badge></td>
                <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                  {a.status !== 'approved' && (
                    <button className={btnGhost} onClick={() => ubah(a.id, 'approved')}>
                      {a.status === 'pending' ? 'Setujui' : 'Aktifkan'}
                    </button>
                  )}
                  {a.status === 'pending' && (
                    <button className={btnGhost} onClick={() => ubah(a.id, 'rejected')}>Tolak</button>
                  )}
                  {a.status === 'approved' && (
                    <button className={btnGhost} onClick={() => setGanti(a)}>Atur password</button>
                  )}
                  {a.status === 'approved' && a.id !== saya && (
                    <button className={btnGhost} onClick={() => ubah(a.id, 'nonaktif')}>Nonaktifkan</button>
                  )}
                </td>
              </tr>
            ))}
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
    </div>
  );
}
