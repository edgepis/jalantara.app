import Link from "next/link";
import ReportSubmissionForm from "@/components/ReportSubmissionForm";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { listRegions } from "@/lib/firestore-data";
import AppHeader from "@/components/AppHeader";

export const instant = false;

export default async function NewReportPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");
  const regions = await listRegions();

  return (
    <main className="report-page">
      <AppHeader />
      <div className="report-page-inner">
        <Link href="/" className="report-page-back">← Kembali ke peta</Link>
        <h1>Buat laporan jalan rusak</h1>
        <p>Lengkapi foto, lokasi, dan tingkat kerusakan agar laporan mudah ditindaklanjuti.</p>
        <ReportSubmissionForm regions={regions} />
      </div>
    </main>
  );
}
