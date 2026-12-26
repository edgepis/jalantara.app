import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export default async function RegisterPage() {
  const session = await getSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan");
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <BackButton href="/" label="← Kembali ke peta" className="report-page-back" />
        <h1>Daftar akun warga</h1>
        <p>Buat akun untuk menyimpan dan memantau laporan jalan Anda.</p>
        <AuthForm mode="register" />
        <p className="mt-5 text-center text-sm text-slate-600">
          Sudah punya akun?{" "}
          <Link href="/masuk" className="font-semibold text-blue-700">
            Masuk
          </Link>
        </p>
      </div>
    </main>
  );
}
