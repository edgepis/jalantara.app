"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { PublicReportPoint } from "@/components/PublicMapExplorer";

const PublicMapExplorer = dynamic(() => import("@/components/PublicMapExplorer"), {
  ssr: false,
  loading: () => (
    <div className="landing-map-loading" role="status" aria-live="polite">
      Memuat peta OpenStreetMap…
    </div>
  ),
});

export default function PublicMapLoader({
  reports,
  regionNames = [],
}: {
  reports: PublicReportPoint[];
  regionNames?: string[];
}) {
  return <PublicMapExplorer reports={reports} regionNames={regionNames} />;
}

export function RetryPublicMap() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
      {pending ? "Memuat…" : "Coba lagi"}
    </button>
  );
}
