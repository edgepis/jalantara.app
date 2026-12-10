import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { reviewReportAction } from "@/app/actions";
import Link from "next/link";
import { getPrivateMediaUrls, getReport } from "@/lib/firestore-data";

export const instant = false;

export function generateStaticParams() { return [{ reportId: "00000000-0000-4000-8000-000000000001" }]; }

export default async function AdminReportDetailPage({ params }: { params: Promise<{ reportId: string }> }) {
  const { reportId } = await params;
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");
  const report = await getReport(reportId);
  if (!report) redirect("/404");
  const mediaUrls = await getPrivateMediaUrls(reportId, session.id, true);
  const severity = report.severity === "LIGHT" ? "Ringan" : report.severity === "HEAVY" ? "Berat" : "Sedang";

  return (
    <main className="min-h-screen bg-slate-100 md:grid md:grid-cols-[240px_1fr]">
      <aside className="border-b border-slate-200 bg-white p-5 md:min-h-screen md:border-b-0 md:border-r">
        <Link href="/" className="text-lg font-bold">Jalantara Admin</Link>
        <nav className="mt-6 flex flex-col">
          <Link href="/admin/laporan" className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800">Antrean laporan</Link>
          <Link href="/admin/rekap" className="mt-1 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600">Rekap</Link>
        </nav>
      </aside>
      <section className="p-5 md:p-8">
        <Link href="/admin/laporan" className="text-sm font-semibold text-blue-700">← Antrean laporan</Link>
        <h1 className="mt-4 text-2xl font-bold">Tinjau {reportId}</h1>
        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="map-grid h-64 rounded-xl border border-slate-300" />
            <h2 className="mt-5 text-xl font-bold">{report.streetReference}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{report.description}</p>
            <dl className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3">
              <div><dt className="text-xs text-slate-500">Wilayah</dt><dd className="mt-1 font-semibold">{report.regionName || "Belum dipetakan"}</dd></div>
              <div><dt className="text-xs text-slate-500">Tingkat kerusakan</dt><dd className="mt-1 font-semibold">{severity}</dd></div>
              <div><dt className="text-xs text-slate-500">Pelapor</dt><dd className="mt-1 font-semibold">Privat</dd></div>
            </dl>
            {mediaUrls.report.length > 0 && (
              <div className="mt-5 border-t border-slate-200 pt-5">
                <h3 className="font-bold">Foto laporan</h3>
                <div className="mt-3 flex flex-wrap gap-3">
                  {mediaUrls.report.map((url, index) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-blue-700">
                      Buka foto {index + 1}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
          <aside className="space-y-4">
            {["SUBMITTED", "REJECTED"].includes(report.status) && (
              <form action={reviewReportAction} className="rounded-2xl border border-slate-200 bg-white p-5">
                <input type="hidden" name="reportId" value={reportId} />
                <h2 className="font-bold">Keputusan laporan</h2>
                <label className="mt-4 block text-sm font-semibold">Tingkat kerusakan
                  <select name="severity" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5" defaultValue={severity}><option>Berat</option><option>Sedang</option><option>Ringan</option></select>
                </label>
                <label className="mt-4 block text-sm font-semibold">Alasan (wajib saat menolak atau mengubah tingkat)
                  <textarea name="reason" className="mt-2 min-h-20 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
                </label>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <button type="submit" name="decision" value="REJECTED" className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700">Tolak</button>
                  <button type="submit" name="decision" value="ACCEPTED" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white">Terima</button>
                </div>
              </form>
            )}
            {["ACCEPTED", "SCHEDULED", "IN_PROGRESS"].includes(report.status) && (
              <Link href={`/admin/laporan/${reportId}/progres`} className="block rounded-lg bg-slate-900 px-4 py-3 text-center text-sm font-semibold text-white">Kelola progres</Link>
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}
