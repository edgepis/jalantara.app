import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link href="/" className="report-page-back">← Kembali ke peta</Link>
        <h1>Daftar akun warga</h1>
        <p>Buat akun untuk menyimpan dan memantau laporan jalan Anda.</p>
        <AuthForm mode="register" />
        <p className="mt-5 text-center text-sm text-slate-600">Sudah punya akun? <Link href="/masuk" className="font-semibold text-blue-700">Masuk</Link></p>
      </div>
    </main>
  );
}
