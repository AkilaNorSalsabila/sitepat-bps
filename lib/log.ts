// Pencatatan log aktivitas (tabel log_aktivitas, lihat supabase/log_aktivitas.sql).
import { supabase } from './supabase';

export type AksiLog = 'buat_sk' | 'selesai';

export type LogAktivitas = {
  id: number;
  created_at: string;
  user_id: string;
  user_nama: string;
  aksi: AksiLog;
  pegawai_id: string | null;
  pegawai_nama: string;
  pegawai_nip: string;
  tanggal_kgb: string | null;
  keterangan: string | null;
};

export const LABEL_AKSI: Record<AksiLog, string> = {
  buat_sk: 'Membuat SK',
  selesai: 'Menandai selesai',
};

// Gagal mencatat log tidak boleh membatalkan pekerjaan utama (SK/selesai sudah berhasil),
// jadi galatnya hanya dikembalikan sebagai teks, tidak dilempar.
export async function catatLog(data: {
  aksi: AksiLog;
  pegawai: { id: string; nama: string; nip: string };
  tanggalKgb: string | null;
  keterangan?: string;
}): Promise<string | null> {
  try {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return 'Belum login.';
    const { data: prof } = await supabase.from('profiles').select('full_name').eq('id', u.user.id).maybeSingle();

    const { error } = await supabase.from('log_aktivitas').insert({
      user_id: u.user.id,
      user_nama: prof?.full_name || u.user.email || 'Admin',
      aksi: data.aksi,
      pegawai_id: data.pegawai.id,
      pegawai_nama: data.pegawai.nama,
      pegawai_nip: data.pegawai.nip,
      tanggal_kgb: data.tanggalKgb,
      keterangan: data.keterangan ?? null,
    });
    if (error) {
      console.warn('Log aktivitas gagal disimpan:', error.message);
      return error.message;
    }
    return null;
  } catch (e) {
    console.warn('Log aktivitas gagal disimpan:', e);
    return e instanceof Error ? e.message : 'Gagal mencatat log.';
  }
}
