import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getReporterReport, listRegions } from "@/lib/firestore-data";
import ReportSubmissionForm from "@/components/ReportSubmissionForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export default async function EditReportPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");

  const report = await getReporterReport(reportId, session.id);
  if (!report) redirect("/404");
  if (!["SUBMITTED", "REJECTED"].includes(report.status)) redirect(`/akun/laporan/${reportId}`);
  const regions = await listRegions();

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-5 py-4">
        <Link href="/akun/laporan" className="font-bold">Jalantara</Link>
      </header>
      <div className="mx-auto max-w-3xl px-5 py-8">
        <BackButton href={`/akun/laporan/${reportId}`} label="← Kembali ke laporan" className="text-sm font-semibold text-blue-700 border-0 bg-transparent p-0 cursor-pointer" />
        <h1 className="mt-5 text-3xl font-bold">{report.status === "REJECTED" ? "Perbaiki laporan" : "Ubah laporan"}</h1>
        <p className="mt-2 text-slate-600">Perubahan dan 1–3 foto bukti baru akan dikirim untuk ditinjau admin.</p>
        <ReportSubmissionForm
          regions={regions}
          report={report}
        />
      </div>
    </main>
  );
}
