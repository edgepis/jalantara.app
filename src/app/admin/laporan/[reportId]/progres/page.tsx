import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getProgressUpdates, getReport } from "@/lib/firestore-data";
import { getAllowedNextProgressStatuses } from "@/lib/report-rules";
import ProgressSubmissionForm from "@/components/ProgressSubmissionForm";
import BackButton from "@/components/BackButton";

export const instant = false;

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
    <main className="min-h-screen bg-slate-100 px-5 py-8">
      <div className="mx-auto max-w-3xl">
        <BackButton
          href={`/admin/laporan/${reportId}`}
          label="← Kembali ke tinjauan"
          className="text-sm font-semibold text-blue-700 border-0 bg-transparent p-0 cursor-pointer"
        />
        <div className="mt-5">
          <ProgressSubmissionForm
            reportId={reportId}
            currentStatus={report.status}
            hasExistingBeforePhoto={hasExistingBeforePhoto}
          />
        </div>
      </div>
    </main>
  );
}
