import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getAdminFromRequest } from '@/lib/server-auth';

export const runtime = 'nodejs';

// Menghapus akun admin yang sudah nonaktif atau ditolak. Akun aktif tidak bisa dihapus lewat sini.
export async function POST(req: Request) {
  const admin = await getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const userId = typeof body?.userId === 'string' ? body.userId : '';
  if (!userId) return NextResponse.json({ error: 'Akun belum dipilih.' }, { status: 400 });
  if (userId === admin.id) return NextResponse.json({ error: 'Akun Anda sendiri tidak bisa dihapus.' }, { status: 400 });

  const { data: target } = await supabaseAdmin.from('profiles').select('id, status').eq('id', userId).maybeSingle();
  if (!target) return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
  if (target.status !== 'nonaktif' && target.status !== 'rejected') {
    return NextResponse.json({ error: 'Nonaktifkan akun dulu sebelum menghapus.' }, { status: 400 });
  }

  // Data turunan milik akun ini (langganan notifikasi dan catatan password)
  await supabaseAdmin.from('push_subscriptions').delete().eq('user_id', userId);
  await supabaseAdmin.from('akun_sandi').delete().eq('user_id', userId);

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  // Kalau profil tidak ikut terhapus otomatis, hapus sendiri
  await supabaseAdmin.from('profiles').delete().eq('id', userId);

  return NextResponse.json({ ok: true });
}
