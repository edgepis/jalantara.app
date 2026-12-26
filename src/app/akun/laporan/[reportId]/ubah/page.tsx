import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getPrivateMediaUrls, getReporterReport, listRegions } from "@/lib/firestore-data";
import { isReportEditableByReporter } from "@/lib/report-rules";
import AppHeader from "@/components/AppHeader";
import ReportSubmissionForm from "@/components/ReportSubmissionForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export const metadata: Metadata = {
  title: "Ubah Laporan",
};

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
    <>
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="page-shell">
        <div className="page-container">
          <BackButton
            href={`/akun/laporan/${reportId}`}
            label="Kembali ke detail laporan"
            className="back-link"
          />
          <h1 className="page-title">
            {report.status === "REJECTED" ? "Perbaiki laporan" : "Ubah laporan"}
          </h1>
          <p className="page-subtitle">
            Perbarui lokasi, detail, atau foto bukti (1 sampai 3 foto), lalu kirim ulang untuk
            ditinjau petugas.
          </p>

          {report.status === "REJECTED" && report.rejectionReason && (
            <div role="alert" className="alert-error mt-5">
              <p className="m-0 font-bold">Alasan penolakan dari petugas</p>
              <p className="m-0 mt-1">{report.rejectionReason}</p>
            </div>
          )}

          <ReportSubmissionForm
            regions={regions}
            report={report}
            existingMedia={mediaUrls.reportItems}
          />
        </div>
      </main>
    </>
  );
}
