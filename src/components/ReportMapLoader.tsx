"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

const ReportMap = dynamic(() => import("@/components/ReportMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full min-h-56 place-items-center bg-[#eceae2] text-sm text-[#475569]">
      Memuat peta OpenStreetMap…
    </div>
  ),
});

export default function ReportMapLoader(props: ComponentProps<typeof ReportMap>) {
  return <ReportMap {...props} />;
}
