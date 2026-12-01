import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { getAdminFromRequest } from '@/lib/server-auth';
import { dekripsi, sandiSiap } from '@/lib/sandi';

export const runtime = 'nodejs';

// Admin (approved) melihat password tercatat milik satu akun.
export async function POST(req: Request) {
  const admin = await getAdminFromRequest(req);
  if (!admin) return NextResponse.json({ error: 'Tidak diizinkan' }, { status: 401 });
  if (!sandiSiap()) return NextResponse.json({ error: 'SANDI_KEY belum diisi.' }, { status: 500 });

  const body = await req.json().catch(() => null);
  const userId = typeof body?.userId === 'string' ? body.userId : '';
  if (!userId) return NextResponse.json({ error: 'Akun belum dipilih.' }, { status: 400 });

  const { data } = await supabaseAdmin.from('akun_sandi').select('sandi_terenkripsi').eq('user_id', userId).maybeSingle();
  if (!data) return NextResponse.json({ password: null });

  try {
    return NextResponse.json({ password: dekripsi(data.sandi_terenkripsi) });
  } catch {
    return NextResponse.json({ error: 'Catatan tidak bisa dibuka (kunci berbeda?).' }, { status: 500 });
  }
}
