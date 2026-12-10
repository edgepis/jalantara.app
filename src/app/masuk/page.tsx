import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <Link href="/" className="text-sm font-semibold text-blue-700">← Kembali ke peta</Link>
        <h1 className="mt-6 text-2xl font-bold">Masuk ke Jalantara</h1>
        <p className="mt-2 text-sm text-slate-600">Akses detail laporan dan layanan pelaporan.</p>
        <AuthForm mode="login" />
        <p className="mt-5 text-center text-sm text-slate-600">Belum punya akun? <Link href="/daftar" className="font-semibold text-blue-700">Daftar</Link></p>
      </div>
    </main>
  );
}
