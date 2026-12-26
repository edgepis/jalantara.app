import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  getPrivateMediaUrls,
  getProgressUpdates,
  getReporterReport,
  getStatusHistory,
} from "@/lib/firestore-data";
import {
  isReportEditableByReporter,
  REPORT_STATUS_LABELS,
} from "@/lib/report-rules";
import AppHeader from "@/components/AppHeader";
import ReportMapLoader from "@/components/ReportMapLoader";
import BackButton from "@/components/BackButton";
import { SeverityBadge, StatusBadge } from "@/components/StatusBadge";

export const instant = false;

export const metadata: Metadata = {
  title: "Detail Laporan Saya",
};

export function generateStaticParams() {
  return [{ reportId: "00000000-0000-4000-8000-000000000001" }];
}

export default async function ReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "REPORTER") redirect("/403");
  const report = await getReporterReport(reportId, session.id);
  if (!report) redirect("/404");

  const [history, progress, mediaUrls] = await Promise.all([
    getStatusHistory(reportId),
    getProgressUpdates(reportId),
    getPrivateMediaUrls(reportId, session.id, false),
  ]);

  return (
    <>
      <AppHeader />
      <main id="main-content" tabIndex={-1} className="page-shell">
        <div className="page-container page-container-narrow">
          <BackButton href="/akun/laporan" label="Kembali ke laporan saya" className="back-link" />

          <article className="civic-card mt-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mono-data m-0 text-xs font-semibold text-[#475569]">
                  ID {reportId}
                </p>
                <h1 className="page-title">{report.streetReference}</h1>
              </div>
              <StatusBadge status={report.status} />
            </div>

            {report.status === "REJECTED" && report.rejectionReason && (
              <div role="alert" className="alert-error mt-4">
                <p className="m-0 font-bold">Alasan penolakan dari petugas</p>
                <p className="m-0 mt-1">{report.rejectionReason}</p>
              </div>
            )}

            {report.description && (
              <section className="mt-5">
                <h2 className="m-0 text-sm font-bold text-[#475569]">Deskripsi kerusakan</h2>
                <p className="m-0 mt-1.5 text-sm leading-relaxed text-[#334155]">
                  {report.description}
                </p>
              </section>
            )}

            <dl className="meta-grid">
              <div>
                <dt>Wilayah</dt>
                <dd>{report.regionName || "Belum dipetakan"}</dd>
              </div>
              <div>
                <dt>Tingkat kerusakan</dt>
                <dd>
                  <SeverityBadge severity={report.severity} />
                </dd>
              </div>
              <div>
                <dt>Tanggal laporan</dt>
                <dd className="tabular-nums">
                  {new Date(report.createdAt).toLocaleString("id-ID")}
                </dd>
              </div>
            </dl>

            <div className="location-map mt-6">
              <ReportMapLoader initialPosition={[report.latitude, report.longitude]} readOnly />
            </div>

            {isReportEditableByReporter(report.status) && (
              <div className="mt-5">
                <Link href={`/akun/laporan/${reportId}/ubah`} className="btn-primary">
                  {report.status === "REJECTED" ? "Perbaiki dan kirim ulang" : "Ubah laporan"}
                </Link>
              </div>
            )}

            {mediaUrls.report.length > 0 && (
              <section className="mt-6 border-t border-[#d6d3c8] pt-6">
                <h2 className="m-0 text-lg font-bold">Foto laporan</h2>
                <div className="photo-grid">
                  {mediaUrls.report.map((url, index) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="photo-card"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`Foto kerusakan jalan ${index + 1}`}
                        width={640}
                        height={480}
                        loading="lazy"
                      />
                      <span>Buka foto {index + 1}</span>
                    </a>
                  ))}
                </div>
              </section>
            )}

            <section className="mt-6 border-t border-[#d6d3c8] pt-6">
              <h2 className="m-0 text-lg font-bold">Riwayat status</h2>
              {history.length > 0 ? (
                <ol className="timeline-list">
                  {history.map((item, index) => (
                    <li key={`${item.toStatus}-${index}`} className="timeline-item">
                      <span className="timeline-marker" aria-hidden="true" />
                      <p className="m-0 font-bold text-[#0e223d]">
                        {REPORT_STATUS_LABELS[item.toStatus]}
                      </p>
                      <p className="tabular-nums m-0 mt-1 text-sm text-[#475569]">
                        {new Date(item.createdAt).toLocaleString("id-ID")}
                        {item.reason ? ` (${item.reason})` : ""}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-[#475569]">Belum ada pembaruan status.</p>
              )}
            </section>

            {progress.length > 0 && (
              <section className="mt-6 border-t border-[#d6d3c8] pt-6">
                <h2 className="m-0 text-lg font-bold">Catatan dan bukti perbaikan</h2>
                <div className="mt-4 grid gap-4">
                  {progress.map((item, index) => (
                    <div key={item.id} className="civic-subcard">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusBadge status={item.status} />
                        <span className="tabular-nums text-xs text-[#475569]">
                          {new Date(item.createdAt).toLocaleString("id-ID")}
                        </span>
                      </div>
                      {item.scheduleAt && (
                        <p className="tabular-nums m-0 mt-2 text-sm font-semibold text-[#144587]">
                          Jadwal perbaikan: {new Date(item.scheduleAt).toLocaleString("id-ID")}
                        </p>
                      )}
                      <p className="m-0 mt-2 text-sm text-[#334155]">
                        {item.note || "Tidak ada catatan tambahan."}
                      </p>
                      {(mediaUrls.progress[index]?.before || mediaUrls.progress[index]?.after) && (
                        <div className="photo-grid">
                          {mediaUrls.progress[index]?.before && (
                            <a
                              href={mediaUrls.progress[index].before!}
                              target="_blank"
                              rel="noreferrer"
                              className="photo-card"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={mediaUrls.progress[index].before!}
                                alt="Foto kondisi jalan sebelum perbaikan"
                                width={640}
                                height={480}
                                loading="lazy"
                              />
                              <span>Foto sebelum</span>
                            </a>
                          )}
                          {mediaUrls.progress[index]?.after && (
                            <a
                              href={mediaUrls.progress[index].after!}
                              target="_blank"
                              rel="noreferrer"
                              className="photo-card"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={mediaUrls.progress[index].after!}
                                alt="Foto kondisi jalan sesudah perbaikan"
                                width={640}
                                height={480}
                                loading="lazy"
                              />
                              <span>Foto sesudah</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </article>
        </div>
      </main>
    </>
  );
}
