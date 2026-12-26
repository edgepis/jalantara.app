"use client";

import dynamic from "next/dynamic";
import type { PublicReportPoint } from "@/components/PublicMapExplorer";

const PublicMapExplorer = dynamic(() => import("@/components/PublicMapExplorer"), {
  ssr: false,
  loading: () => (
    <div className="grid min-h-[520px] place-items-center rounded-2xl border border-slate-300 bg-slate-50 text-sm text-slate-500">
      Memuat peta OpenStreetMap...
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
