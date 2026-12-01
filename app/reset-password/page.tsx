"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { AuthShell, AuthAlert, SubmitButton } from "@/components/AuthShell";
import PasswordInput from "@/components/PasswordInput";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [siap, setSiap] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState("");
  const [error, setError] = useState("");

  // Link dari email membawa token pemulihan; Supabase membuat sesi dari token itu
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setSiap(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setSiap(true);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setPesan("");

    if (password.length < 6) {
      setError("Password minimal 6 karakter.");
      return;
    }
    if (password !== konfirmasi) {
      setError("Konfirmasi password tidak sama.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    // Catat password baru (terenkripsi di server) supaya admin bisa melihatnya. Gagal = diabaikan.
    const { data: sesi } = await supabase.auth.getSession();
    await fetch("/api/akun/sandi", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${sesi.session?.access_token ?? ""}` },
      body: JSON.stringify({ password }),
    }).catch(() => {});

    setPesan("Password berhasil diubah. Mengalihkan ke halaman login...");
    setTimeout(() => router.push("/login"), 2000);
  }

  return (
    <AuthShell title="Reset password" subtitle="Buat password baru untuk akun Anda.">
      <form onSubmit={handleSubmit} className="space-y-4 w-full">
        {!siap && (
          <AuthAlert type="info">
            Memeriksa tautan reset... Jika tidak berhasil, minta tautan baru lewat halaman Lupa Password.
          </AuthAlert>
        )}
        {error && <AuthAlert type="error">{error}</AuthAlert>}
        {pesan && <AuthAlert type="success">{pesan}</AuthAlert>}

        <PasswordInput
          id="password"
          label="Password baru"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          disabled={loading}
        />
        <PasswordInput
          id="konfirmasi"
          label="Konfirmasi password baru"
          value={konfirmasi}
          onChange={setKonfirmasi}
          autoComplete="new-password"
          disabled={loading}
        />

        <SubmitButton loading={loading || !siap} loadingText={loading ? "Menyimpan..." : "Menunggu tautan..."}>
          Simpan password baru
        </SubmitButton>
      </form>
    </AuthShell>
  );
}
