import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export const metadata: Metadata = {
  title: "Daftar Akun Warga",
};

export default async function RegisterPage() {
  const session = await getSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan");
  }

  return (
    <main id="main-content" tabIndex={-1} className="auth-page">
      <div className="auth-card">
        <BackButton href="/" label="Kembali ke beranda" className="back-link" />
        <h1>Daftar akun warga</h1>
        <p className="auth-card-subtitle">
          Buat akun untuk menyimpan laporan, mengunggah foto bukti, dan melihat perkembangan perbaikan.
        </p>
        <AuthForm mode="register" />
        <p className="mt-5 text-center text-sm text-[#475569]">
          Sudah punya akun?{" "}
          <Link href="/masuk" className="font-bold text-[#144587] underline">
            Masuk
          </Link>
        </p>
      </div>
    </main>
  );
}
