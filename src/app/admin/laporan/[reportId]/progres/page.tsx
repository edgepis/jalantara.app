import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getReport } from "@/lib/firestore-data";
import ProgressSubmissionForm from "@/components/ProgressSubmissionForm";
import BackButton from "@/components/BackButton";

export const instant = false;

export function generateStaticParams() { return [{ reportId: "00000000-0000-4000-8000-000000000001" }]; }

export default async function ProgressPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");
  if (!await getReport(reportId)) redirect("/404");

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8">
      <div className="mx-auto max-w-3xl">
        <BackButton href={`/admin/laporan/${reportId}`} label="← Kembali ke tinjauan" className="text-sm font-semibold text-blue-700 border-0 bg-transparent p-0 cursor-pointer" />
        <div className="mt-5">
          <ProgressSubmissionForm reportId={reportId} />
        </div>
      </div>
    </main>
  );
}
