import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export const metadata: Metadata = {
  title: "Masuk",
};

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan");
  }

  return (
    <main id="main-content" tabIndex={-1} className="auth-page">
      <div className="auth-card">
        <BackButton href="/" label="Kembali ke beranda" className="back-link" />
        <h1>Masuk ke Jalantara</h1>
        <p className="auth-card-subtitle">
          Gunakan akun Anda untuk mengirim laporan kerusakan jalan dan memantau tindak lanjutnya.
        </p>
        <AuthForm mode="login" />
        <p className="mt-5 text-center text-sm text-[#475569]">
          Belum punya akun?{" "}
          <Link href="/daftar" className="font-bold text-[#144587] underline">
            Daftar akun warga
          </Link>
        </p>
      </div>
    </main>
  );
}
