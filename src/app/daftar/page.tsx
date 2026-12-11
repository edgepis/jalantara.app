import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import BackButton from "@/components/BackButton";

export default function RegisterPage() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <BackButton href="/" label="← Kembali ke peta" className="report-page-back" />
        <h1>Daftar akun warga</h1>
        <p>Buat akun untuk menyimpan dan memantau laporan jalan Anda.</p>
        <AuthForm mode="register" />
        <p className="mt-5 text-center text-sm text-slate-600">Sudah punya akun? <Link href="/masuk" className="font-semibold text-blue-700">Masuk</Link></p>
      </div>
    </main>
  );
}
