import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getPublicReport } from "@/lib/firestore-data";
import { REPORT_STATUS_LABELS } from "@/lib/report-rules";
import AppHeader from "@/components/AppHeader";
import ReportMapLoader from "@/components/ReportMapLoader";
import BackButton from "@/components/BackButton";
import { SeverityBadge, StatusBadge } from "@/components/StatusBadge";

export const instant = false;

export const metadata: Metadata = {
  title: "Ringkasan Laporan Publik",
};

export function generateStaticParams() {
  return [{ reportId: "00000000-0000-4000-8000-000000000001" }];
}

export default async function PublicReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  await connection();
  const { reportId } = await params;
  const report = await getPublicReport(reportId);
  if (!report) redirect("/404");

  return (
    <>
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="page-shell">
        <div className="page-container page-container-narrow">
          <BackButton href="/#peta" label="Kembali ke peta publik" className="back-link" />

          <article className="civic-card mt-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mono-data m-0 text-xs font-semibold text-[#475569]">
                  Ringkasan publik #{report.id.slice(0, 8)}
                </p>
                <h1 className="page-title">
                  {report.streetReference || "Titik laporan jalan"}
                </h1>
              </div>
              <StatusBadge status={report.status} />
            </div>

            <dl className="meta-grid">
              <div>
                <dt>Wilayah</dt>
                <dd>{report.region || "Belum dipetakan"}</dd>
              </div>
              <div>
                <dt>Tingkat kerusakan</dt>
                <dd>
                  {report.severity ? (
                    <SeverityBadge severity={report.severity} />
                  ) : (
                    "Belum ditentukan"
                  )}
                </dd>
              </div>
              <div>
                <dt>Jadwal perbaikan</dt>
                <dd className="tabular-nums">
                  {report.scheduleAt
                    ? new Date(report.scheduleAt).toLocaleString("id-ID")
                    : "Belum dijadwalkan"}
                </dd>
              </div>
              <div>
                <dt>Pembaruan terakhir</dt>
                <dd className="tabular-nums">
                  {new Date(report.updatedAt).toLocaleString("id-ID")}
                </dd>
              </div>
            </dl>

            <div className="location-map mt-6">
              <ReportMapLoader initialPosition={[report.latitude, report.longitude]} readOnly />
            </div>

            {report.status === "COMPLETED" && report.afterPhotoUrl && (
              <section className="mt-6 border-t border-[#d6d3c8] pt-6">
                <h2 className="m-0 text-lg font-bold">Foto hasil perbaikan</h2>
                <div className="photo-grid">
                  <a
                    href={report.afterPhotoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="photo-card"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={report.afterPhotoUrl}
                      alt="Foto hasil perbaikan jalan"
                      width={640}
                      height={480}
                      loading="lazy"
                    />
                    <span>Buka foto ukuran penuh</span>
                  </a>
                </div>
              </section>
            )}

            <section className="mt-6 border-t border-[#d6d3c8] pt-6">
              <h2 className="m-0 text-lg font-bold">Riwayat status publik</h2>
              {report.timeline.length > 0 ? (
                <ol className="timeline-list">
                  {report.timeline.map((item, index) => (
                    <li key={`${item.status}-${index}`} className="timeline-item">
                      <span className="timeline-marker" aria-hidden="true" />
                      <p className="m-0 font-bold text-[#0e223d]">
                        {REPORT_STATUS_LABELS[item.status]}
                      </p>
                      <p className="tabular-nums m-0 mt-1 text-sm text-[#475569]">
                        {new Date(item.createdAt).toLocaleString("id-ID")}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-[#475569]">Belum ada catatan riwayat publik.</p>
              )}
            </section>

            <p className="mt-6 border-t border-[#d6d3c8] pt-4 text-xs text-[#475569]">
              Demi privasi, identitas pelapor dan foto laporan awal hanya dapat diakses oleh
              pelapor dan petugas berwenang.
            </p>
          </article>
        </div>
      </main>
    </>
  );
}
