export default function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5">
      <div className="max-w-md text-center">
        <p className="text-6xl font-black text-slate-200">404</p>
        <h1 className="mt-4 text-2xl font-bold">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-slate-600">Alamat yang Anda buka tidak tersedia.</p>
        <Link href="/" className="mt-6 inline-block rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white">Kembali ke peta</Link>
      </div>
    </main>
  );
}
import Link from "next/link";

