import { connection } from "next/server";
import { Suspense } from "react";
import { listPublicReports } from "@/lib/firestore-data";
import PublicMapLoader from "@/components/PublicMapLoader";
import AppHeader from "@/components/AppHeader";

export const instant = false;

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f5f7fb]">
      <AppHeader />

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
