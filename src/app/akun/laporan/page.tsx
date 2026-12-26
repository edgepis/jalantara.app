import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { listReporterReports } from "@/lib/firestore-data";
import AppHeader from "@/components/AppHeader";
import { SeverityBadge, StatusBadge } from "@/components/StatusBadge";

export const instant = false;

export const metadata: Metadata = {
  title: "Laporan Saya",
};

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");
  const reports = await listReporterReports(session.id);

  return (
    <>
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="page-shell">
        <div className="page-container">
          <div className="page-header-row">
            <div>
              <h1 className="page-title">Laporan saya</h1>
              <p className="page-subtitle">
                Pantau status verifikasi, alasan penolakan, jadwal perbaikan, dan hasil penanganan
                laporan yang Anda kirim.
              </p>
            </div>
            <Link href="/laporan/baru" className="btn-primary">
              Buat laporan baru
            </Link>
          </div>

          <div className="report-list">
            {reports.map((report) => (
              <Link
                key={report.id}
                href={`/akun/laporan/${report.id}`}
                className="report-row-card"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="mono-data text-xs font-semibold text-[#475569]">
                      #{report.id.slice(0, 8)}
                    </span>
                    <SeverityBadge severity={report.severity} />
                  </div>
                  <p className="m-0 mt-1.5 text-base font-bold text-[#0e223d]">
                    {report.streetReference}
                  </p>
                  <p className="tabular-nums m-0 mt-1 text-sm text-[#475569]">
                    {report.regionName || "Wilayah belum dipetakan"}, dikirim{" "}
                    {new Date(report.createdAt).toLocaleDateString("id-ID")}
                  </p>
                </div>
                <StatusBadge status={report.status} />
              </Link>
            ))}

            {reports.length === 0 && (
              <div className="civic-card text-center">
                <p className="m-0 text-base font-bold text-[#0e223d]">
                  Anda belum mengirim laporan
                </p>
                <p className="m-0 mt-2 text-sm text-[#475569]">
                  Mulai laporkan titik kerusakan jalan lengkap dengan lokasi dan foto agar petugas
                  dapat menindaklanjutinya.
                </p>
                <div className="mt-5">
                  <Link href="/laporan/baru" className="btn-primary">
                    Buat laporan pertama
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
