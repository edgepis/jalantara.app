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
  SEVERITY_LABELS,
} from "@/lib/report-rules";
import AppHeader from "@/components/AppHeader";
import AdminReviewForm from "@/components/AdminReviewForm";
import AdminDeleteReportButton from "@/components/AdminDeleteReportButton";
import ReportMapLoader from "@/components/ReportMapLoader";
import BackButton from "@/components/BackButton";

export const instant = false;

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
    <main className="admin-shell">
      <aside className="admin-sidebar">
        <AppHeader variant="admin" />
        <nav className="admin-nav">
          <Link href="/admin/laporan" aria-current="page">
            Antrean laporan
          </Link>
          <Link href="/admin/rekap">Rekap wilayah</Link>
        </nav>
      </aside>
      <section className="p-5 md:p-8">
        <BackButton
          href="/admin/laporan"
          label="← Antrean laporan"
          className="text-sm font-semibold text-blue-700 border-0 bg-transparent p-0 cursor-pointer"
        />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-slate-500">ID: {reportId}</p>
            <h1 className="text-2xl font-bold">Tinjau laporan</h1>
          </div>
          <span className="w-fit rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">
            {REPORT_STATUS_LABELS[report.status]}
          </span>
        </div>

        <div className="mt-6 grid gap-5 lg:grid-cols-[1fr_340px]">
          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="h-64 overflow-hidden rounded-xl border border-slate-300">
                <ReportMapLoader initialPosition={[report.latitude, report.longitude]} readOnly />
              </div>
              <h2 className="mt-5 text-xl font-bold">{report.streetReference}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{report.description}</p>

              {report.status === "REJECTED" && report.rejectionReason && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
                  <strong>Alasan penolakan:</strong> {report.rejectionReason}
                </div>
              )}

              <dl className="mt-5 grid gap-4 border-t border-slate-200 pt-5 sm:grid-cols-4">
                <div>
                  <dt className="text-xs text-slate-500">Wilayah</dt>
                  <dd className="mt-1 font-semibold">{report.regionName || "Belum dipetakan"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Tingkat kerusakan</dt>
                  <dd className="mt-1 font-semibold">{SEVERITY_LABELS[report.severity]}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Dilaporkan</dt>
                  <dd className="mt-1 font-semibold">
                    {new Date(report.createdAt).toLocaleString("id-ID")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Diperbarui</dt>
                  <dd className="mt-1 font-semibold">
                    {new Date(report.updatedAt).toLocaleString("id-ID")}
                  </dd>
                </div>
              </dl>

              {mediaUrls.report.length > 0 && (
                <div className="mt-5 border-t border-slate-200 pt-5">
                  <h3 className="font-bold">Foto laporan</h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {mediaUrls.report.map((url, index) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="group overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={`Foto laporan ${index + 1}`}
                          className="h-40 w-full object-cover"
                        />
                        <span className="block px-3 py-2 text-xs font-semibold text-blue-700 group-hover:underline">
                          Buka foto {index + 1}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="font-bold">Riwayat status</h3>
              {history.length > 0 ? (
                <ol className="mt-4 border-l-2 border-blue-200 pl-5">
                  {history.map((item, index) => (
                    <li key={`${item.toStatus}-${index}`} className="relative pb-5 last:pb-0">
                      <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full bg-blue-700" />
                      <p className="font-semibold">
                        {item.fromStatus
                          ? `${REPORT_STATUS_LABELS[item.fromStatus]} → ${REPORT_STATUS_LABELS[item.toStatus]}`
                          : REPORT_STATUS_LABELS[item.toStatus]}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        {new Date(item.createdAt).toLocaleString("id-ID")}
                        {item.reason ? ` · ${item.reason}` : ""}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Belum ada riwayat status.</p>
              )}
            </div>

            {progress.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="font-bold">Catatan & bukti progres perbaikan</h3>
                <div className="mt-3 space-y-4">
                  {progress.map((item, index) => (
                    <div key={item.id} className="rounded-xl bg-slate-50 p-4">
                      <p className="font-semibold">{REPORT_STATUS_LABELS[item.status]}</p>
                      {item.scheduleAt && (
                        <p className="mt-1 text-xs font-semibold text-blue-800">
                          Jadwal: {new Date(item.scheduleAt).toLocaleString("id-ID")}
                        </p>
                      )}
                      <p className="mt-1 text-sm text-slate-600">
                        {item.note || "Tidak ada catatan"} ·{" "}
                        {new Date(item.createdAt).toLocaleString("id-ID")}
                      </p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        {mediaUrls.progress[index]?.before && (
                          <a
                            href={mediaUrls.progress[index].before!}
                            target="_blank"
                            rel="noreferrer"
                            className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={mediaUrls.progress[index].before!}
                              alt="Foto sebelum perbaikan"
                              className="h-36 w-full object-cover"
                            />
                            <span className="block px-3 py-1.5 text-xs font-semibold text-blue-700">
                              Foto sebelum
                            </span>
                          </a>
                        )}
                        {mediaUrls.progress[index]?.after && (
                          <a
                            href={mediaUrls.progress[index].after!}
                            target="_blank"
                            rel="noreferrer"
                            className="overflow-hidden rounded-lg border border-slate-200 bg-white"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={mediaUrls.progress[index].after!}
                              alt="Foto sesudah perbaikan"
                              className="h-36 w-full object-cover"
                            />
                            <span className="block px-3 py-1.5 text-xs font-semibold text-blue-700">
                              Foto sesudah
                            </span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="space-y-4">
            {isReportReviewableByAdmin(report.status) && (
              <AdminReviewForm reportId={reportId} initialSeverity={report.severity} />
            )}
            {getAllowedNextProgressStatuses(report.status).length > 0 && (
              <Link
                href={`/admin/laporan/${reportId}/progres`}
                className="block rounded-lg bg-slate-900 px-4 py-3 text-center text-sm font-semibold text-white"
              >
                Kelola progres
              </Link>
            )}
            {report.status === "COMPLETED" && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <p className="font-bold">Laporan selesai</p>
                <p className="mt-1">
                  Perbaikan telah ditutup dan status publik sudah diperbarui.
                </p>
                <Link
                  href={`/laporan/${reportId}`}
                  className="mt-2 inline-block text-xs font-semibold text-emerald-800 underline"
                >
                  Lihat tampilan publik →
                </Link>
              </div>
            )}
            <AdminDeleteReportButton reportId={reportId} />
          </aside>
        </div>
      </section>
    </main>
  );
}
