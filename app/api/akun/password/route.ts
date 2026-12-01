import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getAdminFromRequest } from '@/lib/server-auth';
import { enkripsi, sandiSiap } from '@/lib/sandi';

export const runtime = 'nodejs';

// Admin yang sedang login mengatur password baru untuk akun admin lain (mis. yang lupa password).
// Password baru juga dicatat terenkripsi (lib/sandi.ts) supaya admin bisa melihatnya di halaman Akun admin.
export async function POST(req: Request) {
  const admin = await getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const userId = typeof body?.userId === 'string' ? body.userId : '';
  const password = typeof body?.password === 'string' ? body.password : '';

  if (!userId) return NextResponse.json({ error: 'Akun belum dipilih.' }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: 'Password minimal 6 karakter.' }, { status: 400 });

  if (!sandiSiap()) return NextResponse.json({ error: 'SANDI_KEY belum diisi di environment variables.' }, { status: 500 });

  const { data: target } = await supabaseAdmin.from('profiles').select('id').eq('id', userId).maybeSingle();
  if (!target) return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });

  const { error } = await supabaseAdmin.auth.admin.updateUserById(userId, { password });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { error: e2 } = await supabaseAdmin
    .from('akun_sandi')
    .upsert({ user_id: userId, sandi_terenkripsi: enkripsi(password), updated_at: new Date().toISOString() });
  if (e2) return NextResponse.json({ error: `Password diganti, tetapi gagal dicatat: ${e2.message}` }, { status: 500 });

  return NextResponse.json({ ok: true });
}
