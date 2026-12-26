"use client";

import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { getFirebaseAuth, isFirebaseClientConfigured } from "@/lib/firebase-client";
import { formatFirebaseAuthError } from "@/lib/auth-errors";
import { useRouter } from "next/navigation";

type Props = {
  mode: "login" | "register";
};

export default function AuthForm({ mode }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [emailInput, setEmailInput] = useState("");

  async function establishSession(idToken: string, displayName?: string) {
    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken, displayName }),
    });
    const result = (await response.json()) as { role?: "ADMIN" | "REPORTER"; error?: string };
    if (!response.ok || !result.role) {
      throw new Error(result.error || "Sesi Firebase tidak dapat dibuat.");
    }
    router.replace(result.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan");
    router.refresh();
  }

  async function signInWithGoogle() {
    setPending(true);
    setError("");
    setNotice("");

    try {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Konfigurasi Firebase publik belum tersedia.");

      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, provider);
      const idToken = await credential.user.getIdToken();
      await establishSession(idToken);
    } catch (caught) {
      setError(formatFirebaseAuthError(caught, "Login Google gagal."));
    } finally {
      setPending(false);
    }
  }

  async function handlePasswordReset() {
    setError("");
    setNotice("");
    const email = emailInput.trim();
    if (!email) {
      setError("Masukkan alamat email terlebih dahulu untuk mengatur ulang kata sandi.");
      return;
    }

    setPending(true);
    try {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Konfigurasi Firebase publik belum tersedia.");
      await sendPasswordResetEmail(auth, email);
      setNotice(
        "Jika email terdaftar, tautan pengaturan ulang kata sandi telah dikirim ke kotak masuk Anda.",
      );
    } catch (caught) {
      setError(formatFirebaseAuthError(caught, "Gagal mengirim tautan reset kata sandi."));
    } finally {
      setPending(false);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setNotice("");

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

      if (mode === "register" && name) {
        await updateProfile(credential.user, { displayName: name });
      }

      const freshIdToken = await credential.user.getIdToken(mode === "register");
      await establishSession(freshIdToken, mode === "register" ? name : undefined);
    } catch (caught) {
      setError(formatFirebaseAuthError(caught, "Autentikasi gagal."));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full">
      {!isFirebaseClientConfigured() && (
        <p role="status" className="alert-info mt-4 text-xs">
          Konfigurasi Firebase publik belum dipasang pada environment ini. Lengkapi variabel
          NEXT_PUBLIC_FIREBASE_* di .env.local untuk mengaktifkan login.
        </p>
      )}
      <button
        type="button"
        onClick={signInWithGoogle}
        disabled={pending || !isFirebaseClientConfigured()}
        className="google-auth-button"
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M21.35 12.2c0-.74-.07-1.45-.18-2.14H12v4.05h5.25a4.49 4.49 0 0 1-1.95 2.95v2.56h3.17c1.85-1.7 2.88-4.21 2.88-7.42Z"/>
          <path fill="#34A853" d="M12 21.75c2.65 0 4.87-.88 6.49-2.13l-3.17-2.56c-.88.59-2.01.94-3.32.94-2.56 0-4.73-1.73-5.51-4.06H3.21v2.64A9.72 9.72 0 0 0 12 21.75Z"/>
          <path fill="#FBBC05" d="M6.49 13.94A5.85 5.85 0 0 1 6.18 12c0-.67.11-1.32.31-1.94V7.42H3.21A9.72 9.72 0 0 0 2.25 12c0 1.65.39 3.21 1.09 4.58l3.15-2.64Z"/>
          <path fill="#EA4335" d="M12 5.99c1.44 0 2.73.49 3.75 1.47l2.81-2.81A9.36 9.36 0 0 0 12 2.25a9.72 9.72 0 0 0-8.79 5.17l3.28 2.64C7.27 7.72 9.44 5.99 12 5.99Z"/>
        </svg>
        {pending
          ? "Memproses…"
          : mode === "register"
            ? "Daftar dengan Google"
            : "Lanjutkan dengan Google"}
      </button>

      <div className="auth-divider">
        <span>atau gunakan email</span>
      </div>

      <form onSubmit={submit}>
        {mode === "register" && (
          <label className="form-field">
            <span>Nama lengkap</span>
            <input
              name="name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
              className="form-input"
              placeholder="Nama lengkap Anda…"
            />
          </label>
        )}
        <label className="form-field">
          <span>Email</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={emailInput}
            onChange={(event) => setEmailInput(event.target.value)}
            className="form-input"
            placeholder="nama@email.com"
          />
        </label>
        <label className="form-field">
          <span>Kata sandi</span>
          <div className="auth-password-wrap">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              required
              minLength={8}
              className="form-input"
              placeholder="Minimal 8 karakter"
            />
            <button
              type="button"
              onClick={() => setShowPassword((shown) => !shown)}
              className="auth-password-toggle"
            >
              {showPassword ? "Sembunyikan" : "Tampilkan"}
            </button>
          </div>
        </label>

        {mode === "login" && (
          <div className="mt-1 flex justify-end">
            <button
              type="button"
              disabled={pending || !isFirebaseClientConfigured()}
              onClick={() => void handlePasswordReset()}
              className="back-link text-sm"
            >
              Lupa kata sandi?
            </button>
          </div>
        )}

        {error && (
          <p role="alert" className="alert-error mt-4">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" aria-live="polite" className="alert-success mt-4">
            {notice}
          </p>
        )}
        <button
          disabled={pending || !isFirebaseClientConfigured()}
          type="submit"
          className="btn-primary mt-5 w-full"
        >
          {pending ? "Memproses…" : mode === "register" ? "Buat akun warga" : "Masuk ke akun"}
        </button>
      </form>
    </div>
  );
}
