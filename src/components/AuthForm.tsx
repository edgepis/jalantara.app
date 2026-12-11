"use client";

import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { getFirebaseAuth, isFirebaseClientConfigured } from "@/lib/firebase-client";
import { useRouter } from "next/navigation";

type Props = {
  mode: "login" | "register";
};

export default function AuthForm({ mode }: Props) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function establishSession(idToken: string) {
    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    const result = (await response.json()) as { role?: "ADMIN" | "REPORTER"; error?: string };
    if (!response.ok || !result.role) throw new Error(result.error || "Sesi Firebase tidak dapat dibuat.");
    router.replace(result.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan");
  }

  async function signInWithGoogle() {
    setPending(true);
    setError("");

    try {
      const auth = getFirebaseAuth();
      if (!auth) throw new Error("Konfigurasi Firebase publik belum tersedia.");

      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      const credential = await signInWithPopup(auth, provider);
      const idToken = await credential.user.getIdToken();
      await establishSession(idToken);
    } catch (caught) {
      if (caught instanceof Error) {
        const code = "code" in caught ? String(caught.code) : "";
        if (code === "auth/popup-blocked") {
          setError("Popup Google diblokir browser. Izinkan popup lalu coba lagi.");
        } else if (code === "auth/popup-closed-by-user") {
          setError("Login Google dibatalkan.");
        } else if (code === "auth/account-exists-with-different-credential") {
          setError("Email ini sudah terdaftar dengan metode login lain.");
        } else {
          setError(caught.message || "Login Google gagal.");
        }
      } else {
        setError("Login Google gagal.");
      }
    } finally {
      setPending(false);
    }
  }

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

      await establishSession(await credential.user.getIdToken());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Autentikasi gagal.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="w-full">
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
        {pending ? "Memproses..." : mode === "register" ? "Daftar dengan Google" : "Lanjutkan dengan Google"}
      </button>

      <div className="auth-divider"><span>atau gunakan email</span></div>

      <form onSubmit={submit}>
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
    </div>
  );
}
