import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import AuthForm from "@/components/AuthForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export default async function LoginPage() {
  const session = await getSession();
  if (session) {
    redirect(session.role === "ADMIN" ? "/admin/laporan" : "/akun/laporan");
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <BackButton href="/" label="← Kembali ke peta" className="report-page-back" />
        <h1>Masuk ke Jalantara</h1>
        <p>Gunakan akun Anda untuk melapor dan memantau tindak lanjut.</p>
        <AuthForm mode="login" />
        <p className="mt-5 text-center text-sm text-slate-600">
          Belum punya akun?{" "}
          <Link href="/daftar" className="font-semibold text-blue-700">
            Daftar
          </Link>
        </p>
      </div>
    </main>
  );
}
