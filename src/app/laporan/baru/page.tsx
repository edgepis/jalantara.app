import type { Metadata } from "next";
import ReportSubmissionForm from "@/components/ReportSubmissionForm";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { listRegions } from "@/lib/firestore-data";
import AppHeader from "@/components/AppHeader";
import BackButton from "@/components/BackButton";

export const instant = false;

export const metadata: Metadata = {
  title: "Buat Laporan Baru",
};

export default async function NewReportPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");
  const regions = await listRegions();

  return (
    <>
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="page-shell">
        <div className="page-container">
          <BackButton href="/" label="Kembali ke peta publik" className="back-link" />
          <h1 className="page-title">Buat laporan jalan rusak</h1>
          <p className="page-subtitle">
            Lengkapi titik lokasi, patokan jalan, tingkat kerusakan, dan foto bukti agar laporan
            mudah diverifikasi petugas.
          </p>
          <ReportSubmissionForm regions={regions} />
        </div>
      </main>
    </>
  );
}
