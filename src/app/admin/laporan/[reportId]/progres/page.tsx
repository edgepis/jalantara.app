import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getProgressUpdates, getReport } from "@/lib/firestore-data";
import { getAllowedNextProgressStatuses } from "@/lib/report-rules";
import AdminShell from "@/components/AdminShell";
import ProgressSubmissionForm from "@/components/ProgressSubmissionForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export const metadata: Metadata = {
  title: "Perbarui Progres Perbaikan",
};

export function generateStaticParams() {
  return [{ reportId: "00000000-0000-4000-8000-000000000001" }];
}

export default async function ProgressPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");

  const report = await getReport(reportId);
  if (!report) redirect("/404");
  if (getAllowedNextProgressStatuses(report.status).length === 0) {
    redirect(`/admin/laporan/${reportId}`);
  }

  const updates = await getProgressUpdates(reportId);
  const hasExistingBeforePhoto = updates.some((item) => Boolean(item.beforeObjectKey));

  return (
    <AdminShell active="queue">
      <div className="mx-auto max-w-3xl">
        <BackButton
          href={`/admin/laporan/${reportId}`}
          label="Kembali ke tinjauan laporan"
          className="back-link"
        />
        <div className="mt-4">
          <ProgressSubmissionForm
            reportId={reportId}
            currentStatus={report.status}
            hasExistingBeforePhoto={hasExistingBeforePhoto}
          />
        </div>
      </div>
    </AdminShell>
  );
}
