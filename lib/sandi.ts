import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

// Catatan password admin disimpan terenkripsi (AES-256-GCM) dengan kunci rahasia di server (SANDI_KEY),
// bukan di-hash, supaya admin bisa melihatnya lagi. Hanya kode server yang bisa membuka.
// Buat kunci: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
export const sandiSiap = () => /^[0-9a-f]{64}$/i.test(process.env.SANDI_KEY ?? '');

function kunci(): Buffer {
  if (!sandiSiap()) throw new Error('SANDI_KEY belum diisi di environment variables (64 karakter hex).');
  return Buffer.from(process.env.SANDI_KEY as string, 'hex');
}

export function enkripsi(teks: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', kunci(), iv);
  const isi = Buffer.concat([c.update(teks, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), isi].map((b) => b.toString('base64')).join('.');
}

export function dekripsi(data: string): string {
  const [iv, tag, isi] = data.split('.').map((b) => Buffer.from(b, 'base64'));
  const d = createDecipheriv('aes-256-gcm', kunci(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(isi), d.final()]).toString('utf8');
}
