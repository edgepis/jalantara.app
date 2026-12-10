"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

const ReportMap = dynamic(() => import("@/components/ReportMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-56 place-items-center rounded-xl border border-slate-300 bg-slate-50 text-sm text-slate-500">
      Memuat peta OpenStreetMap...
    </div>
  ),
});

export default function ReportMapLoader(props: ComponentProps<typeof ReportMap>) {
  return <ReportMap {...props} />;
}
