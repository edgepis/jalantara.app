import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getReportSummary } from "@/lib/firestore-data";
import AppHeader from "@/components/AppHeader";

export const instant = false;

export default async function SummaryPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");
  const { total, active, complete, rejected, rows } = await getReportSummary();

  return (
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <AppHeader variant="admin" />
        <nav className="admin-nav">
          <Link href="/admin/laporan">Antrean laporan</Link>
          <Link href="/admin/rekap" aria-current="page">
            Rekap wilayah
          </Link>
        </nav>
      </aside>
      <section className="admin-content">
        <div className="admin-heading">
          <div>
            <p className="section-kicker">Dashboard petugas</p>
            <h1>Rekap laporan</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/admin/rekap/export?type=summary"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Unduh CSV rekap
            </a>
            <a
              href="/api/admin/rekap/export?type=reports"
              className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Unduh CSV laporan
            </a>
          </div>
        </div>
        <div className="summary-cards">
          {[
            ["Total laporan", String(total)],
            ["Masih aktif", String(active)],
            ["Sudah selesai", String(complete)],
          ].map(([label, value]) => (
            <div key={label}>
              <p>{label}</p>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <p className="mb-3 text-xs font-semibold text-slate-500">
          Catatan: Total mencakup {rejected} laporan ditolak.
        </p>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-5 py-4">Wilayah</th>
                <th className="px-5 py-4">Total</th>
                <th className="px-5 py-4">Aktif</th>
                <th className="px-5 py-4">Selesai</th>
                <th className="px-5 py-4">Ditolak</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.region} className="border-b border-slate-100 last:border-b-0">
                  <td className="px-5 py-4 font-semibold">{row.region}</td>
                  <td className="px-5 py-4">{row.total}</td>
                  <td className="px-5 py-4">{row.active}</td>
                  <td className="px-5 py-4">{row.complete}</td>
                  <td className="px-5 py-4">{row.rejected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
