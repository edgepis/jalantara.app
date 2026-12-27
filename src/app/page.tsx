import { connection } from "next/server";
import { Suspense } from "react";
import { listPublicReports, listRegions } from "@/lib/firestore-data";
import { LandingSessionProvider } from "@/components/monolith/LandingSession";
import MonolithHeader from "@/components/monolith/MonolithHeader";
import MonolithLandingShell from "@/components/monolith/MonolithLandingShell";
import PublicMapLoader, { RetryPublicMap } from "@/components/PublicMapLoader";

export const instant = false;

export default function Home() {
  return (
    <LandingSessionProvider>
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
    </LandingSessionProvider>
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
      <div className="map-unavailable">
        <p role="status">Data laporan belum bisa dimuat.</p>
        <RetryPublicMap />
      </div>
    );
  }

  return <PublicMapLoader reports={loaded.reports} regionNames={loaded.regionNames} />;
}
