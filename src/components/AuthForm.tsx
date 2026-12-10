"use client";

import { useState } from "react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile } from "firebase/auth";
import { getFirebaseAuth, isFirebaseClientConfigured } from "@/lib/firebase-client";

type Props = {
  mode: "login" | "register";
};

export default function AuthForm({ mode }: Props) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const name = String(form.get("name") || "").trim();

    try {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Konfigurasi Firebase publik belum tersedia.");

      const credential =
        mode === "register"
          ? await createUserWithEmailAndPassword(auth, email, password)
          : await signInWithEmailAndPassword(auth, email, password);

      if (mode === "register" && name) await updateProfile(credential.user, { displayName: name });

      const idToken = await credential.user.getIdToken();
      const response = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const result = (await response.json()) as { role?: "ADMIN" | "REPORTER"; error?: string };
      if (!response.ok || !result.role) throw new Error(result.error || "Sesi Firebase tidak dapat dibuat.");
      const role = result.role;
      window.location.assign(role === "ADMIN" ? "/admin/laporan" : "/akun/laporan");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Autentikasi gagal.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="w-full">
      {mode === "register" && (
        <label className="auth-form-field">
          <span>Nama lengkap</span>
          <input name="name" required minLength={2} className="form-input" />
        </label>
      )}
      <label className="auth-form-field">
        <span>Email</span>
        <input name="email" type="email" required className="form-input" placeholder="nama@email.com" />
      </label>
      <label className="auth-form-field auth-password-field">
        <span>Kata sandi</span>
        <div>
          <input name="password" type={showPassword ? "text" : "password"} required minLength={8} className="form-input" placeholder="Minimal 8 karakter" />
          <button type="button" onClick={() => setShowPassword((shown) => !shown)}>
            {showPassword ? "Sembunyikan" : "Tampilkan"}
          </button>
        </div>
      </label>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={pending || !isFirebaseClientConfigured()} type="submit" className="primary-action mt-6 w-full">
        {pending ? "Memproses..." : mode === "register" ? "Buat akun" : "Masuk"}
      </button>
    </form>
  );
}
