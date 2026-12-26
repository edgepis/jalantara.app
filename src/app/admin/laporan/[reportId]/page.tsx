import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  getPrivateMediaUrls,
  getProgressUpdates,
  getReport,
  getStatusHistory,
} from "@/lib/firestore-data";
import {
  getAllowedNextProgressStatuses,
  isReportReviewableByAdmin,
  REPORT_STATUS_LABELS,
} from "@/lib/report-rules";
import AdminShell from "@/components/AdminShell";
import AdminReviewForm from "@/components/AdminReviewForm";
import AdminDeleteReportButton from "@/components/AdminDeleteReportButton";
import ReportMapLoader from "@/components/ReportMapLoader";
import BackButton from "@/components/BackButton";
import { SeverityBadge, StatusBadge } from "@/components/StatusBadge";

export const instant = false;

export const metadata: Metadata = {
  title: "Tinjau Laporan",
};

export function generateStaticParams() {
  return [{ reportId: "00000000-0000-4000-8000-000000000001" }];
}

export default async function AdminReportDetailPage({
  params,
}: {
  params: Promise<{ reportId: string }>;
}) {
  const { reportId } = await params;
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (session.role !== "ADMIN") redirect("/403");
  const report = await getReport(reportId);
  if (!report) redirect("/404");

  const [history, progress, mediaUrls] = await Promise.all([
    getStatusHistory(reportId),
    getProgressUpdates(reportId),
    getPrivateMediaUrls(reportId, session.id, true),
  ]);

  return (
    <AdminShell active="queue">
      <BackButton href="/admin/laporan" label="Kembali ke antrean laporan" className="back-link" />

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mono-data m-0 text-xs font-semibold text-[#475569]">ID {reportId}</p>
          <h1 className="page-title">{report.streetReference}</h1>
        </div>
        <StatusBadge status={report.status} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_350px] lg:items-start">
        <div className="space-y-5">
          <article className="civic-card">
            <div className="location-map">
              <ReportMapLoader initialPosition={[report.latitude, report.longitude]} readOnly />
            </div>

            <h2 className="m-0 text-lg font-bold">Deskripsi laporan warga</h2>
            <p className="m-0 mt-2 text-sm leading-relaxed text-[#334155]">
              {report.description}
            </p>

            {report.status === "REJECTED" && report.rejectionReason && (
              <div role="alert" className="alert-error mt-4">
                <p className="m-0 font-bold">Alasan penolakan</p>
                <p className="m-0 mt-1">{report.rejectionReason}</p>
              </div>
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
                <dt>Dilaporkan</dt>
                <dd className="tabular-nums">
                  {new Date(report.createdAt).toLocaleString("id-ID")}
                </dd>
              </div>
              <div>
                <dt>Diperbarui</dt>
                <dd className="tabular-nums">
                  {new Date(report.updatedAt).toLocaleString("id-ID")}
                </dd>
              </div>
            </dl>

            {mediaUrls.report.length > 0 && (
              <section className="mt-6 border-t border-[#d6d3c8] pt-6">
                <h3 className="m-0 text-base font-bold">Foto bukti laporan</h3>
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
                        alt={`Foto laporan ${index + 1}`}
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
          </article>

          <section className="civic-card">
            <h2 className="m-0 text-lg font-bold">Riwayat status</h2>
            {history.length > 0 ? (
              <ol className="timeline-list">
                {history.map((item, index) => (
                  <li key={`${item.toStatus}-${index}`} className="timeline-item">
                    <span className="timeline-marker" aria-hidden="true" />
                    <p className="m-0 font-bold text-[#0e223d]">
                      {item.fromStatus
                        ? `${REPORT_STATUS_LABELS[item.fromStatus]} ke ${REPORT_STATUS_LABELS[item.toStatus]}`
                        : REPORT_STATUS_LABELS[item.toStatus]}
                    </p>
                    <p className="tabular-nums m-0 mt-1 text-sm text-[#475569]">
                      {new Date(item.createdAt).toLocaleString("id-ID")}
                      {item.reason ? ` (${item.reason})` : ""}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-[#475569]">Belum ada riwayat status.</p>
            )}
          </section>

          {progress.length > 0 && (
            <section className="civic-card">
              <h2 className="m-0 text-lg font-bold">Catatan dan bukti progres perbaikan</h2>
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
                              alt="Foto sebelum perbaikan"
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
                              alt="Foto sesudah perbaikan"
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
        </div>

        <aside className="space-y-4">
          {isReportReviewableByAdmin(report.status) && (
            <AdminReviewForm reportId={reportId} initialSeverity={report.severity} />
          )}
          {getAllowedNextProgressStatuses(report.status).length > 0 && (
            <div className="civic-card">
              <h2 className="m-0 text-base font-bold">Tindak lanjut lapangan</h2>
              <p className="m-0 mt-1.5 text-sm text-[#475569]">
                Catat jadwal kerja, unggah foto sebelum perbaikan, atau tutup laporan dengan foto
                hasil.
              </p>
              <Link href={`/admin/laporan/${reportId}/progres`} className="btn-primary mt-4 w-full">
                Perbarui progres perbaikan
              </Link>
            </div>
          )}
          {report.status === "COMPLETED" && (
            <div className="alert-success">
              <p className="m-0 font-bold">Laporan selesai</p>
              <p className="m-0 mt-1">
                Perbaikan telah ditutup dan status publik sudah diperbarui.
              </p>
              <Link
                href={`/laporan/${reportId}`}
                className="mt-2 inline-block text-sm font-bold text-[#065f46] underline"
              >
                Buka ringkasan publik
              </Link>
            </div>
          )}
          <AdminDeleteReportButton reportId={reportId} />
        </aside>
      </div>
    </AdminShell>
  );
}
