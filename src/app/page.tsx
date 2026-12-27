import { connection } from "next/server";
import { Suspense } from "react";
import { listPublicReports, listRegions } from "@/lib/firestore-data";
import MonolithHeader from "@/components/monolith/MonolithHeader";
import MonolithLandingShell from "@/components/monolith/MonolithLandingShell";
import PublicMapLoader from "@/components/PublicMapLoader";

export const instant = false;

export default function Home() {
  return (
    <>
      <MonolithHeader />
      <MonolithLandingShell
        mapSlot={
          <Suspense
            fallback={
              <div className="landing-map-loading" role="status" aria-live="polite">
                Memuat peta laporan publik…
              </div>
            }
          >
            <PublicMapSection />
          </Suspense>
        }
      />
    </>
  );
}

async function PublicMapSection() {
  await connection();
  let loaded: {
    reports: Awaited<ReturnType<typeof listPublicReports>>;
    regionNames: string[];
  } | null = null;

  try {
    const [publicReports, regions] = await Promise.all([listPublicReports(), listRegions()]);
    loaded = {
      reports: publicReports,
      regionNames: regions.map((region) => region.name),
    };
  } catch {
    loaded = null;
  }

  if (!loaded) {
    return (
      <div className="landing-map-loading" role="status" aria-live="polite">
        Data peta publik sedang tidak tersedia sementara. Muat ulang halaman beberapa saat lagi.
      </div>
    );
  }

  return <PublicMapLoader reports={loaded.reports} regionNames={loaded.regionNames} />;
}
