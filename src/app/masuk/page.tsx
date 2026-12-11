import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import BackButton from "@/components/BackButton";

export default function LoginPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BackButton href="/" label="← Kembali ke peta" className="report-page-back" />
        <h1>Masuk ke Jalantara</h1>
        <p>Gunakan akun Anda untuk melapor dan memantau tindak lanjut.</p>
        <AuthForm mode="login" />
        <p className="mt-5 text-center text-sm text-slate-600">Belum punya akun? <Link href="/daftar" className="font-semibold text-blue-700">Daftar</Link></p>
      </div>
    </main>
  );
}
