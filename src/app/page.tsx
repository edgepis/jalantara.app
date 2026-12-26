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
        metricsSlot={
          <Suspense
            fallback={
              <p className="mono-metrics-offline mono-data" role="status" aria-live="polite">
                MEMUAT DATA PUBLIK…
              </p>
            }
          >
            <MonolithMetrics />
          </Suspense>
        }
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

async function MonolithMetrics() {
  await connection();
  let data: {
    total: number;
    active: number;
    completed: number;
    regionNames: string[];
  } | null = null;

  try {
    const [reports, regions] = await Promise.all([listPublicReports(), listRegions()]);
    data = {
      total: reports.length,
      active: reports.filter((item) => item.status !== "COMPLETED").length,
      completed: reports.filter((item) => item.status === "COMPLETED").length,
      regionNames: regions.map((region) => region.name),
    };
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <p className="mono-metrics-offline">
        Ringkasan data publik sedang tidak tersedia sementara.
      </p>
    );
  }

  return (
    <div className="mono-metrics-block" aria-label="Ringkasan angka peta publik terverifikasi">
      <dl className="mono-metrics-row">
        <div>
          <dt>Terverifikasi</dt>
          <dd className="mono-data">{data.total}</dd>
        </div>
        <div>
          <dt>Ditangani</dt>
          <dd className="mono-data">{data.active}</dd>
        </div>
        <div>
          <dt>Selesai</dt>
          <dd className="mono-data">{data.completed}</dd>
        </div>
      </dl>
      {data.regionNames.length > 0 && (
        <p className="mono-metrics-regions">Wilayah: {data.regionNames.join(" · ")}</p>
      )}
    </div>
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
