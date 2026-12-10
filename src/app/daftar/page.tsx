import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <Link href="/" className="text-sm font-semibold text-blue-700">← Kembali ke peta</Link>
        <h1 className="mt-6 text-2xl font-bold">Daftar akun masyarakat</h1>
        <AuthForm mode="register" />
        <p className="mt-5 text-center text-sm text-slate-600">Sudah punya akun? <Link href="/masuk" className="font-semibold text-blue-700">Masuk</Link></p>
      </div>
    </main>
  );
}
