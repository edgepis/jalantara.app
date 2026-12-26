import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPrivateMediaUrls, getReporterReport, listRegions } from "@/lib/firestore-data";
import { isReportEditableByReporter } from "@/lib/report-rules";
import AppHeader from "@/components/AppHeader";
import ReportSubmissionForm from "@/components/ReportSubmissionForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export default async function EditReportPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");

  const report = await getReporterReport(reportId, session.id);
  if (!report) redirect("/404");
  if (!isReportEditableByReporter(report.status)) redirect(`/akun/laporan/${reportId}`);

  const [regions, mediaUrls] = await Promise.all([
    listRegions(),
    getPrivateMediaUrls(reportId, session.id, false),
  ]);

  return (
    <main className="report-page">
      <AppHeader />
      <div className="report-page-inner">
        <BackButton
          href={`/akun/laporan/${reportId}`}
          label="← Kembali ke laporan"
          className="report-page-back"
        />
        <h1>{report.status === "REJECTED" ? "Perbaiki laporan" : "Ubah laporan"}</h1>
        <p>Perbarui detail atau foto bukti (1–3 foto) lalu kirim ulang untuk ditinjau admin.</p>

        {report.status === "REJECTED" && report.rejectionReason && (
          <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-red-800">
              Alasan penolakan dari petugas
            </p>
            <p className="mt-1 text-sm text-red-900">{report.rejectionReason}</p>
          </div>
        )}

        <ReportSubmissionForm
          regions={regions}
          report={report}
          existingMedia={mediaUrls.reportItems}
        />
      </div>
    </main>
  );
}
