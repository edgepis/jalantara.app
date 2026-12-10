import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { listReporterReports } from "@/lib/firestore-data";

export const instant = false;

const statusLabels: Record<string, string> = {
  SUBMITTED: "Masuk",
  ACCEPTED: "Diterima",
  REJECTED: "Ditolak",
  SCHEDULED: "Dijadwalkan",
  IN_PROGRESS: "Dalam Perbaikan",
  COMPLETED: "Selesai",
};

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");
  const reports = await listReporterReports(session.id);

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" className="font-bold">Jalantara</Link>
          <Link href="/laporan/baru" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Buat laporan</Link>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-5 py-8">
        <h1 className="text-3xl font-bold">Laporan saya</h1>
        <p className="mt-2 text-slate-600">Pantau status dan tindak lanjut laporan Anda.</p>
        <div className="mt-7 space-y-3">
          {reports.map((report) => (
            <Link key={report.id} href={`/akun/laporan/${report.id}`} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 hover:border-blue-300 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold">{report.streetReference}</p>
                <p className="mt-1 text-sm text-slate-500">{report.regionName || "Wilayah belum dipetakan"} · {new Date(report.createdAt).toLocaleDateString("id-ID")}</p>
              </div>
              <span className="w-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">{statusLabels[report.status]}</span>
            </Link>
          ))}
          {reports.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="font-semibold">Belum ada laporan</p>
              <Link href="/laporan/baru" className="mt-3 inline-block text-sm font-semibold text-blue-700">Buat laporan pertama</Link>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
