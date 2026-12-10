import Link from "next/link";
import ReportSubmissionForm from "@/components/ReportSubmissionForm";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { listRegions } from "@/lib/firestore-data";

export const instant = false;

export default async function NewReportPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");
  const regions = await listRegions();

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-5 py-4">
        <Link href="/" className="font-bold text-slate-900">Jalantara</Link>
      </header>
      <div className="mx-auto max-w-3xl px-5 py-8">
        <Link href="/" className="text-sm font-semibold text-blue-700">← Kembali ke peta</Link>
        <h1 className="mt-5 text-3xl font-bold">Buat laporan kerusakan</h1>
        <p className="mt-2 text-slate-600">Isi lokasi dan bukti untuk mengirimkan laporan kepada admin.</p>
        <ReportSubmissionForm regions={regions} />
      </div>
    </main>
  );
}
