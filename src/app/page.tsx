import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { listPublicReports } from "@/lib/firestore-data";
import PublicMapLoader from "@/components/PublicMapLoader";

export const instant = false;

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 py-4 md:px-8">
          <Link href="/" className="flex items-center gap-3" aria-label="Beranda Jalantara">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-700 text-lg font-bold text-white">J</span>
            <div>
              <p className="font-bold leading-tight">Jalantara</p>
              <p className="text-xs text-slate-500">Pantau jalan & perbaikan</p>
            </div>
          </Link>
          <nav className="flex items-center gap-2" aria-label="Navigasi utama">
            <Link href="/laporan/baru" className="hidden rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:block">Buat laporan</Link>
            <Link href="/masuk" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">Masuk</Link>
          </nav>
        </div>
      </header>

      <Suspense fallback={<div className="mx-auto grid min-h-[520px] max-w-[1440px] place-items-center px-5 text-sm text-slate-500">Memuat laporan publik...</div>}>
        <PublicMapSection />
      </Suspense>
    </main>
  );
}

async function PublicMapSection() {
  await connection();
  const publicReports = await listPublicReports();
  return <PublicMapLoader reports={publicReports} />;
}
