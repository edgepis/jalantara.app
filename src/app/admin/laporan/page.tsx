import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { listReports } from "@/lib/firestore-data";

export const instant = false;

export default async function AdminReportsPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");
  const reports = (await listReports()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const labels: Record<string,string> = {SUBMITTED:"Masuk",ACCEPTED:"Diterima",REJECTED:"Ditolak",SCHEDULED:"Dijadwalkan",IN_PROGRESS:"Dalam Perbaikan",COMPLETED:"Selesai"};
  const severities: Record<string,string> = {LIGHT:"Ringan",MEDIUM:"Sedang",HEAVY:"Berat"};
  return (
    <main className="min-h-screen bg-slate-100 md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-slate-200 bg-white p-5 md:min-h-screen md:border-b-0 md:border-r">
        <Link href="/" className="text-lg font-bold">Jalantara Admin</Link>
        <nav className="mt-6 flex gap-2 md:flex-col" aria-label="Navigasi admin">
          <Link href="/admin/laporan" className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">Antrean laporan</Link>
          <Link href="/admin/rekap" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600">Rekap</Link>
        </nav>
      </aside>
      <section className="p-5 md:p-8">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-sm text-slate-500">Dashboard admin</p>
            <h1 className="mt-1 text-3xl font-bold">Antrean laporan</h1>
          </div>
          <Link href="/admin/rekap" className="hidden rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold sm:block">Lihat rekap</Link>
        </div>
        <div className="mt-7 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {reports.map((report) => (
            <Link key={report.id} href={`/admin/laporan/${report.id}`} className="flex flex-col gap-3 border-b border-slate-200 p-5 last:border-b-0 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500">{report.id.slice(0,8)} · {new Date(report.createdAt).toLocaleDateString("id-ID")}</p>
                <p className="mt-1 font-bold">{report.streetReference}</p>
                <p className="mt-1 text-sm text-slate-500">{report.regionName || "Belum dipetakan"} · {severities[report.severity]}</p>
              </div>
              <span className="w-fit rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">{labels[report.status]}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
