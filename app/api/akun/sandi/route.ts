import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { enkripsi, sandiSiap } from '@/lib/sandi';

export const runtime = 'nodejs';

// Mencatat password milik akun yang sedang login (dipanggil setelah login dan setelah reset password).
export async function POST(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });

  if (!sandiSiap()) return NextResponse.json({ error: 'SANDI_KEY belum diisi.' }, { status: 500 });

  const body = await req.json().catch(() => null);
  const password = typeof body?.password === 'string' ? body.password : '';
  if (!password) return NextResponse.json({ error: 'Password kosong.' }, { status: 400 });

  const { error: e } = await supabaseAdmin
    .from('akun_sandi')
    .upsert({ user_id: data.user.id, sandi_terenkripsi: enkripsi(password), updated_at: new Date().toISOString() });
  if (e) return NextResponse.json({ error: e.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
