import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getReportSummary } from "@/lib/firestore-data";
import AdminShell from "@/components/AdminShell";

export const instant = false;

export const metadata: Metadata = {
  title: "Rekap Laporan Wilayah",
};

export default async function SummaryPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");
  const { total, active, complete, rejected, rows } = await getReportSummary();

  return (
    <AdminShell active="summary">
      <div className="page-header-row">
        <div>
          <h1 className="page-title">Rekap wilayah</h1>
          <p className="page-subtitle">
            Ringkasan jumlah laporan keseluruhan, yang masih berjalan, sudah selesai, dan ditolak
            per wilayah aktif.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/admin/rekap/export?type=summary" className="btn-secondary">
            Unduh CSV rekap
          </a>
          <a href="/api/admin/rekap/export?type=reports" className="btn-primary">
            Unduh CSV laporan
          </a>
        </div>
      </div>

      <div className="summary-cards">
        {[
          ["Total laporan", total],
          ["Masih aktif", active],
          ["Sudah selesai", complete],
        ].map(([label, value]) => (
          <div key={String(label)} className="summary-card">
            <p>{label}</p>
            <strong className="mono-data">{value}</strong>
          </div>
        ))}
      </div>

      <p className="tabular-nums mb-4 text-sm text-[#475569]">
        Total keseluruhan mencakup {rejected} laporan berstatus Ditolak.
      </p>

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Wilayah</th>
              <th>Total</th>
              <th>Aktif</th>
              <th>Selesai</th>
              <th>Ditolak</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.region}>
                <td className="font-bold">{row.region}</td>
                <td className="mono-data">{row.total}</td>
                <td className="mono-data">{row.active}</td>
                <td className="mono-data">{row.complete}</td>
                <td className="mono-data">{row.rejected}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center text-[#475569]">
                  Belum ada wilayah aktif yang terdaftar.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
