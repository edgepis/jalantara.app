import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link href="/" className="report-page-back">← Kembali ke peta</Link>
        <h1>Masuk ke Jalantara</h1>
        <p>Gunakan akun Anda untuk melapor dan memantau tindak lanjut.</p>
        <AuthForm mode="login" />
        <p className="mt-5 text-center text-sm text-slate-600">Belum punya akun? <Link href="/daftar" className="font-semibold text-blue-700">Daftar</Link></p>
      </div>
    </main>
  );
}
